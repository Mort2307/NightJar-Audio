// Real Auth/Firestore emulators only. Runs the Intelligence service directly
// against isolated synthetic records; it cannot reach the production project.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const project='demo-nightjar-credit-ci';
if(!process.env.FIRESTORE_EMULATOR_HOST||!process.env.FIREBASE_AUTH_EMULATOR_HOST)
  throw new Error('Refusing to run Intelligence acceptance outside Auth/Firestore emulators.');
if(process.env.GCLOUD_PROJECT!==project&&process.env.FIREBASE_CONFIG?.includes(project)!==true)
  throw new Error('Refusing to run against a non-demo Firebase project.');

const requireFunctions=createRequire(new URL('../functions/package.json',import.meta.url));
const {initializeApp,deleteApp}=requireFunctions('firebase-admin/app');
const {getAuth}=requireFunctions('firebase-admin/auth');
const {getFirestore,Timestamp}=requireFunctions('firebase-admin/firestore');
const app=initializeApp({projectId:project});
const auth=getAuth(app);
const db=getFirestore(app);
const {intelligenceRequest,runIntelligenceReports}=await import('../functions/lib/intelligence/service.js');
const suffix=Date.now().toString(36);
const DAY=86_400_000;
const now=Date.now();
const utcToday=Date.UTC(new Date(now).getUTCFullYear(),new Date(now).getUTCMonth(),new Date(now).getUTCDate());
const day=(ms)=>new Date(ms).toISOString().slice(0,10);
const createdUsers=[];
const makeRequest=(user,data,withMfa=true,factor='totp',authAgeSeconds=0)=>({
  auth:{uid:user.uid,token:{
    email:user.email,email_verified:true,auth_time:Math.floor(Date.now()/1000)-authAgeSeconds,
    firebase:withMfa?{sign_in_second_factor:factor}:{},
  }},
  data,
});
const rawCall=(user,data,withMfa=true,factor='totp',authAgeSeconds=0)=>intelligenceRequest(makeRequest(user,data,withMfa,factor,authAgeSeconds));
// Owner acceptance spans several real rate-limit windows. Pace every owner
// request, including expected denials, without modifying the persisted limiter.
// Other identities use raw calls so their exact throttle boundary is still tested.
const call=async(user,data,withMfa=true,factor='totp',authAgeSeconds=0)=>{
  if(user.uid!==ownerUid)return rawCall(user,data,withMfa,factor,authAgeSeconds);
  for(let attempt=0;attempt<3;attempt++){
    const rate=(await db.collection('intelligenceRateLimits').doc(user.uid).get()).data();
    if(rate?.count>=12&&typeof rate.windowStart==='number'){
      const waitMs=Math.max(0,rate.windowStart+60_000-Date.now()+250);
      if(waitMs)await new Promise(resolve=>setTimeout(resolve,waitMs));
    }
    try{return await rawCall(user,data,withMfa,factor,authAgeSeconds);}
    catch(error){if(error?.code!=='resource-exhausted'||attempt===2)throw error;}
  }
};
let ownerUid;
const reason='Synthetic emulator acceptance evidence for controlled owner review.';
const mustDeny=async(promise,label,code='permission-denied')=>{
  await assert.rejects(promise,error=>error?.code===code,label+' must be denied');
};
try{
  const ownerA=await auth.createUser({email:'mike.owen230792@gmail.com',emailVerified:true});
  const formerOwner=await auth.createUser({email:'megan.wright666@hotmail.com',emailVerified:true});
  const operations=await auth.createUser({email:'nightjar.audio.app@gmail.com',emailVerified:true});
  ownerUid=ownerA.uid;
  createdUsers.push(ownerA.uid,formerOwner.uid,operations.uid);
  const createdAt=Timestamp.fromMillis(utcToday-2*DAY);
  for(const user of [ownerA,formerOwner,operations]){
    await db.collection('accounts').doc(user.uid).set({status:'active',createdAt});
  }
  await db.collection('intelligenceSettings').doc('configuration').set({disabled:{},revision:0});

  // Minimal synthetic source documents exercise the actual allowlisted dashboard.
  await db.collection('releases').doc('intel-'+suffix+'-released').set({status:'released',listenCount:4,createdAt});
  await db.collection('releases').doc('intel-'+suffix+'-pending').set({status:'pending_review',listenCount:0,createdAt});
  await db.collection('subscriptions').doc('intel-'+suffix+'-sub').set({status:'active',createdAt});
  await db.collection('securityAlerts').doc('intel-'+suffix+'-alert').set({status:'open',createdAt});

  await mustDeny(call(formerOwner,{action:'access'}),'Former second owner after single-owner migration');
  const access=await call(ownerA,{action:'access'});
  assert.equal(access.owner,true);
  assert.equal(access.available.length,19,'Owner receives the full 19-department catalogue before feature flags.');
  await mustDeny(call(ownerA,{action:'access'},false),'Owner request without MFA','failed-precondition');
  await mustDeny(call(ownerA,{action:'access'},true,'phone'),'Owner request with a non-TOTP second factor','failed-precondition');
  await mustDeny(call(ownerA,{action:'access'},true,'webauthn'),'Owner request with a passkey/WebAuthn second-factor claim','failed-precondition');

  await auth.updateUser(ownerA.uid,{disabled:true});
  await mustDeny(call(ownerA,{action:'access'}),'Disabled owner account');
  await auth.updateUser(ownerA.uid,{disabled:false});

  await db.collection('accounts').doc(ownerA.uid).update({status:'suspended'});
  await mustDeny(call(ownerA,{action:'access'}),'Suspended owner account');
  await db.collection('accounts').doc(ownerA.uid).update({status:'active'});

  await auth.updateUser(operations.uid,{emailVerified:false});
  await mustDeny(call(operations,{action:'access'}),'Unverified operational account');
  await auth.updateUser(operations.uid,{emailVerified:true});

  await auth.revokeRefreshTokens(ownerA.uid);
  await mustDeny(call(ownerA,{action:'access'},true,'totp',3600),'Revoked owner sign-in token');
  await mustDeny(call(operations,{action:'access'}),'Un-granted operational administrator');

  const period={start:day(utcToday-8*DAY),end:day(utcToday-DAY)};
  const dashboard=await call(ownerA,{action:'dashboard',department:'command',period});
  assert.equal(dashboard.department,'command');
  assert.ok(dashboard.metrics.some(metric=>metric.id==='published'&&metric.state==='available'&&metric.current>=1));
  assert.ok(dashboard.metrics.some(metric=>metric.id==='pending'&&metric.state==='available'&&metric.current===1));
  assert.match(dashboard.coverage,/historical coverage and retention have not been verified/);

  // Single-owner schedule approval, real scheduler execution and archive reads.
  const scheduleRequest='sched-'+suffix;
  await call(ownerA,{action:'proposeSchedule',department:'command',frequency:'daily',enabled:true,reason,requestId:scheduleRequest});
  await call(ownerA,{action:'review',proposalId:ownerA.uid+'_'+scheduleRequest,decision:'approve',reason});
  await runIntelligenceReports();
  const scheduleDoc=await db.collection('intelligenceReportSchedules').doc('command_daily').get();
  assert.equal(scheduleDoc.data()?.enabled,true);
  assert.ok(typeof scheduleDoc.data()?.lastRunAtMs==='number','Scheduled runner must record its successful run.');
  const lastRun=new Date(scheduleDoc.data().lastRunAtMs);
  const reportPeriodEnd=day(Date.UTC(lastRun.getUTCFullYear(),lastRun.getUTCMonth(),lastRun.getUTCDate())-DAY);
  const reportId='command_daily_'+reportPeriodEnd;
  const archive=await db.collection('intelligenceReportArchive').doc(reportId).get();
  assert.equal(archive.exists,true,'Approved daily schedule must create an archived report.');
  assert.equal(archive.data()?.state,'generated');
  const archiveList=await call(ownerA,{action:'reportArchive',department:'command'});
  assert.ok(archiveList.reports.some(report=>report.id===reportId));
  const archived=await call(ownerA,{action:'archivedReport',department:'command',reportId});
  assert.equal(archived.department,'command');

  // The sole owner can record a decision on their own workflow item.
  const workRequest='work-'+suffix;
  await call(ownerA,{action:'createWorkItem',department:'command',title:'Synthetic command review',evidence:'Fixture-only aggregate evidence; no personal data.',nextAction:'Verify the synthetic command workflow.',dueDate:'',requestId:workRequest});
  const workId=ownerA.uid+'_'+workRequest;
  await call(ownerA,{action:'transitionWorkItem',department:'command',itemId:workId,transition:'approve',note:'Sole owner reviewed the synthetic evidence.'});
  const item=(await db.collection('intelligenceWorkItems').doc(workId).get()).data();
  assert.equal(item?.state,'approved');

  // The operational account receives only explicitly approved departments/actions.
  const grantRequest='grant-'+suffix;
  await call(ownerA,{action:'proposeGrant',email:operations.email,permissions:{command:['view','export'],creator:['view']},expiresAtMs:Date.now()+7*DAY,reason,requestId:grantRequest});
  await call(ownerA,{action:'review',proposalId:ownerA.uid+'_'+grantRequest,decision:'approve',reason});
  const opsAccess=await call(operations,{action:'access'});
  assert.equal(opsAccess.owner,false);
  assert.deepEqual([...opsAccess.available].sort(),['command','creator']);
  assert.deepEqual(opsAccess.exportable,['command']);
  const opsDashboard=await call(operations,{action:'dashboard',department:'command',period});
  assert.equal(opsDashboard.department,'command');
  await call(operations,{action:'export',department:'command',period});
  await mustDeny(call(operations,{action:'export',department:'creator',period}),'Export outside the grant');
  // Four successful/permission-checked calls above plus eight more reach the
  // per-UID ceiling; the next request must fail closed.
  for(let i=0;i<8;i++)await call(operations,{action:'access'});
  await mustDeny(call(operations,{action:'access'}),'Per-user Intelligence rate limit','resource-exhausted');

  // Emergency disabling affects one department and can be confirmed/restored by the sole owner.
  const emergencyRequest='emergency-'+suffix;
  await call(ownerA,{action:'emergencyDisable',department:'experience',reason,requestId:emergencyRequest});
  const disabled=await call(ownerA,{action:'access'});
  assert.equal(disabled.available.includes('experience'),false);
  await call(ownerA,{action:'emergencyReview',proposalId:ownerA.uid+'_'+emergencyRequest,decision:'restore',reason});
  const restored=await call(ownerA,{action:'access'});
  assert.equal(restored.available.includes('experience'),true);

  const audit=await db.collection('intelligenceAudit').where('actorUid','==',ownerA.uid).limit(50).get();
  assert.ok(audit.size>=5,'Owner actions and access must be audited.');
  const limitedGrant=await db.collection('intelligenceGrants').doc(operations.uid).get();
  assert.equal(limitedGrant.data()?.active,true);
  console.log('PASS: Intelligence Auth/Firestore emulator acceptance (TOTP-only MFA gate, non-TOTP denial, disabled/unverified/suspended/revoked-account denial, 19 departments, source dashboard, single-owner schedules/workflows/grants/emergency restore, export separation, rate limiting, archive and audit).');
}finally{
  await Promise.allSettled(createdUsers.map(uid=>auth.deleteUser(uid)));
  await db.terminate();
  await deleteApp(app);
}
