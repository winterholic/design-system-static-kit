import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAgentRun,agentRunPageRequest} from '../src/platform/families/agent-run-evidence.mjs';
import {agentFixture,rejectedAgent,failedAgent,emptyAgent} from './fixtures/agent-run-fixtures.mjs';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
test('derived agent state preserves pending approval, rejection, failure and absence',()=>{
 for(const [input,state] of [[agentFixture,'awaiting'],[rejectedAgent,'rejected'],[failedAgent,'failed'],[emptyAgent,'pending']])assert.equal(normalizeAgentRun(input).status,state);
 assert.equal(agentRunPageRequest(emptyAgent).components.length,2);
 assert.match(agentRunPageRequest(emptyAgent).components[0].content.items[1].value,/연결된 출처 없음/);
 const cancelled={...agentFixture,events:[...agentFixture.events,{id:'e4',stepId:'write',at:131,kind:'cancelled',summary:'취소 기록'}]};
 assert.equal(normalizeAgentRun(cancelled).status,'cancelled');
 const done={...failedAgent,events:failedAgent.events.map(e=>e.kind==='failed'?{...e,kind:'completed',summary:'완료 기록'}:e)};
 assert.equal(normalizeAgentRun(done).status,'completed');
});
test('unknown evidence, dependency cycles, missing approvals, fabricated completion and bad order fail closed',()=>{
 for(const input of [
  {...agentFixture,steps:[{...agentFixture.steps[0],dependsOn:['write']},agentFixture.steps[1]]},
  {...agentFixture,events:[{id:'e0',stepId:'write',at:0,kind:'running',summary:'승인 우회'}]},
  {...agentFixture,events:[...agentFixture.events,{id:'e4',stepId:'write',at:140,kind:'completed',summary:'근거 없는 완료'}]},
  {...agentFixture,events:[...agentFixture.events,{id:'e4',stepId:'write',at:1,kind:'rejected',summary:'시간 역행'}]},
  {...agentFixture,messages:[{...agentFixture.messages[1],sourceIds:['missing']}]},
  {...agentFixture,messages:[{...agentFixture.messages[0],attachmentIds:['missing']}]},
  {...agentFixture,events:[...rejectedAgent.events,{id:'e5',stepId:'write',at:150,kind:'running',summary:'거부 후 실행'}]}
 ])assert.throws(()=>normalizeAgentRun(input),TypeError);
});
test('D06/D07 read-only snapshot uses actual Core, exact export replay and no invented log rows',()=>{
 for(const input of [agentFixture,rejectedAgent,failedAgent,emptyAgent])for(const mode of ['light','dark']){
  const request=agentRunPageRequest(input,{mode});
  const r=assembleDesign(request,{include:['standalone','blueprint','css']});assert.equal(r.ok,true,JSON.stringify(r.errors));
  const out=r.value.candidates[0].value;
  assert.equal(out.standalone.split('data-purpose="table.inspector"').length-1,2);
  assert.equal(out.standalone.includes('data-purpose="table.log-viewer"'),input.events.length>0);
  if(input===emptyAgent)assert.match(out.standalone,/연결된 출처 없음/);
  const replay=compileBlueprint(JSON.parse(JSON.stringify(out.blueprint)),{include:['html','css']});assert.equal(replay.ok,true,JSON.stringify(replay.errors));assert.equal(replay.value.html,out.standalone);assert.equal(replay.value.css,out.css);
 }
});
