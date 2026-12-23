// Agent-oriented export: one approved page, one replayable managed directory.
import {mkdir,writeFile,unlink,rmdir} from 'node:fs/promises';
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
export async function exportAgentPage(request,directory){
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
  const out=resolve(directory),created=[];
  try{await mkdir(out);}catch(e){
    return failure('write','EXPORT_DIRECTORY','$out',e.code==='EEXIST'?'Output directory already exists.':'Cannot create output directory.','Choose a new path inside an existing parent directory.');
  }
  try{
    for(const name of filenames){
      await writeFile(join(out,name),files[name],{flag:'wx'});
      created.push(name);
    }
    await checkOutput(out);
  }catch{
    for(const name of created)await unlink(join(out,name)).catch(()=>{});
    await rmdir(out).catch(()=>{});
    return failure('write','EXPORT_WRITE_FAILED','$out','Could not write and verify the managed files.','Inspect the output path and retry with a new directory.');
  }
  return {ok:true,stage:'verified',value:{directory:out,files:[...filenames],candidate:candidate.id,fingerprint:candidate.fingerprint,integrity:JSON.parse(files['manifest.json']).integrity,quality:candidate.quality},warnings:assembly.warnings,catalogVersion:assembly.catalogVersion,contractVersion:assembly.contractVersion};
}
