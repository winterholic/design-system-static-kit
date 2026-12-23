import {test,expect} from '@playwright/test';
import {assembleWorkspaceSpecimen,assembleWorkspaceBoard} from '../src/service/index.mjs';
const build=(id,mode='light')=>{const r=assembleWorkspaceSpecimen({version:2,id,mode});expect(r.ok).toBe(true);return r.value.standalone;};
test('readable timeline retains geometry, selection and full labels across resizing',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.setContent(build('timeline:project'));
 const indexed=page.locator('.timeline-interval[data-study-index]');await expect(indexed.first()).toBeVisible();
 const b=page.locator('.timeline-interval').first();
 const original=await b.evaluate(e=>({aria:e.getAttribute('aria-label'),left:e.style.left,width:e.style.width,top:e.style.top,id:e.dataset.intervalId}));
 await expect(page.getByRole('region',{name:'시간축 구간 목록'})).toBeVisible();
 await b.click();await expect(b).toHaveAttribute('aria-pressed','true');
 await page.setViewportSize({width:390,height:900});await expect(indexed).toHaveCount(0);
 await expect(b.locator('span')).toBeVisible();await expect(page.getByRole('region',{name:'시간축 구간 목록'})).toHaveCount(0);
 await page.setViewportSize({width:1440,height:900});await expect(indexed.first()).toBeVisible();
 expect(await b.evaluate(e=>({aria:e.getAttribute('aria-label'),left:e.style.left,width:e.style.width,top:e.style.top,id:e.dataset.intervalId}))).toEqual(original);
 await expect(b).toHaveAttribute('aria-pressed','true');
});
test('readable ledger persists structured notes after filters and selection rerender',async({page})=>{
 await page.setViewportSize({width:390,height:900});await page.setContent(build('trade:ledger'));
 const filter=page.locator('.ledger-view select');await filter.selectOption('statement-only');
 const b=page.locator('[data-reconcile-id]').first();await expect(b.locator('.ledger-study-note>span')).toHaveCount(3);
 await expect(b).toHaveAttribute('aria-label',/원장 기록 없음/);
 await b.click();await expect(b).toHaveAttribute('aria-pressed','true');
 await expect(b.locator('.ledger-study-note>span')).toHaveCount(3);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
test('readable board executes isolated runtime and preserves local interaction',async({page})=>{
 const r=assembleWorkspaceBoard({version:2,mode:'light',layout:'columns',items:['timeline:project','expression:waveform']});expect(r.ok).toBe(true);
 await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const frames=page.locator('iframe[sandbox="allow-scripts"]');await expect(frames).toHaveCount(2);
 const first=page.frameLocator('iframe').first(),second=page.frameLocator('iframe').nth(1);
 await expect(first.locator('.timeline-interval').first()).toBeVisible();
 const slider=second.getByRole('slider');await slider.focus();await slider.press('End');
 await expect(second.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
 expect(await frames.evaluateAll(fs=>fs.every(f=>f.contentDocument===null))).toBe(true);
});

const mobileGridIds=['agent-runs:approval','topology:order','timeline:project','spatial:seat','trade:ledger','civic-learning:assessment','expression:matrix'];
const gridSelector='.kit-grid,.kit-lay-slot[data-flow=grid]';
for(const mode of ['light','dark'])test('workspace 2 mobile compact KPI grids and full-width work panels '+mode,async({page},info)=>{
 test.setTimeout(180000);
 for(const id of mobileGridIds){
  const errors=[];const onError=e=>errors.push(e.message);page.on('pageerror',onError);
  try{
   await page.setViewportSize({width:390,height:844});
   await page.setContent(build(id,mode));
   const measure=()=>page.locator(gridSelector).evaluateAll(grids=>grids.map(g=>{
    const children=[...g.children],rects=children.map(c=>c.getBoundingClientRect());
    const gap=parseFloat(getComputedStyle(g).columnGap)||0;
    const pairs=rects.some((a,i)=>rects.slice(i+1).some(b=>Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1&&(a.right<=b.left+1||b.right<=a.left+1)));
    return {kpi:children.length>1&&children.every(c=>c.getAttribute('data-purpose')==='card.kpi'),inspector:children.filter(c=>c.getAttribute('data-purpose')==='table.inspector').length>1,width:g.clientWidth,gap,pairs,childWidths:rects.map(r=>r.width)};
   }).filter(g=>g.kpi||g.inspector));
   const mobile=await measure();
   const kpis=mobile.filter(g=>g.kpi);
   const panels=mobile.filter(g=>g.inspector);
   expect(kpis.length,id+' must exercise a real KPI grid').toBeGreaterThan(0);
   expect(panels.length,id+' must exercise a real task panel grid').toBeGreaterThan(0);
   expect(kpis.some(g=>g.width>=288+g.gap-1&&g.pairs),id+' mobile compact KPIs').toBe(true);
   for(const p of panels){expect(p.pairs,id+' mobile panel order').toBe(false);for(const width of p.childWidths)expect(width,id+' full panel width').toBeGreaterThanOrEqual(p.width-2);}
   await page.setViewportSize({width:320,height:700});
   const narrow=await measure();
   for(const g of narrow.filter(g=>g.kpi))for(const width of g.childWidths)expect(width,id+' narrow KPI minimum').toBeGreaterThanOrEqual(Math.min(g.width,144)-2);
   for(const p of narrow.filter(g=>g.inspector))expect(p.pairs,id+' narrow panels').toBe(false);
   await page.setViewportSize({width:1280,height:900});
   const desktop=await measure();
   expect(desktop.some(g=>g.kpi&&g.pairs),id+' desktop KPI density').toBe(true);
   const work=page.locator('[data-workspace-layout]');
   await expect(work).toHaveCount(1);
   const layout=await work.getAttribute('data-workspace-layout');
   const expected=id.startsWith('agent-runs:')?'evidence':['topology:order','spatial:seat','expression:matrix','civic-learning:assessment'].includes(id)?'primary':'balanced';
   expect(layout,id+' task layout policy').toBe(expected);
   const widths=await work.evaluate(e=>[...e.children].map(c=>c.getBoundingClientRect().width));
   if(expected==='primary')expect(widths[0]/widths[1],id+' primary task width').toBeGreaterThan(1.35);
   if(expected==='evidence')expect(widths[1]/widths[0],id+' evidence width').toBeGreaterThan(1.35);
   if(expected==='balanced')expect(Math.abs(widths[0]-widths[1]),id+' balanced task widths').toBeLessThanOrEqual(2);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth),id+' desktop overflow').toBeLessThanOrEqual(1281);
   if(mode==='light'){const name=id.replace(':','-')+'-task-desktop.png';const path=info.outputPath(name);await page.screenshot({path,animations:'disabled'});await info.attach(name,{path,contentType:'image/png'});}

   expect(errors,id+' runtime errors').toEqual([]);
  }finally{page.off('pageerror',onError);}
 }
});

for(const mode of ['light','dark'])test('workspace task navigation replaces placeholder actions and focuses real panels '+mode,async({page})=>{
 test.setTimeout(180000);
 await page.setViewportSize({width:390,height:844});
 for(const id of mobileGridIds){
  await page.setContent(build(id,mode));
  const nav=page.getByRole('navigation',{name:'작업 공간 바로가기'});
  await expect(nav).toBeVisible();
  await expect(page.locator('.kit-header')).not.toContainText('새 프로젝트');
  await expect(page.locator('.kit-page-header .kit-actions')).toHaveCount(0);
  const links=nav.getByRole('link');
  expect(await links.count()).toBe(id==='agent-runs:approval'?3:2);
  for(const link of await links.all()){
   const href=await link.getAttribute('href');
   expect(href).toMatch(/^#[a-z][a-z0-9-]*$/i);
   const target=page.locator(href);
   await expect(target).toHaveCount(1);
   await link.focus();await link.press('Enter');
   await expect(target).toBeFocused();
   await expect.poll(()=>target.evaluate(e=>{const b=e.getBoundingClientRect();return b.bottom>0&&b.top<innerHeight;}),{message:id+' '+href+' destination visible'}).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
 await page.setContent(build('agent-runs:approval',mode));
 const sort=page.locator('[data-purpose="table.log-viewer"] th button[data-sort]');
 await expect(sort).toHaveCount(2);
 for(const button of await sort.all()){
  expect(await button.evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  const th=button.locator('..');await button.focus();await button.press('Enter');
  await expect(th).toHaveAttribute('aria-sort',/ascending|descending/);
 }
});
