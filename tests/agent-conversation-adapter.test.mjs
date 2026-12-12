import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleAgentConversation,replayAgentConversation} from '../src/platform/families/agent-conversation-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {agentFixture,emptyAgent,rejectedAgent} from './fixtures/agent-run-fixtures.mjs';
test('internal agent conversation envelope replays with real base Core and escaped script data',()=>{
 const hostile={...agentFixture,messages:agentFixture.messages.map((m,i)=>i===1?{...m,text:'</script><script>throw Error("unsafe")</script>'}:m)};
 for(const input of [hostile,emptyAgent,rejectedAgent])for(const mode of ['light','dark']){
  const r=assembleAgentConversation(input,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));
  const v=r.value;assert.ok(!v.standalone.includes('</script><script>throw Error("unsafe")'));
  const core=compileBlueprint(v.baseBlueprint,{include:['html']});assert.equal(core.ok,true,JSON.stringify(core.errors));
  assert.ok(core.value.html.includes('data-purpose="table.inspector"'));assert.ok(!core.value.html.includes('agent-feed'));
  const replay=replayAgentConversation(JSON.parse(JSON.stringify(v.envelope)));assert.equal(replay.ok,true);assert.deepEqual(replay.value,v);
 }
 for(const bad of [{version:2,input:agentFixture,mode:'light'},{version:1,input:agentFixture,mode:'bad'},{version:1,input:agentFixture,mode:'light',blueprint:{}}])assert.throws(()=>replayAgentConversation(bad),TypeError);
});
