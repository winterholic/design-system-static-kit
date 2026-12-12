import {test,expect} from '@playwright/test';
import {assembleComponents,assembleDesign} from '../src/service/index.mjs';
import {inventoryAdjustment,INVENTORY_PURPOSE} from '../src/platform/families/inventory-adjustment.mjs';
test('public component and page runtime edit only local row, with keyboard and IME safety',async({page})=>{
 const item={purpose:INVENTORY_PURPOSE,visual:'family:soft',...inventoryAdjustment.example,id:'inv-public'};
 const specimen=assembleComponents({context:'dashboard',items:[item]});
 expect(specimen.ok,JSON.stringify(specimen.errors)).toBe(true);
 const {visual,...component}=item;
 const assembled=assembleDesign({purpose:'work-dashboard',pattern:'erp-workspace',candidates:1,content:{title:'재고 운영'},components:[{...component,slot:'work'}]},{include:['standalone']});
 expect(assembled.ok,JSON.stringify(assembled.errors)).toBe(true);
 for(const html of [specimen.value.standalone,assembled.value.candidates[0].value.standalone]){
  await page.setViewportSize({width:390,height:900});await page.setContent(html);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  const scroll=page.locator('[data-inv-root] .inv-scroll');expect(await scroll.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
  await page.setViewportSize({width:1440,height:900});
  const root=page.locator('[data-purpose="table.inventory-adjustment"]');
  const row=root.locator('[data-inv-row="a"]'),input=row.locator('[data-inv-input]');
  await row.locator('[data-inv-edit]').click();await input.fill('23');
  await input.dispatchEvent('keydown',{key:'Enter',isComposing:true});
  await expect(input).toBeVisible();
  await input.press('Enter');await expect(row.locator('[data-inv-value]')).toHaveText('23');
  await expect(root.locator('[data-inv-count]')).toContainText('변경 1건');
  await expect(root.locator('[data-inv-row="c"] [data-inv-edit]')).toBeDisabled();
  await expect(root.locator('[data-inv-live]')).toContainText('서버 저장은 하지 않았습니다');
 }
});
