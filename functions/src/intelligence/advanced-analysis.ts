/**
 * Pure Intelligence calculations. Inputs must be validated, privacy-safe
 * aggregates; this module does not query Firestore or trigger side effects.
 * Missing source coverage is deliberately distinct from an observed zero.
 */
export type Result<T> = {state:'available';value:T}|{state:'unavailable';reason:string};
export type Coverage = {expected:number;observed:number;invalid:number};
const missing = <T>(reason:string):Result<T>=>({state:'unavailable',reason});
const available = <T>(value:T):Result<T>=>({state:'available',value});
const count = (n:number)=>Number.isSafeInteger(n)&&n>=0;
const money = (n:number)=>Number.isSafeInteger(n);
const add = (a:number,b:number)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('Unsafe integer total');return n;};
export function complete(c:Coverage):boolean{
 return count(c.expected)&&count(c.observed)&&count(c.invalid)&&c.expected===c.observed&&c.invalid===0;
}
export function ratio(numerator:number,denominator:number,coverage:Coverage):Result<number>{
 if(!complete(coverage))return missing('Incomplete or invalid source coverage.');
 if(!count(numerator)||!count(denominator)||numerator>denominator)return missing('Invalid numerator or denominator.');
 if(denominator===0)return missing('No eligible observations.');
 return available(numerator/denominator);
}
export type Cohort={eligible:number;retained:number;coverage:Coverage};
/** Cohort members are counted once; retained is the subset active in the
 * explicitly defined follow-up window. No causal claim is implied. */
export function retention(c:Cohort):Result<{eligible:number;retained:number;rate:number}>{
 const r=ratio(c.retained,c.eligible,c.coverage);
 return r.state==='available'?available({eligible:c.eligible,retained:c.retained,rate:r.value}):r;
}
export type Arm={assigned:number;exposed:number;converted:number;coverage:Coverage};
export type ExperimentResult={controlRate:number;treatmentRate:number;absoluteLift:number;relativeLift:number|null;z:number|null;screeningOnly:true};
/** Two-sided pooled normal approximation, only when expected successes and
 * failures are >=10 in both exposed arms. Not a sequential-testing or
 * randomisation-integrity validator. Assignment and exposure must be deduped
 * upstream. */
export function compareArms(control:Arm,treatment:Arm):Result<ExperimentResult>{
 for(const a of [control,treatment]){
  if(!complete(a.coverage)||![a.assigned,a.exposed,a.converted].every(count)||
     a.exposed>a.assigned||a.converted>a.exposed||a.assigned===0||a.exposed===0)
   return missing('Incomplete or inconsistent assignment, exposure or conversion coverage.');
 }
 const a=control.converted/control.exposed,b=treatment.converted/treatment.exposed;
 const pooled=(control.converted+treatment.converted)/(control.exposed+treatment.exposed);
 const se=Math.sqrt(pooled*(1-pooled)*(1/control.exposed+1/treatment.exposed));
 const valid=[control,treatment].every(x=>x.exposed*pooled>=10&&x.exposed*(1-pooled)>=10);
 return available({controlRate:a,treatmentRate:b,absoluteLift:b-a,relativeLift:a===0?null:(b-a)/a,z:valid&&se>0?(b-a)/se:null,screeningOnly:true});
}
export type LedgerRow={settlementId:string;netPence:number;status:'reconciled'|'pending'};
export type Adjustment={id:string;settlementId:string;amountPence:number};
export type LedgerResult={settledNetPence:number;adjustmentPence:number;adjustedNetPence:number;pendingCount:number};
/** Read-only reconciliation summary, never a payout or cash-balance figure.
 * Duplicate settlement/adjustment identifiers and orphan adjustments fail closed. */
export function reconcile(rows:readonly LedgerRow[],adjustments:readonly Adjustment[],coverage:Coverage):Result<LedgerResult>{
 if(!complete(coverage))return missing('Incomplete ledger coverage.');
 const ids=new Set<string>(),adjIds=new Set<string>();let settled=0,adjusted=0,pending=0;
 try{
  for(const r of rows){
   if(!r.settlementId||ids.has(r.settlementId)||!money(r.netPence)||!['reconciled','pending'].includes(r.status))return missing('Invalid or duplicate settlement.');
   ids.add(r.settlementId);if(r.status==='reconciled')settled=add(settled,r.netPence);else pending++;
  }
  for(const a of adjustments){
   if(!a.id||adjIds.has(a.id)||!ids.has(a.settlementId)||!money(a.amountPence))return missing('Invalid, duplicate or orphan adjustment.');
   adjIds.add(a.id);adjusted=add(adjusted,a.amountPence);
  }
  return available({settledNetPence:settled,adjustmentPence:adjusted,adjustedNetPence:add(settled,adjusted),pendingCount:pending});
 }catch{return missing('Ledger exceeds safe integer precision.');}
}
export type DataPoint={date:string;value:number|null;coverage:Coverage};
/** Calendar points are validated, unique, ordered and contiguous. A missing
 * observation never becomes zero; incomplete coverage disables the forecast. */
export function linearForecast(points:readonly DataPoint[],horizon:number):Result<{slope:number;projected:number;horizon:number;method:'ols-linear-screening'}>{
 if(!count(horizon)||horizon<1||horizon>30||points.length<14||points.length>90)return missing('Forecast requires 14–90 observations and a 1–30 day horizon.');
 let previous=0;
 for(let i=0;i<points.length;i++){
  const p=points[i],t=Date.parse(p.date+'T00:00:00.000Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(p.date)||!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==p.date||(i>0&&t-previous!==86400000)||!complete(p.coverage)||p.value===null||!Number.isFinite(p.value))return missing('Forecast history is incomplete or non-contiguous.');
  previous=t;
 }
 const values=points.map(p=>p.value as number),n=values.length,mean=values.reduce((a,b)=>a+b,0)/n,mid=(n-1)/2;
 const slope=values.reduce((s,v,i)=>s+(i-mid)*(v-mean),0)/values.reduce((s,_,i)=>s+(i-mid)**2,0);
 const projected=mean+slope*(n-1-mid+horizon);
 if(!Number.isFinite(projected)||!Number.isFinite(slope))return missing('Forecast exceeds numeric limits.');
 return available({slope,projected,horizon,method:'ols-linear-screening'});
}
