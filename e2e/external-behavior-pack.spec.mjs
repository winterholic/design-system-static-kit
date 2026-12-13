import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '../src/service/external-study.mjs';import {BEHAVIOR_PRESETS} from '../src/platform/external-study/behavior.mjs';
for(const preset of BEHAVIOR_PRESETS)test('EXT behavior '+preset,async({page},info)=>{
 for(const mode of ['light','dark']){
 const r=assembleExternalStudy({version:1,preset,mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:390,height:820});await page.emulateMedia({reducedMotion:'reduce'});await page.setContent(r.value.standalone);
 const root=page.locator('.ext-behavior');await expect(root).toBeVisible();const out=root.locator('output');
 if(preset==='typeahead-listbox'){await root.getByRole('option',{name:'Alpha',exact:true}).focus();await page.keyboard.press('a');await expect(out).toHaveText('Alpine');await page.keyboard.press('a');await expect(out).toHaveText('Alpha');await page.keyboard.press('e');await page.keyboard.press('Home');await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');await expect(out).toHaveText('Éditer');}
 if(preset==='range-selection'){await root.getByRole('option',{name:'Alpha',exact:true}).focus();await page.keyboard.press('Space');await page.keyboard.press('Shift+ArrowDown');await page.keyboard.press('Shift+ArrowDown');await expect(out).toHaveText('Alpha, Alpine, Éditer');await expect(root.getByRole('option',{name:'Beta',exact:true})).toHaveAttribute('aria-selected','false');}
 if(preset==='grid-navigation'){await root.getByRole('button',{name:'Cell 2',exact:true}).focus();await page.keyboard.press('ArrowDown');await expect(root.getByRole('button',{name:'Cell 8',exact:true})).toBeFocused();await page.keyboard.press('Space');await expect(out).toHaveText('Cell 8');}
 if(preset==='reorder-list'){await root.getByRole('button',{name:'Move Review down'}).click();await expect(out).toHaveText('Implement → Review → Verify → Publish');await root.getByRole('button',{name:'Move Review up'}).click();await expect(out).toHaveText('Review → Implement → Verify → Publish');}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);await page.screenshot({path:info.outputPath(preset+'-'+mode+'.png')});
 }
});
