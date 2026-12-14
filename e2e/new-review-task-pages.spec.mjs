import {test,expect} from '@playwright/test';
import {NEW_REVIEW_TASKS} from '../tests/fixtures/new-review-task-pages.mjs';
import {renderNewReviewTask} from '../scripts/external-materials/render-new-review-task.mjs';
for(const row of NEW_REVIEW_TASKS)for(const task of row.tasks)for(const mode of ['light','dark'])test('new review task page '+row.key+' '+task.id+' '+mode,async({page},info)=>{
 // Two complementary widths; mode/width full cross-product is reserved for targeted audit.
 const width=mode==='light'?390:1280;await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce',colorScheme:mode});
 const requests=[],errors=[];await page.route('**/*',route=>{requests.push(route.request().url());return route.abort();});page.on('pageerror',e=>errors.push(e.message));
 const r=renderNewReviewTask({key:row.key,task:task.id,mode});await page.setContent(r.registered);expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);await info.attach('registered',{body:await page.screenshot(),contentType:'image/png'});
 await page.setContent(r.candidate);const root=page.locator('main [data-new-review]');await expect(root).toHaveCount(1);await expect(root).toBeVisible();await root.scrollIntoViewIfNeeded();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 if(row.source==='external')await expect(root.getByText('Third-party source and licenses')).toBeVisible();
 for(const box of await root.locator('#ext-creative-motion,#ext-next-trigger,#ext-surface-motion').all())await expect(box).not.toBeChecked();
 expect(await root.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length)).toBe(0);
 await info.attach('candidate',{body:await page.screenshot(),contentType:'image/png'});expect(errors).toEqual([]);expect(requests).toEqual([]);
});
