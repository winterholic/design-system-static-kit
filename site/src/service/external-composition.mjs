// Closed opt-in composition candidate. Static surface adapters have disjoint SVG IDs and identical base CSS.
// No motion, arbitrary markup, raw shader, duplicate material or external runtime is accepted.
import {assembleComponents} from './platform-components.mjs';
import {ok,fail,isPlain,badRequest} from './envelope.mjs';
import {surfaceStudy} from '../platform/external-study/surface.mjs';
import {externalStudyAttribution} from '../platform/external-study/attribution.mjs';
export const EXTERNAL_STUDY_COMPOSITION_PRESET='composition:surface';
export const EXTERNAL_STUDY_COMPOSABLE_SURFACES=Object.freeze(['hexagon-pattern','retro-grid','noise-texture','progressive-blur','light-rays']);
const defaults={layout:'grid',items:['hexagon-pattern','retro-grid']};
const reject=message=>fail([badRequest('$args.content',message)]);
const css='.ext-surface-board{box-sizing:border-box;max-width:80rem;margin:auto;padding:clamp(12px,3vw,28px);color:var(--kit-text,CanvasText)}.ext-surface-board h1{font-size:clamp(1.3rem,3vw,2rem);margin:0 0 8px}.ext-surface-board header p{overflow-wrap:anywhere}.ext-surface-board .kit-platform{padding:0}.ext-surface-board-list{display:grid;gap:12px;margin:16px 0;grid-template-columns:minmax(0,1fr)}.ext-surface-board[data-layout=grid] .ext-surface-board-list{grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))}.ext-surface-board-list>.ext-surface{margin:0;max-width:none;min-width:0;border:1px solid var(--kit-border,currentColor);border-radius:8px}.ext-surface-board .ext-study-notices{min-width:0}.ext-surface-board .ext-study-notices pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}';
export function assembleExternalSurfaceComposition(request){
 const c=request.content===undefined?defaults:request.content;
 if(!isPlain(c)||Object.keys(c).length!==2||!Object.hasOwn(c,'layout')||!Object.hasOwn(c,'items')||!['grid','stack'].includes(c.layout)||!Array.isArray(c.items)||c.items.length<1||c.items.length>3||!Array.from(c.items).every(id=>EXTERNAL_STUDY_COMPOSABLE_SURFACES.includes(id))||new Set(c.items).size!==c.items.length)return reject('Choose 1–3 distinct static surface IDs and grid or stack layout');
 const items=Array.from(c.items);
 if(items.filter(id=>['noise-texture','progressive-blur'].includes(id)).length>1)return reject('At most one SVG filter-heavy material per composition');
 const base=assembleComponents({context:'dashboard',mode:request.mode,density:'comfortable',styleContext:'style-context:workspace',palette:request.palette??'palette:static-kit',subtokenSet:request.subtokenSet??'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:[{purpose:'purpose:card.kpi',visual:request.visual??'family:quiet',id:'ext-surface-board-kpi',content:{label:'Selected surfaces',value:String(items.length),caption:'Composition candidate'}}]});if(!base.ok)return base;
 const fragments=items.map(id=>surfaceStudy(id)),at=externalStudyAttribution(fragments.map(f=>f.sourceId)),extra=css+[...new Set(fragments.map(f=>f.css))].join('\n');
 const html='<main class="ext-surface-board" data-layout="'+c.layout+'"><header><h1>Surface composition</h1><p>Static surface candidates; no live effects or external requests.</p></header>'+base.value.html+'<div class="ext-surface-board-list">'+fragments.map(f=>f.html).join('')+'</div>'+at.html+'</main>';
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
 if(new Set(ids).size!==ids.length)return reject('Unexpected surface ID collision');
 const standalone=base.value.standalone.replace('</style>',()=>extra+'</style>').replace('<body>'+base.value.html,()=>'<body>'+html);
 if(!standalone.includes(html)||!standalone.includes('<script>'+base.value.script+'</script>'))return reject('Unexpected Core standalone shape');
 const envelope={version:1,preset:request.preset,mode:request.mode,...(request.visual!==undefined?{visual:request.visual}:{}),...(request.palette!==undefined?{palette:request.palette}:{}),...(request.subtokenSet!==undefined?{subtokenSet:request.subtokenSet}:{}),content:{layout:c.layout,items}};
 return ok({...base.value,css:base.value.css+extra,html,standalone,envelope,externalStudy:{version:1,status:'isolated-candidate',preset:request.preset,provenance:at.provenance,noticeText:at.text,samples:null,composition:{kind:'static-surface-composition',layout:c.layout,materials:items.map((preset,i)=>({preset,sourceId:fragments[i].sourceId})),nativePurpose:'purpose:card.kpi',nativeCount:1,baseManifestScope:'native-components-only',sharedApplicationState:false}}},base.warnings);
}
