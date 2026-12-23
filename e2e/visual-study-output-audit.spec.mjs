import {test,expect} from '@playwright/test';
import {assembleVisualStudy,VISUAL_STUDY_PRESETS} from '../src/service/index.mjs';

// Measured output is deliberately separate from declared trait distances.
// A refusal is recorded as a refusal, not as a rendered style or a passed visual review.
const candidates=VISUAL_STUDY_PRESETS.filter(p=>p.status==='candidate');
for(const mode of ['light','dark'])test('actual visual study audit: '+mode,async({page},testInfo)=>{
 test.setTimeout(240000);
 const report={version:1,mode,desktopWidth:1280,narrowWidth:390,results:[],humanReview:'pending'};
 const mustRender=new Set(['family:quiet',...candidates.map(p=>p.id)]);
 for(const p of VISUAL_STUDY_PRESETS){
  const r=assembleVisualStudy({version:1,visual:p.id,mode});
  if(!r.ok){report.results.push({id:p.id,status:'refused',errors:r.errors});expect(mustRender.has(p.id),p.id+JSON.stringify(r.errors)).toBe(false);continue;}
  await page.setViewportSize({width:1280,height:900});
  await page.setContent(r.value.standalone);
  await page.evaluate(()=>document.fonts.ready);
  await expect(page.locator('[data-purpose]')).toHaveCount(6);
  const measure=()=>page.evaluate(()=>{
   const props=['borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth','borderTopStyle','borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius','boxShadow','fontWeight','letterSpacing','paddingTop','paddingLeft','minHeight','gap','gridTemplateColumns'];
   const selectors={grid:'.kit-platform',card:'[data-purpose="card.kpi"] .kit-ctl-card',value:'.pf-kpi-value',button:'[data-purpose="button.primary"] .kit-ctl-button',input:'[data-purpose="form.search"] .kit-ctl-input-box',tab:'[data-purpose="navigation.tabs"] [role="tab"]',table:'[data-purpose="table.business"] .kit-data-table',tableHead:'[data-purpose="table.business"] .pf-table-head',dialog:'[data-purpose="feedback.confirm"] .kit-ctl-modal-dialog'};
   return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,parts:Object.fromEntries(Object.entries(selectors).map(([key,selector])=>{const el=document.querySelector(selector);if(!el)return [key,null];const css=getComputedStyle(el),rect=el.getBoundingClientRect();return [key,{...Object.fromEntries(props.map(k=>[k,css[k]])),width:Math.round(rect.width),height:Math.round(rect.height)}];})),order:[...document.querySelectorAll('.kit-platform > .pf')].map(el=>el.getAttribute('data-purpose'))};
  });
  const desktop=await measure(),card=desktop.parts.card,input=desktop.parts.input;
  const spark=page.locator('.pf-spark .ch-line');await expect(spark).toHaveCount(1);await expect(spark).toHaveCSS('fill','none');await expect(spark).toHaveCSS('stroke-linejoin','round');
  const areas=await page.locator('.kit-platform > .pf').evaluateAll(els=>els.map(el=>({area:getComputedStyle(el).gridArea,top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom})));expect(areas.map(a=>a.area.split(' / ')[0])).toEqual(['kpi','actions','search','tabs','table','confirm']);if(p.layout!=='organic')expect(areas[2].top,p.id+' search should share the KPI band').toBeLessThan(areas[0].bottom);
  expect(desktop.scrollWidth,p.id+' desktop overflow').toBeLessThanOrEqual(1281);
  expect(card,p.id+' KPI missing').not.toBeNull();
  expect(input,p.id+' input missing').not.toBeNull();
  // These are actual CSS effects, not just declared token values.
  if(p.id==='family:study-swiss'){expect(card.borderTopWidth).toBe('2px');expect(card.borderTopStyle).toBe('solid');}
  if(p.id==='family:study-terminal')expect(card.borderLeftWidth).toBe('3px');
  if(p.id==='family:study-retro'){expect(card.borderTopStyle).toBe('double');expect(card.borderTopWidth).toBe('3px');}
  if(p.id==='family:study-organic')expect(card.borderTopLeftRadius).not.toBe(card.borderTopRightRadius);
  if(p.id==='family:study-sculpted'){expect(card.boxShadow).toContain('inset');expect(input.boxShadow).toContain('inset');}
  if(mustRender.has(p.id)){
   const name=p.id.replace(':','-')+'-'+mode+'-desktop.png';
   const path=testInfo.outputPath(name);await page.screenshot({path,fullPage:true,animations:'disabled'});await testInfo.attach(name,{path,contentType:'image/png'});
  }
  await page.setViewportSize({width:390,height:844});
  const narrow=await measure();
  const mobile=await page.locator('.kit-platform > .pf').evaluateAll(els=>els.map(el=>({top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom})));for(let i=1;i<mobile.length;i++)expect(mobile[i].top,p.id+' mobile order').toBeGreaterThanOrEqual(mobile[i-1].top);await expect(spark).toHaveCSS('fill','none');
  expect(narrow.order).toEqual(desktop.order);
  if(mustRender.has(p.id))expect(narrow.scrollWidth,p.id+' narrow overflow').toBeLessThanOrEqual(391);
  report.results.push({id:p.id,status:'rendered',desktop,narrow,comparison:r.value.comparison,review:'not-approved'});
 }
 await testInfo.attach('visual-study-'+mode+'.json',{body:JSON.stringify(report,null,2),contentType:'application/json'});
 expect(report.results).toHaveLength(VISUAL_STUDY_PRESETS.length);
});
