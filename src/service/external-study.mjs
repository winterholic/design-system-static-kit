import {assembleComponents} from './platform-components.mjs';
import {assembleRegisteredSurfaceStudy,REGISTERED_SURFACE_EXTENSIONS} from './external-registered-surface.mjs';
import {assembleRegisteredStateStudy,REGISTERED_STATE_EXTENSIONS} from './external-registered-state.mjs';
import {assembleRegisteredWorkspaceStudy,REGISTERED_WORKSPACE_EXTENSIONS} from './external-registered-workspace.mjs';
import {guard,ok,fail,isPlain,badRequest,checkKeys} from './envelope.mjs';
import {externalStudyAttribution} from '../platform/external-study/attribution.mjs';
import {gestureStudy} from '../platform/external-study/gesture.mjs';
import {gestureInteraction} from '../platform/external-study/gesture-interaction.mjs';
import {CREATIVE_PRESETS,creativeStudy} from '../platform/external-study/creative.mjs';
import {ADDITIONAL_PRESETS,additionalStudy} from '../platform/external-study/additional.mjs';
import {WORKSPACE_STUDY_PRESETS,workspaceStudy} from '../platform/external-study/workspace.mjs';
import {BEHAVIOR_PRESETS,behaviorStudy} from '../platform/external-study/behavior.mjs';
import {SURFACE_PRESETS,surfaceStudy} from '../platform/external-study/surface.mjs';
import {SIGNAL_PRESETS,signalStudy} from '../platform/external-study/signal.mjs';
export const EXTERNAL_STUDY_PRESETS=Object.freeze(['border-beam','gesture',...CREATIVE_PRESETS,...ADDITIONAL_PRESETS,...WORKSPACE_STUDY_PRESETS,...BEHAVIOR_PRESETS,...SURFACE_PRESETS,...SIGNAL_PRESETS]);
import {assembleExternalDomain,EXTERNAL_STUDY_DOMAIN_PRESETS} from './external-domain.mjs';
export {EXTERNAL_STUDY_DOMAIN_PRESETS};
import {assembleExternalSurfaceComposition,EXTERNAL_STUDY_COMPOSITION_PRESET} from './external-composition.mjs';
export {EXTERNAL_STUDY_COMPOSITION_PRESET,EXTERNAL_STUDY_COMPOSABLE_SURFACES} from './external-composition.mjs';
const keys=['version','preset','mode','visual','palette','subtokenSet','content'];
const commonCSS='.ext-study-notices,.ext-study-controls{margin:16px auto;max-width:64rem;padding:16px;color:var(--kit-text)}.ext-study-notices pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}.ext-study-controls input:focus-visible,.ext-study-notices summary:focus-visible{outline:2px solid var(--kit-focus);outline-offset:3px}.ext-gesture-svg{width:100%;max-width:480px;height:auto;color:var(--kit-text)}';
const beamCSS='.ext-study-frame{position:relative;isolation:isolate;border-radius:var(--kit-radius,12px)}.ext-study-beam{display:none;pointer-events:none;position:absolute;inset:0;border-radius:inherit;padding:2px;mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);mask-composite:exclude}.ext-study-beam::before{content:"";position:absolute;top:0;left:0;width:60px;aspect-ratio:1;background:linear-gradient(135deg,var(--kit-link),var(--kit-success),transparent 78%);offset-path:inset(0 round 12px);animation:none}@supports (offset-path:inset(0 round 12px)) and (mask-composite:exclude){@media(prefers-reduced-motion:no-preference){#ext-study-toggle:checked~.ext-study-frame .ext-study-beam{display:block}#ext-study-toggle:checked~.ext-study-frame .ext-study-beam::before{animation:ext-study-travel 5s linear 3}}}@keyframes ext-study-travel{from{offset-distance:0%}to{offset-distance:100%}}';
function plot(data){const points=data.samples.map(s=>(20+s.ms*.42)+','+(100-s.position*.4)).join(' ');return '<svg class="ext-gesture-svg" viewBox="0 0 460 160" role="img" aria-label="Damped spring displacement over one second"><path d="M20 100H440" stroke="currentColor" opacity=".3"/><polyline points="'+points+'" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="148" fill="currentColor" font-size="12">0 ms</text><text x="390" y="148" fill="currentColor" font-size="12">1000 ms</text></svg><p>Drag resistance: '+data.resistance+' px · Direction sector: '+data.sector+'</p>';}
/** Internal candidate: actual purpose assembly, not a public registry kind. */
export function assembleExternalStudy(request){
 return guard(()=>{
  if(!isPlain(request))return fail([badRequest('$args','Expected external study request')]);
  const bad=checkKeys(request,keys,'$args');if(bad)return fail([bad]);
  if(request.version!==1||!(EXTERNAL_STUDY_PRESETS.includes(request.preset)||EXTERNAL_STUDY_DOMAIN_PRESETS.some(p=>p.id===request.preset)||request.preset===EXTERNAL_STUDY_COMPOSITION_PRESET)||!['light','dark'].includes(request.mode))return fail([badRequest('$args','Expected version 1, known preset and light/dark mode')]);
  for(const k of ['visual','palette','subtokenSet'])if(request[k]!==undefined&&typeof request[k]!=='string')return fail([badRequest('$args.'+k,'Expected registered material ID')]);
  if((REGISTERED_SURFACE_EXTENSIONS.includes(request.preset)||REGISTERED_STATE_EXTENSIONS.includes(request.preset)||REGISTERED_WORKSPACE_EXTENSIONS.includes(request.preset))&&request.content!==undefined){
   if(!isPlain(request.content)||Object.keys(request.content).length!==1||request.content.basis!=='registered'){if(!REGISTERED_WORKSPACE_EXTENSIONS.includes(request.preset)||Object.hasOwn(request.content??{},'basis'))return fail([badRequest('$args.content','Expected only basis: registered')]);}
   else
   return REGISTERED_SURFACE_EXTENSIONS.includes(request.preset)?assembleRegisteredSurfaceStudy(request):REGISTERED_STATE_EXTENSIONS.includes(request.preset)?assembleRegisteredStateStudy(request):assembleRegisteredWorkspaceStudy(request);
  }
  if(request.preset===EXTERNAL_STUDY_COMPOSITION_PRESET)return assembleExternalSurfaceComposition(request);
  if(EXTERNAL_STUDY_DOMAIN_PRESETS.some(p=>p.id===request.preset))return assembleExternalDomain(request);
  let workspace=null;
  if(WORKSPACE_STUDY_PRESETS.includes(request.preset)){try{workspace=workspaceStudy(request.preset,request.content);}catch(e){return fail([badRequest('$args.content',e.message)]);}}
  else if(SIGNAL_PRESETS.includes(request.preset)){try{workspace=signalStudy(request.preset,request.content);}catch(e){return fail([badRequest('$args.content',e.message)]);}}
  else if(request.content!==undefined)return fail([badRequest('$args.content','Content is supported only for workspace and signal study presets')]);
  const base=assembleComponents({context:'dashboard',mode:request.mode,density:'comfortable',styleContext:'style-context:workspace',palette:request.palette??'palette:static-kit',subtokenSet:request.subtokenSet??'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:[{purpose:'purpose:card.kpi',visual:request.visual??'family:quiet',id:'external-study-card',content:{label:'Review progress',value:'82%',caption:'Completed checks'}}]});if(!base.ok)return base;
  const beam=request.preset==='border-beam',gesture=request.preset==='gesture',creative=CREATIVE_PRESETS.includes(request.preset)?creativeStudy(request.preset):ADDITIONAL_PRESETS.includes(request.preset)?additionalStudy(request.preset):BEHAVIOR_PRESETS.includes(request.preset)?behaviorStudy(request.preset):SURFACE_PRESETS.includes(request.preset)?surfaceStudy(request.preset):workspace;
  const at=externalStudyAttribution([beam?'magic-ui-border-beam':gesture?'ui-sdk-gesture':creative.sourceId]),interaction=gesture?gestureInteraction():null,extra=commonCSS+(beam?beamCSS:gesture?interaction.css:creative.css),samples=gesture?gestureStudy():null;
  const before=creative?creative.html:beam?'<div class="ext-study-controls"><input type="checkbox" id="ext-study-toggle"><label for="ext-study-toggle"> Preview border motion (three cycles)</label><div class="ext-study-frame">':'<div class="ext-study-controls"><h2>Gesture behavior study</h2>'+plot(samples)+interaction.html+'</div>';
  const html=before+base.value.html+(beam?'<span class="ext-study-beam" aria-hidden="true"></span></div></div>':'')+at.html;
  const script=base.value.script+(interaction?.script??'')+(creative?.script??'');
  const standalone=base.value.standalone.replace('</style>',()=>extra+'</style>').replace('<body>'+base.value.html,()=>'<body>'+html).replace('<script>'+base.value.script+'</script>',()=>'<script>'+script+'</script>');
  if(!standalone.includes(at.html)||!standalone.includes('<script>'+script+'</script>'))return fail([badRequest('$args','Unexpected Core standalone shape')]);
  return ok({...base.value,css:base.value.css+extra,html,script,standalone,envelope:{version:1,preset:request.preset,mode:request.mode,...(request.visual!==undefined?{visual:request.visual}:{}),...(request.palette!==undefined?{palette:request.palette}:{}),...(request.subtokenSet!==undefined?{subtokenSet:request.subtokenSet}:{}),...(workspace?{content:workspace.content}:{})},externalStudy:{version:1,status:'isolated-candidate',preset:request.preset,provenance:at.provenance,noticeText:at.text,samples}},base.warnings);
 });
}
