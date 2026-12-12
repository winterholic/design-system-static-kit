import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeApplicantReview,maskApplicantReview,planApplicantReview,applicantComparison} from '../src/platform/families/applicant-model.mjs';
import {assembleApplicantReview,replayApplicantReview} from '../src/platform/families/applicant-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {applicantFixture as f,restrictedApplicants,emptyApplicants} from './fixtures/applicant-fixtures.mjs';
test('synthetic records, independent review states and explicit two-column comparison',()=>{
 assert.deepEqual(planApplicantReview(f).counts,{applicants:3,scheduled:1,pending:3,withheld:1});
 assert.deepEqual(applicantComparison(f,['DEMO-102','DEMO-101']).rows.map(r=>r.cells),[['부분 확인','근거 확인'],['접근 제한','부분 확인'],['근거 확인','미평가']]);
 assert.deepEqual(maskApplicantReview(f),restrictedApplicants);
 assert.throws(()=>normalizeApplicantReview({...f,access:'restricted'}),/Restricted/);
 assert.throws(()=>normalizeApplicantReview({...f,applicants:[{...f.applicants[0],name:'actual name'}]}),/synthetic/);
 assert.throws(()=>applicantComparison(f,['DEMO-101','DEMO-101']),/comparison/);
 assert.throws(()=>applicantComparison(f,['DEMO-101','DEMO-102','DEMO-103']),/comparison/);
 assert.throws(()=>normalizeApplicantReview({...f,interviews:[{...f.interviews[0],applicantId:'DEMO-103'}]}),/Terminal/);
 assert.equal(planApplicantReview(emptyApplicants).counts.applicants,0);
});
test('Core assembly, restricted values absent, canonical runtime and exact replay',()=>{
 for(const x of [f,restrictedApplicants,emptyApplicants])for(const mode of ['light','dark']){
  const r=assembleApplicantReview(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayApplicantReview(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
  if(x.access==='restricted'){assert.ok(r.value.envelope.input.applicants.flatMap(a=>a.reviews).every(v=>v.rating===null));assert.ok(!r.value.standalone.includes('"rating":"demonstrated"'));}
 }
 const c=spawnSync(process.execPath,['scripts/generate-applicant-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
});
