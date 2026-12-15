// Audit-only comparison. No mutation of public native/external envelopes or registry.
import {assembleDesign,compileBlueprint} from '../../src/service/index.mjs';
import {additionalStudy} from '../../src/platform/external-study/additional.mjs';
import {externalStudyAttribution} from '../../src/platform/external-study/attribution.mjs';
import {motionStudyFragment} from '../../src/service/native-motion-study.mjs';
import {escapeHTML as e} from '../../src/escape-html.mjs';
import {TEXT_TRANSITION_TASKS} from '../../tests/fixtures/text-transition-overlap.mjs';
const lifecycle=";(()=>{const t=document.getElementById('ext-next-trigger');if(!t)return;const stop=()=>{t.checked=false;};const p=matchMedia('(prefers-reduced-motion: reduce)');document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});p.addEventListener('change',()=>{if(p.matches)stop();});window.addEventListener('pagehide',stop);})();";
function checked(r){if(!r.ok)throw Error(JSON.stringify(r.errors));return r.value;}
export function compareTextTransition(request){
 if(!request||Object.getPrototypeOf(request)!==Object.prototype||Object.keys(request).length!==2||Object.keys(request).some(k=>!['task','mode'].includes(k))||!['light','dark'].includes(request.mode))throw Error('Invalid overlap request');
 const task=TEXT_TRANSITION_TASKS.find(t=>t.id===request.task);if(!task)throw Error('Unknown overlap task');
 const q={purpose:'work-dashboard',pattern:'dashboard-grid',mode:request.mode,candidates:1,content:{title:task.title,kpis:[{label:'Ready',value:'82'},{label:'Pending',value:'18'}]}};
 const v=checked(assembleDesign(q,{include:['html','css','script','standalone','blueprint','manifest']})).candidates[0].value;
 const replay=checked(compileBlueprint(v.blueprint));if(replay.html!==v.standalone||replay.css!==v.css)throw Error('Base replay differs');
 const ext=additionalStudy('word-rotate'),notice=externalStudyAttribution([ext.sourceId]),labels=task.labels.map(e);
 const externalHtml=ext.html.replace('Plan, build, review',()=>labels.join(', ')).replace('>Plan<','>'+labels[0]+'<').replace('>Build<','>'+labels[1]+'<').replace('>Review<','>'+labels[2]+'<');
 // The native two-state contract is intentionally preserved: three labels are a separate capability.
 const n=motionStudyFragment('text-morph',[...task.labels].length===3?{labels:[task.labels[0],task.labels[2]]}:null);if(!n)throw Error('Native transition refused');
 const render=(kind,d)=>{
  const block='<section data-overlap="'+kind+'"><h2>'+e(task.title)+' · '+kind+'</h2>'+d.html+'</section>';
  if((v.html.match(/<\/main>/g)??[]).length!==1)throw Error('Expected one main slot');
  const html=v.html.replace('</main>',()=>block+'</main>'),css='[data-overlap]{min-width:0;max-width:100%;padding:12px;overflow-wrap:anywhere}[data-overlap] pre{white-space:pre-wrap;overflow-wrap:anywhere}'+d.css,script=v.script+d.script;
  const standalone=v.standalone.replace('</style>',()=>css+'</style>').replace('<body>'+v.html,()=>'<body>'+html).replace('<script>'+v.script+'</script>',()=>'<script>'+script+'</script>');
  if(!standalone.includes(html)||!standalone.includes('<script>'+script+'</script>'))throw Error('Unexpected document shape');
  return {html,standalone,css,script};
 };
 return {request:{task:task.id,mode:request.mode},baseRequest:q,blueprint:v.blueprint,base:v.standalone,external:render('word-rotate',{html:externalHtml+notice.html,css:ext.css,script:(ext.script??'')+lifecycle}),native:render('text-morph',{html:n.fragment,css:n.css,script:n.script}),noticeText:notice.text,provenance:notice.provenance,decision:{canonicalCandidate:'native:text-morph',alternative:'external:word-rotate',scope:'two-state semantic transition only',threeLabelRotation:'distinct-decorative-variant-review',retainBoth:true,productionPromotion:false}};
}
