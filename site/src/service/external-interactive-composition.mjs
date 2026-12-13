// Candidate-only, ordered static document composition with bounded instance scope.
// Reuses actual native Core and existing trusted adapter code; not arbitrary Blueprint placement.
import {assembleComponents} from './platform-components.mjs';
import {ok,fail,isPlain,badRequest} from './envelope.mjs';
import {INTERACTIVE_COMPOSABLE_PRESETS,scopedInteractiveFragment} from '../platform/external-study/instance-scope.mjs';
import {externalStudyAttribution} from '../platform/external-study/attribution.mjs';
export const EXTERNAL_STUDY_INTERACTIVE_PRESET='composition:interactive';
export {INTERACTIVE_COMPOSABLE_PRESETS};
const defaults={layout:'grid',items:['typeahead-listbox','animated-circular-progress-bar','word-rotate']};
const reject=message=>fail([badRequest('$args.content',message)]);
const css='.ext-interactive-board{box-sizing:border-box;max-width:80rem;margin:auto;padding:clamp(12px,3vw,28px);color:var(--kit-text,CanvasText)}.ext-interactive-board h1{font-size:clamp(1.3rem,3vw,2rem);margin:0 0 8px}.ext-interactive-board header p{overflow-wrap:anywhere}.ext-interactive-board .kit-platform{padding:0}.ext-interactive-board-list{display:grid;gap:12px;margin:16px 0;grid-template-columns:minmax(0,1fr)}.ext-interactive-board[data-layout=grid] .ext-interactive-board-list{grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))}.ext-interactive-board-list>section{min-width:0;border:1px solid var(--kit-border,currentColor);border-radius:8px;overflow:hidden}.ext-interactive-board-list :is(.ext-behavior,.ext-workspace,.ext-next){max-width:none;margin:0}.ext-interactive-board .ext-study-notices pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}';
export function assembleExternalInteractiveComposition(request){
 const c=request.content===undefined?defaults:request.content;
 if(!isPlain(c)||Object.keys(c).length!==2||!Object.hasOwn(c,'layout')||!Object.hasOwn(c,'items')||!['grid','stack'].includes(c.layout)||!Array.isArray(c.items)||c.items.length<1||c.items.length>3||!Array.from(c.items).every(id=>INTERACTIVE_COMPOSABLE_PRESETS.includes(id)))return reject('Choose 1–3 registered interactive presets and grid or stack layout');
 const items=Array.from(c.items);
 const base=assembleComponents({context:'dashboard',mode:request.mode,density:'comfortable',styleContext:'style-context:workspace',palette:request.palette??'palette:static-kit',subtokenSet:request.subtokenSet??'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:[{purpose:'purpose:card.kpi',visual:request.visual??'family:quiet',id:'ext-interactive-board-kpi',content:{label:'Interactive instances',value:String(items.length),caption:'Independent local states'}}]});if(!base.ok)return base;
 const fragments=items.map((preset,i)=>scopedInteractiveFragment(preset,i)),at=externalStudyAttribution([...new Set(fragments.map(f=>f.sourceId))]),extra=css+[...new Set(fragments.map(f=>f.css))].join('\n');
 const html='<main class="ext-interactive-board" data-layout="'+c.layout+'"><header><h1>Interactive composition</h1><p>Independent instance states. Local preview only; no external actions.</p></header>'+base.value.html+'<div class="ext-interactive-board-list">'+fragments.map(f=>f.html).join('')+'</div>'+at.html+'</main>';
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);if(new Set(ids).size!==ids.length)return reject('Unexpected instance ID collision');
 const script=base.value.script+fragments.map(f=>f.script).join('');
 const standalone=base.value.standalone.replace('</style>',()=>extra+'</style>').replace('<body>'+base.value.html,()=>'<body>'+html).replace('<script>'+base.value.script+'</script>',()=>'<script>'+script+'</script>');
 if(!standalone.includes(html)||!standalone.includes('<script>'+script+'</script>'))return reject('Unexpected Core standalone shape');
 const envelope={version:1,preset:request.preset,mode:request.mode,...(request.visual!==undefined?{visual:request.visual}:{}),...(request.palette!==undefined?{palette:request.palette}:{}),...(request.subtokenSet!==undefined?{subtokenSet:request.subtokenSet}:{}),content:{layout:c.layout,items}};
 return ok({...base.value,css:base.value.css+extra,html,script,standalone,envelope,externalStudy:{version:1,status:'isolated-candidate',preset:request.preset,provenance:at.provenance,noticeText:at.text,samples:null,composition:{kind:'scoped-interactive-composition',layout:c.layout,materials:fragments.map(f=>({preset:f.preset,sourceId:f.sourceId,slot:f.slot})),nativePurpose:'purpose:card.kpi',nativeCount:1,baseManifestScope:'native-components-only',sharedApplicationState:false}}},base.warnings);
}
