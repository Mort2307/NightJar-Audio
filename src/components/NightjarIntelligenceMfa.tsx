import {useState} from 'react';
import type {TotpSecret} from 'firebase/auth';
import {nightjarAuth} from '../platform/firebase-auth';
/** In-memory enrollment. No third-party QR service, local storage or secret logs. */
export default function NightjarIntelligenceMfa(){
 const current=nightjarAuth.current();
 const allowed=current?.emailVerified&&['mike.owen230792@gmail.com','megan.wright666@hotmail.com','nightjar.audio.app@gmail.com'].includes(current.email?.toLowerCase()??'');
 const [password,setPassword]=useState(''),[code,setCode]=useState(''),[secret,setSecret]=useState<TotpSecret|null>(null),[uid,setUid]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 if(!allowed)return null;
 const run=async(operation:()=>Promise<void>)=>{setBusy(true);setError('');try{await operation();}catch(e){setError(e instanceof Error?e.message:'Authenticator setup failed.');}finally{setBusy(false);}};
 return <details className="nj-intel-owner"><summary>Set up an authenticator for Intelligence</summary>
  <p>Firebase must have TOTP MFA enabled. If you already enrolled an authenticator, sign out and use email/password plus your current code. Passkey-only sign-in does not satisfy the Intelligence MFA gate.</p>
  {error&&<p role="alert">{error}</p>}
  {done?<p role="status">Authenticator enrolled. Sign out and sign in with password and your authenticator code to open Intelligence.</p>:secret?<div className="nj-intel-form">
   <p>In your authenticator app, choose manual setup and enter the key below. Keep it private. Do not send it to anyone or store it in a screenshot. It is shown only for this enrollment.</p>
   <label>Setup key<input readOnly value={secret.secretKey}/></label><label>Current authenticator code<input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label>
   <div className="nj-intel-actions"><button className="secondary-button" disabled={busy} onClick={()=>{setSecret(null);setUid('');setCode('');}}>Cancel</button><button className="primary-button" disabled={busy||code.length!==6} onClick={()=>void run(async()=>{await nightjarAuth.finishIntelligenceTotp(secret,code,uid);setSecret(null);setUid('');setCode('');setDone(true);})}>Confirm enrollment</button></div>
  </div>:<div className="nj-intel-form"><label>Current password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary-button" disabled={busy||!password} onClick={()=>void run(async()=>{const expected=nightjarAuth.current()?.userId??'';try{const result=await nightjarAuth.startIntelligenceTotp(password);if(nightjarAuth.current()?.userId!==expected)throw new Error('Account changed. Start again.');setUid(expected);setSecret(result);}finally{setPassword('');}})}>Generate setup key</button></div>}
  <button className="secondary-button" disabled={busy} onClick={()=>void run(async()=>{setSecret(null);setCode('');setPassword('');await nightjarAuth.signOut();})}>Sign out to use MFA</button>
 </details>;
}
