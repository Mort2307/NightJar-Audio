import { HttpsError } from 'firebase-functions/v2/https';
import { getFirestore, FieldValue, type DocumentData } from 'firebase-admin/firestore';
import { isDepartment, type Department } from './metrics';
import type { Identity } from './access';

/** Internal decision register only. No external publication, payouts, account
 * enforcement, legal certification or experiment exposure occurs here. */
export const workflowTypes = {
  command:'Executive action', creator:'Creator improvement review',listener:'Audience review',content:'Catalogue review',
  subscription:'Subscription review',finance:'Financial reconciliation review',ai:'AI review',briefings:'Creator briefing',
  security:'Security case review',health:'Service incident review',experiments:'Experiment plan',geography:'Geographic evidence review',
  marketing:'Campaign review',experience:'Customer experience review',growth:'Opportunity assessment',administration:'Administrator review',
  compliance:'Compliance action',quality:'Data quality issue',recovery:'Recovery exercise',
} satisfies Record<Department,string>;
const clean = (v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
const fail=(message:string)=>{throw new HttpsError('invalid-argument',message);};
const validId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{8,160}$/.test(v);
export function parseWorkItem(input:Record<string,unknown>){
  if(!isDepartment(input.department))throw new HttpsError('invalid-argument','Choose a department.');
  const title=clean(input.title,120), evidence=clean(input.evidence,2000), nextAction=clean(input.nextAction,1000), dueDate=clean(input.dueDate,10);
  if(title.length<5||evidence.length<12||nextAction.length<10)fail('Provide a title, evidence and proposed next action.');
  if(dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!Number.isFinite(Date.parse(dueDate))||new Date(dueDate+'T00:00:00.000Z').toISOString().slice(0,10)!==dueDate))fail('Choose a valid due date.');
  // IDs in the existing account system and sensitive evidence are not required.
  // This register is owner-only: the UI instructs owners to reference protected
  // evidence by safe internal case references, never paste personal records.
  return {department:input.department,title,evidence,nextAction,dueDate:dueDate||null,kind:workflowTypes[input.department]};
}
export type WorkState='pending'|'approved'|'rejected'|'closed';
export function nextWorkState(state:unknown,action:unknown,sameOwner:boolean):WorkState{
  if(state==='pending'&&action==='approve'&&!sameOwner)return 'approved';
  if(state==='pending'&&action==='reject'&&!sameOwner)return 'rejected';
  if(state==='approved'&&action==='close')return 'closed';
  throw new HttpsError('failed-precondition','Invalid state transition; the other owner must review a pending item.');
}
export async function listWorkItems(department:Department,identity:Identity){
  if(!identity.owner)throw new HttpsError('permission-denied','Owner access required.');
  const snap=await getFirestore().collection('intelligenceWorkItems').where('department','==',department).limit(51).get();
  const rows=snap.docs.map(d=>{const v=d.data();return {id:d.id,title:v.title,kind:v.kind,evidence:v.evidence,nextAction:v.nextAction,dueDate:v.dueDate,state:v.state,createdAt:v.createdAt?.toDate?.()?.toISOString()??null,createdByYou:v.createdBy===identity.uid,reviewNote:v.reviewNote??null,closeNote:v.closeNote??null};});
  rows.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  return {items:rows.slice(0,50),limited:rows.length>50};
}
export async function createWorkItem(input:Record<string,unknown>,identity:Identity){
  if(!identity.owner)throw new HttpsError('permission-denied','Owner access required.');
  if(!validId(input.requestId))fail('Missing request identifier.');
  const data=parseWorkItem(input),db=getFirestore(),ref=db.collection('intelligenceWorkItems').doc(identity.uid+'_'+input.requestId);
  await db.runTransaction(async tx=>{
    const [existing,settings]=await Promise.all([tx.get(ref),tx.get(db.collection('intelligenceSettings').doc('configuration'))]);
    if(settings.data()?.disabled?.[data.department]===true)throw new HttpsError('failed-precondition','The department is disabled.');
    if(existing.exists)throw new HttpsError('already-exists','Review item already exists.');
    tx.create(ref,{...data,state:'pending',departmentState:data.department+':pending',createdBy:identity.uid,createdByEmail:identity.email,createdAt:FieldValue.serverTimestamp()});
    tx.create(db.collection('intelligenceAudit').doc(),{actorUid:identity.uid,action:'workItemCreated',department:data.department,itemId:ref.id,createdAt:FieldValue.serverTimestamp()});
  });
  return {saved:true,id:ref.id};
}
export async function transitionWorkItem(input:Record<string,unknown>,identity:Identity){
  if(!identity.owner)throw new HttpsError('permission-denied','Owner access required.');
  if(!validId(input.itemId)||!isDepartment(input.department))fail('Choose a valid review item.');
  const note=clean(input.note,1000);if(note.length<12)fail('Enter a review or closure note.');
  const db=getFirestore(),ref=db.collection('intelligenceWorkItems').doc(String(input.itemId)),settings=db.collection('intelligenceSettings').doc('configuration');
  await db.runTransaction(async tx=>{
    const [snapshot,config]=await Promise.all([tx.get(ref),tx.get(settings)]),item=snapshot.data();
    if(!item||item.department!==input.department||config.data()?.disabled?.[String(input.department)]===true)throw new HttpsError('not-found','Review item not available.');
    const state=nextWorkState(item.state,input.transition,item.createdBy===identity.uid||item.createdByEmail===identity.email);
    const field:DocumentData=state==='closed'?{closedBy:identity.uid,closeNote:note,closedAt:FieldValue.serverTimestamp()}:{reviewedBy:identity.uid,reviewNote:note,reviewedAt:FieldValue.serverTimestamp()};
    tx.update(ref,{state,departmentState:item.department+':'+state,...field});
    tx.create(db.collection('intelligenceAudit').doc(),{actorUid:identity.uid,action:'workItemTransition',department:item.department,itemId:ref.id,state,createdAt:FieldValue.serverTimestamp()});
  });
  return {saved:true};
}
