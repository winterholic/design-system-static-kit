import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleAgentRun,assembleServiceTopology,assembleTimeline,assembleSpatial,assembleTradeWorkspace,assembleCivicLearningWorkspace,assembleExpressionWorkspace,assembleWorkspaceSpecimen,assembleWorkspaceBoard} from '@winterholic/design-system-static-kit/service';
import {createWorkspaceCompileCache} from './workspace-compile-cache.mjs';
const groups=[
 ['agent-runs','approval',assembleAgentRun],['topology','order',assembleServiceTopology],['timeline','project',assembleTimeline],['spatial','seat',assembleSpatial],['trade','ledger',assembleTradeWorkspace],['civic-learning','assessment',assembleCivicLearningWorkspace],['expression','waveform',assembleExpressionWorkspace]
];
test('specialist and library share one canonical compile with exact specialist value and envelope',()=>{
 let calls=0;const c=createWorkspaceCompileCache({onCompile:()=>calls++});
 for(const [group,preset,build] of groups)for(const mode of ['light','dark']){
  const id=group+':'+preset,expected=build({preset,mode});assert.equal(expected.ok,true,id);
  const before=calls;
  const a=mode==='light'?c.specialist(group,preset,mode):c.specimen(id,mode,1);
  assert.equal(a.ok,true,id);
  const b=c.specialist(group,preset,mode),s=c.specimen(id,mode,1);
  assert.deepEqual(b,expected,id);
  assert.deepEqual(s,assembleWorkspaceSpecimen({id,mode,version:1}),id);
  assert.equal(calls,before+1,id+' compiled more than once');
 }
 assert.equal(calls,14);
});
test('version, mode, board layout and ordered items remain distinct; board budget cannot evict specimens',()=>{
 let calls=0;const c=createWorkspaceCompileCache({onCompile:()=>calls++,boardBudget:{maxEntries:1,maxBytes:8*1024*1024}});
 const id='timeline:project',other='trade:ledger',a=c.specimen(id,'light'),b=c.specimen(id,'light',2);
 assert.ok(a.ok&&b.ok);assert.notEqual(a.value.standalone,b.value.standalone);assert.equal(calls,2);
 const dark=c.specimen(id,'dark');assert.ok(dark.ok);assert.equal(calls,3);
 for(const [layout,items] of [['columns',[id,other]],['stack',[id,other]],['stack',[other,id]]]){
  const r=c.board('light',layout,items,2);assert.ok(r.ok);assert.deepEqual(r,assembleWorkspaceBoard({version:2,mode:'light',layout,items}));
  assert.equal(c.board('light',layout,items,2),r);
 }
 assert.equal(calls,7);assert.equal(c.stats().boards.entries,1);assert.equal(c.specimen(id,'light'),a);assert.equal(c.specimen(id,'light',2),b);assert.equal(c.specimen(id,'dark'),dark);assert.equal(calls,7);
});
test('failed requests never enter shared cache, oversized entries remain uncached and hot entries are retained',()=>{
 let calls=0;
 const buildSpecimen=q=>q.id==='invalid'?{ok:false,errors:[]}:{ok:true,value:{standalone:q.id==='huge'?'x'.repeat(2000):q.id,request:q,meta:{id:q.id}}};
 const c=createWorkspaceCompileCache({onCompile:()=>calls++,buildSpecimen,specimenBudget:{maxEntries:2,maxBytes:512}});
 const a=c.specimen('a','light');c.specimen('b','light');assert.equal(c.specimen('a','light'),a);c.specimen('c','light');assert.equal(c.specimen('a','light'),a);c.specimen('b','light');assert.equal(calls,4);
 c.specimen('huge','light');c.specimen('huge','light');c.specimen('invalid','light');c.specimen('invalid','light');
 assert.equal(calls,8);assert.equal(c.stats().specimens.entries,2);assert.ok(c.stats().specimens.bytes<=512);
});

test('overlapping boards reuse warmed exact specimens, including after layout and order changes',()=>{
 let calls=0,children=0,boards=0;
 const c=createWorkspaceCompileCache({onCompile:()=>calls++,buildSpecimen:q=>{children++;return assembleWorkspaceSpecimen(q,{retainForBoard:true});},buildBoard:(q,opts)=>{boards++;return assembleWorkspaceBoard(q,opts);}});
 const items=['timeline:project','trade:ledger','expression:waveform'];
 assert.ok(c.specimen(items[0],'light',2).ok);
 for(const [layout,order] of [['columns',items],['stack',items],['stack',[items[2],items[0],items[1]]]]){
  const r=c.board('light',layout,order,2);
  assert.deepEqual(r,assembleWorkspaceBoard({version:2,mode:'light',layout,items:order}));
  assert.equal(children,3);
 }
 assert.equal(boards,3);assert.equal(calls,6);
 const before=children;
 assert.equal(c.board('light','stack',[items[0],items[0]],2).ok,false);
 assert.equal(children,before,'invalid board must not resolve any child');
});
