import {test} from 'node:test';
import assert from 'node:assert/strict';
import {complete,ratio,retention,compareArms,reconcile,linearForecast,type Coverage,type DataPoint} from './advanced-analysis';
const c:Coverage={expected:1,observed:1,invalid:0};
const bad:Coverage={expected:2,observed:1,invalid:0};
test('coverage distinguishes missing observations from zero',()=>{
 assert.equal(complete(bad),false);
 assert.equal(ratio(0,10,bad).state,'unavailable');
 assert.equal(ratio(0,0,c).state,'unavailable');
 assert.deepEqual(ratio(0,10,c),{state:'available',value:0});
 assert.equal(ratio(11,10,c).state,'unavailable');
});
test('retention counts unique eligible cohort members only',()=>{
 assert.deepEqual(retention({eligible:20,retained:5,coverage:c}),{state:'available',value:{eligible:20,retained:5,rate:.25}});
 assert.equal(retention({eligible:20,retained:21,coverage:c}).state,'unavailable');
});
test('experiment screens exposed arms without treating small samples as significance',()=>{
 const arm=(assigned:number,exposed:number,converted:number)=>({assigned,exposed,converted,coverage:c});
 const result=compareArms(arm(120,100,20),arm(130,100,30));
 assert.equal(result.state,'available');
 if(result.state==='available'){assert.ok(Math.abs(result.value.absoluteLift-.1)<1e-10);assert.ok(result.value.z!==null);assert.equal(result.value.screeningOnly,true);}
 const sparse=compareArms(arm(2,2,1),arm(2,2,2));
 assert.equal(sparse.state,'available');if(sparse.state==='available')assert.equal(sparse.value.z,null);
 assert.equal(compareArms(arm(5,6,1),arm(5,5,1)).state,'unavailable');
});
test('ledger keeps pending separate and rejects duplicate and orphan adjustments',()=>{
 const rows=[{settlementId:'a',netPence:100,status:'reconciled' as const},{settlementId:'b',netPence:50,status:'pending' as const}];
 const adj=[{id:'x',settlementId:'a',amountPence:-20}];
 assert.deepEqual(reconcile(rows,adj,c),{state:'available',value:{settledNetPence:100,adjustmentPence:-20,adjustedNetPence:80,pendingCount:1}});
 assert.equal(reconcile(rows,[...adj,...adj],c).state,'unavailable');
 assert.equal(reconcile(rows,[{id:'y',settlementId:'z',amountPence:10}],c).state,'unavailable');
 assert.equal(reconcile(rows,adj,bad).state,'unavailable');
 assert.equal(reconcile([{settlementId:'a',netPence:Number.MAX_SAFE_INTEGER,status:'reconciled'},{settlementId:'b',netPence:1,status:'reconciled'}],[],c).state,'unavailable');
});
test('forecast requires contiguous complete days and bounds horizon',()=>{
 const points:DataPoint[]=Array.from({length:14},(_,i)=>({date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),value:i,coverage:c}));
 const result=linearForecast(points,2);assert.equal(result.state,'available');
 if(result.state==='available'){assert.ok(Math.abs(result.value.projected-15)<1e-10);assert.equal(result.value.slope,1);}
 assert.equal(linearForecast(points.map((p,i)=>i===4?{...p,value:null}:p),2).state,'unavailable');
 assert.equal(linearForecast(points.slice(0,13),2).state,'unavailable');
 assert.equal(linearForecast(points,31).state,'unavailable');
 assert.equal(linearForecast([...points.slice(0,13),{...points[13],date:points[12].date}],2).state,'unavailable');
});
