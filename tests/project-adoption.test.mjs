import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,readFile,writeFile,readdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createBlueprint} from '../src/catalog.mjs';
import {writeOutput,checkOutput,filenames} from '../scripts/output.mjs';
import {planAdoption,applyAdoption} from '../scripts/project-adoption.mjs';

async function fixture(t){
  const dir=await mkdtemp(join(tmpdir(),'kit-adopt-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const source=join(dir,'export'),project=join(dir,'project');
  await mkdir(source);await mkdir(project);await mkdir(join(project,'public'));
  await writeFile(join(project,'app.js'),'// untouched');
  const blueprint=createBlueprint('saas-landing');
  await writeOutput(blueprint,join(source,'one'));
  await writeOutput(blueprint,join(source,'two'));
  return {dir,source,project,request:{pages:[{source:'one',target:'public/one'},{source:'two',target:'public/two'}]}};
}
test('dry run is read-only, deterministic and apply preserves exact bytes and project files',async t=>{
  const {source,project,request}=await fixture(t);
  const plan=await planAdoption(request,source,project);
  assert.equal(plan.ok,true,JSON.stringify(plan));
  assert.deepEqual(plan,await planAdoption(request,source,project));
  assert.deepEqual(await readdir(join(project,'public')),[]);
  const result=await applyAdoption(request,source,project,plan.value.digest);
  assert.equal(result.ok,true,JSON.stringify(result));
  for(const id of ['one','two']){
    const files=await checkOutput(join(project,'public',id));
    assert.deepEqual(Object.keys(files).sort(),filenames);
    for(const name of filenames)assert.equal(await readFile(join(source,id,name),'utf8'),files[name]);
  }
  assert.equal(await readFile(join(project,'app.js'),'utf8'),'// untouched');
  assert.equal((await applyAdoption(request,source,project,plan.value.digest)).errors[0].code,'ADOPT_EXISTS');
});
test('tampered source and existing second destination reject entire batch without writes',async t=>{
  const {source,project,request}=await fixture(t);
  const plan=await planAdoption(request,source,project);
  assert.equal(plan.ok,true,JSON.stringify(plan));
  const file=join(source,'two','index.html'),before=await readFile(file,'utf8');
  await writeFile(file,before+'<!-- tampered -->');
  assert.equal((await applyAdoption(request,source,project,plan.value.digest)).errors[0].code,'ADOPT_SOURCE');
  assert.deepEqual(await readdir(join(project,'public')),[]);
  await writeFile(file,before);
  await mkdir(join(project,'public','two'));await writeFile(join(project,'public','two','note'),'keep');
  assert.equal((await applyAdoption(request,source,project,plan.value.digest)).errors[0].code,'ADOPT_EXISTS');
  assert.deepEqual(await readdir(join(project,'public')),['two']);
  assert.equal(await readFile(join(project,'public','two','note'),'utf8'),'keep');
});
test('rejects stale digest, unsafe paths, overlapping targets and missing parents',async t=>{
  const {source,project,request}=await fixture(t);
  const plan=await planAdoption(request,source,project);
  assert.equal(plan.ok,true,JSON.stringify(plan));
  const changed=structuredClone(request);changed.pages[0].target='public/new';
  assert.equal((await applyAdoption(changed,source,project,plan.value.digest)).errors[0].code,'ADOPT_STALE');
  for(const target of ['../escape','public/../escape','/abs','public\\escape','public/.git','public/con','public/One','public/one','public/one/child']){
    const bad=structuredClone(request);bad.pages[1].target=target;
    assert.equal((await planAdoption(bad,source,project)).ok,false,target);
  }
  const missing=structuredClone(request);missing.pages[1].target='missing/two';
  assert.equal((await planAdoption(missing,source,project)).errors[0].code,'ADOPT_TARGET');
  assert.deepEqual(await readdir(join(project,'public')),[]);
});
test('symlinked source and destination parents are refused',async t=>{
  const {dir,source,project,request}=await fixture(t);
  const outside=join(dir,'outside');await mkdir(outside);
  await symlink(outside,join(project,'link'),process.platform==='win32'?'junction':'dir');
  const bad=structuredClone(request);bad.pages[1].target='link/two';
  assert.equal((await planAdoption(bad,source,project)).errors[0].code,'ADOPT_TARGET');
  await symlink(join(source,'one'),join(source,'linked'),process.platform==='win32'?'junction':'dir');
  bad.pages[1]={source:'linked',target:'public/two'};
  assert.equal((await planAdoption(bad,source,project)).errors[0].code,'ADOPT_SOURCE');
  assert.deepEqual(await readdir(outside),[]);
});
test('CLI emits machine-readable plan and apply results for a single-page root',async t=>{
  const {dir,source,project}=await fixture(t);
  const mapping=join(dir,'map.json');
  await writeFile(mapping,JSON.stringify({pages:[{source:'.',target:'public/demo'}]}));
  const run=(command,...args)=>spawnSync(process.execPath,['scripts/adopt-cli.mjs',command,mapping,join(source,'one'),project,...args],{encoding:'utf8',timeout:60000});
  const planned=run('plan');assert.equal(planned.status,0,planned.stderr||planned.stdout);
  const digest=JSON.parse(planned.stdout).value.digest;
  const applied=run('apply',digest);assert.equal(applied.status,0,applied.stderr||applied.stdout);
  assert.equal(JSON.parse(applied.stdout).stage,'verified');
  await checkOutput(join(project,'public','demo'));
});
