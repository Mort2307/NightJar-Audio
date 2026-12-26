// Run by production deployments with the repository's read-only GitHub
// token. Source hashes alone are insufficient: require real review evidence.
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
export function acceptedReview(pr,reviews){
 if(pr?.number!==380||pr?.merged!==true||pr?.base?.ref!=='main'||!pr?.head?.sha||!pr?.user?.login)return false;
 const eligible=new Set(['OWNER','MEMBER','COLLABORATOR']);
 const by=new Map();
 for(const r of [...reviews].sort((a,b)=>Number(a.id)-Number(b.id))){
  if(r.user?.type!=='User'||r.user.login===pr.user.login||!eligible.has(r.author_association)||!['APPROVED','CHANGES_REQUESTED','DISMISSED'].includes(r.state))continue;
  by.set(r.user.login,r);
 }
 const decisions=[...by.values()];
 return decisions.some(r=>r.state==='APPROVED'&&r.commit_id===pr.head.sha)&&!decisions.some(r=>r.state==='CHANGES_REQUESTED');
}
const gitBlob=(path)=>{const bytes=readFileSync(path);return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');};
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const repo=process.env.GITHUB_REPOSITORY;
 if(repo!=='Mort2307/NightJar-Audio')throw Error('Intelligence release gate must run in the NightJar repository.');
 const manifest=JSON.parse(readFileSync('docs/NIGHTJAR_INTELLIGENCE_FOLLOWUP.json','utf8'));
 if(manifest.pr!==380||manifest.files.length!==1||manifest.files[0].path!=='src/App.tsx')throw Error('Invalid Intelligence provenance manifest.');
 const api=path=>JSON.parse(execFileSync('gh',['api',path],{encoding:'utf8',maxBuffer:4*1024*1024}));
 const pr=api('repos/'+repo+'/pulls/380');
 const list=path=>{
  const entries=[];
  for(let page=1;page<=30;page++){
   const batch=api(path+'?per_page=100&page='+page);
   if(!Array.isArray(batch))throw Error('Incomplete GitHub review response.');
   entries.push(...batch);
   if(batch.length<100)return entries;
  }
  throw Error('GitHub review pagination limit exceeded.');
 };
 if(!acceptedReview(pr,list('repos/'+repo+'/pulls/380/reviews')))throw Error('Intelligence deployment blocked: PR #380 needs independent human approval of its exact final head and no outstanding change request.');
 const item=manifest.files[0];
 const approved=api('repos/'+repo+'/contents/'+item.path+'?ref='+pr.head.sha);
 if(approved.sha!==item.sha||gitBlob(item.path)!==item.sha)throw Error('Intelligence deployment blocked: approved App blob and checked-out candidate do not match.');
 // On the initial merge, compare every changed file to the independently
 // reviewed PR blobs, protecting even files not covered by the historic RC.
 if(process.env.GITHUB_SHA===pr.merge_commit_sha){
  for(const file of list('repos/'+repo+'/pulls/380/files')){
   if(file.status==='removed'){if(existsSync(file.filename))throw Error('Removed reviewed source still exists: '+file.filename);}
   else if(!existsSync(file.filename)||gitBlob(file.filename)!==file.sha)throw Error('Reviewed source does not match the initial merge: '+file.filename);
  }
 }
 console.log('Independent final-head review and exact Intelligence source verified.');
}
