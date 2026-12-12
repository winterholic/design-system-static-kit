import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeServiceTopology,planServiceTopology,serviceTopologyRequest} from '../src/platform/families/service-topology-model.mjs';
import {assembleServiceTopology,replayServiceTopology} from '../src/platform/families/service-topology-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {normalizeWorkflowDraft} from '../src/platform/families/workflow-draft-model.mjs';
import {serviceTopologyFixture as f,isolatedTopology} from './fixtures/service-topology-fixtures.mjs';
test('observed cycles are condensed, unknown links and states preserved; workflow cycles still rejected',()=>{
 const p=planServiceTopology(f);assert.equal(p.groups.length,4);assert.deepEqual(p.groups.find(g=>g.cyclic).members,['orders','stock']);assert.equal(p.edges.length,3);assert.deepEqual(p.links,f.links);assert.deepEqual(planServiceTopology(structuredClone(f)),p);
 assert.throws(()=>normalizeServiceTopology({...f,links:[...f.links,{from:'stock',to:'missing',status:'observed'}]}),TypeError);
 assert.throws(()=>normalizeServiceTopology({...f,links:[...f.links,f.links[0]]}),TypeError);
 assert.throws(()=>normalizeWorkflowDraft({nodes:['a','b'].map(id=>({id,label:id,input:'control',output:'control'})),edges:[{from:'a',to:'b'},{from:'b',to:'a'}]}),/순환/);
 assert.equal(serviceTopologyRequest(f).content.kpis[1].value,'1');assert.equal(serviceTopologyRequest(f).content.kpis[2].value,'1');
 assert.equal(planServiceTopology(isolatedTopology).edges.length,0);
});
test('real Core assembly, base Blueprint replay and enhanced envelope replay',()=>{
 for(const x of [f,isolatedTopology])for(const mode of ['light','dark']){
  const r=assembleServiceTopology(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));const v=r.value;
  assert.equal(compileBlueprint(v.baseBlueprint,{include:['html']}).ok,true);
  assert.deepEqual(replayServiceTopology(JSON.parse(JSON.stringify(v.envelope))).value,v);
  assert.match(v.standalone,/topology-groups/);
 }
 const r=spawnSync(process.execPath,['scripts/generate-topology-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
});
