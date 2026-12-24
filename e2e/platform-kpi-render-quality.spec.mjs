import {test,expect} from '@playwright/test';
import {assembleDesign,compileBlueprint,getPlatformMaterial} from '../src/service/index.mjs';
import {settleLayout} from '../scripts/layout-quality/run.mjs';
for(const mode of ['light','dark'])test('revision 4 KPI sparkline computed paint and bounds '+mode,async({page},info)=>{
 const r=assembleDesign({purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,renderRevision:'responsive-3',components:['trend-kpi','trend-kpi-secondary'].map(id=>({purpose:'purpose:card.kpi',slot:'kpis',id,...structuredClone(getPlatformMaterial({id:'purpose:card.kpi'}).value.example)}))},{include:['blueprint']});
 expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 const source=r.value.candidates[0].value.blueprint;
 const b=structuredClone(source);b.materials.renderRevision='responsive-4';
 const prior=compileBlueprint(source,{include:['html']}),next=compileBlueprint(b,{include:['html']});
 expect(prior.ok).toBe(true);expect(next.ok).toBe(true);
 await page.emulateMedia({colorScheme:mode,reducedMotion:'reduce'});
 const evidence=[];
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:900});
  for(const [revision,out] of [['responsive-3',prior],['responsive-4',next]]){
   await page.setContent(out.value.html);await settleLayout(page);
   const lines=await page.locator('.pf-spark .ch-line').evaluateAll(es=>es.map(e=>{const c=getComputedStyle(e),box=e.getBoundingClientRect();return{matched:e.matches('.kit-shell .pf-spark .ch-line'),fill:c.fill,stroke:c.stroke,strokeWidth:parseFloat(c.strokeWidth),width:box.width,height:box.height}}));
   expect(lines.length).toBeGreaterThan(0);
   evidence.push({width,revision,lines});
   if(revision==='responsive-4')for(const line of lines){expect(line.matched).toBe(true);expect(line.fill).toBe('none');expect(line.stroke).not.toBe('none');expect(line.strokeWidth).toBeGreaterThan(0);expect(line.width).toBeGreaterThan(0);expect(line.height).toBeGreaterThan(0);}
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   if(width===390||width===1280)await info.attach(revision+'-'+width,{body:await page.screenshot({animations:'disabled'}),contentType:'image/png'});
  }
 }
 await info.attach('kpi-render-computed',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
});
