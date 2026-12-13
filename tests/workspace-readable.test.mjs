import test from 'node:test';
import assert from 'node:assert/strict';
import {WORKSPACE_SPECIMENS,WORKSPACE_BOARDS,assembleWorkspaceSpecimen,assembleWorkspaceBoard} from '../src/service/index.mjs';
test('explicit workspace 2 preserves original evidence and exact replay; rejects unknown versions',()=>{
 for(const p of WORKSPACE_SPECIMENS)for(const mode of ['light','dark']){
  const q={version:1,id:p.id,mode},a=assembleWorkspaceSpecimen(q),b=assembleWorkspaceSpecimen({...q,version:2});
  assert.ok(a.ok&&b.ok,p.id);
  assert.equal(b.value.request.version,2);assert.deepEqual(a.value.envelope,b.value.envelope);assert.deepEqual(a.value.baseBlueprint,b.value.baseBlueprint);
  assert.notEqual(a.value.standalone,b.value.standalone);assert.deepEqual(assembleWorkspaceSpecimen(b.value.request),b);
  assert.deepEqual(assembleWorkspaceSpecimen(q),a);
 }
 assert.equal(assembleWorkspaceSpecimen({version:3,id:WORKSPACE_SPECIMENS[0].id,mode:'light'}).ok,false);
});
test('workspace 2 boards retain each isolated child replay request',()=>{
 for(const p of WORKSPACE_BOARDS){
  const q={version:2,mode:'dark',layout:'columns',items:p.items},r=assembleWorkspaceBoard(q);assert.ok(r.ok,p.id);
  assert.deepEqual(r.value.envelope,q);assert.deepEqual(r.value.panels.map(p=>p.request.version),[2,2,2]);assert.deepEqual(assembleWorkspaceBoard(r.value.envelope),r);
  assert.equal((r.value.standalone.match(/<iframe sandbox="allow-scripts"/g)||[]).length,3);assert.ok(!r.value.standalone.includes('allow-same-origin'));
 }
});
