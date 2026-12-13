import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '../src/service/external-study.mjs';import {SURFACE_PRESETS} from '../src/platform/external-study/surface.mjs';
for(const preset of SURFACE_PRESETS)test('EXT surface '+preset,async({page},info)=>{
 for(const mode of ['light','dark']){
 const r=assembleExternalStudy({version:1,preset,mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:390,height:800});await page.emulateMedia({reducedMotion:'reduce'});
 const requests=[];const onRequest=q=>requests.push(q.url());page.on('request',onRequest);
 await page.setContent(r.value.standalone);
 const stage=page.locator('.ext-surface-stage');await expect(stage).toBeVisible();await expect(stage.getByText('Surface preview')).toBeVisible();await expect(stage.locator('svg[aria-hidden=true]')).toHaveCount(1);
 expect(await page.locator('canvas').count()).toBe(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 if(preset==='meteors'){await page.locator('#ext-surface-motion').check();expect(await stage.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);await page.emulateMedia({reducedMotion:'no-preference'});await expect.poll(()=>stage.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(1);await page.locator('#ext-surface-motion').uncheck();}
 expect(requests).toEqual([]);page.off('request',onRequest);
 await page.screenshot({path:info.outputPath(preset+'-'+mode+'.png')});
 }
});
