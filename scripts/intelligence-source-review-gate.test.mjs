import assert from 'node:assert/strict';
import test from 'node:test';
import {acceptedOwnerDispatch} from './intelligence-source-review-gate.mjs';
const pr={number:380,merged:true,base:{ref:'main'},head:{sha:'final'},user:{login:'Mort2307'}};
test('sole creator dispatch authorizes the exact merged Intelligence PR',()=>{
 assert.equal(acceptedOwnerDispatch(pr,'Mort2307'),true);
 assert.equal(acceptedOwnerDispatch(pr,'another-user'),false);
 assert.equal(acceptedOwnerDispatch(pr,''),false);
 assert.equal(acceptedOwnerDispatch({...pr,user:{login:'someone-else'}},'Mort2307'),false);
 assert.equal(acceptedOwnerDispatch({...pr,merged:false},'Mort2307'),false);
 assert.equal(acceptedOwnerDispatch({...pr,base:{ref:'feature'}},'Mort2307'),false);
 assert.equal(acceptedOwnerDispatch({...pr,number:381},'Mort2307'),false);
});
import {readFileSync} from 'node:fs';
import {auditBackendRelease} from './backend-hosting-release-guard.mjs';
test('Intelligence backend changes require the exact scoped release tag',()=>{
 const workflowSource=readFileSync('.github/workflows/firebase-hosting-merge.yml','utf8');
 const changedFiles=['functions/src/intelligence/service.ts'];
 assert.equal(auditBackendRelease({changedFiles,commitMessage:'[nightjar-collaboration-release]',workflowSource}).passed,false);
 assert.equal(auditBackendRelease({changedFiles,commitMessage:'[nightjar-intelligence-release]',workflowSource}).passed,true);
});

test('protected Hosting dispatch carries the creator authorization into the backend gate',()=>{
 const backend=readFileSync('.github/workflows/firebase-backend-deploy.yml','utf8');
 const hosting=readFileSync('.github/workflows/firebase-hosting-merge.yml','utf8');
 assert.match(backend,/owner_authorization_run_id/);
 assert.match(backend,/\.actor\.login == "Mort2307"/);
 assert.match(backend,/github-actions\[bot\]/);
 assert.match(hosting,/inputs\[owner_authorization_run_id\]=\$\{GITHUB_RUN_ID\}/);
 assert.match(hosting,/inputs\[confirmation\]=INTELLIGENCE-OWNER-APPROVE/);
});
