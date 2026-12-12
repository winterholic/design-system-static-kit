import {test,expect} from '@playwright/test';
import {assembleVisualStudy} from '../src/service/index.mjs';
test('five candidate styles render six real purposes, keyboard tabs, mobile bounds and exact scene content',async({page})=>{
 const ids=['swiss','terminal','retro','organic','sculpted'];let baseline;
 for(const id of ['quiet',...ids.map(x=>'study-'+x)]){
  const r=assembleVisualStudy({version:1,visual:'family:'+id,mode:'light'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
  await page.setViewportSize({width:1280,height:900});await page.setContent(r.value.standalone);
  const content=await page.locator('[data-purpose]').evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('data-purpose'),n.textContent.trim()]));
  if(!baseline)baseline=content;else expect(content).toEqual(baseline);
  await expect(page.locator('[data-purpose]')).toHaveCount(6);const tab=page.getByRole('tab').first();await tab.focus();await tab.press('ArrowRight');await expect(page.getByRole('tab').nth(1)).toBeFocused();
  await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
});
