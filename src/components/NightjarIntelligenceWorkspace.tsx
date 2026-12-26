import { useEffect, useState } from 'react';
import { BarChart3, Download, RefreshCw, ShieldCheck, Search, ArrowLeft } from 'lucide-react';
import { intelligence, departments, type Access, type Dashboard, type Department, type Metric, type OwnerStatus, type Period } from '../platform/firebase-intelligence';
import NightjarIntelligenceMfa from './NightjarIntelligenceMfa';
import { DepartmentOperations } from './NightjarIntelligenceOperations';
import { downloadReport,type ReportFormat } from '../platform/intelligence-report-files';
import './NightjarIntelligenceWorkspace.css';

const keys=Object.keys(departments) as Department[];
const DAY=86_400_000;
const date=(ms:number)=>new Date(ms).toISOString().slice(0,10);
const defaultPeriod=():Period=>{const today=Math.floor(Date.now()/DAY)*DAY;return {start:date(today-30*DAY),end:date(today-DAY)};};
const number=(value:number|null|undefined,unit:Metric['unit']='count')=>value==null?'Unavailable':unit==='pence'?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(value/100):new Intl.NumberFormat('en-GB').format(value);
const errorMessage=(error:unknown)=>error instanceof Error?error.message:'Could not connect to Intelligence. Try again.';
function MetricView({metric}:{metric:Metric}){
  const max=Math.max(1,...metric.series.map(p=>Math.abs(p.value)));
  return <article className="nj-intel-metric">
    <div className="nj-intel-metric-top"><h4>{metric.label}</h4><small>{metric.kind==='snapshot'?'Current snapshot':'Selected period'}</small><small>Source collection: <code>{metric.source}</code></small><small>{metric.state==='available'?'Query completed':'Query unavailable'}</small></div>
    <strong className="nj-intel-value">{number(metric.current,metric.unit)}</strong>
    {metric.state==='unavailable'?<p role="status">Source unavailable ({metric.reason??'unknown'}). No zero has been assumed.</p>:metric.previous!==null&&<p>
      Previous: {number(metric.previous,metric.unit)} · Change: {number(metric.absolute,metric.unit)}{metric.percent==null?' · Relative change unavailable':(' · '+new Intl.NumberFormat('en-GB',{maximumFractionDigits:1,signDisplay:'always'}).format(metric.percent)+'%')}
    </p>}
    <p>{metric.description}</p>
    {metric.series.length>0&&<details><summary>Daily trend and values</summary>
      {metric.series.some(p=>p.value<0)&&<small className="nj-intel-chart-legend">Negative values use a contrasting bar colour; exact signed amounts are listed below.</small>}\n      <div className="nj-intel-chart" aria-hidden="true">{metric.series.map(p=><div key={p.date} className={p.value<0?'is-negative':undefined} title={p.date+': '+number(p.value,metric.unit)} style={{height:(Math.abs(p.value)/max*100)+'%'}}/>)}</div>
      <div className="nj-intel-scroll"><table><thead><tr><th>Date (UTC)</th><th>Value</th></tr></thead><tbody>{metric.series.map(p=><tr key={p.date}><td>{p.date}</td><td>{number(p.value,metric.unit)}</td></tr>)}</tbody></table></div>
    </details>}
  </article>;
}
function OwnerControls({onChange}:{onChange:()=>void}){
  const [status,setStatus]=useState<OwnerStatus|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [mode,setMode]=useState<'flag'|'grant'|'emergency'>('flag'),[department,setDepartment]=useState<Department>('command'),[disabled,setDisabled]=useState(true),[reason,setReason]=useState('');
  const [grantDepartments,setGrantDepartments]=useState<Department[]>([]),[canExport,setCanExport]=useState(false),[days,setDays]=useState(7),[review,setReview]=useState<{id:string;decision:'approve'|'reject'|'confirm'|'restore'}|null>(null),[reviewReason,setReviewReason]=useState('');
  const reload=async()=>{setError('');setBusy(true);try{setStatus(await intelligence.ownerStatus());}catch(e){setError(errorMessage(e));}finally{setBusy(false);}};
  useEffect(()=>{void reload();},[]);
  const submit=async()=>{
    setBusy(true);setError('');setNotice('');
    try{
      const requestId=crypto.randomUUID();
      if(mode==='flag')await intelligence.proposeFlag(department,disabled,reason,requestId);
      else if(mode==='emergency')await intelligence.emergencyDisable(department,reason,requestId);
      else await intelligence.proposeGrant('nightjar.audio.app@gmail.com',Object.fromEntries(grantDepartments.map(d=>[d,canExport?['view','export']:['view']])),Date.now()+days*DAY,reason,requestId);
      setNotice(mode==='emergency'?'Department disabled. The other owner must review within 24 hours.':'Proposal saved. The other owner must review it.');setReason('');await reload();
    }catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  };
  const submitReview=async()=>{if(!review)return;setBusy(true);setError('');setNotice('');try{if(review.decision==='confirm'||review.decision==='restore')await intelligence.emergencyReview(review.id,review.decision,reviewReason);else await intelligence.review(review.id,review.decision,reviewReason);setNotice('Review recorded.');setReview(null);setReviewReason('');await reload();onChange();}catch(e){setError(errorMessage(e));}finally{setBusy(false);}};
  return <section className="nj-intel-owner" aria-label="Owner Control Centre">
    <h3><ShieldCheck aria-hidden="true" size={20}/> Owner Control Centre</h3>
    <p>Intelligence-only controls. Changes require both owners. Sign in with your authenticator (TOTP) within five minutes before submitting or reviewing a change.</p>
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <button className="secondary-button" disabled={busy} onClick={()=>void reload()}><RefreshCw size={16}/> Refresh approvals</button>
    {status&&<><p>Configuration revision {status.revision} · {status.disabled.length?status.disabled.map(d=>departments[d]).join(', ')+' disabled':'No departments disabled'}</p>
      <form onSubmit={e=>{e.preventDefault();void submit();}} className="nj-intel-form">
        <label>Proposal type<select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="flag">Department enable / disable</option><option value="grant">Temporary operational administrator permission</option><option value="emergency">Emergency department disable</option></select></label>
        {mode==='flag'||mode==='emergency'?<><label>Department<select value={department} onChange={e=>setDepartment(e.target.value as Department)}>{keys.map(d=><option value={d} key={d}>{departments[d]}</option>)}</select></label>{mode==='flag'?<label>State<select value={disabled?'disabled':'enabled'} onChange={e=>setDisabled(e.target.value==='disabled')}><option value="disabled">Disable</option><option value="enabled">Enable</option></select></label>:<p>Emergency action immediately disables only this Intelligence department. The other owner is notified in the internal review record and must review it within 24 hours. This cannot change payments, permissions or accounts.</p>}</>:<>
          <p>Existing operational administrator account only. No permissions selected will revoke its Intelligence access. Wider administrator access needs the legacy entry gate migration.</p>
          <fieldset><legend>Departments</legend>{keys.map(d=><label className="nj-intel-check" key={d}><input type="checkbox" checked={grantDepartments.includes(d)} onChange={e=>setGrantDepartments(prev=>e.target.checked?[...prev,d]:prev.filter(x=>x!==d))}/>{departments[d]}</label>)}</fieldset>
          <label className="nj-intel-check"><input type="checkbox" checked={canExport} onChange={e=>setCanExport(e.target.checked)}/> Permit internal exports</label><label>Expires after (days)<input type="number" min={1} max={30} value={days} onChange={e=>setDays(Number(e.target.value))}/></label>
        </>}
        <label>Reason<textarea required minLength={12} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
        <button className="primary-button" disabled={busy||reason.trim().length<12}>{mode==='emergency'?'Confirm emergency disable':'Submit proposal'}</button>
      </form>
      <h4>Latest approval requests</h4>{!status.proposals.length&&<p>No requests recorded.</p>}
      {status.proposals.map(p=><article className="nj-intel-proposal" key={p.id}><strong>{p.kind==='flag'?(p.disabled?'Disable ':'Enable ')+departments[p.department!]:p.kind==='schedule'?(p.enabled?'Enable ':'Disable ')+p.frequency+' report · '+departments[p.department!]:p.kind==='emergency'?'Emergency disable · '+departments[p.department!]: 'Temporary operational access'}</strong><p>{p.status} · {p.proposerIsYou?'Proposed by you':'Proposed by other owner'}</p><p>{p.reason}</p>{p.kind==='grant'&&<p>{Object.entries(p.permissions??{}).map(([key,actions])=>departments[key as Department]+': '+actions.join(', ')).join('; ')||'Revoke all Intelligence permissions'}</p>}
        {p.status==='emergency_pending_review'&&<p role="status">Review due {p.reviewDueAtMs?new Date(p.reviewDueAtMs).toLocaleString('en-GB'):'within 24 hours'}{p.reviewDueAtMs&&p.reviewDueAtMs<Date.now()?' · Overdue':''}</p>}
        {p.status==='emergency_pending_review'&&!p.proposerIsYou&&<div className="nj-intel-actions"><button className="secondary-button" disabled={busy} onClick={()=>{setReview({id:p.id,decision:'confirm'});setReviewReason('');}}>Review to confirm disable</button><button className="secondary-button" disabled={busy} onClick={()=>{setReview({id:p.id,decision:'restore'});setReviewReason('');}}>Review to restore</button></div>}
        {p.status==='pending'&&!p.proposerIsYou&&<div className="nj-intel-actions"><button disabled={busy} className="secondary-button" onClick={()=>{setReview({id:p.id,decision:'approve'});setReviewReason('');}}>Review for approval</button><button disabled={busy} className="secondary-button" onClick={()=>{setReview({id:p.id,decision:'reject'});setReviewReason('');}}>Review for rejection</button></div>}
        {review?.id===p.id&&<form onSubmit={e=>{e.preventDefault();void submitReview();}}><label>Review reason<textarea required minLength={12} maxLength={500} value={reviewReason} onChange={e=>setReviewReason(e.target.value)}/></label><div className="nj-intel-actions"><button type="button" className="secondary-button" onClick={()=>setReview(null)}>Cancel</button><button className="primary-button" disabled={busy||reviewReason.trim().length<12}>Confirm {review.decision}</button></div></form>}
      </article>)}
    </>}
  </section>;
}
export default function NightjarIntelligenceWorkspace(){
  const [access,setAccess]=useState<Access|null>(null),[accessError,setAccessError]=useState(''),[accessVersion,setAccessVersion]=useState(0);
  const [selected,setSelected]=useState<Department>('command'),[query,setQuery]=useState(''),[metricQuery,setMetricQuery]=useState(''),[period,setPeriod]=useState<Period>(defaultPeriod),[applied,setApplied]=useState<Period>(defaultPeriod),[refresh,setRefresh]=useState(0);
  const [dashboard,setDashboard]=useState<Dashboard|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[exporting,setExporting]=useState(false),[ownerOpen,setOwnerOpen]=useState(false);
  useEffect(()=>{let cancelled=false;setAccess(null);setDashboard(null);setAccessError('');intelligence.access().then(result=>{if(cancelled)return;setAccess(result);setSelected(previous=>result.available.includes(previous)?previous:result.available[0]??'command');}).catch(e=>{if(!cancelled)setAccessError(errorMessage(e));});return()=>{cancelled=true;};},[accessVersion]);
  useEffect(()=>{if(!access?.available.includes(selected)||ownerOpen)return;let cancelled=false;setBusy(true);setDashboard(null);setError('');intelligence.dashboard(selected,applied).then(result=>{if(!cancelled)setDashboard(result);}).catch(e=>{if(!cancelled)setError(errorMessage(e));}).finally(()=>{if(!cancelled)setBusy(false);});return()=>{cancelled=true;};},[access,selected,applied,refresh,ownerOpen]);
  const doExport=async(format:ReportFormat)=>{setExporting(true);setError('');try{downloadReport(await intelligence.export(selected,applied),format);}catch(e){setError(errorMessage(e));}finally{setExporting(false);}};
  const matches=keys.filter(d=>access?.available.includes(d)&&departments[d].toLowerCase().includes(query.trim().toLowerCase()));
  const visibleMetrics=dashboard?.metrics.filter(metric=>(metric.label+' '+metric.description+' '+metric.id).toLowerCase().includes(metricQuery.trim().toLowerCase()))??[];
  return <section className="nj-intel" aria-labelledby="intelligence-title">
    <header className="nj-intel-heading"><div><h2 id="intelligence-title"><BarChart3 size={24} aria-hidden="true"/> NightJar Intelligence</h2><p>Internal business analytics and governance</p></div>{access?.owner&&<button className="secondary-button" onClick={()=>setOwnerOpen(x=>!x)}>{ownerOpen?<><ArrowLeft size={18}/> Dashboards</>:<><ShieldCheck size={18}/> Owner Control Centre</>}</button>}</header>
    {!access&&<div role={accessError?'alert':'status'} className="nj-intel-notice">{accessError||'Checking authorised access…'}{accessError&&<><p>Intelligence requires a verified account signed in with an authenticator (TOTP). If you have not enrolled TOTP, use the setup option below or contact an owner.</p><button className="secondary-button" onClick={()=>setAccessVersion(x=>x+1)}>Retry access</button><NightjarIntelligenceMfa/></>}</div>}
    {access&&ownerOpen&&access.owner?<OwnerControls onChange={()=>setAccessVersion(x=>x+1)}/>:access&&<div className="nj-intel-layout">
      <aside><label htmlFor="intelligence-search"><Search size={16}/> Find a department</label><input id="intelligence-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search departments"/>
        <nav aria-label="Intelligence departments">{matches.map(d=><button key={d} aria-pressed={selected===d} onClick={()=>setSelected(d)}>{departments[d]}</button>)}{!matches.length&&<p>No matching authorised departments.</p>}</nav>
      </aside>
      <section className="nj-intel-main" aria-label="Department analytics">
        {access.available.includes(selected)?<><h3>{departments[selected]}</h3>
          <form className="nj-intel-dates" onSubmit={e=>{e.preventDefault();setApplied({...period});}}>
            <label>From (UTC)<input type="date" required value={period.start} max={period.end} onChange={e=>setPeriod(p=>({...p,start:e.target.value}))}/></label>
            <label>To (UTC)<input type="date" required value={period.end} min={period.start} max={date(Math.floor(Date.now()/DAY)*DAY-DAY)} onChange={e=>setPeriod(p=>({...p,end:e.target.value}))}/></label>
            <button className="primary-button" disabled={busy}>Apply dates</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>setRefresh(x=>x+1)}><RefreshCw size={16}/> Refresh</button>
          </form>
          {busy&&<p role="status">Reading NightJar source data…</p>}
          {error&&<p role="alert" className="nj-intel-notice">{error} <button className="secondary-button" onClick={()=>setRefresh(x=>x+1)}>Retry</button></p>}
          {dashboard&&dashboard.department===selected&&<><div className="nj-intel-meta"><span>Generated {new Date(dashboard.generatedAt).toLocaleString('en-GB')}</span><span>Metric version {dashboard.version}</span><span>{dashboard.classification}</span></div>
            <p className="nj-intel-notice">{dashboard.coverage} Comparisons use complete UTC dates: {dashboard.period.previousStart} to {dashboard.period.previousEnd}. No statistical significance is inferred.</p>
            <label className="nj-intel-metric-search">Find a metric<input type="search" value={metricQuery} onChange={e=>setMetricQuery(e.target.value)} placeholder="Search metric names and descriptions"/></label>
            <p className="nj-intel-meta" aria-live="polite">Showing {visibleMetrics.length} of {dashboard.metrics.length} metrics</p>
            {!visibleMetrics.length?<p role="status">No metrics match that search.</p>:<div className="nj-intel-metrics">{visibleMetrics.map(m=><MetricView key={m.id} metric={m}/>)}</div>}
            {!!dashboard.insights?.length&&<details><summary>Evidence-based analysis (deterministic)</summary>{dashboard.insights.map((i,index)=><article className="nj-intel-proposal" key={i.metricId+i.type+index}><strong>{i.headline}</strong><p>{i.detail}</p></article>)}</details>}
            <div className="nj-intel-notice"><h4>{dashboard.metrics.length?'Coverage limitations':'Data source not connected'}</h4><p>{dashboard.gap}</p></div>
            {access.exportable.includes(selected)&&<div className="nj-intel-actions"><button className="secondary-button" disabled={exporting||busy} onClick={()=>void doExport('csv')}><Download size={16}/> CSV report</button><button className="secondary-button" disabled={exporting||busy} onClick={()=>void doExport('json')}><Download size={16}/> JSON report</button><button className="secondary-button" disabled={exporting||busy} onClick={()=>void doExport('pdf')}><Download size={16}/> PDF report</button><button className="secondary-button" disabled={exporting||busy} onClick={()=>void doExport('xlsx')}><Download size={16}/> XLSX report</button>{exporting&&<span role="status">Preparing audited internal report…</span>}</div>}
          </>}
          {access.owner&&<DepartmentOperations key={selected} department={selected}/>}
        </>:<p>No department is currently enabled for this account.</p>}
      </section>
    </div>}
  </section>;
}
