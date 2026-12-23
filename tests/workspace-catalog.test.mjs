import test from 'node:test';
import assert from 'node:assert/strict';
import {WORKSPACE_SPECIMENS,WORKSPACE_DOMAINS,WORKSPACE_BOARDS,listWorkspaceSpecimens,assembleWorkspaceSpecimen,assembleWorkspaceBoard,compileBlueprint} from '../src/service/index.mjs';
test('45 canonical specimens, 40 domain requirements, exact closed metadata and filters',()=>{
 assert.equal(WORKSPACE_SPECIMENS.length,45);assert.equal(WORKSPACE_DOMAINS.length,40);assert.equal(new Set(WORKSPACE_SPECIMENS.map(p=>p.id)).size,45);
 for(const d of WORKSPACE_DOMAINS){assert.ok(['task-candidate','related-only','gap'].includes(d.relation));for(const id of d.specimens)assert.ok(WORKSPACE_SPECIMENS.some(p=>p.id===id));}
 const r=listWorkspaceSpecimens({domain:'D30'});assert.equal(r.ok,true);assert.equal(r.value.items.length,3);assert.equal(listWorkspaceSpecimens({q:'파형'}).value.items.length,2);assert.equal(listWorkspaceSpecimens({group:'bogus'}).ok,false);
});
test('every canonical preset dispatches, base Blueprint remains compilable, exact replay',()=>{
 for(const p of WORKSPACE_SPECIMENS){const q={version:1,id:p.id,mode:'light'},r=assembleWorkspaceSpecimen(q);assert.equal(r.ok,true,p.id+JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint).ok,true);assert.deepEqual(assembleWorkspaceSpecimen(r.value.request).value,r.value);}
});
test('multi-document boards are sandboxed, order-preserving and deterministic',()=>{
 for(const p of WORKSPACE_BOARDS){const r=assembleWorkspaceBoard({version:1,mode:'dark',layout:'columns',items:p.items});assert.equal(r.ok,true,p.id+JSON.stringify(r.errors));assert.deepEqual(r.value.panels.map(x=>x.id),p.items);assert.equal((r.value.standalone.match(/<iframe sandbox="allow-scripts"/g)||[]).length,3);assert.ok(!r.value.standalone.includes('allow-same-origin'));assert.deepEqual(assembleWorkspaceBoard(r.value.envelope).value,r.value);}
 for(const q of [null,{version:1,mode:'light',layout:'columns',items:['topology:order','topology:order']},{version:1,mode:'light',layout:'columns',items:['topology:order','__proto__']},{version:1,mode:'light',layout:'columns',items:['topology:order']},{version:1,mode:'light',layout:'columns',items:['topology:order','timeline:project'],html:'<script>'}])assert.equal(assembleWorkspaceBoard(q).errors[0].code,'BAD_REQUEST');
});

test('board reuse accepts only exact Core-issued retained snapshots and never mutable caller data',()=>{
 for(const version of [1,2]){
  const q={version,mode:'dark',layout:'columns',items:['timeline:project','trade:ledger']};
  const canonical=assembleWorkspaceBoard(q);
  assert.ok(canonical.ok);
  const issued=q.items.map(id=>assembleWorkspaceSpecimen({version,id,mode:q.mode},{retainForBoard:true}));
  assert.ok(issued.every(r=>r.ok));
  const forged=structuredClone(issued[0]);forged.value.standalone='<script>forged()</script>';
  issued[0].value.standalone='<script>mutated()</script>';
  issued[0].value.request.id='wrong';
  issued[0].value.baseBlueprint={malicious:true};
  let visits=0;
  const opts={resolveSpecimen:child=>{visits++;return issued[q.items.indexOf(child.id)];}};
  const reused=assembleWorkspaceBoard(q,opts);assert.deepEqual(reused,canonical);assert.equal(visits,2);
  reused.value.panels[0].baseBlueprint={other:true};reused.value.panels[1].envelope.mode='light';
  assert.deepEqual(assembleWorkspaceBoard(q,opts),canonical);
  for(const resolveSpecimen of [()=>forged,()=>issued[0],()=>null,()=>{throw Error('cache unavailable');}]){
   assert.deepEqual(assembleWorkspaceBoard(q,{resolveSpecimen}),canonical);
  }
  assert.equal(assembleWorkspaceBoard({...q,items:[q.items[0],q.items[0]]},{resolveSpecimen:()=>{throw Error('must not be called');}}).errors[0].code,'BAD_REQUEST');
  assert.equal(assembleWorkspaceBoard(q,{resolveSpecimen:1}).errors[0].code,'BAD_REQUEST');
  assert.equal(assembleWorkspaceSpecimen({version,id:q.items[0],mode:q.mode},{retainForBoard:false}).errors[0].code,'BAD_REQUEST');
 }
});
