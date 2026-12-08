import test from 'node:test';
import assert from 'node:assert/strict';
import {createRelationGraph,defineCheck} from '../src/platform/relations.mjs';
import {paletteSubtokenCheck} from '../src/platform/color.mjs';

const records=[
  {id:'palette:p',kind:'palette',relations:[]},
  {id:'subtoken-set:s',kind:'subtoken-set',relations:[]},
  {id:'palette:q',kind:'palette',relations:[]},
  {id:'type-system:t',kind:'type-system',relations:[]},
];
const registry={list:()=>records,get:id=>records.find(r=>r.id===id)};
const p=records[0].id,s=records[1].id,q=records[2].id,t=records[3].id;
test('cross-kind check reuse is per-check and preserves declared order and complete default context',()=>{
  let projectedCalls=0,fullCalls=0;
  const projected=defineCheck({id:'projected',kinds:['palette','subtoken-set'],reason:'pass',cacheContext:ctx=>({mode:ctx.mode}),run(a,b,ctx){projectedCalls++;return {ok:true,detail:{ids:[a.id,b.id],mode:ctx.mode}};}});
  const full=defineCheck({id:'full',kinds:['subtoken-set','palette'],reason:'pass',run(a,b,ctx){fullCalls++;return {ok:ctx.domainContext==='erp',reason:'domain rejected',detail:{ids:[a.id,b.id]}};}});
  const graph=createRelationGraph(registry,{checks:[projected,full]});
  const ctx={mode:'light',domainContext:'erp'};
  const first=graph.runChecks(p,s,ctx);
  assert.deepEqual(first.map(r=>[r.check,r.a,r.b,r.ok]),[['projected',p,s,true],['full',s,p,true]]);
  first[0].detail.ids.push('mutated');
  const reverse=graph.runChecks(s,p,ctx);
  assert.deepEqual(reverse[0].detail.ids,[p,s]);
  assert.deepEqual([projectedCalls,fullCalls],[1,1]);
  const different=graph.runChecks(p,s,{mode:'light',domainContext:'other'});
  assert.equal(different[1].ok,false);assert.equal(different[1].reason,'domain rejected');
  assert.deepEqual([projectedCalls,fullCalls],[1,2]);
  graph.runChecks(p,s,{mode:'dark',domainContext:'erp'});
  assert.deepEqual([projectedCalls,fullCalls],[2,3]);
  assert.deepEqual(graph.runChecks(t,p,ctx),[]);
  assert.deepEqual(graph.runChecks('missing',s,ctx),[]);
  assert.deepEqual([projectedCalls,fullCalls],[2,3]);
});
test('same-kind checks remain directional and duplicate check identifiers remain independent',()=>{
  let calls=0;
  const make=detail=>defineCheck({id:'direction',kinds:['palette','palette'],reason:'pass',run(a,b){calls++;return {ok:true,detail:[a.id,b.id,detail]};}});
  const graph=createRelationGraph(registry,{checks:[make(1),make(2)]});
  assert.deepEqual(graph.runChecks(p,q).map(r=>r.detail),[[p,q,1],[p,q,2]]);
  assert.deepEqual(graph.runChecks(q,p).map(r=>r.detail),[[q,p,1],[q,p,2]]);
  assert.equal(calls,4);graph.runChecks(p,q);assert.equal(calls,4);
});
test('real palette check projection preserves mode and distinguishes all-mode checks',()=>{
  const key=paletteSubtokenCheck.cacheContext;
  assert.deepEqual(key({mode:'light',context:'dashboard',domainContext:'erp'}),key({mode:'light',context:'landing'}));
  assert.notDeepEqual(key({mode:'light'}),key({mode:'dark'}));
  assert.notDeepEqual(key({mode:'light'}),key({}));
  assert.deepEqual(key({mode:null}),key({}));
});
