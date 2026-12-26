import assert from 'node:assert/strict';
import test from 'node:test';
import {acceptedReview} from './intelligence-source-review-gate.mjs';
const pr={number:380,merged:true,base:{ref:'main'},head:{sha:'final'},user:{login:'author'}};
const review=(partial={})=>({id:1,user:{login:'reviewer',type:'User'},author_association:'COLLABORATOR',state:'APPROVED',commit_id:'final',...partial});
test('only independent human approval of exact final PR head authorizes release',()=>{
 assert.equal(acceptedReview(pr,[review()]),true);
 assert.equal(acceptedReview(pr,[]),false);
 assert.equal(acceptedReview(pr,[review({user:{login:'author',type:'User'}})]),false);
 assert.equal(acceptedReview(pr,[review({user:{login:'bot',type:'Bot'}})]),false);
 assert.equal(acceptedReview(pr,[review({author_association:'NONE'})]),false);
 assert.equal(acceptedReview(pr,[review({commit_id:'earlier'})]),false);
 assert.equal(acceptedReview({...pr,merged:false},[review()]),false);
 assert.equal(acceptedReview(pr,[review(),review({id:2,state:'DISMISSED'})]),false);
 assert.equal(acceptedReview(pr,[review(),review({id:2,user:{login:'another',type:'User'},state:'CHANGES_REQUESTED'})]),false);
});
import {readFileSync} from 'node:fs';
import {auditBackendRelease} from './backend-hosting-release-guard.mjs';
test('Intelligence backend changes require the exact scoped release tag',()=>{
 const workflowSource=readFileSync('.github/workflows/firebase-hosting-merge.yml','utf8');
 const changedFiles=['functions/src/intelligence/service.ts'];
 assert.equal(auditBackendRelease({changedFiles,commitMessage:'[nightjar-collaboration-release]',workflowSource}).passed,false);
 assert.equal(auditBackendRelease({changedFiles,commitMessage:'[nightjar-intelligence-release]',workflowSource}).passed,true);
});
