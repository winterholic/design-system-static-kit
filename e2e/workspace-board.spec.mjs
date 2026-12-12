import {test,expect} from '@playwright/test';
import {assembleWorkspaceBoard} from '../src/service/index.mjs';
test('isolated workspace documents execute their original local controls and do not overflow parent',async({page})=>{
 const r=assembleWorkspaceBoard({version:1,mode:'light',layout:'columns',items:['expression:waveform','expression:layers']});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:1280,height:900});await page.setContent(r.value.standalone);
 await expect(page.locator('iframe[sandbox="allow-scripts"]')).toHaveCount(2);
 const a=page.frameLocator('iframe').first(),b=page.frameLocator('iframe').nth(1);const slider=a.getByRole('slider');await expect(slider).toBeVisible();await slider.focus();await slider.press('End');await expect(a.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
 await expect(b.getByRole('region',{name:'표현 작업 공간'})).toBeVisible();
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
