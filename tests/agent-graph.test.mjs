import test from 'node:test';
import assert from 'node:assert/strict';
import {planAgentGraph} from '../src/platform/families/agent-graph-model.mjs';
import {normalizeAgentRun} from '../src/platform/families/agent-run-evidence.mjs';
import {assembleAgentConversation,replayAgentConversation} from '../src/platform/families/agent-conversation-adapter.mjs';
import {branchingAgent} from './fixtures/agent-run-fixtures.mjs';
test('DAG layout derives layers, branch and join edges only from actual dependencies',()=>{
 const d=normalizeAgentRun(branchingAgent),p=planAgentGraph(d.steps);
 assert.deepEqual(p,{nodes:[{id:'search',depth:0,row:0},{id:'check',depth:1,row:0},{id:'draft',depth:1,row:1},{id:'write',depth:2,row:0}],edges:[{from:'search',to:'check'},{from:'search',to:'draft'},{from:'check',to:'write'},{from:'draft',to:'write'}],columns:3,rows:2});
 assert.equal(d.steps.find(s=>s.id==='write').state,'pending');
 assert.throws(()=>planAgentGraph([{id:'a',dependsOn:['b']},{id:'b',dependsOn:['a']}]),TypeError);
 assert.throws(()=>planAgentGraph([{id:'a',dependsOn:[]},{id:'a',dependsOn:[]}]),TypeError);
 assert.deepEqual(planAgentGraph(JSON.parse(JSON.stringify(d.steps))),p);
});
test('branch graph survives the agent envelope replay without forging execution',()=>{
 const result=assembleAgentConversation(branchingAgent,{mode:'dark'});assert.equal(result.ok,true,JSON.stringify(result.errors));
 assert.match(result.value.standalone,/agent-graph-edges/);
 assert.deepEqual(replayAgentConversation(JSON.parse(JSON.stringify(result.value.envelope))).value,result.value);
});
