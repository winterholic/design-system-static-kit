import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeAssessment,planAssessment,editAssessment} from '../src/platform/families/assessment-model.mjs';
import {assembleAssessment,replayAssessment} from '../src/platform/families/assessment-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {assessmentFixture as f,expiredAssessment,submittedAssessment} from './fixtures/assessment-fixtures.mjs';
test('draft score unknown, explicit incomplete submit, timeout and limited retry',()=>{
 const original=JSON.stringify(f);assert.equal(planAssessment(f).score,null);assert.equal(planAssessment(f).unanswered,2);
 assert.throws(()=>editAssessment(f,{kind:'submit',confirmUnanswered:false}),/미응답/);
 const submitted=editAssessment(f,{kind:'submit',confirmUnanswered:true});assert.equal(planAssessment(submitted).score,40);
 assert.throws(()=>editAssessment(submitted,{kind:'answer',questionId:'q2',optionId:'b'}),/종료/);
 const expired=editAssessment(f,{kind:'advance',seconds:150});assert.equal(expired.state,'expired');assert.equal(planAssessment(expired).score,40);
 const retry=editAssessment(expired,{kind:'retry'});assert.equal(retry.attempt,2);assert.equal(retry.answers.length,0);assert.equal(retry.elapsed,0);
 assert.throws(()=>editAssessment(editAssessment(retry,{kind:'advance',seconds:180}),{kind:'retry'}),/한도/);
 assert.equal(JSON.stringify(f),original);
 assert.throws(()=>normalizeAssessment({...f,answers:[...f.answers,f.answers[0]]}),/answer/);
});
test('Core assembly and exact snapshot replay for draft, submitted and expired',()=>{
 for(const x of [f,expiredAssessment,submittedAssessment])for(const mode of ['light','dark']){
  const r=assembleAssessment(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayAssessment(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
 }
 const c=spawnSync(process.execPath,['scripts/generate-assessment-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
});
