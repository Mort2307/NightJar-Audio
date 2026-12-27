import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp, type Query, type DocumentData } from 'firebase-admin/firestore';
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { departments, isDepartment, metricsFor, gaps, periodBounds, compare, VERSION, DAY, type Metric, type Department } from './metrics';
import { analyseMetrics } from './insights';
import { createWorkItem, listWorkItems, transitionWorkItem, workflowTypes } from './workflow';
import { archiveId, isFrequency, parseSchedule, reportPeriod, reportCoverageState, scheduleId } from './report-schedule';
import { identityFrom, requireOwner, grantAllows, canExportArchivedReport, normalisePermissions, ownerEmails, type Identity } from './access';
const LIMIT = 2000;
const names = Object.keys(departments) as Department[];
const date = (ms:number)=>new Date(ms).toISOString().slice(0,10);
function permissionError(){return new HttpsError('permission-denied','Intelligence access has not been granted.');}
const text = (v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
const id = (v:unknown)=>typeof v==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(v);
const safeReason = (v:unknown)=>{const reason=text(v,500);if(reason.length<12)throw new HttpsError('invalid-argument','Provide a reason of at least 12 characters.');return reason;};
const serializeError = (e:unknown)=> e instanceof HttpsError ? e.code : 'source-unavailable';
type Bounds=ReturnType<typeof periodBounds>;
function sourceValue(doc:DocumentData,metric:Metric):number {
  if(!metric.sum)return 1;
  const value=doc[metric.sum];
  if(typeof value!=='number'||!Number.isSafeInteger(value)||(!metric.signed&&value<0))throw new HttpsError('failed-precondition','Source contains missing or invalid numeric values.');
  return value;
}
function safeAdd(a:number,b:number) {
  const total=a+b;
  if(!Number.isSafeInteger(total))throw new HttpsError('failed-precondition','Source exceeds safe numeric precision.');
  return total;
}
function matches(record:DocumentData,m:Metric) {
  if(!m.filter)return true;
  const actual=record[m.filter.field], value=m.filter.value;
  return m.filter.op==='=='?actual===value:m.filter.op==='in'?Array.isArray(value)&&value.includes(actual):
    Array.isArray(actual)&&actual.includes(value);
}
const publicMetric=(m:Metric)=>({id:m.id,label:m.label,description:m.description,kind:m.kind,unit:m.unit??'count',source:m.collection});
async function calculate(metric:Metric,b:Bounds) {
  const db=getFirestore();
  const descriptor=publicMetric(metric);
  try {
    let query:Query=db.collection(metric.collection);
    if(metric.kind==='snapshot'){
      if(metric.filter)query=query.where(metric.filter.field,metric.filter.op,metric.filter.value);
      if(!metric.sum){
        // Aggregation counts are also bounded. A plain count() over an
        // unbounded collection could scan an arbitrarily large index and
        // contradict the service's per-metric safety ceiling.
        const counted=(await query.limit(LIMIT+1).count().get()).data().count;
        if(counted>LIMIT)throw new HttpsError('resource-exhausted','Source exceeds the bounded metric limit.');
        return {...descriptor,state:'available',current:counted,previous:null,series:[]};
      }
      const documents=await query.select(metric.sum).limit(LIMIT+1).get();
      if(documents.size>LIMIT)throw new HttpsError('resource-exhausted','Source exceeds the bounded read limit.');
      const current=documents.docs.reduce((total,entry)=>safeAdd(total,sourceValue(entry.data(),metric)),0);
      return {...descriptor,state:'available',current,previous:null,series:[]};
    }
    const field=metric.dateField!;
    const value=(ms:number)=>metric.dateString?date(ms):Timestamp.fromMillis(ms);
    // Only the required date/metric fields are read. No listener identifiers, message
    // contents, email addresses or raw security evidence enter the analytics response.
    const fields=[...new Set([field,...(metric.sum?[metric.sum]:[]),...(metric.filter?[metric.filter.field]:[])])];
    const docset=await query.where(field,'>=',value(b.previousStart)).where(field,'<',value(b.end))
      .select(...fields).limit(LIMIT+1).get();
    if(docset.size>LIMIT)throw new HttpsError('resource-exhausted','Select a shorter date range.');
    const series=Array.from({length:b.days},(_,i)=>({date:date(b.start+i*DAY),value:0}));
    let current=0,previous=0;
    for(const entry of docset.docs){
      const record=entry.data();
      if(!matches(record,metric))continue;
      const at=metric.dateString?Date.parse(record[field]+'T00:00:00.000Z'):record[field]?.toMillis?.();
      if(!Number.isFinite(at)||at<b.previousStart||at>=b.end)throw new HttpsError('failed-precondition','Invalid source timestamp.');
      const number=sourceValue(record,metric);
      if(at<b.start)previous=safeAdd(previous,number);
      else {current=safeAdd(current,number);const index=Math.floor((at-b.start)/DAY);series[index].value=safeAdd(series[index].value,number);}
    }
    return {...descriptor,state:'available',current,previous,...compare(current,previous),...(metric.signed&&previous<=0?{percent:null}:{}),series};
  }catch(e){return {...descriptor,state:'unavailable',current:null,previous:null,series:[],reason:serializeError(e)};}
}
async function buildDashboard(department:Department,bounds:Bounds) {
  const metrics=await Promise.all(metricsFor(department).map(metric=>calculate(metric,bounds)));
  return {department,label:departments[department],version:VERSION,generatedAt:new Date().toISOString(),
    period:{start:date(bounds.start),end:date(bounds.end-DAY),previousStart:date(bounds.previousStart),previousEnd:date(bounds.start-DAY)},
    metrics,insights:analyseMetrics(metrics),gap:gaps[department],classification:'Internal confidential',
    coverage:'Recorded source documents only; historical coverage and retention have not been verified against live Firebase.'};
}
async function authenticate(request:CallableRequest):Promise<Identity>{
  const identity=identityFrom(request);
  const auth=await getAuth().getUser(identity.uid);
  const token=request.auth!.token;
  if(auth.disabled||!auth.emailVerified||auth.email?.toLowerCase()!==identity.email||
    (auth.tokensValidAfterTime&&Number(token.auth_time)*1000+999<Date.parse(auth.tokensValidAfterTime)))throw permissionError();
  const account=await getFirestore().collection('accounts').doc(identity.uid).get();
  if(account.data()?.status==='suspended')throw permissionError();
  return identity;
}
function flagDisabled(config:DocumentData,department:Department){return config.disabled?.[department]===true;}
async function log(identity:Identity,action:string,details:DocumentData={}){
  await getFirestore().collection('intelligenceAudit').add({actorUid:identity.uid,action,...details,createdAt:FieldValue.serverTimestamp()});
}
async function throttle(identity:Identity) {
  const db=getFirestore(), ref=db.collection('intelligenceRateLimits').doc(identity.uid);
  const now=Date.now();
  await db.runTransaction(async tx=>{
    const snapshot=await tx.get(ref), data=snapshot.data()??{};
    const start=typeof data.windowStart==='number'&&now-data.windowStart<60_000?data.windowStart:now;
    const count=start===data.windowStart?Number(data.count??0):0;
    if(count>=12)throw new HttpsError('resource-exhausted','Please wait a minute before requesting more Intelligence data.');
    tx.set(ref,{windowStart:start,count:count+1});
  });
}
export async function intelligenceRequest(request:CallableRequest){
  const identity=await authenticate(request);
  const db=getFirestore(), input=(request.data??{}) as Record<string,unknown>;
  const action=input.action;
  const configRef=db.collection('intelligenceSettings').doc('configuration');
  const grantRef=db.collection('intelligenceGrants').doc(identity.uid);
  const [configSnapshot,grantSnapshot]=await Promise.all([configRef.get(),grantRef.get()]);
  const config=configSnapshot.data()??{},grant=grantSnapshot.data();
  const available=names.filter(n=>!flagDisabled(config,n)&&(identity.owner||grantAllows(grant,n,'view')));
  if(!identity.owner&&available.length===0)throw permissionError();
  await throttle(identity);
  if(action==='access'){
    await log(identity,'access');
    return {owner:identity.owner,available,exportable:available.filter(n=>identity.owner||grantAllows(grant,n,'export')),version:VERSION};
  }
  if(action==='dashboard'||action==='export'){
    const department=input.department;
    if(!isDepartment(department))throw new HttpsError('invalid-argument','Choose a department.');
    if(!available.includes(department)||(!identity.owner&&!grantAllows(grant,department,action==='export'?'export':'view')))throw permissionError();
    let bounds:Bounds;
    try{bounds=periodBounds(input.period);}catch(e){throw new HttpsError('invalid-argument',(e as Error).message);}
    const report=await buildDashboard(department,bounds);
    await log(identity,action,{department,period:{start:date(bounds.start),end:date(bounds.end-DAY)},metricVersion:VERSION});
    return report;
  }
  if(!identity.owner)throw permissionError();
  if(action==='workItems'||action==='createWorkItem'||action==='transitionWorkItem'){
    if(!isDepartment(input.department)||!available.includes(input.department))throw permissionError();
    if(action==='workItems'){await log(identity,'workItems',{department:input.department});return {kind:workflowTypes[input.department],...await listWorkItems(input.department,identity)};}
    requireOwner(identity,request.auth!.token.auth_time);
    return action==='createWorkItem'?createWorkItem(input,identity):transitionWorkItem(input,identity);
  }
  if(action==='reportArchive'){
    if(!isDepartment(input.department)||!available.includes(input.department))throw permissionError();
    // Only bounded metadata is fetched for list views.
    const [reports,schedules]=await Promise.all([
      db.collection('intelligenceReportArchive').where('department','==',input.department).orderBy('periodEnd','desc').select('frequency','periodEnd','generatedAt','state','coverageState').limit(101).get(),
      db.collection('intelligenceReportSchedules').where('department','==',input.department).limit(5).get(),
    ]);
    const entries=reports.docs.map(d=>({id:d.id,...d.data()}));
    await log(identity,'reportArchive',{department:input.department});
    return {reports:entries.slice(0,100),limited:reports.size>100,schedules:schedules.docs.map(d=>{const s=d.data();return {id:d.id,frequency:s.frequency,enabled:s.enabled,nextRunAtMs:s.nextRunAtMs??null,lastRunAtMs:s.lastRunAtMs??null,lastError:s.lastError??null};})};
  }
  if(action==='archivedReport'){
    if(!isDepartment(input.department)||!available.includes(input.department)||!canExportArchivedReport(identity,grant,input.department)||!id(input.reportId))throw permissionError();
    const snapshot=await db.collection('intelligenceReportArchive').doc(String(input.reportId)).get(),record=snapshot.data();
    if(!record||record.department!==input.department||record.state!=='generated')throw new HttpsError('not-found','Report not available.');
    await log(identity,'archivedReportExport',{department:input.department,reportId:input.reportId});
    return record.report;
  }
  if(action==='ownerStatus'){
    const proposals=await db.collection('intelligenceProposals').orderBy('createdAt','desc').limit(30).get();
    await log(identity,'ownerStatus');
    return {disabled:names.filter(n=>flagDisabled(config,n)),revision:Number(config.revision??0),
      proposals:proposals.docs.map(d=>{const p=d.data();return {id:d.id,kind:p.kind,department:p.department??null,disabled:p.disabled??null,reason:p.reason,status:p.status,proposerIsYou:p.proposer===identity.uid,createdAt:p.createdAt?.toDate?.()?.toISOString()??null,target:p.targetEmail??null,permissions:p.permissions??null,expiresAtMs:p.expiresAtMs??null,frequency:p.frequency??null,enabled:p.enabled??null,reviewDueAtMs:p.reviewDueAtMs??null};})};
  }
  requireOwner(identity,request.auth!.token.auth_time);
  if(action==='proposeFlag'||action==='proposeGrant'||action==='proposeSchedule'){
    const reason=safeReason(input.reason);
    if(!id(input.requestId))throw new HttpsError('invalid-argument','Missing request identifier.');
    const ref=db.collection('intelligenceProposals').doc(identity.uid+'_'+input.requestId);
    let payload:DocumentData;
    if(action==='proposeFlag'){
      if(!isDepartment(input.department)||typeof input.disabled!=='boolean')throw new HttpsError('invalid-argument','Choose a department and state.');
      payload={kind:'flag',department:input.department,disabled:input.disabled};
    }else if(action==='proposeSchedule'){
      payload={kind:'schedule',...parseSchedule(input)};
    }else{
      const email=text(input.email,254).toLowerCase();
      if(ownerEmails.some(e=>e===email))throw new HttpsError('invalid-argument','Owner permissions cannot be modified.');
      // Do not give a regular member legacy administrator privileges. At present
      // delegated access is limited to the existing operational admin identity.
      if(email!=='nightjar.audio.app@gmail.com')throw new HttpsError('failed-precondition','The existing administrator entry gate must be migrated before granting access to additional accounts.');
      const user=await getAuth().getUserByEmail(email);
      if(user.disabled||!user.emailVerified)throw permissionError();
      const permissions=normalisePermissions(input.permissions);
      const expiresAtMs=Number(input.expiresAtMs);
      if(!Number.isFinite(expiresAtMs)||expiresAtMs<=Date.now()||expiresAtMs>Date.now()+30*DAY)throw new HttpsError('invalid-argument','Choose expiry within 30 days.');
      payload={kind:'grant',targetUid:user.uid,targetEmail:email,permissions,expiresAtMs};
    }
    await db.runTransaction(async tx=>{
      const [existing,current]=await Promise.all([tx.get(ref),tx.get(configRef)]);
      if(existing.exists)throw new HttpsError('already-exists','Request already recorded.');
      tx.create(ref,{...payload,proposer:identity.uid,proposerEmail:identity.email,reason,status:'pending',baseRevision:Number(current.data()?.revision??0),createdAt:FieldValue.serverTimestamp()});
      tx.create(db.collection('intelligenceAudit').doc(),{actorUid:identity.uid,action:'proposed',proposalId:ref.id,createdAt:FieldValue.serverTimestamp()});
    });
    return {saved:true};
  }
  if(action==='emergencyDisable'){
    if(!isDepartment(input.department)||!id(input.requestId))throw new HttpsError('invalid-argument','Choose a department and request identifier.');
    const department=input.department,reason=safeReason(input.reason),ref=db.collection('intelligenceProposals').doc(identity.uid+'_'+input.requestId);
    await db.runTransaction(async tx=>{
      const [existing,current]=await Promise.all([tx.get(ref),tx.get(configRef)]);
      if(existing.exists)throw new HttpsError('already-exists','Emergency change already recorded.');
      const data=current.data()??{},revision=Number(data.revision??0)+1;
      if(flagDisabled(data,department))throw new HttpsError('failed-precondition','The department is already disabled.');
      tx.set(configRef,{disabled:{...(data.disabled??{}),[department]:true},revision,updatedAt:FieldValue.serverTimestamp()},{merge:true});
      tx.create(ref,{kind:'emergency',department,disabled:true,reason,proposer:identity.uid,proposerEmail:identity.email,status:'emergency_pending_review',baseRevision:revision,reviewDueAtMs:Date.now()+DAY,createdAt:FieldValue.serverTimestamp()});
      // Existing private owner notification inbox. No external delivery or
      // notification containing sensitive evidence is attempted.
      const other=ownerEmails.find(owner=>owner!==identity.email);
      if(other)tx.create(db.collection('ownerNotifications').doc(Buffer.from(other).toString('base64url')).collection('items').doc(),{type:'intelligence_emergency',title:'Intelligence department disabled',message:'Review the emergency change in the Owner Control Centre.',recipientEmail:other,read:false,createdAt:FieldValue.serverTimestamp()});
      tx.create(db.collection('intelligenceAudit').doc(),{actorUid:identity.uid,action:'emergencyDisable',department,proposalId:ref.id,createdAt:FieldValue.serverTimestamp()});
    });
    return {saved:true};
  }
  if(action==='emergencyReview'){
    if(!id(input.proposalId)||!['confirm','restore'].includes(String(input.decision)))throw new HttpsError('invalid-argument','Choose an emergency review outcome.');
    const note=safeReason(input.reason),ref=db.collection('intelligenceProposals').doc(String(input.proposalId));
    await db.runTransaction(async tx=>{
      const [snap,settings]=await Promise.all([tx.get(ref),tx.get(configRef)]),p=snap.data(),current=settings.data()??{};
      if(!p||p.kind!=='emergency'||p.status!=='emergency_pending_review'||!isDepartment(p.department))throw new HttpsError('failed-precondition','Emergency request is no longer pending.');
      if(p.proposer===identity.uid||p.proposerEmail===identity.email)throw permissionError();
      if(input.decision==='restore'){
        if(p.baseRevision!==Number(current.revision??0))throw new HttpsError('aborted','Configuration changed; use a separately approved enable proposal.');
        tx.set(configRef,{disabled:{...(current.disabled??{}),[p.department]:false},revision:Number(current.revision??0)+1,updatedAt:FieldValue.serverTimestamp()},{merge:true});
      }
      tx.update(ref,{status:input.decision==='confirm'?'emergency_confirmed':'emergency_restored',reviewer:identity.uid,reviewReason:note,reviewedAt:FieldValue.serverTimestamp()});
      tx.create(db.collection('intelligenceAudit').doc(),{actorUid:identity.uid,action:'emergencyReview',decision:input.decision,proposalId:ref.id,createdAt:FieldValue.serverTimestamp()});
    });
    return {saved:true};
  }
  if(action==='review'){
    if(!id(input.proposalId)||!['approve','reject'].includes(String(input.decision)))throw new HttpsError('invalid-argument','Invalid review.');
    const note=safeReason(input.reason), ref=db.collection('intelligenceProposals').doc(String(input.proposalId));
    await db.runTransaction(async tx=>{
      const [snapshot,settings]=await Promise.all([tx.get(ref),tx.get(configRef)]), p=snapshot.data(),current=settings.data()??{};
      if(!p||p.status!=='pending')throw new HttpsError('failed-precondition','Proposal is no longer pending.');
      if(p.proposer===identity.uid||p.proposerEmail===identity.email)throw new HttpsError('permission-denied','The other owner must review this request.');
      if(input.decision==='approve'){
        if(p.baseRevision!==Number(current.revision??0))throw new HttpsError('aborted','Configuration changed. Reject this proposal and submit a new one.');
        if(p.kind==='flag'&&isDepartment(p.department)&&typeof p.disabled==='boolean'){
          tx.set(configRef,{disabled:{...(current.disabled??{}),[p.department]:p.disabled},revision:Number(current.revision??0)+1,updatedAt:FieldValue.serverTimestamp()});
        }else if(p.kind==='schedule'&&isDepartment(p.department)&&isFrequency(p.frequency)&&typeof p.enabled==='boolean'){
          const schedule=db.collection('intelligenceReportSchedules').doc(scheduleId(p.department,p.frequency));
          tx.set(schedule,{department:p.department,frequency:p.frequency,enabled:p.enabled,nextRunAtMs:p.enabled?Date.now():FieldValue.delete(),updatedAt:FieldValue.serverTimestamp(),revision:Number(current.revision??0)+1,leaseUntilMs:FieldValue.delete()},{merge:true});
          tx.set(configRef,{revision:Number(current.revision??0)+1,updatedAt:FieldValue.serverTimestamp()},{merge:true});
        }else if(p.kind==='grant'&&id(p.targetUid)&&p.targetEmail==='nightjar.audio.app@gmail.com'&&p.expiresAtMs>Date.now()){
          const permissions=normalisePermissions(p.permissions);
          tx.set(db.collection('intelligenceGrants').doc(p.targetUid),{active:Object.keys(permissions).length>0,permissions,expiresAtMs:p.expiresAtMs,updatedAt:FieldValue.serverTimestamp()});
          tx.set(configRef,{revision:Number(current.revision??0)+1,updatedAt:FieldValue.serverTimestamp()},{merge:true});
        }else throw new HttpsError('failed-precondition','Invalid or expired proposal.');
      }
      tx.update(ref,{status:input.decision==='approve'?'applied':'rejected',reviewer:identity.uid,reviewReason:note,reviewedAt:FieldValue.serverTimestamp()});
      tx.create(db.collection('intelligenceAudit').doc(),{actorUid:identity.uid,action:'review',decision:input.decision,proposalId:ref.id,createdAt:FieldValue.serverTimestamp()});
    });
    return {saved:true};
  }
  throw new HttpsError('invalid-argument','Unknown Intelligence operation.');
}


/** Scheduler uses only dual-owner-approved internal report schedules. No email,
 * external publication, AI call or core account/payment mutation is possible. */
export async function runIntelligenceReports(){
  const db=getFirestore(),now=Date.now(),configRef=db.collection('intelligenceSettings').doc('configuration');
  const due=await db.collection('intelligenceReportSchedules').where('nextRunAtMs','<=',now).orderBy('nextRunAtMs').limit(3).get();
  for(const doc of due.docs){
    const ref=doc.ref;
    const job=await db.runTransaction(async tx=>{
      const [snapshot,configuration]=await Promise.all([tx.get(ref),tx.get(configRef)]),s=snapshot.data()??{};
      if(s.enabled!==true||!isDepartment(s.department)||!isFrequency(s.frequency)||typeof s.nextRunAtMs!=='number'||s.nextRunAtMs>now||Number(s.leaseUntilMs??0)>now)return null;
      const period=reportPeriod(s.frequency,now);
      if(flagDisabled(configuration.data()??{},s.department)){tx.update(ref,{nextRunAtMs:period.next,lastError:'Department disabled'});return null;}
      const reportRef=db.collection('intelligenceReportArchive').doc(archiveId(s.department,s.frequency,period.end));
      const existing=await tx.get(reportRef);
      if(existing.exists){tx.update(ref,{nextRunAtMs:period.next,lastRunAtMs:now,lastError:FieldValue.delete()});return null;}
      const leaseUntilMs=now+5*60_000;
      tx.update(ref,{leaseUntilMs});
      return {department:s.department,frequency:s.frequency,revision:s.revision,period,reportRef,leaseUntilMs};
    });
    if(!job)continue;
    try{
      const start=Date.parse(job.period.start+'T00:00:00.000Z'),end=Date.parse(job.period.end+'T00:00:00.000Z')+DAY;
      // Scheduled quarterly/annual reports may cover more than 90 days. The
      // same 2,000-document source cap still applies and fails unavailable.
      const report=await buildDashboard(job.department,{start,end,previousStart:start-(end-start),days:job.period.days});
      await db.runTransaction(async tx=>{
        const [current,configuration,archive]=await Promise.all([tx.get(ref),tx.get(configRef),tx.get(job.reportRef)]),s=current.data()??{};
        if(s.enabled!==true||s.revision!==job.revision||s.leaseUntilMs!==job.leaseUntilMs)return;
        if(flagDisabled(configuration.data()??{},job.department)){tx.update(ref,{nextRunAtMs:job.period.next,leaseUntilMs:FieldValue.delete(),lastError:'Department disabled'});return;}
        if(!archive.exists){
          tx.create(job.reportRef,{department:job.department,frequency:job.frequency,periodEnd:job.period.end,generatedAt:report.generatedAt,state:'generated',coverageState:reportCoverageState(report.metrics.map(m=>m.state),report.gap),report});
          tx.create(db.collection('intelligenceAudit').doc(),{actorUid:'system:report-scheduler',action:'scheduledReportGenerated',department:job.department,reportId:job.reportRef.id,createdAt:FieldValue.serverTimestamp()});
        }
        tx.update(ref,{nextRunAtMs:job.period.next,lastRunAtMs:Date.now(),leaseUntilMs:FieldValue.delete(),lastError:FieldValue.delete()});
      });
    }catch{
      // No partially written report: retry after a cooldown, with the same
      // archive key, only while this scheduled revision is still active.
      await db.runTransaction(async tx=>{
        const snapshot=await tx.get(ref),s=snapshot.data()??{};
        if(s.enabled===true&&s.revision===job.revision&&s.leaseUntilMs===job.leaseUntilMs)tx.update(ref,{nextRunAtMs:Date.now()+60*60_000,leaseUntilMs:FieldValue.delete(),lastError:'Report generation failed; retry scheduled'});
      });
    }
  }
}
