// Bounded, isolated extension of the actual registered page, not a registry promotion.
import {extensionTask} from './external-extension-tasks.mjs';
import {assembleDesign} from './assemble-design.mjs';
import {compileBlueprint} from './compile.mjs';
import {externalStudyAttribution} from '../platform/external-study/attribution.mjs';
import {ok,fail,badRequest} from './envelope.mjs';
const specs={
 'striped-pattern':{background:'background:blueprint-grid-lines'},
 'retro-grid':{background:'background:blueprint-grid-lines'},
 'light-rays':{background:'background:aurora-glow-geometric'},
 'progressive-blur':{background:'background:frosted-pane'},
 'border-beam':{surface:'surface:glow-glass',motion:'motion:expressive'},
 'glare-hover':{surface:'surface:glow-glass'},
};
export const REGISTERED_SURFACE_EXTENSIONS=Object.freeze(Object.keys(specs));
const common='.ext-study-notices,.ext-reg-toolbar{box-sizing:border-box;padding:16px;max-width:64rem;margin:auto;color:var(--kit-text);overflow-wrap:anywhere}.ext-study-notices pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}.ext-reg-toolbar input:focus-visible{outline:2px solid var(--kit-focus);outline-offset:3px}.kit-shell[data-ext-registered]{position:relative;isolation:isolate}.ext-reg-layer{position:absolute;inset:0;pointer-events:none;z-index:-1;overflow:hidden}.ext-reg-layer::before{pointer-events:none}';
const effects={
 'striped-pattern':'.kit-shell[data-ext-registered="striped-pattern"]>.ext-reg-layer{background:repeating-linear-gradient(135deg,transparent 0 17px,var(--kit-border) 17px 18px);opacity:.16;mask-image:linear-gradient(black,transparent 65%)}',
 'retro-grid':'.kit-shell[data-ext-registered="retro-grid"]>.ext-reg-layer::before{content:"";position:absolute;inset:10% -35% 0;background:linear-gradient(var(--kit-border) 1px,transparent 1px),linear-gradient(90deg,var(--kit-border) 1px,transparent 1px);background-size:32px 32px;transform:perspective(280px) rotateX(42deg);transform-origin:bottom;opacity:.23;mask-image:linear-gradient(transparent,black)}',
 'light-rays':'.kit-shell[data-ext-registered="light-rays"]>.ext-reg-layer{background:conic-gradient(from 145deg at 70% 0%,transparent,var(--kit-link) 5deg,transparent 12deg,transparent 28deg,var(--kit-link) 33deg,transparent 40deg);opacity:.12;mask-image:linear-gradient(black,transparent 65%)}',
 'progressive-blur':'.kit-shell[data-ext-registered="progressive-blur"]>.ext-reg-layer::before{content:"";position:absolute;inset:0 0 auto;height:min(25%,144px);background:linear-gradient(var(--kit-canvas),transparent);opacity:.55}@supports(backdrop-filter:blur(4px)){.kit-shell[data-ext-registered="progressive-blur"]>.ext-reg-layer::before{backdrop-filter:blur(4px);mask-image:linear-gradient(black,transparent)}}',
 'border-beam':'.kit-shell[data-ext-registered="border-beam"] .kit-ctl-card{position:relative}@supports(mask-composite:exclude){@media(prefers-reduced-motion:no-preference){html:not([data-ext-paused]) .ext-reg-toolbar:has(input:checked)~.kit-shell[data-ext-registered="border-beam"] .kit-ctl-card::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;border:2px solid transparent;background:linear-gradient(90deg,transparent,var(--kit-link),transparent) border-box;background-size:200% 100%;mask:linear-gradient(#fff 0 0) padding-box,linear-gradient(#fff 0 0);mask-composite:exclude;animation:ext-reg-beam 3s ease-in-out 2;opacity:0}}}@keyframes ext-reg-beam{0%{opacity:0;background-position:200% 0}20%,80%{opacity:.8}100%{opacity:0;background-position:-100% 0}}',
 'glare-hover':'.kit-shell[data-ext-registered="glare-hover"] .kit-ctl-card{position:relative}.kit-shell[data-ext-registered="glare-hover"] .kit-ctl-card::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:linear-gradient(125deg,transparent 35%,var(--kit-link) 50%,transparent 65%);background-size:250% 100%;opacity:0}@media(prefers-reduced-motion:no-preference) and (hover:hover){html:not([data-ext-paused]) .ext-reg-toolbar:has(input:checked)~.kit-shell[data-ext-registered="glare-hover"] .kit-ctl-card:hover::after{animation:ext-reg-glare .6s ease-out 1}}@keyframes ext-reg-glare{0%{opacity:0;background-position:150% 0}45%{opacity:.14}100%{opacity:0;background-position:-150% 0}}',
};
const lifecycle=";(()=>{const t=document.querySelector('[data-ext-reg-toggle]'),p=matchMedia('(prefers-reduced-motion: reduce)');if(!t)return;const sync=()=>{document.documentElement.toggleAttribute('data-ext-paused',document.hidden||p.matches);if(document.hidden||p.matches)t.checked=false;};document.addEventListener('visibilitychange',sync);p.addEventListener('change',sync);window.addEventListener('pagehide',()=>{t.checked=false;document.documentElement.setAttribute('data-ext-paused','');});window.addEventListener('pageshow',sync);sync();})();";
export function assembleRegisteredSurfaceStudy(request,taskId){
 const preset=request.preset,planned=specs[preset];
 if(!REGISTERED_SURFACE_EXTENSIONS.includes(preset)||request.visual!==undefined||request.palette!==undefined||request.subtokenSet!==undefined)return fail([badRequest('$args','Fixed registered page study: custom style overrides are not supported')]);
 // X05 forbids glow on light backgrounds. Keep the decorative effect, explicitly use a legal surface.
 const fallback=planned.surface&&request.mode==='light'?{from:planned.surface,to:'surface:soft-layered',reason:'X05: glow requires dark or auto'}:null;
 const spec=fallback?{...planned,surface:fallback.to}:planned;
 const landing=['light-rays','border-beam','glare-hover'].includes(preset);
 const task=taskId===undefined?null:extensionTask(preset,taskId);
 const content=task?task.content:landing?{title:'Product overview',hero:{title:'Workspace overview',body:'Review the scope and included features.'},features:[{title:'Overview',body:'Review the available workspace.'},{title:'Next steps',body:'Choose a suitable option.'}]}:{title:'Service health',kpis:[{label:'Healthy',value:'82'},{label:'Pending',value:'18'}]};
 const q={purpose:landing?'saas-landing':'work-dashboard',pattern:landing?'marketing-landing':'dashboard-grid',mode:request.mode,content,candidates:1,...(landing?{styleContext:request.mode==='dark'&&planned.surface?'style-context:aurora':'style-context:trust'}:{}),...spec};
 const r=assembleDesign(q,{include:['html','css','script','standalone','tokens','manifest','blueprint']});if(!r.ok)return r;
 const v=r.value.candidates[0].value,replay=compileBlueprint(v.blueprint);if(!replay.ok)return replay;
 if(replay.value.html!==v.standalone||replay.value.css!==v.css||Object.entries(spec).some(([k,id])=>v.blueprint.materials?.[k]!==id))return fail([badRequest('$args','Registered base replay or selection differs')]);
 const at=externalStudyAttribution(['magic-ui-'+preset]),moving=Boolean(spec.surface);
 const toolbar='<div class="ext-reg-toolbar"><p>Registered page extension · '+preset+'</p>'+(fallback?'<p>Light mode: soft-layered surface (glow is dark-only).</p>':'')+''+(moving?'<label><input type="checkbox" data-ext-reg-toggle> Enable decorative effect</label>':'')+'</div>';
 const shell=v.html.replace(/(<div class="kit-shell")([^>]*>)/,(_,start,end)=>start+' data-ext-registered="'+preset+'"'+end+'<span class="ext-reg-layer" aria-hidden="true"></span>');
 if(shell===v.html)return fail([badRequest('$args','Registered shell not found')]);
 const html=toolbar+shell+at.html,extra=common+effects[preset],script=v.script+(moving?lifecycle:'');
 const standalone=v.standalone.replace('</style>',()=>extra+'</style>').replace('<body>'+v.html,()=>'<body>'+html).replace('<script>'+v.script+'</script>',()=>'<script>'+script+'</script>');
 if(!standalone.includes(html)||!standalone.includes(extra)||!standalone.includes('<script>'+script+'</script>'))return fail([badRequest('$args','Unexpected registered page shape')]);
 return ok({...v,html,css:v.css+extra,script,standalone,envelope:{version:1,preset,mode:request.mode,content:{basis:'registered'}},externalStudy:{version:1,status:'isolated-candidate',preset,provenance:at.provenance,noticeText:at.text,samples:null,registeredBasis:{materials:spec,plannedMaterials:planned,fallback,request:q,blueprint:v.blueprint,...(task?{auditTask:task.id}:{})},productionPromotion:false}},r.warnings);
}
