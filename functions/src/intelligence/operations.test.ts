import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyseMetrics,type EvidenceMetric} from './insights';
import {reportPeriod,parseSchedule,archiveId,reportCoverageState} from './report-schedule';
import {parseWorkItem,nextWorkState,workflowTypes} from './workflow';
import {departments} from './metrics';
test('review register covers every agreed department and shared service',()=>{
 assert.deepEqual(Object.keys(workflowTypes).sort(),Object.keys(departments).sort());
 const item=parseWorkItem({department:'briefings',title:'Creator briefing review',evidence:'Evidence: aggregate review only',nextAction:'Check release count',dueDate:'2027-01-01'});
 assert.equal(item.kind,'Creator briefing');
 assert.throws(()=>parseWorkItem({department:'__proto__',title:'Invalid department',evidence:'Evidence: aggregate review only',nextAction:'Check release count'}));
 assert.throws(()=>parseWorkItem({department:'quality',title:'Valid title',evidence:'Evidence: aggregate review only',nextAction:'Check release count',dueDate:'2027-02-30'}));
});
test('single-owner decisions allow self-approval while rejecting invalid transitions',()=>{
 assert.equal(nextWorkState('pending','approve',true),'approved');
 assert.equal(nextWorkState('pending','reject',true),'rejected');
 assert.throws(()=>nextWorkState('pending','close',false));
 assert.throws(()=>nextWorkState('rejected','close',false));
 assert.equal(nextWorkState('pending','approve',false),'approved');
 assert.equal(nextWorkState('pending','reject',false),'rejected');
 assert.equal(nextWorkState('approved','close',true),'closed');
});
test('complete UTC calendar reporting periods including leap year',()=>{
 const now=Date.UTC(2024,3,2,9);
 const daily=reportPeriod('daily',now),weekly=reportPeriod('weekly',now),monthly=reportPeriod('monthly',now),quarterly=reportPeriod('quarterly',now),annual=reportPeriod('annual',Date.UTC(2025,0,1));
 assert.deepEqual([daily.start,daily.end],['2024-04-01','2024-04-01']);
 assert.deepEqual([weekly.start,weekly.end],['2024-03-25','2024-03-31']);
 assert.deepEqual([monthly.start,monthly.end],['2024-03-01','2024-03-31']);
 assert.deepEqual([quarterly.start,quarterly.end,quarterly.days],['2024-01-01','2024-03-31',91]);
 assert.deepEqual([annual.start,annual.end,annual.days],['2024-01-01','2024-12-31',366]);
 assert.equal(reportPeriod('monthly',Date.UTC(2024,2,1)).days,29);
 assert.ok(daily.next>now);
});
test('report coverage reflects known gaps as well as unavailable metric queries',()=>{
 assert.equal(reportCoverageState([],''),'no_source');
 assert.equal(reportCoverageState(['available'],'historical coverage not verified'),'partial');
 assert.equal(reportCoverageState(['unavailable'],' '),'partial');
 assert.equal(reportCoverageState(['available','available'],' '),'available');
});
test('schedule is confined to approved department and fixed frequency',()=>{
 assert.deepEqual(parseSchedule({department:'finance',frequency:'monthly',enabled:true}),{department:'finance',frequency:'monthly',enabled:true});
 assert.throws(()=>parseSchedule({department:'finance',frequency:'every minute',enabled:true}));
 assert.throws(()=>parseSchedule({department:'unknown',frequency:'monthly',enabled:true}));
 assert.equal(archiveId('finance','monthly','2026-11-30'),'finance_monthly_2026-11-30');
});
const metric=(partial:Partial<EvidenceMetric>={}):EvidenceMetric=>({id:'count',label:'Recorded count',kind:'period',state:'available',current:20,previous:10,unit:'count',series:[],...partial});
test('insights never infer a zero from unavailable data or a percentage from zero',()=>{
 const unavailable=analyseMetrics([metric({state:'unavailable',current:null,previous:null})]);
 assert.equal(unavailable[0].type,'coverage');
 assert.match(unavailable[0].detail,/not interpret this as zero/);
 assert.match(analyseMetrics([metric({previous:0})])[0].detail,/undefined from a zero baseline/);
 assert.match(analyseMetrics([metric()])[0].detail,/descriptive, not causal/);
 assert.equal(analyseMetrics([metric({kind:'snapshot'})]).length,0);
});
test('anomaly screening requires sufficient nonconstant observations',()=>{
 const series=(values:number[])=>values.map((value,i)=>({date:String(i),value}));
 const stable=metric({series:series(Array(20).fill(10))});
 assert.ok(!analyseMetrics([stable]).some(i=>i.type==='anomaly'));
 assert.ok(!analyseMetrics([metric({series:series([1,2,3,400])})]).some(i=>i.type==='anomaly'));
 assert.ok(analyseMetrics([metric({series:series([...Array.from({length:14},(_,i)=>10+i%3),100])})]).some(i=>i.type==='anomaly'));
});
