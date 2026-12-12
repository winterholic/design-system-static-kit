import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleCivicLearningWorkspace,CIVIC_LEARNING_PRESETS,compileBlueprint} from '../src/service/index.mjs';
test('13 civic and learning presets, both modes, tagged envelopes and exact replay',()=>{
 assert.equal(CIVIC_LEARNING_PRESETS.length,13);
 for(const p of CIVIC_LEARNING_PRESETS)for(const mode of ['light','dark']){
  const r=assembleCivicLearningWorkspace({preset:p.id,mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(r.value.envelope.kind,p.kind);
  assert.deepEqual(assembleCivicLearningWorkspace(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);assert.equal(compileBlueprint(r.value.baseBlueprint).ok,true);
 }
});
test('closed request and cross-domain input boundaries',()=>{
 const r=assembleCivicLearningWorkspace({preset:'assessment',mode:'light'});assert.equal(r.ok,true);
 for(const q of [null,{preset:'missing',mode:'light'},{...r.value.envelope,kind:'visit'},{...r.value.envelope,kind:'__proto__'},{preset:'assessment',mode:'light',extra:true},{preset:'assessment',mode:'auto'}])assert.equal(assembleCivicLearningWorkspace(q).errors[0].code,'BAD_REQUEST');
});
