// Audit page integration only: no public Blueprint schema/registry changes.
import {assembleDesign,compileBlueprint} from '../../src/service/index.mjs';
import {creativeStudy} from '../../src/platform/external-study/creative.mjs';
import {additionalStudy} from '../../src/platform/external-study/additional.mjs';
import {surfaceStudy} from '../../src/platform/external-study/surface.mjs';
import {workspaceStudy} from '../../src/platform/external-study/workspace.mjs';
import {signalStudy} from '../../src/platform/external-study/signal.mjs';
import {externalStudyAttribution} from '../../src/platform/external-study/attribution.mjs';
import {motionStudyFragment} from '../../src/service/native-motion-study.mjs';
import {creativeStudyFragment} from '../../src/service/native-creative-study.mjs';
import {escapeHTML} from '../../src/escape-html.mjs';
import {NEW_REVIEW_TASKS,pageRequest} from '../../tests/fixtures/new-review-task-pages.mjs';
const checked=(r,label)=>{if(!r.ok)throw Error(label+': '+JSON.stringify(r.errors));return r.value;};
const lifecycle=";(()=>{const root=document.querySelector('[data-new-review]');if(!root)return;const stop=()=>{root.querySelectorAll('#ext-creative-motion,#ext-next-trigger,#ext-surface-motion').forEach(t=>{t.checked=false;});};const pref=matchMedia('(prefers-reduced-motion: reduce)');document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});pref.addEventListener('change',()=>{if(pref.matches)stop();});window.addEventListener('pagehide',stop);})();";
function fragment(row,task){
 const p=row.preset;
 if(row.source==='native'){
  const d=p==='text-scramble'?motionStudyFragment(p,task.content):creativeStudyFragment(p,task.content);
  if(!d)throw Error('Invalid native task');
  return {html:d.fragment,css:d.css,script:d.script,content:d.content,provenance:[],noticeText:''};
 }
 let d;
 if(['aurora-text','line-shadow-text','orbiting-circles'].includes(p))d=creativeStudy(p);
 else if(['typing-animation','liquid-shape'].includes(p))d=additionalStudy(p);
 else if(['hexagon-pattern','meteors'].includes(p))d=surfaceStudy(p);
 else if(p==='lens')d=workspaceStudy(p,task.content);
 else d=signalStudy(p,task.content);
 const at=externalStudyAttribution([d.sourceId]),label=escapeHTML(task.title);
 let html=d.html;
 // Closed fixture text replaces decorative demo copy; accessible duplicate stays identical.
 if(['aurora-text','line-shadow-text'].includes(p))html=html.replaceAll('Design in motion',()=>label);
 if(p==='orbiting-circles')html=html.replace('>Connected<','>'+label+'<');
 if(p==='typing-animation')html=html.replaceAll('Ready to build',()=>label);
 if(p==='liquid-shape')html=html.replace('Liquid silhouette · static text',()=>label);
 if(['hexagon-pattern','meteors'].includes(p))html=html.replace('Surface preview',()=>label);
 return {html:html+at.html,css:d.css,script:d.script??'',content:d.content??null,provenance:at.provenance,noticeText:at.text};
}
export function renderNewReviewTask(request){
 if(!request||Object.getPrototypeOf(request)!==Object.prototype||Object.keys(request).length!==3||Object.keys(request).some(k=>!['key','task','mode'].includes(k))||!['light','dark'].includes(request.mode))throw Error('Expected closed task request');
 const row=NEW_REVIEW_TASKS.find(x=>x.key===request.key),task=row?.tasks.find(t=>t.id===request.task);if(!task)throw Error('Unknown candidate task');
 const q=pageRequest(row,task,request.mode),v=checked(assembleDesign(q,{include:['html','css','script','standalone','blueprint','manifest']}),'Registered page').candidates[0].value;
 const replay=checked(compileBlueprint(v.blueprint),'Base replay');if(replay.html!==v.standalone||replay.css!==v.css)throw Error('Base replay differs');
 const d=fragment(row,task),block='<section data-new-review="'+row.key+'" aria-label="'+escapeHTML(task.title)+' candidate"><h2>'+escapeHTML(task.title)+' · candidate</h2><p>'+escapeHTML(task.body)+'</p>'+d.html+'</section>';
 if((v.html.match(/<\/main>/g)??[]).length!==1)throw Error('Expected one registered main slot');
 const html=v.html.replace('</main>',()=>block+'</main>'),extra='[data-new-review]{box-sizing:border-box;min-width:0;max-width:100%;margin-block:24px;padding:16px;border:1px solid var(--kit-border);border-radius:var(--kit-radius);overflow-wrap:anywhere;color:var(--kit-text)}[data-new-review]>*{min-width:0;max-width:100%}[data-new-review] .ext-study-notices pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}'+d.css;
 const script=v.script+d.script+lifecycle,standalone=v.standalone.replace('</style>',()=>extra+'</style>').replace('<body>'+v.html,()=>'<body>'+html).replace('<script>'+v.script+'</script>',()=>'<script>'+script+'</script>');
 if(!standalone.includes(html)||!standalone.includes(extra)||!standalone.includes('<script>'+script+'</script>'))throw Error('Unexpected page document shape');
 return {request:{key:row.key,task:task.id,mode:request.mode},baseRequest:q,blueprint:v.blueprint,manifest:v.manifest,registered:v.standalone,candidate:standalone,html,provenance:d.provenance,noticeText:d.noticeText,content:d.content,scope:'synthetic-page-integration-audit',productionPromotion:false};
}
