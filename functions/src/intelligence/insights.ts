/** Deterministic evidence-first analysis. This module makes no model calls,
 * predictions of financial outcomes, causal or significance claims. */
export type EvidenceMetric={id:string;label:string;state:string;kind:string;unit:string;current:number|null;previous:number|null;absolute?:number;percent?:number|null;series:{date:string;value:number}[]};
export type Insight={metricId:string;type:'change'|'anomaly'|'coverage';headline:string;detail:string};
function display(value:number,unit:string){return unit==='pence'?'£'+(value/100).toFixed(2):String(value);}
export function analyseMetrics(metrics:readonly EvidenceMetric[]):Insight[]{
 const results:Insight[]=[];
 for(const m of metrics){
  if(m.state!=='available'||m.current===null){results.push({metricId:m.id,type:'coverage',headline:m.label+' unavailable',detail:'A data source failed or exceeded its supported read limit. Do not interpret this as zero.'});continue;}
  if(m.kind==='period'&&m.previous!==null&&Number.isFinite(m.current)&&Number.isFinite(m.previous)){
   const difference=m.current-m.previous;
   const relative=m.previous===0?'Relative change is undefined from a zero baseline.':m.percent===null?'Relative change is not reported for this baseline.':((difference/m.previous)*100).toFixed(1)+'% relative change.';
   results.push({metricId:m.id,type:'change',headline:m.label+(difference>0?' increased':difference<0?' decreased':' was unchanged'),detail:'Current '+display(m.current,m.unit)+'; previous '+display(m.previous,m.unit)+'. Absolute change '+display(difference,m.unit)+'. '+relative+' This is descriptive, not causal.'});
  }
  // Robust median absolute deviation. Require at least 14 days of baseline
  // and nonzero deviation; constant or sparse histories are not scored.
  const vals=m.series.map(s=>s.value);
  if(vals.length>=15&&vals.every(Number.isFinite)){
   const baseline=vals.slice(0,-1),median=(a:number[])=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2;};
   const mid=median(baseline),mad=median(baseline.map(x=>Math.abs(x-mid))),latest=vals[vals.length-1];
   if(mad>0&&Math.abs(0.6745*(latest-mid)/mad)>3.5)results.push({metricId:m.id,type:'anomaly',headline:m.label+' unusual latest day',detail:'The latest complete UTC day differs substantially from its prior daily median. Review source coverage and events. This is a screening heuristic, not statistical significance.'});
  }
 }
 return results;
}
