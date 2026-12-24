import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {exportAgentPages,maxBatchPages} from '../scripts/agent-page-export.mjs';
import {checkOutput,filenames} from '../scripts/output.mjs';
import {API_WORKSPACE_PRESETS} from '../apps/web/features/platform/workspace-presets.mjs';
import {root,workdir,cleanup} from './channel-support.mjs';

const requests=()=>({pages:[
  {id:'api',request:structuredClone(API_WORKSPACE_PRESETS.success)},
  {id:'docs',request:{purpose:'editorial-docs',content:{title:'운영 가이드',sections:[{title:'시작',body:'업무 절차'}]}}}
]});
const cli=args=>spawnSync(process.execPath,['scripts/kit.mjs',...args],{cwd:root,encoding:'utf8',timeout:120000});

test('batch exports independent pages in input order with exact managed files and replay',async()=>{
  const dir=workdir();
  try{
    const batch=requests(),before=JSON.stringify(batch),out=join(dir,'pages');
    const r=await exportAgentPages(batch,out);
    assert.equal(r.ok,true,JSON.stringify(r));
    assert.equal(r.stage,'verified');
    assert.deepEqual(r.value.pages.map(p=>p.id),['api','docs']);
    assert.deepEqual(readdirSync(out).sort(),['api','docs']);
    for(const page of r.value.pages){
      assert.equal(page.ok,true);
      assert.equal(page.value.quality.ok,true);
      assert.deepEqual(readdirSync(page.value.directory).sort(),filenames);
      const checked=await checkOutput(page.value.directory);
      assert.deepEqual(JSON.parse(checked['manifest.json']).integrity,page.value.integrity);
    }
    assert.match(readFileSync(join(out,'docs','index.html'),'utf8'),/운영 가이드/);
    assert.equal(JSON.stringify(batch),before);
  }finally{cleanup(dir);}
});

test('invalid later page rejects whole batch before filesystem writes',async()=>{
  const dir=workdir();
  try{
    const batch=requests();batch.pages[1].request.candidates=2;
    const out=join(dir,'pages'),r=await exportAgentPages(batch,out);
    assert.equal(r.ok,false);assert.equal(r.stage,'request');
    assert.deepEqual(r.page,{id:'docs',index:1});
    assert.equal(existsSync(out),false);
    const bad=requests();bad.pages[1].request.purpose='unknown-purpose';
    const refused=await exportAgentPages(bad,out);
    assert.equal(refused.ok,false);assert.equal(refused.stage,'assemble');
    assert.deepEqual(refused.page,{id:'docs',index:1});
    assert.equal(existsSync(out),false);
  }finally{cleanup(dir);}
});

test('batch rejects malformed shape, traversal, duplicates, reserved names and excessive page count',async()=>{
  const dir=workdir();
  try{
    const out=join(dir,'pages');
    for(const id of ['../escape','a/b','A','-bad','bad-','CON','con','lpt1','a'.repeat(65),'api','']){
      const batch=requests();batch.pages[1].id=id;
      const r=await exportAgentPages(batch,out);
      assert.equal(r.ok,false,id);assert.equal(r.errors[0].code,'BAD_BATCH_REQUEST',id);
      assert.equal(existsSync(out),false);
    }
    for(const bad of [null,[],{pages:[]},{pages:requests().pages,other:true},{pages:Array.from({length:maxBatchPages+1},(_,i)=>({id:'p'+i,request:{}}))},{pages:[{id:'x',request:null}]}]){
      assert.equal((await exportAgentPages(bad,out)).ok,false);
      assert.equal(existsSync(out),false);
    }
  }finally{cleanup(dir);}
});

test('batch never replaces an existing destination and returns structured CLI input failures',async()=>{
  const dir=workdir();
  try{
    const out=join(dir,'existing');mkdirSync(out);writeFileSync(join(out,'note'),'keep');
    const result=await exportAgentPages(requests(),out);
    assert.equal(result.ok,false);assert.equal(result.errors[0].code,'EXPORT_DIRECTORY');
    assert.deepEqual(readdirSync(out),['note']);assert.equal(readFileSync(join(out,'note'),'utf8'),'keep');
    const file=join(dir,'broken.json');writeFileSync(file,'{');
    for(const command of ['platform-export','platform-export-batch']){
      const r=cli([command,file,'--out',join(dir,'new')]);
      assert.equal(r.status,1,r.stderr);assert.equal(JSON.parse(r.stdout).errors[0].code,'BAD_REQUEST_FILE');
      assert.equal(existsSync(join(dir,'new')),false);
    }
    writeFileSync(file,JSON.stringify(requests()));
    const r=cli(['platform-export-batch',file,'--out',join(dir,'new')]);
    assert.equal(r.status,0,r.stderr||r.stdout);
    assert.equal(JSON.parse(r.stdout).value.pages.length,2);
    assert.equal(cli(['check',join(dir,'new','api')]).status,0);
    assert.equal(cli(['check',join(dir,'new','docs')]).status,0);
  }finally{cleanup(dir);}
});
