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

const service=readFileSync('functions/src/intelligence/service.ts','utf8');
const start=service.indexOf("db.collection('intelligenceReportArchive').where('department','==',input.department)");
assert.notEqual(start,-1,'Intelligence report archive query must remain department-scoped.');
const query=service.slice(start,start+350);
const where=query.indexOf(".where('department','==',input.department)");
const order=query.indexOf(".orderBy('periodEnd','desc')");
const select=query.indexOf(".select('frequency','periodEnd','generatedAt','state')");
const limit=query.indexOf('.limit(101)');
assert.ok(where>=0&&order>where&&select>order&&limit>select,
  'Archive query must sort newest first before selecting bounded metadata (101 rows).');


const metricTests=readFileSync('functions/src/intelligence/intelligence.test.ts','utf8');
assert.match(metricTests,/finance metrics preserve settlement, adjustment and unit semantics/);
assert.match(metricTests,/listening metrics never reinterpret raw events as qualified listening/);
const metrics=readFileSync('functions/src/intelligence/metrics.ts','utf8');
assert.match(metrics,/Raw recorded events; not qualified listens, unique listeners or listening minutes/);
assert.match(metrics,/Lifetime authoritative listenCount on currently released recordings; not a period total/);

console.log('Intelligence archive index and analytics semantics contracts passed.');
