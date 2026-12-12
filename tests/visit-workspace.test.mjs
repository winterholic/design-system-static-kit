import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeVisits,maskVisitSnapshot,planVisits} from '../src/platform/families/visit-model.mjs';
import {assembleVisits,replayVisits} from '../src/platform/families/visit-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {visitFixture as f,emptyVisits,restrictedVisits} from './fixtures/visit-fixtures.mjs';
test('strict synthetic schema, missing versus restricted, no hidden measurement leakage',()=>{
 const p=planVisits(f);assert.deepEqual(p.counts,{visits:2,scheduled:1,missing:1,withheld:1});
 assert.deepEqual(maskVisitSnapshot(f),restrictedVisits);assert.equal(planVisits(restrictedVisits).counts.withheld,3);
 assert.throws(()=>normalizeVisits({...f,access:'restricted'}),/Restricted/);
 assert.throws(()=>normalizeVisits({...f,subject:'Patient Name'}),/synthetic/);
 assert.throws(()=>normalizeVisits({...f,name:'person'}),/synthetic/);
 assert.throws(()=>normalizeVisits({...f,visits:[{...f.visits[0],day:'2026-02-30'}]}),/visit/);
 assert.throws(()=>normalizeVisits({...f,appointments:[{...f.appointments[0],state:'scheduled'}]}),/completed/);
 assert.equal(planVisits(emptyVisits).counts.visits,0);
});
test('actual Core and replay across access states with no withheld values serialized',()=>{
 for(const x of [f,restrictedVisits,emptyVisits])for(const mode of ['light','dark']){
  const r=assembleVisits(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayVisits(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
  if(x.access==='restricted'){assert.ok(r.value.envelope.input.visits.flatMap(v=>v.measurements).every(m=>m.value===null));assert.ok(!r.value.standalone.includes('36.5 ℃'));assert.ok(!r.value.standalone.includes('72.0 kg'));}
 }
 const c=spawnSync(process.execPath,['scripts/generate-visit-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
});
