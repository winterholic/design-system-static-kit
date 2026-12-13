import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '../src/service/external-study.mjs';import {WORKSPACE_STUDY_PRESETS} from '../src/platform/external-study/workspace.mjs';
for(const preset of WORKSPACE_STUDY_PRESETS)test('EXT workspace '+preset,async({page},info)=>{
 for(const mode of ['light','dark']){
 const r=assembleExternalStudy({version:1,preset,mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});await page.setContent(r.value.standalone);
 await expect(page.locator('.ext-workspace-stage')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 if(preset==='dock'){await page.getByRole('button',{name:'Files',exact:true}).click();await expect(page.locator('#ext-dock-output')).toHaveText('Files');}
 if(preset==='lens'){await page.locator('#ext-lens-x').focus();await page.keyboard.press('End');await expect(page.locator('#ext-lens-ring')).toHaveAttribute('cx','212');}
 if(preset==='terminal'||preset==='animated-list'){await page.getByRole('button',{name:'Replay sequence'}).click();await expect(page.locator('[data-ext-wait]')).toHaveCount(0);}
 if(preset==='code-comparison'){await expect(page.locator('.ext-code-panel')).toHaveCount(2);}
 await page.screenshot({path:info.outputPath(preset+'-'+mode+'.png')});
 }
});
