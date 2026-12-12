import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeCivicApplication,planCivicApplication,editCivicApplication} from '../src/platform/families/civic-model.mjs';
import {assembleCivicApplication,replayCivicApplication} from '../src/platform/families/civic-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {civicFixture as f,correctionCivic,restrictedCivic,completedCivic} from './fixtures/civic-fixtures.mjs';
test('required fields and correction checklist are atomic, permission and explicit confirmation enforced',()=>{
 assert.equal(planCivicApplication(f).blockers.length,4);
 assert.throws(()=>editCivicApplication(f,{kind:'submit',confirmed:true}),/필수/);
 const original=JSON.stringify(correctionCivic),ready=editCivicApplication(correctionCivic,{kind:'document',id:'proof',ready:true});
 assert.equal(planCivicApplication(ready).blockers.length,0);assert.equal(ready.state,'correction');
 assert.throws(()=>editCivicApplication(ready,{kind:'submit',confirmed:false}),/확인/);
 const submitted=editCivicApplication(ready,{kind:'submit',confirmed:true});assert.equal(submitted.state,'submitted');
 assert.throws(()=>editCivicApplication(submitted,{kind:'document',id:'proof',ready:false}),/종료/);
 assert.throws(()=>editCivicApplication(restrictedCivic,{kind:'document',id:'proof',ready:true}),/읽기 전용/);
 assert.equal(JSON.stringify(correctionCivic),original);
 assert.throws(()=>normalizeCivicApplication({...f,state:'completed'}),/complete/);
 assert.throws(()=>normalizeCivicApplication({...f,name:'actual person'}),/synthetic/);
 assert.throws(()=>editCivicApplication(f,{kind:'field',field:'__proto__',value:'facility'}),/field/);
});
test('actual Core, deterministic snapshot and canonical runtime',()=>{
 for(const x of [f,correctionCivic,restrictedCivic,completedCivic])for(const mode of ['light','dark']){
  const r=assembleCivicApplication(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayCivicApplication(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
 }
 const c=spawnSync(process.execPath,['scripts/generate-civic-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
});
