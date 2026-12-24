/** Actual selected direct layout-part specimen proof; not a general page Blueprint claim. */
import {createHash} from 'node:crypto';
import {assembleComponents} from '../../src/service/index.mjs';
import {LAYOUT_PART_SCHEMA,LAYOUT_PART_DEVICES,layoutPartChoices,layoutPartSelection,layoutPartHref,layoutPartResult,layoutPartSpecimen} from '../../apps/web/features/platform/layout-parts-studio.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex').slice(0,16);
const scope='standalone-layout-part-specimen';
export function layoutPartSpecimenProof(id){
 const part=layoutPartChoices().find(c=>c.id===id);
 if(!part)return null;
 const modes=[];
 for(const mode of ['light','dark']){
  const outputs=[];
  for(const option of part.options){
   const selected=layoutPartSelection(new URLSearchParams({part:id,option:option.id,mode,device:'390'}));
   const output=selected&&layoutPartResult(selected);
   if(!output?.ok)return {scope,ok:false,reason:output?.reason??'registered selection failed',modes};
   const files=output.files,request=JSON.parse(files['request.json']),assembly=JSON.parse(files['assembly.json']),manifest=JSON.parse(files['manifest.json']);
   const replay=layoutPartSpecimen(request),core=assembleComponents(assembly,{include:['standalone']});
   const exactRequest=request.schema===LAYOUT_PART_SCHEMA&&request.part===id&&request.option===option.id&&request.mode===mode&&assembly.layouts.length===1&&assembly.layouts[0].component===id;
   const rendered=Boolean(core.ok&&files['index.html']===core.value.standalone&&files['tokens.css']===core.value.css+'\n'&&core.value.html.includes('data-component="'+id+'"')&&manifest.scope===scope&&JSON.stringify(manifest.coreManifest)===JSON.stringify(core.value.manifest));
   const replayed=replay.ok&&JSON.stringify(replay.files)===JSON.stringify(files);
   const widthRoundtrip=LAYOUT_PART_DEVICES.every(device=>{
    const next=layoutPartSelection(new URL(layoutPartHref({...selected,device}),'https://local.invalid').searchParams);
    return next?.part===id&&next.option===option.id&&next.mode===mode&&next.device===device;
   });
   const runtime=id!=='component:resizable-panel'||Boolean(core.ok&&core.value.html.includes('data-resizable-handle')&&core.value.script.includes('ArrowLeft')&&core.value.script.includes('aria-valuenow'));
   const invalid=layoutPartSpecimen({...request,option:'unsupported'});
   const invalidRejected=!invalid.ok&&!invalid.files;
   outputs.push({option:option.id,ok:Boolean(exactRequest&&rendered&&replayed&&widthRoundtrip&&runtime&&invalidRejected),exactRequest,rendered,replayed,widthRoundtrip,runtime,invalidRejected,outputHash:hash(files['index.html']+files['tokens.css'])});
  }
  const distinctOptions=new Set(outputs.map(o=>o.outputHash)).size===part.options.length;
  modes.push({mode,ok:distinctOptions&&outputs.every(o=>o.ok),distinctOptions,outputs});
 }
 return {scope,ok:modes.every(m=>m.ok),pageBlueprint:false,modes};
}
