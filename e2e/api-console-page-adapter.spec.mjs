import {test,expect} from '@playwright/test';
import {assembleDesign} from '../src/service/index.mjs';
import {apiConsolePageRequest} from '../src/platform/families/api-console-page-adapter.mjs';
import {failedTrace,successTrace,pendingTrace} from '../tests/fixtures/api-console-fixtures.mjs';

test('API observation workspace uses real panels at desktop and narrow widths',async({page},testInfo)=>{
 for(const [name,fixture] of [['timeout',failedTrace],['success',successTrace],['pending',pendingTrace]]){
  const r=assembleDesign(apiConsolePageRequest(fixture),{include:['standalone']});
  expect(r.ok,JSON.stringify(r.errors)).toBe(true);
  for(const width of [390,1280,1440,1600]){
   await page.setViewportSize({width,height:900});await page.setContent(r.value.candidates[0].value.standalone);
   const panels=page.locator('[data-purpose="table.inspector"]');
   await expect(panels).toHaveCount(2);
   await expect(panels.nth(0)).toContainText(fixture.route);
   await expect(panels.nth(1)).toContainText('HTTP 상태');
   const a=await panels.nth(0).boundingBox(),b=await panels.nth(1).boundingBox();
   expect(a.width).toBeGreaterThan(0);expect(b.width).toBeGreaterThan(0);
   expect(a.x+a.width<=b.x+1||b.x+b.width<=a.x+1||a.y+a.height<=b.y+1||b.y+b.height<=a.y+1).toBe(true);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   const logs=page.locator('[data-purpose="table.log-viewer"]');
   if(fixture.events.length){await expect(logs.locator('tbody tr')).toHaveCount(fixture.events.length);await expect(logs.locator('.kit-table-scroll')).toBeVisible();}
   else {await expect(logs).toHaveCount(0);await expect(panels.nth(1)).toContainText('기록 없음');}
   if(width===1440||width===390)await testInfo.attach(name+'-'+width,{body:await page.screenshot({fullPage:true}),contentType:'image/png'});
  }
 }
});
