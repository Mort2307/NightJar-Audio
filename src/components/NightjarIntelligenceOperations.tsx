import { useState } from 'react';
import { intelligence,type Department,type Frequency,type WorkItem,type Archive } from '../platform/firebase-intelligence';
import { downloadReport,type ReportFormat } from '../platform/intelligence-report-files';
const frequencies:Frequency[]=['daily','weekly','monthly','quarterly','annual'];
const formats:ReportFormat[]=['csv','json','pdf','xlsx'];
const errorText=(e:unknown)=>e instanceof Error?e.message:'Intelligence request failed.';
export function DepartmentOperations({department}:{department:Department}){
 const [tab,setTab]=useState<'work'|'reports'|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [work,setWork]=useState<{kind:string;items:WorkItem[];limited:boolean}|null>(null),[archive,setArchive]=useState<Archive|null>(null);
 const [title,setTitle]=useState(''),[evidence,setEvidence]=useState(''),[nextAction,setNextAction]=useState(''),[due,setDue]=useState('');
 const [transition,setTransition]=useState<{id:string;action:'approve'|'reject'|'close'}|null>(null),[note,setNote]=useState('');
 const [frequency,setFrequency]=useState<Frequency>('monthly'),[enabled,setEnabled]=useState(true),[reason,setReason]=useState('');
 const [workState,setWorkState]=useState('all'),[archiveFrequency,setArchiveFrequency]=useState<Frequency|'all'>('all');
 const execute=async(operation:()=>Promise<void>)=>{setBusy(true);setError('');setMessage('');try{await operation();}catch(e){setError(errorText(e));}finally{setBusy(false);}};
 const loadWork=async()=>setWork(await intelligence.workItems(department));
 const loadReports=async()=>setArchive(await intelligence.reportArchive(department));
 const select=(next:'work'|'reports')=>{setTab(next);void execute(next==='work'?loadWork:loadReports);};
 const visibleWork=work?.items.filter(item=>workState==='all'||item.state===workState)??[];
 const visibleReports=archive?.reports.filter(report=>archiveFrequency==='all'||report.frequency===archiveFrequency)??[];
 return <section className="nj-intel-owner" aria-label="Department review and reports">
   <h4>Department operations</h4>
   <div className="nj-intel-actions"><button className="secondary-button" aria-pressed={tab==='work'} disabled={busy} onClick={()=>select('work')}>Review register</button><button className="secondary-button" aria-pressed={tab==='reports'} disabled={busy} onClick={()=>select('reports')}>Scheduled reports and archive</button></div>
   {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}{busy&&<p role="status">Processing…</p>}
   {tab==='work'&&work&&<>
    <h4>{work.kind} register</h4>
    <p>Internal owner review only. Do not paste private messages, personal data, credentials or protected media. Reference evidence by a non-sensitive internal case reference. Approval does not publish, pay, suspend, launch an experiment or certify compliance.</p>
    <form className="nj-intel-form" onSubmit={e=>{e.preventDefault();void execute(async()=>{await intelligence.createWorkItem(department,title,evidence,nextAction,due,crypto.randomUUID());setTitle('');setEvidence('');setNextAction('');setDue('');await loadWork();setMessage('Saved for independent owner review.');});}}>
      <label>Title<input value={title} maxLength={120} required minLength={5} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Evidence and limitations<textarea value={evidence} maxLength={2000} minLength={12} required onChange={e=>setEvidence(e.target.value)}/></label>
      <label>Proposed next action<textarea value={nextAction} maxLength={1000} minLength={10} required onChange={e=>setNextAction(e.target.value)}/></label>
      <label>Due date (optional)<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label>
      <button className="primary-button" disabled={busy}>Submit for review</button>
    </form>
    {work.limited&&<p>Showing a bounded subset of records. This is not a complete historical register.</p>}
    <label>Filter review status<select value={workState} onChange={e=>setWorkState(e.target.value)}><option value="all">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="closed">Closed</option></select></label>
    {!work.items.length&&<p>No review records yet.</p>}{work.items.length>0&&!visibleWork.length&&<p>No records match this status.</p>}
    {visibleWork.map(item=><article key={item.id} className="nj-intel-proposal"><strong>{item.title}</strong><p>{item.state} · {item.createdByYou?'Created by you':'Created by the other owner'}{item.dueDate?' · Due '+item.dueDate:''}</p><p>{item.evidence}</p><p>Next action: {item.nextAction}</p>{item.reviewNote&&<p>Review: {item.reviewNote}</p>}{item.closeNote&&<p>Closure: {item.closeNote}</p>}
      <div className="nj-intel-actions">{item.state==='pending'&&!item.createdByYou&&(['approve','reject'] as const).map(action=><button key={action} className="secondary-button" disabled={busy} onClick={()=>{setTransition({id:item.id,action});setNote('');}}>{action==='approve'?'Review for approval':'Review for rejection'}</button>)}{item.state==='approved'&&<button className="secondary-button" disabled={busy} onClick={()=>{setTransition({id:item.id,action:'close'});setNote('');}}>Record closure</button>}</div>
      {transition?.id===item.id&&<form className="nj-intel-form" onSubmit={e=>{e.preventDefault();void execute(async()=>{await intelligence.transitionWorkItem(department,item.id,transition.action,note);setTransition(null);setNote('');await loadWork();setMessage('Review decision recorded.');});}}>
       <label>Reason and evidence<textarea value={note} minLength={12} maxLength={1000} required onChange={e=>setNote(e.target.value)}/></label><div className="nj-intel-actions"><button type="button" className="secondary-button" onClick={()=>setTransition(null)}>Cancel</button><button className="primary-button" disabled={busy}>Confirm {transition.action}</button></div>
      </form>}
    </article>)}
   </>}
   {tab==='reports'&&archive&&<>
     <p>Reports are generated into the private internal archive after both owners approve a schedule. No email or external delivery is enabled. Quarterly and annual source reads remain bounded; incomplete sources are marked unavailable.</p>
     <form className="nj-intel-form" onSubmit={e=>{e.preventDefault();void execute(async()=>{await intelligence.proposeSchedule(department,frequency,enabled,reason,crypto.randomUUID());setReason('');setMessage('Schedule proposal saved. The other owner must approve it in the Owner Control Centre.');});}}>
      <label>Frequency<select value={frequency} onChange={e=>setFrequency(e.target.value as Frequency)}>{frequencies.map(f=><option key={f} value={f}>{f}</option>)}</select></label>
      <label>State<select value={enabled?'enabled':'disabled'} onChange={e=>setEnabled(e.target.value==='enabled')}><option value="enabled">Enable schedule</option><option value="disabled">Disable schedule</option></select></label>
      <label>Reason<textarea value={reason} required minLength={12} maxLength={500} onChange={e=>setReason(e.target.value)}/></label><button className="primary-button" disabled={busy}>Submit schedule proposal</button>
     </form>
     <h4>Approved schedules</h4>{!archive.schedules.length&&<p>No approved schedules.</p>}
     {archive.schedules.map(s=><article key={s.id} className="nj-intel-proposal"><strong>{s.frequency} — {s.enabled?'Enabled':'Disabled'}</strong>{s.nextRunAtMs&&<p>Next due: {new Date(s.nextRunAtMs).toLocaleString('en-GB')}</p>}{s.lastRunAtMs&&<p>Last generated: {new Date(s.lastRunAtMs).toLocaleString('en-GB')}</p>}{s.lastError&&<p role="status">{s.lastError}</p>}</article>)}
     <h4>Report archive</h4>{archive.limited&&<p>Showing a bounded subset of reports.</p>}
     <label>Filter report frequency<select value={archiveFrequency} onChange={e=>setArchiveFrequency(e.target.value as Frequency|'all')}><option value="all">All frequencies</option>{frequencies.map(f=><option key={f} value={f}>{f}</option>)}</select></label>
     {!archive.reports.length&&<p>No automated reports generated yet.</p>}{archive.reports.length>0&&!visibleReports.length&&<p>No archived reports match this frequency.</p>}
     {visibleReports.map(r=><article className="nj-intel-proposal" key={r.id}><strong>{r.frequency} report — period ending {r.periodEnd}</strong><p>Generated {new Date(r.generatedAt).toLocaleString('en-GB')} · Coverage: {r.coverageState??'unknown'}</p><div className="nj-intel-actions">{formats.map(format=><button key={format} className="secondary-button" disabled={busy} onClick={()=>void execute(async()=>{downloadReport(await intelligence.archivedReport(department,r.id),format);setMessage('Internal report prepared.');})}>{format.toUpperCase()}</button>)}</div></article>)}
   </>}
 </section>;
}
