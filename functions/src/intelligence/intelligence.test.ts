import test from 'node:test';
import assert from 'node:assert/strict';
import { departments, isDepartment, metricsFor, periodBounds, compare, DAY } from './metrics';
import { identityFrom, ownerEmails, requireOwner, grantAllows, canExportArchivedReport, normalisePermissions } from './access';

const now = Date.UTC(2026,11,26,12);
const auth=(email:string,extra:Record<string,unknown>={})=>({auth:{uid:'test-owner',token:{email,email_verified:true,auth_time:now/1000,firebase:{sign_in_second_factor:'totp'},...extra}}});
test('only the configured single owner identity has owner authority',()=>{
 assert.deepEqual(ownerEmails,['mike.owen230792@gmail.com']);
 for(const email of ownerEmails)assert.equal(identityFrom(auth(email),now).owner,true);
 assert.equal(identityFrom(auth('megan.wright666@hotmail.com'),now).owner,false);
 assert.equal(identityFrom(auth('nightjar.audio.app@gmail.com'),now).owner,false);
 assert.equal(identityFrom(auth('someone@example.com'),now).owner,false);
});
test('reject unauthenticated, unverified, missing MFA and invalid auth time',()=>{
 assert.throws(()=>identityFrom({},now));
 assert.throws(()=>identityFrom(auth(ownerEmails[0],{email_verified:false}),now));
 assert.throws(()=>identityFrom(auth(ownerEmails[0],{firebase:{}}),now));
 assert.throws(()=>identityFrom(auth(ownerEmails[0],{firebase:{sign_in_second_factor:'phone'}}),now));
 assert.throws(()=>identityFrom(auth(ownerEmails[0],{firebase:{sign_in_second_factor:'webauthn'}}),now));
 assert.throws(()=>identityFrom(auth(ownerEmails[0],{auth_time:NaN}),now));
 assert.throws(()=>identityFrom(auth(ownerEmails[0],{auth_time:now/1000+100}),now));
});
test('sensitive owner operation requires recent MFA session',()=>{
 const owner=identityFrom(auth(ownerEmails[0]),now);
 requireOwner(owner,now/1000,now);
 assert.throws(()=>requireOwner(owner,now/1000-301,now));
 assert.throws(()=>requireOwner(identityFrom(auth('nightjar.audio.app@gmail.com'),now),now/1000,now));
});
test('grants expire and export permission is distinct',()=>{
 const grant={active:true,expiresAtMs:Date.now()+100_000,permissions:{content:['view'],finance:['view','export']}};
 assert.equal(grantAllows(grant,'content','view'),true);
 assert.equal(grantAllows(grant,'content','export'),false);
 assert.equal(grantAllows(grant,'finance','export'),true);
 assert.equal(grantAllows(grant,'security','view'),false);
 assert.equal(grantAllows({...grant,active:false},'content','view'),false);
 assert.equal(grantAllows({...grant,expiresAtMs:1},'content','view'),false);
 assert.equal(grantAllows({...grant,permissions:{finance:['export']}},'finance','export'),false);
});
test('archived report retrieval requires export permission for delegated accounts',()=>{
 const owner={uid:'owner',email:ownerEmails[0],owner:true};
 const delegated={uid:'ops',email:'nightjar.audio.app@gmail.com',owner:false};
 const viewOnly={active:true,expiresAtMs:Date.now()+100_000,permissions:{command:['view']}};
 const viewAndExport={active:true,expiresAtMs:Date.now()+100_000,permissions:{command:['view','export']}};
 assert.equal(canExportArchivedReport(owner,null,'command'),true);
 assert.equal(canExportArchivedReport(delegated,viewOnly,'command'),false);
 assert.equal(canExportArchivedReport(delegated,viewAndExport,'command'),true);
 assert.equal(canExportArchivedReport(delegated,{...viewAndExport,expiresAtMs:1},'command'),false);
});
test('permission input cannot introduce arbitrary actions or departments',()=>{
 assert.deepEqual(normalisePermissions({creator:['view','view','export']}),{creator:['view','export']});
 assert.throws(()=>normalisePermissions({creator:['manage']}));
 assert.throws(()=>normalisePermissions({creator:['export']}));
 assert.throws(()=>normalisePermissions(JSON.parse('{"__proto__":["view"]}')));
 assert.throws(()=>normalisePermissions({bogus:['view']}));
});
test('periods are inclusive UTC calendar dates with equal-length prior comparison',()=>{
 const result=periodBounds({start:'2026-12-01',end:'2026-12-25'},now);
 assert.equal(result.days,25);
 assert.equal(result.start-result.previousStart,25*DAY);
 assert.equal(result.end,Date.UTC(2026,11,26));
 for(const p of [{start:'2026-02-30',end:'2026-03-01'},{start:'2026-12-26',end:'2026-12-26'},{start:'2026-01-01',end:'2026-12-25'},{start:'2026-12-20',end:'2026-12-19'}])assert.throws(()=>periodBounds(p,now));
});
test('finance metrics preserve settlement, adjustment and unit semantics',()=>{
 const finance=metricsFor('finance');
 const settlements=finance.find(m=>m.id==='settlements')!;
 const reconciled=finance.find(m=>m.id==='settledNet')!;
 const adjustments=finance.find(m=>m.id==='adjustments')!;
 assert.equal(settlements.collection,'financeRevenueSettlements');
 assert.equal(settlements.dateField,'settledAt');
 assert.equal(settlements.dateString,true);
 assert.equal(reconciled.filter?.field,'status');
 assert.equal(reconciled.filter?.value,'reconciled');
 assert.equal(reconciled.sum,'eligibleNetRevenuePence');
 assert.equal(reconciled.unit,'pence');
 assert.equal(adjustments.collection,'financeRevenueAdjustments');
 assert.equal(adjustments.dateField,'createdAt');
 assert.equal(adjustments.sum,'amountPence');
 assert.equal(adjustments.signed,true);
 assert.match(adjustments.description,/recording date/);
});
test('listening metrics never reinterpret raw events as qualified listening',()=>{
 const raw=metricsFor('listener').find(m=>m.id==='telemetry')!;
 const lifetime=metricsFor('content').find(m=>m.id==='liveListens')!;
 assert.equal(raw.collection,'listeningEvents');
 assert.equal(raw.kind,'period');
 assert.equal(raw.dateField,'createdAt');
 assert.equal(raw.sum,undefined);
 assert.match(raw.description,/not qualified listens/);
 assert.equal(lifetime.collection,'releases');
 assert.equal(lifetime.kind,'snapshot');
 assert.equal(lifetime.sum,'listenCount');
 assert.match(lifetime.description,/Lifetime authoritative listenCount/);
 assert.match(lifetime.description,/not a period total/);
});
test('comparison uses zero-denominator unavailable rather than infinity',()=>{
 assert.deepEqual(compare(5,0),{absolute:5,percent:null});
 assert.deepEqual(compare(75,100),{absolute:-25,percent:-25});
});
test('registry contains only allowlisted sources, unique metric IDs and explicit scope',()=>{
 const allowed=new Set(['accounts','releases','subscriptions','securityAlerts','creatorSuggestions','nightjarTesterFeedback','intelligenceAudit','professionalApplications','listeningEvents','releaseReviews','financeRevenueSettlements','creatorPayoutPeriods','authenticationEvents','communityReports','emailCampaigns','nightjarTeamFeedback','adminAssistanceEvents','financePolicies','financeRevenueAdjustments','intelligenceReportArchive','intelligenceWorkItems']);
 assert.equal(Object.keys(departments).length,19);
 for(const key of Object.keys(departments)){
  assert.ok(isDepartment(key));
  if(!isDepartment(key))continue;
  const metrics=metricsFor(key);
  assert.equal(new Set(metrics.map(m=>m.id)).size,metrics.length);
  for(const m of metrics){assert.ok(allowed.has(m.collection));if(m.kind==='period')assert.ok(m.dateField);}
 }
 assert.equal(isDepartment('__proto__'),false);
 const telemetry=metricsFor('listener').find(m=>m.id==='telemetry');
 assert.match(telemetry!.description,/not qualified listens/);
 assert.ok(metricsFor('geography').every(m=>m.collection==='intelligenceWorkItems'));
});
