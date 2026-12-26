import { DAY, isDepartment, type Department } from './metrics';
import { HttpsError } from 'firebase-functions/v2/https';
export const frequencies=['daily','weekly','monthly','quarterly','annual'] as const;
export type Frequency=typeof frequencies[number];
export function isFrequency(value:unknown):value is Frequency{return frequencies.includes(value as Frequency);}
const date=(ms:number)=>new Date(ms).toISOString().slice(0,10);
const utc=(year:number,month:number,day:number)=>Date.UTC(year,month,day);
export function reportPeriod(frequency:Frequency,now=Date.now()){
 const d=new Date(now),today=utc(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
 let start:number,end:number,next:number;
 if(frequency==='daily'){end=today;start=end-DAY;next=end+DAY;}
 else if(frequency==='weekly'){const monday=(d.getUTCDay()+6)%7;end=today-monday*DAY;start=end-7*DAY;next=end+7*DAY;}
 else if(frequency==='monthly'){end=utc(d.getUTCFullYear(),d.getUTCMonth(),1);start=utc(d.getUTCFullYear(),d.getUTCMonth()-1,1);next=utc(d.getUTCFullYear(),d.getUTCMonth()+1,1);}
 else if(frequency==='quarterly'){const month=Math.floor(d.getUTCMonth()/3)*3;end=utc(d.getUTCFullYear(),month,1);start=utc(d.getUTCFullYear(),month-3,1);next=utc(d.getUTCFullYear(),month+3,1);}
 else {end=utc(d.getUTCFullYear(),0,1);start=utc(d.getUTCFullYear()-1,0,1);next=utc(d.getUTCFullYear()+1,0,1);}
 return {start:date(start),end:date(end-DAY),next,days:(end-start)/DAY};
}
export function parseSchedule(input:Record<string,unknown>):{department:Department;frequency:Frequency;enabled:boolean}{
 if(!isDepartment(input.department)||!isFrequency(input.frequency)||typeof input.enabled!=='boolean')throw new HttpsError('invalid-argument','Choose a department, cadence and enabled state.');
 return {department:input.department,frequency:input.frequency,enabled:input.enabled};
}
export function scheduleId(department:Department,frequency:Frequency){return department+'_'+frequency;}
export function archiveId(department:Department,frequency:Frequency,end:string){return scheduleId(department,frequency)+'_'+end;}

export type ReportCoverageState='no_source'|'partial'|'available';
/** A successful query does not make a report complete when the department
 * still has documented source, history or methodology gaps. */
export function reportCoverageState(metricStates:readonly string[],knownGap:string):ReportCoverageState{
 if(metricStates.length===0)return 'no_source';
 return metricStates.some(state=>state!=='available')||knownGap.trim().length>0?'partial':'available';
}
