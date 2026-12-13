import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '../src/service/external-study.mjs';import {SIGNAL_PRESETS} from '../src/platform/external-study/signal.mjs';
for(const preset of SIGNAL_PRESETS)test('EXT signal '+preset,async({page},info)=>{
 for(const mode of ['light','dark']){
 const r=assembleExternalStudy({version:1,preset,mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:390,height:800});await page.emulateMedia({reducedMotion:'reduce'});await page.setContent(r.value.standalone);
 const root=page.locator('.ext-signal'),stage=root.locator('.ext-signal-stage');await expect(stage).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 if(preset==='glyph-matrix'){const first=await root.locator('[data-ext-glyph]').allTextContents();await root.getByRole('button',{name:'Next static frame'}).click();expect(await root.locator('[data-ext-glyph]').allTextContents()).not.toEqual(first);await root.getByLabel('Preview state').selectOption('error');await expect(root.locator('output')).toHaveText('error');}
 if(preset==='animated-beam'){await root.locator('#ext-signal-motion').check();expect(await stage.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);await root.getByLabel('Preview state').selectOption('complete');await expect(root.locator('output')).toHaveText('complete');}
 if(preset==='icon-cloud'){const point=root.locator('[data-ext-cloud="0"]'),initial=await point.getAttribute('transform');await root.getByRole('slider').focus();await page.keyboard.press('End');expect(await point.getAttribute('transform')).not.toBe(initial);}
 await page.screenshot({path:info.outputPath(preset+'-'+mode+'.png')});
 }
});
