import { getFunctions, httpsCallable } from 'firebase/functions';
import { firebaseApp } from './firebase-auth';

export const departments = {
  command: 'Command Centre', creator: 'Creator Intelligence', listener: 'Listener Intelligence',
  content: 'Content Intelligence', subscription: 'Subscription Intelligence', finance: 'Financial Intelligence',
  ai: 'AI Intelligence', briefings: 'Creator Briefings', security: 'Security & Accounts', health: 'Platform Health',
  experiments: 'Experiments', geography: 'Geographic Intelligence', marketing: 'Marketing & Acquisition',
  experience: 'Customer Experience', growth: 'Business Growth & Opportunities',
  administration: 'Administration & Oversight', compliance: 'Compliance & Governance',
  quality: 'Data Quality', recovery: 'Business Continuity & Recovery',
} as const;
export type Department = keyof typeof departments;
export type Period = {start:string;end:string};
export type Access={owner:boolean;available:Department[];exportable:Department[];version:string};
export type Metric={id:string;label:string;description:string;kind:'snapshot'|'period';unit:'count'|'pence';source:string;state:'available'|'unavailable';current:number|null;previous:number|null;absolute?:number;percent?:number|null;series:{date:string;value:number}[];reason?:string};
export type Insight={metricId:string;type:'change'|'anomaly'|'coverage';headline:string;detail:string};
export type Frequency='daily'|'weekly'|'monthly'|'quarterly'|'annual';
export type WorkItem={id:string;title:string;kind:string;evidence:string;nextAction:string;dueDate:string|null;state:string;createdAt:string|null;createdByYou:boolean;reviewNote:string|null;closeNote:string|null};
export type Archive={reports:{id:string;frequency:Frequency;periodEnd:string;generatedAt:string;state:string;coverageState:'available'|'partial'|'no_source'|null}[];limited:boolean;schedules:{id:string;frequency:Frequency;enabled:boolean;nextRunAtMs:number|null;lastRunAtMs:number|null;lastError:string|null}[]};
export type Dashboard={department:Department;label:string;version:string;generatedAt:string;period:Period & {previousStart:string;previousEnd:string};metrics:Metric[];insights:Insight[];gap:string;classification:string;coverage:string};
export type Proposal={id:string;kind:'flag'|'grant'|'schedule'|'emergency';department:Department|null;disabled:boolean|null;reason:string;status:string;proposerIsYou:boolean;createdAt:string|null;target:string|null;permissions:Partial<Record<Department,string[]>>|null;expiresAtMs:number|null;frequency:Frequency|null;enabled:boolean|null;reviewDueAtMs:number|null};
export type OwnerStatus={disabled:Department[];revision:number;proposals:Proposal[]};
const callable = httpsCallable<Record<string,unknown>,unknown>(getFunctions(firebaseApp,'europe-west2'),'nightjarIntelligence');
async function call<T>(data:Record<string,unknown>):Promise<T>{return (await callable(data)).data as T;}
export const intelligence={
  access:()=>call<Access>({action:'access'}),
  dashboard:(department:Department,period:Period)=>call<Dashboard>({action:'dashboard',department,period}),
  export:(department:Department,period:Period)=>call<Dashboard>({action:'export',department,period}),
  ownerStatus:()=>call<OwnerStatus>({action:'ownerStatus'}),
  proposeFlag:(department:Department,disabled:boolean,reason:string,requestId:string)=>call<{saved:boolean}>({action:'proposeFlag',department,disabled,reason,requestId}),
  proposeGrant:(email:string,permissions:Partial<Record<Department,string[]>>,expiresAtMs:number,reason:string,requestId:string)=>call<{saved:boolean}>({action:'proposeGrant',email,permissions,expiresAtMs,reason,requestId}),
  workItems:(department:Department)=>call<{kind:string;items:WorkItem[];limited:boolean}>({action:'workItems',department}),
  createWorkItem:(department:Department,title:string,evidence:string,nextAction:string,dueDate:string,requestId:string)=>call<{saved:boolean}>({action:'createWorkItem',department,title,evidence,nextAction,dueDate,requestId}),
  transitionWorkItem:(department:Department,itemId:string,transition:'approve'|'reject'|'close',note:string)=>call<{saved:boolean}>({action:'transitionWorkItem',department,itemId,transition,note}),
  reportArchive:(department:Department)=>call<Archive>({action:'reportArchive',department}),
  archivedReport:(department:Department,reportId:string)=>call<Dashboard>({action:'archivedReport',department,reportId}),
  proposeSchedule:(department:Department,frequency:Frequency,enabled:boolean,reason:string,requestId:string)=>call<{saved:boolean}>({action:'proposeSchedule',department,frequency,enabled,reason,requestId}),
  emergencyDisable:(department:Department,reason:string,requestId:string)=>call<{saved:boolean}>({action:'emergencyDisable',department,reason,requestId}),
  emergencyReview:(proposalId:string,decision:'confirm'|'restore',reason:string)=>call<{saved:boolean}>({action:'emergencyReview',proposalId,decision,reason}),
  review:(proposalId:string,decision:'approve'|'reject',reason:string)=>call<{saved:boolean}>({action:'review',proposalId,decision,reason}),
};
