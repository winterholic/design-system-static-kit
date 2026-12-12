import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeFulfillment,planFulfillment} from '../src/platform/families/fulfillment-model.mjs';
import {assembleFulfillment,replayFulfillment} from '../src/platform/families/fulfillment-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {partialOrder as p,unshippedOrder} from './fixtures/fulfillment-fixtures.mjs';
test('allocation and returns conserve quantities without double counting or inferring refunds',()=>{
 const t=planFulfillment(p).totals;assert.deepEqual(t,{ordered:7,cancelled:1,packed:0,shipped:1,delivered:3,lost:1,unallocated:1,returnPending:1,returned:1,refund:35000});
 assert.equal(t.cancelled+t.packed+t.shipped+t.delivered+t.lost+t.unallocated,t.ordered);
 assert.equal(planFulfillment(unshippedOrder).totals.unallocated,6);
 assert.throws(()=>normalizeFulfillment({...p,shipments:[...p.shipments,{...p.shipments[0],id:'extra'}]}),/exceeds/);
 assert.throws(()=>normalizeFulfillment({...p,returns:[...p.returns,{...p.returns[0],id:'extra'}]}),/exceeds/);
 assert.throws(()=>normalizeFulfillment({...p,returns:[{...p.returns[0],shipmentId:'box-b'}]}),/delivered/);
 assert.throws(()=>normalizeFulfillment({...p,returns:[{...p.returns[0],refund:39001}]}),/refund/);
 assert.throws(()=>normalizeFulfillment({...p,returns:[{...p.returns[1],refund:1}]}),/refund/);
});
test('read-only Core assembly, exact envelope replay and generated runtime',()=>{
 for(const x of [p,unshippedOrder])for(const mode of ['light','dark']){
  const r=assembleFulfillment(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayFulfillment(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
 }
 const c=spawnSync(process.execPath,['scripts/generate-fulfillment-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
});
