/** Actual selected-only Studio specimen proof. This never extends the normal page-Blueprint contract. */
import {createHash} from 'node:crypto';
import {renderChartPreset} from '../../src/service/index.mjs';
import {chartChoices,chartSelection,defaultChartSpecimen,editChartSpecimen} from '../../apps/web/features/platform/chart-studio.mjs';
import {layoutChoices,layoutStudioSelection,layoutStudioHref,layoutStudioResult} from '../../apps/web/features/platform/layout-studio.mjs';
import {layoutSlotChoices,editLayoutSpecimen} from '../../apps/web/features/platform/layout-slot-edit.mjs';
const hash = value => createHash('sha256').update(value).digest('hex').slice(0,16);
const sameFiles = (expected,actual) => Boolean(expected && actual && Object.entries(expected).every(([name,bytes])=>actual[name]===bytes));
const exactFiles = (expected,actual) => sameFiles(expected,actual) && Object.keys(expected).length===Object.keys(actual).length;
const failed = (scope,reason) => ({scope,ok:false,reason});
export function chartSpecimenProbe(id) {
 const scope='standalone-chart-specimen';
 const selected=chartSelection(new URLSearchParams({preset:id}));
 if(selected?.id!==id)return failed(scope,'registered chart selection did not resolve');
 const initial=defaultChartSpecimen(id);
 if(!initial.ok)return failed(scope,initial.reason);
 const files=initial.files;
 const spec=JSON.parse(files['blueprint.json']);
 const core=renderChartPreset(id,spec.data);
 const replay=editChartSpecimen(spec);
 const changed={...spec,data:{...spec.data,title:spec.data.title+' · Coverage'}};
 const edited=editChartSpecimen(changed);
 const invalid=editChartSpecimen({...spec,extra:true});
 const rendered=Boolean(core.ok&&core.value.html.includes('<svg')&&core.value.html.includes('<table')&&files['index.html'].includes(core.value.html)&&files['index.html'].includes(files['tokens.css'].trim()));
 const replayed=replay.ok&&exactFiles(files,replay.files);
 const inputChanged=edited.ok&&edited.files['index.html']!==files['index.html']&&edited.files['index.html'].includes('Coverage');
 const invalidRejected=!invalid.ok&&!invalid.files;
 const exactRequest=spec.schema==='dsk-chart-preset/1'&&spec.preset===id&&spec.data.kind===selected.kind;
 const ok=Boolean(rendered&&replayed&&inputChanged&&invalidRejected&&exactRequest);
 return {scope,ok,mode:'light',pageBlueprint:false,exactRequest,rendered,replayed,inputChanged,invalidRejected,outputHash:hash(files['index.html']+files['tokens.css'])};
}
const widths=[320,390,768,1280];
export function layoutSpecimenProbe(id) {
 const scope='standalone-layout-specimen';
 const baseline=layoutStudioSelection(new URLSearchParams({layout:id}));
 if(baseline?.id!==id)return failed(scope,'registered layout selection did not resolve');
 const slots=layoutSlotChoices(id);
 if(!slots.length)return failed(scope,'registered slot choices missing');
 const outcomes=[];
 for(const mode of ['light','dark']){
  let proof=null;
  for(const density of [...new Set([baseline.density,'compact','comfortable','spacious'])]){
   const selection=layoutStudioSelection(new URLSearchParams({layout:id,density,mode,device:'768'}));
   if(selection?.id!==id)continue;
   const result=layoutStudioResult(selection);
   if(!result.ok){outcomes.push({density,mode,accepted:false,reason:result.reason});continue;}
   const files=result.files;
   const spec=JSON.parse(files['blueprint.json']);
   const replay=editLayoutSpecimen(spec),invalid=editLayoutSpecimen({...spec,fills:[]});
   const exactRequest=spec.schema==='dsk-layout-specimen/1'&&spec.layout===id&&spec.mode===mode&&spec.density===density;
   const completeSlots=spec.fills.length>0&&spec.fills.every(f=>slots.find(s=>s.name===f.slot)?.options.some(option=>option.id===f.purpose));
   const rendered=result.previewHtml===files['index.html']&&files['index.html'].includes('data-layout="'+id.slice('layout:'.length)+'"');
   const replayed=replay.ok&&sameFiles(files,replay.files)&&Boolean(replay.files['manifest.json']);
   const invalidRejected=!invalid.ok&&!invalid.files;
   const widthRoundtrip=widths.every(device=>{
    const href=layoutStudioHref({...selection,device});
    const next=layoutStudioSelection(new URL(href,'https://local.invalid').searchParams);
    return next?.id===id&&next.density===density&&next.mode===mode&&next.device===device;
   });
   proof={density,mode,accepted:true,ok:Boolean(exactRequest&&completeSlots&&rendered&&replayed&&invalidRejected&&widthRoundtrip),exactRequest,completeSlots,rendered,replayed,invalidRejected,widthRoundtrip,outputHash:hash(files['index.html']+files['tokens.css'])};
   outcomes.push(proof);break;
  }
  if(!proof)return {scope,ok:false,pageBlueprint:false,modes:outcomes,reason:'no accepted selected density for '+mode};
  if(!proof.ok)return {scope,ok:false,pageBlueprint:false,modes:outcomes,reason:'selected layout specimen proof failed in '+mode};
 }
 return {scope,ok:true,pageBlueprint:false,modes:outcomes};
}
/** Scoped audit for a candidate; not a complete Material Coverage generation or status change. */
export function auditStudioSpecimens(){
 const charts=chartChoices().map(c=>({id:c.id,...chartSpecimenProbe(c.id)}));
 const layouts=layoutChoices().map(c=>({id:c.type,...layoutSpecimenProbe(c.type)}));
 return {scope:'selected-studio-specimen-audit-only',charts,layouts,ok:charts.every(c=>c.ok)&&layouts.every(l=>l.ok)};
}
