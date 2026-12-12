import {test,expect} from '@playwright/test';
import {assembleDesign} from '../src/service/index.mjs';
import {pivotPageRequest} from '../src/platform/families/pivot-page-adapter.mjs';
import {inventoryComparison,revenueComparison} from '../tests/fixtures/pivot-page-fixtures.mjs';

test('real assembled comparison pages preserve readable table and totals',async({page},testInfo)=>{
  for(const [domain,fixture] of [['D02',inventoryComparison],['D08',revenueComparison]])for(const mode of ['light','dark']){
    const r=assembleDesign(pivotPageRequest(fixture,{mode}),{include:['standalone']});
    expect(r.ok,JSON.stringify(r.errors)).toBe(true);
    for(const width of [390,1280,1440,1600]){
      await page.setViewportSize({width,height:900});
      await page.setContent(r.value.candidates[0].value.standalone);
      const table=page.locator('[data-purpose="table.analytic"]');
      const scroll=table.locator('.kit-table-scroll');
      await expect(table.locator('tfoot')).toContainText('관측 합계');
      await expect(table.locator('tbody')).toContainText(fixture.rows[0].label);
      await expect(table.locator('tfoot td').last()).toContainText(domain==='D02'?'15':'1,500');
      if(domain==='D02'){await expect(table).toContainText('미측정 1건');await expect(table).toContainText('기록 없음 1칸');}
      await scroll.focus(); await expect(scroll).toBeFocused();
      await scroll.evaluate(el=>el.scrollLeft=el.scrollWidth);
      const reached=await scroll.evaluate(el=>{const cell=el.querySelector('tfoot td:last-child');return cell.getBoundingClientRect().right<=el.getBoundingClientRect().right+3});
      expect(reached).toBe(true);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
      if(width===1440||width===390)await testInfo.attach(domain+'-'+mode+'-'+width,{body:await page.screenshot({fullPage:true}),contentType:'image/png'});
    }
  }
});
