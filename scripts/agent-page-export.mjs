// Agent-oriented export: one approved page, one replayable managed directory.
import {mkdir,open,unlink,rmdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {assembleDesign,validateBlueprint,compileBlueprint} from '../src/service/index.mjs';
import {checkOutput,filenames} from './output.mjs';

const digest=text=>createHash('sha256').update(text).digest('hex');
const failure=(stage,code,path,message,hint)=>({ok:false,stage,errors:[{code,path,message,hint}]});
const rejected=(stage,result)=>({...result,stage});

/** Export only after Core approves the assembly and exact Blueprint replay.
 *  The output directory must not already exist; the caller's files are never replaced.
 *  No network or arbitrary HTML/CSS input. A rejected request produces no output.
 */
function prepareAgentPage(request){
  if(!request||typeof request!=='object'||Array.isArray(request))return failure('request','BAD_REQUEST','$','Expected a page request object.','Use the platform assemble request contract.');
  if(Object.hasOwn(request,'include')||(request.candidates!==undefined&&request.candidates!==1))return failure('request','BAD_REQUEST','$','Export requires exactly one candidate and owns the output projection.','Remove include and set candidates to 1 or omit it.');
  const input={...request,candidates:1};
  const assembly=assembleDesign(input,{include:['blueprint','standalone','css']});
  if(!assembly.ok)return rejected('assemble',assembly);
  const candidate=assembly.value.candidates[0];
  if(assembly.value.candidates.length!==1||!candidate?.quality?.ok||!candidate.value?.blueprint)return failure('assemble','EXPORT_NOT_APPROVED','$','No single approved candidate.','Inspect the assembly diagnostics and requested materials.');
  const blueprint=candidate.value.blueprint;
  const validation=validateBlueprint(blueprint);
  if(!validation.ok)return rejected('validate',validation);
  const replay=compileBlueprint(blueprint,{include:['html','css','files'],hash:{algorithm:'sha256',digest}});
  if(!replay.ok)return rejected('compile',replay);
  const files=replay.value.files;
  if(replay.value.html!==candidate.value.standalone||replay.value.css!==candidate.value.css||
    !files||Object.keys(files).sort().join('|')!==filenames.join('|')||
    files['index.html']!==replay.value.html||files['tokens.css']!==replay.value.css)
    return failure('replay','EXPORT_REPLAY_MISMATCH','$','Assembly and compiled output differ.','Do not export; report the input and replay discrepancy.');
  return {ok:true,files,report:{files:[...filenames],candidate:candidate.id,fingerprint:candidate.fingerprint,integrity:JSON.parse(files['manifest.json']).integrity,quality:candidate.quality},warnings:assembly.warnings,catalogVersion:assembly.catalogVersion,contractVersion:assembly.contractVersion};
}

const validDirectory=directory=>typeof directory==='string'&&directory.trim().length>0&&!directory.includes('\0');
const invalidDirectory=()=>failure('request','BAD_REQUEST','$out','Expected a nonempty output path.','Choose a new directory inside an existing parent.');
async function removeOwnedPage(out,names){
  let clean=true;
  for(const name of names){
    try{await unlink(join(out,name));}catch(e){if(e.code!=='ENOENT')clean=false;}
  }
  try{await rmdir(out);}catch(e){if(e.code!=='ENOENT')clean=false;}
  return clean;
}
async function writePreparedPage(prepared,out){
  const created=[];
  try{await mkdir(out);}catch(e){
    return failure('write','EXPORT_DIRECTORY','$out',e.code==='EEXIST'?'Output directory already exists.':'Cannot create output directory.','Choose a new path inside an existing parent directory.');
  }
  try{
    for(const name of filenames){
      // Track the file immediately after exclusive creation, including partial-write failures.
      const handle=await open(join(out,name),'wx');
      created.push(name);
      try{await handle.writeFile(prepared.files[name]);}finally{await handle.close();}
    }
    await checkOutput(out);
  }catch{
    const cleanupComplete=await removeOwnedPage(out,created);
    return {...failure('write','EXPORT_WRITE_FAILED','$out','Could not write and verify the managed files.','Inspect the output path and retry with a new directory.'),cleanupComplete};
  }
  return {ok:true,stage:'verified',value:{directory:out,...prepared.report},warnings:prepared.warnings,catalogVersion:prepared.catalogVersion,contractVersion:prepared.contractVersion};
}

export async function exportAgentPage(request,directory){
  if(!validDirectory(directory))return invalidDirectory();
  const prepared=prepareAgentPage(request);
  if(!prepared.ok)return prepared;
  return writePreparedPage(prepared,resolve(directory));
}

export const maxBatchPages=12;
const portableSlug=/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const reservedSlug=/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/;
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));
const onlyKeys=(value,keys)=>Object.keys(value).every(key=>keys.includes(key));
const batchInvalid=(path,message)=>failure('request','BAD_BATCH_REQUEST',path,message,'Use a pages array with unique lowercase portable IDs and one assembly request per page.');

/** Independent verified pages, not a multipage application/router.
 * Every page is approved and replayed before creating the new output directory.
 * On a write failure, only files owned by this invocation are cleaned up.
 */
export async function exportAgentPages(batch,directory){
  if(!validDirectory(directory))return invalidDirectory();
  if(!plain(batch)||!onlyKeys(batch,['pages'])||!Array.isArray(batch.pages)||batch.pages.length<1||batch.pages.length>maxBatchPages)
    return batchInvalid('$.pages','Expected 1–'+maxBatchPages+' pages and no extra batch fields.');
  const ids=new Set();
  for(const [i,page] of batch.pages.entries()){
    const path='$.pages['+i+']';
    if(!plain(page)||!onlyKeys(page,['id','request'])||!plain(page.request))
      return batchInvalid(path,'Expected exactly an id and a page assembly request.');
    if(typeof page.id!=='string'||!portableSlug.test(page.id)||reservedSlug.test(page.id)||ids.has(page.id))
      return batchInvalid(path+'.id','Page ID must be a unique portable lowercase slug (1–64 characters).');
    ids.add(page.id);
  }
  const prepared=[];
  for(const [i,page] of batch.pages.entries()){
    const result=prepareAgentPage(page.request);
    if(!result.ok)return {...result,page:{id:page.id,index:i}};
    prepared.push({id:page.id,result});
  }
  const out=resolve(directory);
  try{await mkdir(out);}catch(e){
    return failure('write','EXPORT_DIRECTORY','$out',e.code==='EEXIST'?'Output directory already exists.':'Cannot create output directory.','Choose a new path inside an existing parent directory.');
  }
  const pages=[];
  for(const [i,page] of prepared.entries()){
    const result=await writePreparedPage(page.result,join(out,page.id));
    if(!result.ok){
      let cleanupComplete=result.cleanupComplete!==false;
      for(const previous of pages){
        if(!await removeOwnedPage(previous.value.directory,filenames))cleanupComplete=false;
      }
      try{await rmdir(out);}catch(e){if(e.code!=='ENOENT')cleanupComplete=false;}
      return {...result,page:{id:page.id,index:i},cleanupComplete};
    }
    pages.push({id:page.id,...result});
  }
  return {ok:true,stage:'verified',value:{directory:out,pages}};
}
