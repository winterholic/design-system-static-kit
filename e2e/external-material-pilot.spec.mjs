import {test,expect} from '@playwright/test';
import {renderBorderBeamPilot} from '../scripts/external-materials/border-beam-pilot.mjs';
for(const mode of ['light','dark'])test('isolated MIT border beam '+mode,async({page},testInfo)=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.setViewportSize({width:390,height:760});
 const requests=[];page.on('request',r=>requests.push(r.url()));
 await page.setContent(renderBorderBeamPilot({mode,reverse:mode==='dark'}));
 const effect=page.locator('.ext-beam'), toggle=page.getByRole('checkbox',{name:'Preview animation (three cycles)'});
 await expect(effect).toBeHidden();await toggle.focus();await page.keyboard.press('Space');
 await expect(toggle).toBeChecked();await expect(effect).toBeVisible();
 const motion=()=>effect.evaluate(el=>{const css=getComputedStyle(el,'::before');return {name:css.animationName,count:css.animationIterationCount,direction:css.animationDirection,offsetPath:css.offsetPath};});
 expect(await motion()).toMatchObject({name:'ext-beam-travel',count:'3',direction:mode==='dark'?'reverse':'normal'});
 expect((await motion()).offsetPath).not.toBe('none');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.screenshot({path:testInfo.outputPath('beam-'+mode+'.png')});
 await page.emulateMedia({reducedMotion:'reduce'});await expect(effect).toBeHidden();expect((await motion()).name).toBe('none');
 await page.getByText('Source and MIT license').click();await expect(page.locator('#ext-license')).toContainText('Copyright (c) Magic UI');expect(requests).toEqual([]);
});
