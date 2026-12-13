import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '../src/service/external-study.mjs';
for(const preset of ['border-beam','gesture'])for(const mode of ['light','dark'])test('Core external study '+preset+' '+mode,async({page},info)=>{
 const r=assembleExternalStudy({version:1,preset,mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:390,height:800});await page.emulateMedia({reducedMotion:'no-preference'});
 await page.setContent(r.value.standalone);await expect(page.locator('[data-purpose="card.kpi"]')).toHaveCount(1);
 if(preset==='border-beam'){await expect(page.locator('.ext-study-beam')).toBeHidden();await page.locator('#ext-study-toggle').check();await expect(page.locator('.ext-study-beam')).toBeVisible();await page.emulateMedia({reducedMotion:'reduce'});await expect(page.locator('.ext-study-beam')).toBeHidden();}
 else await expect(page.getByRole('img',{name:'Damped spring displacement over one second'})).toBeVisible();
 await page.locator('.ext-study-notices summary').click();await expect(page.locator('.ext-study-notices pre')).toContainText(preset==='gesture'?'Apache License':'MIT License');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);await page.screenshot({path:info.outputPath(preset+'-'+mode+'.png')});
});
