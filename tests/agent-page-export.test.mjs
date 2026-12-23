import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {exportAgentPage} from '../scripts/agent-page-export.mjs';
import {checkOutput,filenames} from '../scripts/output.mjs';
import {assembleDesign} from '../src/service/index.mjs';
import {API_WORKSPACE_PRESETS} from '../apps/web/features/platform/workspace-presets.mjs';
import {mcpConnect,rest,root,sha256,workdir,cleanup} from './channel-support.mjs';

const requests=[
 ['api-success',API_WORKSPACE_PRESETS.success],
 ['api-pending',API_WORKSPACE_PRESETS.pending],
 ['commerce',{purpose:'commerce',candidates:1,mode:'dark',content:{products:[{title:'가',price:'1원'},{title:'나',price:'2원'}]}}],
 ['editorial',{purpose:'editorial-docs',candidates:1,content:{title:'편집 견본',sections:[{title:'하나',body:'본문'}]}}],
 ['landing',{purpose:'saas-landing',content:{features:[{title:'A',body:'a'},{title:'B',body:'b'}]}}],
];
const cli=(args)=>spawnSync(process.execPath,['scripts/kit.mjs',...args],{cwd:root,encoding:'utf8',timeout:60000});
const read=(dir,name)=>readFileSync(join(dir,name),'utf8');

for(const [name,request] of requests)test('agent export creates the exact five managed files: '+name,async()=>{
 const dir=workdir();
 try{
  const out=join(dir,'result'),original=JSON.stringify(request);
  const result=await exportAgentPage(request,out);
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  assert.equal(result.stage,'verified');
  assert.equal(result.value.quality.ok,true);
  assert.deepEqual(readdirSync(out).sort(),filenames);
  assert.deepEqual(result.value.files,filenames);
  const checked=await checkOutput(out);
  const direct=assembleDesign({...request,candidates:1},{include:['blueprint','standalone','css']});
  assert.equal(direct.ok,true,JSON.stringify(direct.errors));
  const candidate=direct.value.candidates[0];
  assert.equal(checked['index.html'],candidate.value.standalone);
  assert.equal(checked['tokens.css'],candidate.value.css);
  assert.deepEqual(JSON.parse(checked['blueprint.json']),candidate.value.blueprint);
  assert.deepEqual(result.value.fingerprint,candidate.fingerprint);
  for(const [file,hash] of Object.entries(result.value.integrity.files))assert.equal(sha256(read(out,file)),hash,file);
  assert.equal(JSON.stringify(request),original,'the input remains unchanged');
  if(name==='api-success'){assert.match(checked['index.html'],/요청 정보/);assert.match(checked['index.html'],/응답 정보/);}
 }finally{cleanup(dir);}
});

test('agent workflow: correct invalid explicit placement, assemble via MCP and REST, export via CLI, replay and refuse tampering',async()=>{
 const dir=workdir(),client=await mcpConnect('modern');
 try{
  const bad=structuredClone(API_WORKSPACE_PRESETS.success);bad.components[0].slot='unknown-slot';
  const args={...bad,include:['blueprint','standalone','css']};
  const refused=await client.callTool({name:'assemble_design',arguments:args});
  const refusedRest=await rest('POST','/api/v1/assemble',{body:args});
  assert.equal(refused.isError,true);
  assert.equal(refused.structuredContent.ok,false);
  assert.deepEqual(refusedRest.json.errors,refused.structuredContent.errors);
  assert.ok(refused.structuredContent.errors.some(e=>e.path.startsWith('$.components')));
  const badFile=join(dir,'bad.json'),badOut=join(dir,'bad-output');
  writeFileSync(badFile,JSON.stringify(bad));
  const invalid=cli(['platform-export',badFile,'--out',badOut]);
  assert.equal(invalid.status,1,invalid.stderr);
  assert.equal(JSON.parse(invalid.stdout).stage,'assemble');
  assert.equal(existsSync(badOut),false);

  // Correct only the invalid slot; preserve the rest of the page content.
  const fixed=structuredClone(bad);fixed.components[0].slot=API_WORKSPACE_PRESETS.success.components[0].slot;
  fixed.content.title='Agent workflow review';
  const include=['blueprint','standalone','css'],good={...fixed,include};
  const viaMcp=await client.callTool({name:'assemble_design',arguments:good});
  const viaRest=await rest('POST','/api/v1/assemble',{body:good});
  assert.equal(viaMcp.isError,false,JSON.stringify(viaMcp.structuredContent?.errors));
  assert.equal(viaRest.status,200);
  assert.deepEqual(viaMcp.structuredContent,viaRest.json);
  const candidate=viaRest.json.value.candidates[0];
  const valid=await client.callTool({name:'validate_blueprint',arguments:{blueprint:candidate.value.blueprint}});
  assert.equal(valid.isError,false);
  assert.equal(valid.structuredContent.value.valid,true);
  const replay=await client.callTool({name:'compile_design',arguments:{blueprint:candidate.value.blueprint,include:['html','css'],html:'full'}});
  assert.equal(replay.isError,false);
  assert.equal(replay.structuredContent.value.html,candidate.value.standalone);
  assert.equal(replay.structuredContent.value.css,candidate.value.css);

  const file=join(dir,'request.json'),out=join(dir,'output');
  writeFileSync(file,JSON.stringify(fixed));
  const exported=cli(['platform-export',file,'--out',out]);
  assert.equal(exported.status,0,exported.stderr||exported.stdout);
  const report=JSON.parse(exported.stdout);
  assert.equal(report.stage,'verified');
  assert.deepEqual(report.value.fingerprint,candidate.fingerprint);
  assert.equal(read(out,'index.html'),candidate.value.standalone);
  assert.match(read(out,'index.html'),/Agent workflow review/);
  assert.equal(cli(['check',out]).status,0);
  const original=read(out,'index.html');
  const overwrite=cli(['platform-export',file,'--out',out]);
  assert.equal(overwrite.status,1);
  assert.equal(JSON.parse(overwrite.stdout).errors[0].code,'EXPORT_DIRECTORY');
  assert.equal(read(out,'index.html'),original);
  writeFileSync(join(out,'index.html'),original+'<!-- changed -->');
  assert.equal(cli(['check',out]).status,1);
 }finally{await client.close();cleanup(dir);}
});

test('agent export rejects ambiguous selection and existing destinations without modifying caller files',async()=>{
 const dir=workdir();
 try{
  const dest=join(dir,'existing');mkdirSync(dest);writeFileSync(join(dest,'note.txt'),'keep');
  const invalid=await exportAgentPage({...API_WORKSPACE_PRESETS.success,candidates:2},join(dir,'ambiguous'));
  assert.equal(invalid.ok,false);assert.equal(invalid.stage,'request');assert.equal(existsSync(join(dir,'ambiguous')),false);
  const projection=await exportAgentPage({...API_WORKSPACE_PRESETS.success,include:['html']},join(dir,'projection'));
  assert.equal(projection.ok,false);assert.equal(existsSync(join(dir,'projection')),false);
  const existing=await exportAgentPage(API_WORKSPACE_PRESETS.success,dest);
  assert.equal(existing.ok,false);assert.equal(existing.errors[0].code,'EXPORT_DIRECTORY');
  assert.deepEqual(readdirSync(dest),['note.txt']);assert.equal(read(dest,'note.txt'),'keep');
 }finally{cleanup(dir);}
});
