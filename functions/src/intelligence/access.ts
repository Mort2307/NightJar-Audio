import { HttpsError } from 'firebase-functions/v2/https';
import { isDepartment, type Department } from './metrics';
export const ownerEmails = ['mike.owen230792@gmail.com','megan.wright666@hotmail.com'] as const;
export type Identity = { uid: string; email: string; owner: boolean };
type Request = {auth?: {uid:string;token:Record<string,unknown>}|null};
export function identityFrom(request: Request, now = Date.now()): Identity {
  if (!request.auth) throw new HttpsError('unauthenticated','Sign in to Nightjar.');
  const t = request.auth.token;
  const email = typeof t.email === 'string' ? t.email.trim().toLowerCase() : '';
  if (!email || t.email_verified !== true) throw new HttpsError('permission-denied','Verified email required.');
  const firebase = t.firebase as {sign_in_second_factor?:unknown}|undefined;
  if (firebase?.sign_in_second_factor !== 'totp') {
    throw new HttpsError('failed-precondition','Sign in using your authenticator (TOTP) code to access Intelligence.');
  }
  if (typeof t.auth_time !== 'number' || !Number.isFinite(t.auth_time) || t.auth_time > now/1000 + 30) {
    throw new HttpsError('permission-denied','Invalid authentication time.');
  }
  return {uid:request.auth.uid,email,owner:ownerEmails.some(e=>e===email)};
}
export function requireOwner(identity:Identity, authTime:unknown, now=Date.now()) {
  if (!identity.owner) throw new HttpsError('permission-denied','Owner access required.');
  if (typeof authTime!=='number' || now/1000-authTime>300) throw new HttpsError('failed-precondition','Sign in again using MFA within five minutes to perform this owner action.');
}
export function grantAllows(grant:unknown, department:Department, action:'view'|'export') {
  const g = grant as {active?:unknown;permissions?:unknown;expiresAtMs?:unknown}|null;
  if (!g || g.active!==true || typeof g.expiresAtMs !== 'number' || !Number.isFinite(g.expiresAtMs) || g.expiresAtMs<=Date.now()) return false;
  const permissions = g.permissions as Partial<Record<Department,unknown>>|null;
  const entry = permissions && Object.prototype.hasOwnProperty.call(permissions,department) ? permissions[department] : null;
  return Array.isArray(entry) && entry.includes('view') && (action==='view'||entry.includes('export'));
}
export function canExportArchivedReport(identity:Identity, grant:unknown, department:Department) {
  return identity.owner || grantAllows(grant,department,'export');
}
export function normalisePermissions(value:unknown): Partial<Record<Department,string[]>> {
  if (!value || typeof value!=='object' || Array.isArray(value)) throw new HttpsError('invalid-argument','Choose department permissions.');
  const result:Partial<Record<Department,string[]>>={};
  for(const [department,actions] of Object.entries(value)) {
    if(!isDepartment(department)||!Array.isArray(actions)||!actions.length||actions.some(a=>a!=='view'&&a!=='export')||!actions.includes('view')) {
      throw new HttpsError('invalid-argument','Invalid department permission.');
    }
    result[department]=[...new Set(actions)];
  }
  return result;
}
