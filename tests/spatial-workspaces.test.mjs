import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeSpatial,planSpatial,toggleSpatialSelection} from '../src/platform/families/spatial-model.mjs';
import {assembleSpatial,replaySpatial} from '../src/platform/families/spatial-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {seatLayout as s,locationLayout as l,emptyLocation} from './fixtures/spatial-fixtures.mjs';
test('seat selection is local, bounded and reversible; unavailable seats cannot be selected',()=>{
 const snapshot=JSON.stringify(s);let x=toggleSpatialSelection(s,[],'s1');x=toggleSpatialSelection(s,x,'s2');assert.deepEqual(x,['s1','s2']);
 assert.throws(()=>toggleSpatialSelection(s,x,'s4'),/한도/);assert.throws(()=>toggleSpatialSelection(s,[],'s3'),/선택할 수/);
 assert.deepEqual(toggleSpatialSelection(s,x,'s1'),['s2']);assert.equal(JSON.stringify(s),snapshot);
 assert.throws(()=>normalizeSpatial({...s,points:[...s.points,{...s.points[0],id:'duplicate'}]}),/Duplicate coordinate/);
});
test('missing location is never plotted or silently repaired; routes remain explicit',()=>{
 const p=planSpatial(l);assert.equal(p.points.find(x=>x.id==='missing').positionLabel,'좌표 없음');assert.deepEqual(p.routes[0].coordinates,[[1.5,1.5],[4.5,.5],[6.5,3.5]]);
 assert.throws(()=>normalizeSpatial({...l,routes:[{...l.routes[0],pointIds:['hub','missing']}]}),/route/);
 assert.deepEqual(toggleSpatialSelection(l,['hub'],'missing'),['missing']);assert.equal(planSpatial(emptyLocation).points.length,0);
});
test('actual Core assembly and envelope replay; canonical browser source',()=>{
 for(const x of [s,l,emptyLocation])for(const mode of ['light','dark']){
  const r=assembleSpatial(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replaySpatial(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
 }
 const r=spawnSync(process.execPath,['scripts/generate-spatial-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
});
