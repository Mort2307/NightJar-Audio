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
export type Dashboard={department:Department;label:string;version:string;generatedAt:string;period:Period & {previousStart:string;previousEnd:string};metrics:Metric[];gap:string;classification:string;coverage:string};
export type Proposal={id:string;kind:'flag'|'grant';department:Department|null;disabled:boolean|null;reason:string;status:string;proposerIsYou:boolean;createdAt:string|null;target:string|null;permissions:Partial<Record<Department,string[]>>|null;expiresAtMs:number|null};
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
  review:(proposalId:string,decision:'approve'|'reject',reason:string)=>call<{saved:boolean}>({action:'review',proposalId,decision,reason}),
};
