// Audit-only use of real Core paths. The base component harness adds the existing control runtime.
import {assembleDesign,compileBlueprint,assembleComponents,assembleExternalStudy} from '../../src/service/index.mjs';
import {assemblePlatform} from '../../src/platform/pipeline.mjs';
import {platformEnv} from '../../src/platform/compile.mjs';
import {controlRuntime} from '../../src/render.mjs';
import {REUSE_CASES} from '../../tests/fixtures/external-reuse-first.mjs';
const base={density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
function checked(r,label){if(!r.ok)throw Error(label+': '+JSON.stringify(r.errors??r.diagnostics));return r.value;}
export function renderReuseCase(preset,taskId,mode){
 if(!['light','dark'].includes(mode))throw Error('Unknown mode');
 const c=REUSE_CASES.find(x=>x.preset===preset),task=c?.tasks.find(t=>t.id===taskId);
 if(!task)throw Error('Unknown reuse task');
 const q=structuredClone(task.request);let registered,blueprint=null,request,scope;
 if(c.kind==='page'){
  request={...q,mode,background:c.target,candidates:1};
  const v=checked(assembleDesign(request,{include:['html','css','standalone','blueprint','manifest']}),'page assembly').candidates[0].value;
  blueprint=v.blueprint;const replay=checked(compileBlueprint(blueprint),'page replay');
  if(replay.html!==v.standalone||replay.css!==v.css)throw Error('Page replay differs');
  if(blueprint.materials?.background!==c.target)throw Error('Requested registered background lost');
  registered=v.standalone;scope='registered-page';
 }else if(c.kind==='purpose'){
  request={...base,context:'dashboard',mode,items:[{purpose:c.target,visual:'family:quiet',id:'reuse-progress',content:q}]};
  registered=checked(assembleComponents(request),'purpose assembly').standalone;scope='registered-purpose';
 }else{
  const {query,expected,...content}=q;
  request={...base,context:'dashboard',mode,styleContext:'style-context:workspace',components:[{base:c.target,family:'family:quiet',props:{mode:'single',search:'local'},content}]};
  const v=checked(assemblePlatform(request,platformEnv()),'base assembly');
  if(v.manifest.selection.families[c.target]!=='family:quiet')throw Error('Requested registered base lost');
  const script=controlRuntime({catalogVersion:'2.7.0',tree:{type:'page',children:[{type:'select-control'}]}});
  // Audit wrapper only. No user HTML, JS or CSS accepted.
  registered='<!doctype html><html lang="en" data-theme="'+mode+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; connect-src \'none\'"><style>'+v.css+'</style></head><body>'+v.html+'<script>'+script+'</script></body></html>';
  scope='registered-base-audit-wrapper';
 }
 const candidate=checked(assembleExternalStudy({version:1,preset,mode}),'candidate assembly').standalone;
 return {preset,target:c.target,task:taskId,mode,scope,request,blueprint,registered,candidate,productionPromotion:false};
}
