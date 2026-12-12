import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeWorkflowDraft,editWorkflowDraft,workflowDraftFromRun} from '../src/platform/families/workflow-draft-model.mjs';
import {normalizeModelComparison,modelComparisonRequest,comparisonFixture} from '../src/platform/families/model-comparison.mjs';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {branchingAgent} from './fixtures/agent-run-fixtures.mjs';
test('draft edits validate typed ports, DAG, limits, identity and atomicity',()=>{
 const original=workflowDraftFromRun(branchingAgent.steps),before=JSON.stringify(original);
 const added=editWorkflowDraft(original,{kind:'add',node:{id:'new-step',label:'새 단계',input:'text',output:'json'}});
 assert.throws(()=>editWorkflowDraft(added,{kind:'connect',from:'search',to:'new-step'}),/포트/);
 assert.throws(()=>editWorkflowDraft(original,{kind:'connect',from:'write',to:'search'}),/순환/);
 assert.throws(()=>editWorkflowDraft(original,{kind:'remove',id:'search'}),/연결/);
 assert.throws(()=>editWorkflowDraft(original,{kind:'connect',from:'search',to:'check'}),/이미/);
 const removed=editWorkflowDraft(editWorkflowDraft(added,{kind:'rename',id:'new-step',label:'새 이름'}),{kind:'remove',id:'new-step'});
 assert.deepEqual(removed,original);assert.equal(JSON.stringify(original),before);
 assert.deepEqual(normalizeWorkflowDraft(JSON.parse(before)),original);
});
test('model comparison preserves zero vs unknown, rejects fabricated completion, replays real Core',()=>{
 const x=structuredClone(comparisonFixture);x.responses[0].outputTokens=0;
 const req=modelComparisonRequest(x);
 assert.equal(req.components[0].content.items.find(i=>i.key==='출력 토큰').value,'0개');
 assert.equal(req.components[1].content.items.find(i=>i.key==='출력 토큰').value,'기록 없음');
 assert.throws(()=>normalizeModelComparison({...x,responses:[x.responses[0],{...x.responses[1],answer:'fake'}]}),TypeError);
 for(const mode of ['light','dark']){
  const r=assembleDesign(modelComparisonRequest(x,{mode}),{include:['standalone','blueprint','css']});assert.equal(r.ok,true,JSON.stringify(r.errors));
  const v=r.value.candidates[0].value;const replay=compileBlueprint(v.blueprint,{include:['html','css']});assert.equal(replay.ok,true);assert.equal(replay.value.html,v.standalone);assert.equal(replay.value.css,v.css);
 }
});

test('maximal valid eight-node run maps to a 28-edge draft without losing edges',()=>{
 const steps=Array.from({length:8},(_,i)=>({id:'n'+i,label:'단계 '+i,dependsOn:Array.from({length:i},(_,j)=>'n'+j)}));
 const draft=workflowDraftFromRun(steps);assert.equal(draft.edges.length,28);assert.equal(draft.nodes.length,8);
});
