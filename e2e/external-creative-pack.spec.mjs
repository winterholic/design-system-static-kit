import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '../src/service/external-study.mjs';import {CREATIVE_PRESETS} from '../src/platform/external-study/creative.mjs';
for(const preset of CREATIVE_PRESETS)test('EXT creative pack '+preset,async({page},info)=>{
 for(const mode of ['light','dark']){
 const r=assembleExternalStudy({version:1,preset,mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:390,height:800});await page.emulateMedia({reducedMotion:'reduce'});
 await page.setContent(r.value.standalone);const stage=page.locator('.ext-creative-stage');await expect(stage).toBeVisible();await expect(page.locator('[data-purpose="card.kpi"]')).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const motion=page.locator('#ext-creative-motion');if(await motion.count()){await motion.check();expect(await stage.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);await page.emulateMedia({reducedMotion:'no-preference'});await expect.poll(()=>stage.evaluate(el=>el.getAnimations({subtree:true}).length)).toBeGreaterThan(0);await motion.uncheck();}
 await page.screenshot({path:info.outputPath(preset+'-'+mode+'.png')});
 }
});
