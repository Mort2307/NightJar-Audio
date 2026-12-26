import {useState} from 'react';
import {nightjarAuth,type NightjarIdentity,type TotpChallenge} from '../platform/firebase-auth';
export default function NightjarTotpChallenge({challenge,onComplete,onCancel}:{challenge:TotpChallenge;onComplete:(identity:NightjarIdentity)=>void|Promise<void>;onCancel:()=>void}){
 const factors=challenge.hints.filter(h=>h.factorId==='totp');
 const [factor,setFactor]=useState(factors[0]?.uid??''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 return <div className="account-access-card" role="group" aria-label="Authenticator verification">
  <h3>Authenticator verification</h3><p>Enter the current six-digit code from your authenticator app. NightJar never saves the code.</p>
  {factors.length>1&&<label>Authenticator<select value={factor} onChange={e=>setFactor(e.target.value)}>{factors.map((f,i)=><option key={f.uid} value={f.uid}>{f.displayName||'Authenticator '+(i+1)}</option>)}</select></label>}
  <label>One-time code<input type="text" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label>
  {error&&<p role="alert">{error}</p>}
  <div className="nj-intel-actions"><button type="button" className="secondary-button" disabled={busy} onClick={()=>{setCode('');onCancel();}}>Cancel</button><button type="button" className="primary-button" disabled={busy||code.length!==6||!factor} onClick={()=>{setBusy(true);setError('');void nightjarAuth.completeTotp(challenge,factor,code).then(async identity=>{setCode('');await onComplete(identity);}).catch(()=>{setCode('');setError('Verification did not complete. Check the current code or cancel and sign in again.');}).finally(()=>setBusy(false));}}>{busy?'Verifying…':'Verify authenticator'}</button></div>
 </div>;
}
