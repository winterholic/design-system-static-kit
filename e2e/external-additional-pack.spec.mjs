import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '../src/service/external-study.mjs';import {ADDITIONAL_PRESETS} from '../src/platform/external-study/additional.mjs';
for(const preset of ADDITIONAL_PRESETS)test('EXT additional '+preset,async({page},info)=>{
 for(const mode of ['light','dark']){
 const r=assembleExternalStudy({version:1,preset,mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:390,height:800});await page.emulateMedia({reducedMotion:'reduce'});await page.setContent(r.value.standalone);
 const stage=page.locator('.ext-next-stage');await expect(stage).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 if(preset==='scroll-progress'){await page.locator('.ext-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);await expect.poll(()=>page.locator('#ext-next-progress').evaluate(el=>el.value)).toBe(100);}
 if(preset==='animated-circular-progress-bar'){await page.locator('#ext-gauge-input').focus();await page.keyboard.press('End');await expect(page.locator('#ext-gauge-value')).toHaveText('100%');}
 if(preset==='number-ticker'){await page.getByRole('button',{name:'Replay count'}).click();await expect(page.locator('#ext-next-number')).toHaveText('128');await page.emulateMedia({reducedMotion:'no-preference'});await page.getByRole('button',{name:'Replay count'}).click();await expect.poll(()=>page.locator('#ext-next-number').textContent()).not.toBe('128');await expect(page.locator('#ext-next-number')).toHaveText('128');}
 const trigger=page.locator('#ext-next-trigger');if(await trigger.count()){await trigger.check();expect(await stage.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);}
 await page.screenshot({path:info.outputPath(preset+'-'+mode+'.png')});
 }
});
