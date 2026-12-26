import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const indexes=JSON.parse(readFileSync('firestore.indexes.json','utf8'));
const matches=indexes.indexes.filter(index=>
  index.collectionGroup==='intelligenceReportArchive'&&
  index.queryScope==='COLLECTION'&&
  JSON.stringify(index.fields)===JSON.stringify([
    {fieldPath:'department',order:'ASCENDING'},
    {fieldPath:'periodEnd',order:'DESCENDING'},
  ])
);
assert.equal(matches.length,1,'Newest-first Intelligence archive query must have exactly one matching composite index.');

const workIndexes=indexes.indexes.filter(index=>
  index.collectionGroup==='intelligenceWorkItems'&&
  index.queryScope==='COLLECTION'&&
  JSON.stringify(index.fields)===JSON.stringify([
    {fieldPath:'department',order:'ASCENDING'},
    {fieldPath:'createdAt',order:'DESCENDING'},
  ])
);
assert.equal(workIndexes.length,1,'Newest-first Intelligence review register must have exactly one matching composite index.');

const service=readFileSync('functions/src/intelligence/service.ts','utf8');
const start=service.indexOf("db.collection('intelligenceReportArchive').where('department','==',input.department)");
assert.notEqual(start,-1,'Intelligence report archive query must remain department-scoped.');
const query=service.slice(start,start+350);
const where=query.indexOf(".where('department','==',input.department)");
const order=query.indexOf(".orderBy('periodEnd','desc')");
const select=query.indexOf(".select('frequency','periodEnd','generatedAt','state','coverageState')");
const limit=query.indexOf('.limit(101)');
assert.ok(where>=0&&order>where&&select>order&&limit>select,
  'Archive query must sort newest first before selecting bounded metadata (101 rows).');

const reportSchedule=readFileSync('functions/src/intelligence/report-schedule.ts','utf8');
assert.match(reportSchedule,/knownGap\.trim\(\)\.length>0\?'partial':'available'/);
const intelligenceService=readFileSync('functions/src/intelligence/service.ts','utf8');
assert.match(intelligenceService,/reportCoverageState\(report\.metrics\.map\(m=>m\.state\),report\.gap\)/);
const workflowSource=readFileSync('functions/src/intelligence/workflow.ts','utf8');
const workStart=workflowSource.indexOf("getFirestore().collection('intelligenceWorkItems').where('department','==',department)");
assert.notEqual(workStart,-1,'Intelligence review register query must remain department-scoped.');
const workQuery=workflowSource.slice(workStart,workStart+220);
const workWhere=workQuery.indexOf(".where('department','==',department)");
const workOrder=workQuery.indexOf(".orderBy('createdAt','desc')");
const workLimit=workQuery.indexOf('.limit(51)');
assert.ok(workWhere>=0&&workOrder>workWhere&&workLimit>workOrder,
  'Review register query must order newest-first before applying its bounded read.');

const accessSource=readFileSync('functions/src/intelligence/access.ts','utf8');
assert.match(accessSource,/sign_in_second_factor !== 'totp'/);
const metricTests=readFileSync('functions/src/intelligence/intelligence.test.ts','utf8');
assert.match(metricTests,/finance metrics preserve settlement, adjustment and unit semantics/);
assert.match(metricTests,/listening metrics never reinterpret raw events as qualified listening/);
const metrics=readFileSync('functions/src/intelligence/metrics.ts','utf8');
assert.match(metrics,/Raw recorded events; not qualified listens, unique listeners or listening minutes/);
assert.match(metrics,/Lifetime authoritative listenCount on currently released recordings; not a period total/);

const workspace=readFileSync('src/components/NightjarIntelligenceWorkspace.tsx','utf8');
assert.match(workspace,/Source collection:/);
assert.match(workspace,/Query unavailable/);
assert.match(workspace,/Query completed/);
assert.match(workspace,/authenticator \(TOTP\)/);
assert.match(workspace,/Math\.abs\(p\.value\)\/max/);
assert.match(workspace,/className=\{p\.value<0\?'is-negative'/);
const workspaceCss=readFileSync('src/components/NightjarIntelligenceWorkspace.css','utf8');
assert.match(workspaceCss,/nj-intel-chart div\.is-negative/);
assert.match(workspace,/dashboard\.coverage/);
const serviceCoverage=readFileSync('functions/src/intelligence/service.ts','utf8');
assert.match(serviceCoverage,/historical coverage and retention have not been verified against live Firebase/);
const handover=readFileSync('docs/NIGHTJAR_INTELLIGENCE_FIREBASE_HANDOVER.md','utf8');
assert.match(handover,/Read-only connection and baseline/);
assert.match(handover,/Auth and authorization acceptance/);
assert.match(handover,/Acceptance sign-off/);

const backendWorkflow=readFileSync('.github/workflows/firebase-backend-deploy.yml','utf8');
assert.match(backendWorkflow,/Wait for Intelligence composite indexes to become READY/);
assert.match(backendWorkflow,/intelligenceWorkItems/);
assert.match(backendWorkflow,/\.state == "READY"/);
const hostingWorkflow=readFileSync('.github/workflows/firebase-hosting-merge.yml','utf8');
const indexDeploy=hostingWorkflow.indexOf("dispatch_and_verify 'firestore:indexes'");
const functionDeploy=hostingWorkflow.indexOf("dispatch_and_verify 'functions:selected' 'nightjarIntelligence,scheduledNightjarIntelligenceReports'");
assert.ok(indexDeploy>=0&&functionDeploy>indexDeploy,
  'Hosting workflow must wait for index deployment before Intelligence Functions.');

const emulator=readFileSync('scripts/intelligence-emulator.mjs','utf8');
assert.match(emulator,/demo-nightjar-credit-ci/);
assert.match(emulator,/runIntelligenceReports/);
assert.match(emulator,/Two-owner report schedule approval/);
assert.match(emulator,/non-TOTP second factor/);
assert.match(emulator,/passkey\/WebAuthn second-factor claim/);
assert.match(emulator,/Disabled owner account/);
assert.match(emulator,/Suspended owner account/);
assert.match(emulator,/Unverified operational account/);
assert.match(emulator,/Revoked owner sign-in token/);
assert.match(emulator,/Per-user Intelligence rate limit/);
const preflight=readFileSync('.github/workflows/nightjar-pr-preflight.yml','utf8');
assert.match(preflight,/node scripts\/intelligence-emulator\.mjs/);

const archiveType=readFileSync('src/platform/firebase-intelligence.ts','utf8');
assert.match(archiveType,/coverageState\?:'available'\|'partial'\|'no_source'/);
const operationsUi=readFileSync('src/components/NightjarIntelligenceOperations.tsx','utf8');
assert.match(operationsUi,/Coverage: \{r\.coverageState\?\?'unknown'\}/);

console.log('Intelligence archive/work-index, report coverage display, analytics semantics, source transparency, emulator acceptance, release sequencing and handover contracts passed.');
