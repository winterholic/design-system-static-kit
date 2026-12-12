import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleAgentRun,AGENT_RUN_PRESETS,compileBlueprint} from '../src/service/index.mjs';
test('public agent workspace preset and exported versioned record reassemble exact bytes',()=>{
 for(const p of AGENT_RUN_PRESETS)for(const mode of ['light','dark']){
  const r=assembleAgentRun({preset:p.id,mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.ok(r.catalogVersion&&r.contractVersion);
  const replay=assembleAgentRun(JSON.parse(JSON.stringify(r.value.envelope)));assert.equal(replay.ok,true,JSON.stringify(replay.errors));assert.deepEqual(replay.value,r.value);
  const base=compileBlueprint(r.value.baseBlueprint,{include:['html']});assert.equal(base.ok,true);assert.ok(!base.value.html.includes('agent-graph-stage'));
 }
});
test('public agent workspace failures are envelopes, not exceptions or fallback output',()=>{
 for(const q of [null,{}, {preset:'constructor',mode:'light'},{preset:'approval',mode:'bad'},{preset:'approval',mode:'light',extra:1},{version:1,mode:'light',input:{}},{version:2,mode:'light',input:{}}]){
  const r=assembleAgentRun(q);assert.equal(r.ok,false);assert.equal(r.errors[0].code,'BAD_REQUEST');assert.ok(!Object.hasOwn(r,'value'));
 }
});
