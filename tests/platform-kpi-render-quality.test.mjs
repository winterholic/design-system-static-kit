import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign,compileBlueprint,getPlatformMaterial} from '../src/service/index.mjs';
import {responsiveQualityCSS} from '../src/platform/responsive-quality.mjs';
import {createBlueprint} from '../src/catalog/index.mjs';
import {makeRenderer} from '../src/render/nodes.mjs';
const rules='.kit-shell .pf-spark .ch-line{fill:none;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}';
const fixture={purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,components:['trend-kpi','trend-kpi-secondary'].map(id=>({purpose:'purpose:card.kpi',slot:'kpis',id,...structuredClone(getPlatformMaterial({id:'purpose:card.kpi'}).value.example)}))};
test('revision 4 fixes only actual KPI paths while retaining revision 3 geometry',()=>{
 const html='<div class="pf-spark"><path class="ch-line"/></div>';
 const css=r=>responsiveQualityCSS({pageType:'dashboard',materials:{renderRevision:r}},html);
 for(const revision of [undefined,'responsive-1','responsive-2','responsive-3'])assert.ok(!css(revision).includes(rules));
 assert.ok(css('responsive-4').includes(rules));
 assert.equal(responsiveQualityCSS({pageType:'dashboard',materials:{renderRevision:'responsive-4'}},'<path class="ch-line"/>'),'');
 for(const id of ['agency-home','stay-detail','wedding-invite','product-landing']){
  const source=createBlueprint(id),three={...source,materials:{...source.materials,renderRevision:'responsive-3'}},four={...source,materials:{...source.materials,renderRevision:'responsive-4'}};
  assert.equal(makeRenderer(three).render(three.tree),makeRenderer(four).render(four.tree));
 }
});
for(const mode of ['light','dark'])test('real page KPI replay '+mode,()=>{
 const a=assembleDesign({...fixture,mode,renderRevision:'responsive-3'},{include:['blueprint','css','standalone']});
 assert.ok(a.ok,JSON.stringify(a.errors));const prior=a.value.candidates[0].value;
 assert.match(prior.standalone,/class="kit-shell"/);
 assert.match(prior.standalone,/class="pf-spark"/);
 const b=structuredClone(prior.blueprint);b.materials.renderRevision='responsive-4';
 const next=compileBlueprint(b,{include:['html','css','manifest','files']});
 assert.ok(next.ok,JSON.stringify(next.errors));assert.ok(next.value.css.includes(rules));
 assert.equal(next.value.files['index.html'],next.value.html);assert.equal(next.value.files['tokens.css'],next.value.css);
 assert.equal(compileBlueprint(JSON.parse(JSON.stringify(b)),{include:['html']}).value.html,next.value.html);
 assert.equal(compileBlueprint(prior.blueprint,{include:['html']}).value.html,prior.standalone);
});
