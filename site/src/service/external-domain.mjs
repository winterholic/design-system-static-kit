// Closed, synthetic domain recipes. These are compositions, not new material IDs.
// One native Core assembly + at most three disjoint external fragments, one DOM.
// No generic concatenation of arbitrary presets: existing adapter IDs/selectors are not universally composable.
import {assembleComponents} from './platform-components.mjs';
import {ok,fail,badRequest} from './envelope.mjs';
import {externalStudyAttribution} from '../platform/external-study/attribution.mjs';
import {workspaceStudy} from '../platform/external-study/workspace.mjs';
import {signalStudy} from '../platform/external-study/signal.mjs';
import {additionalStudy} from '../platform/external-study/additional.mjs';
import {behaviorStudy} from '../platform/external-study/behavior.mjs';
import {surfaceStudy} from '../platform/external-study/surface.mjs';
import {escapeHTML as e} from '../escape-html.mjs';
const recipes=[
 {id:'domain:developer-review',domain:'D04',label:'개발 작업 검토',description:'설정 변경, 검사 로그 및 작업 메뉴를 한 화면에서 검토',metrics:[['Checks passed','8 / 10','Synthetic verification'],['Changed files','2','Review scope']],parts:[
 ['code-comparison',workspaceStudy,{filename:'service.conf',before:'timeout = 10\nretries = 1',after:'timeout = 30\nretries = 3'}],['terminal',workspaceStudy,{lines:['$ verify --dry-run','8 checks passed','2 checks require review']}],['dock',workspaceStudy,{items:['Diff','Checks','Files']}]]},
 {id:'domain:agent-review',domain:'D06',label:'AI 실행 상태 검토',description:'합성 실행 상태, 작업 이벤트, 진행률을 함께 확인',metrics:[['Completed steps','3 / 5','Synthetic run'],['Pending reviews','2','No real approval']],parts:[
 ['glyph-matrix',signalStudy,{label:'Execution state',state:'working',seed:23}],['animated-list',workspaceStudy,{items:['Input validated','Context prepared','Draft generated','Review pending']}],['animated-circular-progress-bar',additionalStudy]]},
 {id:'domain:operations-review',domain:'D13',label:'서비스 운영 관측',description:'합성 데이터 흐름, 서비스 탐색 및 설정 변경 비교',metrics:[['Healthy services','2 / 3','Synthetic snapshot'],['Change requests','1','Local review only']],parts:[
 ['animated-beam',signalStudy,{labels:['Gateway','Worker','Storage'],state:'working'}],['typeahead-listbox',behaviorStudy],['code-comparison',workspaceStudy,{filename:'worker.conf',before:'concurrency = 2',after:'concurrency = 4'}]]},
 {id:'domain:design-review',domain:'D11',label:'디자인 재료 검토',description:'확대 검사, 공간 배치, 표면 패턴을 비교',metrics:[['Assets reviewed','6 / 8','Synthetic inventory'],['Open notes','2','Local review only']],parts:[
 ['lens',workspaceStudy,{label:'Geometry inspection'}],['icon-cloud',signalStudy,{items:['Layout','Color','Type','Motion','Icons','States']}],['retro-grid',surfaceStudy]]}
];
export const EXTERNAL_STUDY_DOMAIN_PRESETS=Object.freeze(recipes.map(r=>Object.freeze({id:r.id,domain:r.domain,label:r.label,description:r.description,materials:Object.freeze(r.parts.map(p=>String(p[0])))})));
const css='.ext-domain{max-width:80rem;margin:0 auto;padding:clamp(12px,3vw,32px);box-sizing:border-box;color:var(--kit-text,CanvasText)}.ext-domain header{margin-block-end:1rem}.ext-domain header h1{font-size:clamp(1.4rem,3vw,2rem);margin:0 0 .4rem}.ext-domain header p{margin:0;overflow-wrap:anywhere}.ext-domain-summary>.kit-platform{grid-template-columns:repeat(2,minmax(0,1fr));padding:0}.ext-domain-panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-block:16px}.ext-domain-panels>section{min-width:0;border:1px solid var(--kit-border,currentColor);border-radius:10px;overflow:hidden}.ext-domain-panels>section:first-child{grid-column:1/-1}.ext-domain-panels :is(.ext-workspace,.ext-signal,.ext-next,.ext-behavior,.ext-surface){max-width:none;margin:0}.ext-domain .ext-study-notices{min-width:0;padding:12px}.ext-domain .ext-study-notices pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}@media(max-width:720px){.ext-domain-summary>.kit-platform,.ext-domain-panels{grid-template-columns:minmax(0,1fr)}.ext-domain-panels>section:first-child{grid-column:auto}}';
export function assembleExternalDomain(request){
 const recipe=recipes.find(r=>r.id===request.preset);
 if(!recipe||request.content!==undefined)return fail([badRequest('$args','Domain recipes accept only registered preset, mode and optional visual/palette/subtokenSet')]);
 const base=assembleComponents({context:'dashboard',mode:request.mode,density:'comfortable',styleContext:'style-context:workspace',palette:request.palette??'palette:static-kit',subtokenSet:request.subtokenSet??'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:recipe.metrics.map(([label,value,caption],i)=>({purpose:'purpose:card.kpi',visual:request.visual??'family:quiet',id:'ext-domain-kpi-'+i,content:{label,value,caption}}))});if(!base.ok)return base;
 const fragments=recipe.parts.map(([preset,render,content])=>({preset,...render(preset,content)}));
 const at=externalStudyAttribution([...new Set(fragments.map(f=>f.sourceId))]);
 const extra=css+[...new Set(fragments.map(f=>f.css))].join('\n');
 const panels=fragments.map(f=>'<section data-ext-domain-material="'+e(f.preset)+'" aria-label="'+e(f.preset)+'">'+f.html+'</section>').join('');
 const html='<main class="ext-domain" data-ext-domain="'+e(recipe.id)+'"><header><h1>'+e(recipe.label)+'</h1><p>'+e(recipe.description)+' · 합성 데이터 / 실제 작업 실행 없음</p></header><section class="ext-domain-summary" aria-label="검토 지표">'+base.value.html+'</section><div class="ext-domain-panels">'+panels+'</div>'+at.html+'</main>';
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
 if(new Set(ids).size!==ids.length)return fail([badRequest('$args','Unexpected domain ID collision')]);
 const script=base.value.script+fragments.map(f=>f.script??'').join('');
 const standalone=base.value.standalone.replace('</style>',()=>extra+'</style>').replace('<body>'+base.value.html,()=>'<body>'+html).replace('<script>'+base.value.script+'</script>',()=>'<script>'+script+'</script>');
 if(!standalone.includes(html)||!standalone.includes('<script>'+script+'</script>'))return fail([badRequest('$args','Unexpected domain standalone shape')]);
 const envelope={version:1,preset:request.preset,mode:request.mode,...(request.visual!==undefined?{visual:request.visual}:{}),...(request.palette!==undefined?{palette:request.palette}:{}),...(request.subtokenSet!==undefined?{subtokenSet:request.subtokenSet}:{})};
 return ok({...base.value,css:base.value.css+extra,html,script,standalone,envelope,externalStudy:{version:1,status:'isolated-candidate',preset:request.preset,provenance:at.provenance,noticeText:at.text,samples:null,composition:{domain:recipe.domain,kind:'single-document-recipe',materials:fragments.map(f=>({preset:f.preset,sourceId:f.sourceId,...(f.content?{content:f.content}:{})})),nativePurpose:'purpose:card.kpi',nativeCount:recipe.metrics.length,baseManifestScope:'native-components-only',sharedApplicationState:false}}},base.warnings);
}
