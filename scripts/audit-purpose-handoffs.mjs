// Uses the actual web handoff evaluator and live Core, never edits generated
// coverage or equates an isolated specimen with a successful page.
import * as service from '../src/service/index.mjs';
import {listAllMaterials,SINGLE_AUTO_PLACEMENT} from '../apps/web/features/platform/material-library.mjs';
import {evaluatePurposeStudioHandoff,readCQ,VISUALS,registeredExampleCQ,topbarLandingExampleCQ,drawerLandingExampleCQ,sidebarDashboardExampleCQ,collapsibleSidebarSettingsExampleCQ,bottomMobileExampleCQ} from '../apps/web/features/platform/purpose-handoff.mjs';
import {HANDOFF_BASELINE} from '../apps/web/features/platform/purpose-handoff-data.mjs';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {dirname} from 'node:path';
const out=process.argv[2]??'purpose-handoff-audit.json';
const list=kind=>listAllMaterials(service.listPlatformMaterials,kind);
const registry={families:list('purpose-family').map(row=>service.getPlatformMaterial({id:row.id}).value),visuals:list('family').map(row=>row.id),palettes:list('palette').map(row=>row.id),sets:list('subtoken-set').map(row=>row.id),types:list('type-system').map(row=>row.id)};
const rows=[];
function probe(family,visual,placement,example=false){
  const current=readCQ({visual,...(placement?{placement}:{})},family,registry);
  const cq=example==='shell-example'?(family.id==='purpose:navigation.bottom'?bottomMobileExampleCQ(current):family.id==='purpose:navigation.collapsible-sidebar'?collapsibleSidebarSettingsExampleCQ(current):family.id==='purpose:navigation.sidebar'?sidebarDashboardExampleCQ(current):family.id==='purpose:navigation.drawer'?drawerLandingExampleCQ(current):topbarLandingExampleCQ(current)):example?registeredExampleCQ(family,current):current;
  const result=evaluatePurposeStudioHandoff({family,cq,service,registry});
  const chosen=result.handoff;
  const candidate=chosen?.result?.value?.candidates?.[0]?.value;
  const marker='data-purpose="'+family.id.slice('purpose:'.length)+'"';
  const actual=Boolean(result.allowed&&candidate?.html?.includes(marker)&&chosen.normalized.pcontentIssues.length===0);
  let replay=false;
  if(actual){
    const verified=service.compileBlueprint(candidate.blueprint,{include:['html','css']});
    replay=Boolean(verified.ok&&verified.value.html?.includes(marker));
  }
  const verified=actual&&replay&&(!placement||chosen.request.components.length===1);
  if(result.allowed&&!verified)throw Error('Accepted handoff lacks actual purpose/replay evidence: '+family.id);
  return {visual,configuration:example==='shell-example'?'shell-example':example?'registered-example':'default',placement:placement??'default',detailAccepted:result.detailAccepted,verified,href:verified?chosen.href:null,reason:verified?null:result.handoffReason,attempts:result.handoffAttempts.map(x=>({pattern:x.request?.pattern??null,slot:x.request?.components?.[0]?.slot??null,codes:x.result?.errors?.map(e=>e.code)??[]}))};
}
for(const family of registry.families){
  const baseline=HANDOFF_BASELINE[family.id];
  if(!baseline)throw Error('Missing baseline '+family.id);
  const initial=probe(family,'soft');
  if(initial.verified!==baseline.allowed)throw Error('Default baseline drift '+family.id);
  const alternatives=[];
  if(!initial.verified){
    const single=probe(family,'soft',SINGLE_AUTO_PLACEMENT);alternatives.push(single);
    if(!single.verified)for(const visual of VISUALS.filter(v=>v!=='soft')){
      const alternative=probe(family,visual,SINGLE_AUTO_PLACEMENT);alternatives.push(alternative);
      if(alternative.verified)break;
    }
  }
  if(!initial.verified&&!alternatives.some(x=>x.verified)) {
    for(const visual of ['soft',...VISUALS.filter(v=>v!=='soft')]) {
      const alternative=probe(family,visual,SINGLE_AUTO_PLACEMENT,true);alternatives.push(alternative);
      if(alternative.verified)break;
    }
  }
  if(family.id==='purpose:navigation.topbar'&&!initial.verified&&!alternatives.some(x=>x.verified)) alternatives.push(probe(family,'soft','saas-landing:marketing-landing:shell-header','shell-example'));
  if(family.id==='purpose:navigation.drawer'&&!initial.verified&&!alternatives.some(x=>x.verified)) alternatives.push(probe(family,'soft','saas-landing:marketing-landing:shell-drawer','shell-example'));
  if(family.id==='purpose:navigation.sidebar'&&!initial.verified&&!alternatives.some(x=>x.verified)) alternatives.push(probe(family,'soft','work-dashboard:dashboard-grid:shell-aside','shell-example'));
  if(family.id==='purpose:navigation.collapsible-sidebar'&&!initial.verified&&!alternatives.some(x=>x.verified)) alternatives.push(probe(family,'soft','work-dashboard:admin-settings:shell-aside','shell-example'));
  if(family.id==='purpose:navigation.bottom'&&!initial.verified&&!alternatives.some(x=>x.verified)) alternatives.push(probe(family,'soft','work-dashboard:mobile-navigation:shell-bottom','shell-example'));
  const status=initial.verified?'default':alternatives.some(x=>x.verified&&x.configuration==='shell-example')?'shell-example-single':alternatives.some(x=>x.verified&&x.configuration==='registered-example')?'registered-example-single':alternatives.some(x=>x.verified&&x.visual==='soft')?'same-visual-single':alternatives.some(x=>x.verified)?'different-visual-single':'blocked';
  const row={id:family.id,group:family.group,status,initial,alternatives};rows.push(row);
  console.log(JSON.stringify({purposeHandoffAudit:{id:row.id,status,alternative:alternatives.find(x=>x.verified)??null,reason:initial.reason}}));
}
const counts=Object.fromEntries(['default','same-visual-single','different-visual-single','registered-example-single','shell-example-single','blocked'].map(status=>[status,rows.filter(x=>x.status===status).length]));
mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify({total:rows.length,counts,rows},null,2)+'\n');
console.log(JSON.stringify({purposeHandoffSummary:counts}));
const previous=JSON.parse(readFileSync(new URL('../docs/dev/purpose-handoff-verified-routes.json',import.meta.url),'utf8'));
const accepted=new Set(rows.filter(row=>row.status!=='blocked').map(row=>row.id));
const regressions=previous.verified.filter(id=>!accepted.has(id));
if(regressions.length)throw Error('Previously verified handoff routes regressed: '+regressions.join(', '));

// Once all registered families have explicit paths, prevent new silent gaps.
if(counts.blocked)throw Error('Registered purpose families without a verified handoff: '+rows.filter(row=>row.status==='blocked').map(row=>row.id).join(', '));
