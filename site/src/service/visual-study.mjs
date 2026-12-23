import {assembleComponentsInEnvironment} from './platform-components.mjs';
import {createVisualStudyEnvironment,STUDY_FAMILIES,STUDY_VISUALS} from '../platform/families/visual-study.mjs';
import {getPurposeFamily} from '../platform/families/index.mjs';
import {FAMILIES} from '../platform/data/families.mjs';
import {familyShapeVars} from '../platform/family.mjs';
import {guard,ok,fail,isPlain,badRequest} from './envelope.mjs';

const SCENE=['purpose:card.kpi','purpose:button.primary','purpose:form.search','purpose:navigation.tabs','purpose:table.business','purpose:feedback.confirm'];
export const VISUAL_STUDY_PRESETS=Object.freeze([...STUDY_FAMILIES,...FAMILIES.map(f=>Object.freeze({id:f.id,label:f.label,summary:STUDY_VISUALS[f.id].summary,layout:'baseline',status:'registered'}))]);
const layouts={
 baseline:'grid-template-columns:minmax(0,1fr) minmax(0,1fr)',
 swiss:'grid-template-columns:minmax(0,2fr) minmax(0,1fr)',
 terminal:'grid-template-columns:minmax(0,1fr) minmax(0,2fr)',
 retro:'grid-template-columns:repeat(2,minmax(0,1fr))',
 organic:'grid-template-columns:minmax(0,1fr) minmax(0,1.45fr)',
 sculpted:'grid-template-columns:repeat(2,minmax(0,1fr))'
};
const layoutCSS=layout=>{
 const scope='.kit-platform[data-study-layout='+layout+']';
 // Place actions and search together next to the KPI rather than reserving
 // a full KPI-height grid row for a single short toolbar. DOM order is unchanged.
 const areas=layout==='organic'?'"kpi kpi" "actions search" "tabs tabs" "table table" "confirm confirm"':'"kpi actions" "kpi search" "tabs tabs" "table table" "confirm confirm"';
 const areaNames=['kpi','actions','search','tabs','table','confirm'];
 return scope+'{display:grid;'+layouts[layout]+';grid-template-areas:'+areas+';align-items:start;max-width:1200px;margin-inline:auto}'+scope+' > .pf{min-width:0}'+areaNames.map((name,i)=>scope+' > .pf:nth-child('+(i+1)+'){grid-area:'+name+'}').join('')+scope+' > .pf:nth-child(6){width:100%;max-width:40rem;justify-self:start}@media(max-width:768px){'+scope+'{grid-template-columns:minmax(0,1fr);grid-template-areas:"kpi" "actions" "search" "tabs" "table" "confirm"}'+scope+' > .pf{max-width:100%}}';
};
// Same normalization as the released visual distinctness test: color names alone never count.
const categories={shape:['--kit-radius'],border:['--pf-border','--pf-rule','--pf-focus-w','--pf-focus-off'],shadow:['--kit-shadow','--kit-shadow-hover','--pf-elev-rest','--pf-elev-float'],surface:['--pf-surface','--pf-blur'],space:['--kit-inset','--pf-pad','--pf-gap','--pf-cell-pad'],size:['--kit-control'],type:['--kit-bw','--pf-title-weight','--pf-label-case','--pf-label-track','--pf-stat-scale'],icon:['--kit-icon-sw','--kit-icon-cap','--kit-icon-join','--kit-icon-fill'],motion:['--kit-dur','--kit-lift']};
function noColor(k,v){
 if(k==='--pf-border'||k==='--pf-rule')return /^(\d+)px/.exec(v)?.[1]??'0';
 if(k==='--pf-surface')return v==='transparent'?'transparent':/(\d+)%,transparent\)/.exec(v)?.[1]??'opaque';
 if(k==='--kit-icon-fill')return v==='none'?'none':/(\d+)%/.exec(v)?.[1]??v;
 if(categories.shadow.includes(k))return v.replace(/color-mix\([^)]*\)|var\(--kit-[a-z-]+\)/g,'C');
 return v;
}
function appearance(record){
 const vars=familyShapeVars(record,STUDY_VISUALS),out={};
 for(const [cat,keys] of Object.entries(categories))for(const k of keys)out[cat+':'+k]=noColor(k,vars[k]??'-');
 for(const [base,m] of Object.entries(record.members))for(const [axis,v] of Object.entries(m.preset))out['variant:'+base+'.'+axis]=v;
 for(const [tier,v] of Object.entries(STUDY_VISUALS[record.id].recipe))out['variant:button.'+tier]=v;
 return out;
}
function compare(env,id){
 const a=appearance(env.registry.get(id));
 return VISUAL_STUDY_PRESETS.filter(p=>p.id!==id).map(p=>{
  const b=appearance(env.registry.get(p.id)),keys=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]),groups=[...new Set(keys.map(k=>k.split(':')[0]))];
  return {id:p.id,values:keys.length,categories:groups,meetsFloor:keys.length>=12&&groups.length>=6};
 }).sort((a,b)=>a.values-b.values||(a.id<b.id?-1:1));
}
export function assembleVisualStudy(request){
 return guard(()=>{
  const reject=(p,m)=>fail([badRequest(p,m)]);
  if(!isPlain(request)||Object.keys(request).length!==3||request.version!==1||!Object.hasOwn(request,'visual')||!Object.hasOwn(request,'mode')||!['light','dark'].includes(request.mode))return reject('$args','Expected {version:1,visual,mode}');
  const preset=VISUAL_STUDY_PRESETS.find(p=>p.id===request.visual);if(!preset)return reject('$args.visual','Unknown study visual');
  const env=createVisualStudyEnvironment();
  const items=SCENE.map((purpose,i)=>{const f=getPurposeFamily(purpose);return {purpose,visual:preset.id,id:'study-'+i,variant:f.example.variant,props:f.example.props,content:f.example.content};});
  const assembly={context:'dashboard',mode:request.mode,density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp',items};
  const r=assembleComponentsInEnvironment(assembly,env);if(!r.ok)return r;
  const sparkCSS='.kit-platform[data-study-layout] .pf-spark .ch-line{fill:none;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}.kit-platform[data-study-layout] .pf-spark .ch-m{stroke:var(--kit-surface);stroke-width:1.5}';
 const css=layoutCSS(preset.layout)+sparkCSS,html=r.value.html.replace('class="kit-platform"','class="kit-platform" data-study-layout="'+preset.layout+'"');
  const standalone=r.value.standalone.replace('</style>',()=>css+'</style>').replace('class="kit-platform"','class="kit-platform" data-study-layout="'+preset.layout+'"');
  return ok({...r.value,css:r.value.css+css,html,standalone,envelope:{version:1,visual:preset.id,mode:request.mode},comparison:compare(env,preset.id),status:preset.status,layout:preset.layout});
 });
}
