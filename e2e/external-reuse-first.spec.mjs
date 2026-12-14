import {test,expect} from '@playwright/test';
import {REUSE_CASES} from '../tests/fixtures/external-reuse-first.mjs';
import {renderReuseCase} from '../scripts/external-materials/render-reuse-first.mjs';
for(const c of REUSE_CASES)for(const task of c.tasks)for(const mode of ['light','dark'])for(const width of [390,1280])test('reuse-first '+c.preset+' '+task.id+' '+mode+' '+width,async({page},info)=>{
 await page.setViewportSize({width,height:844});await page.emulateMedia({colorScheme:mode,reducedMotion:'reduce'});
 const requests=[],errors=[];await page.route('**/*',route=>{requests.push(route.request().url());return route.abort();});page.on('pageerror',e=>errors.push(e.message));
 const r=renderReuseCase(c.preset,task.id,mode);
 await page.setContent(r.registered);
 if(c.kind==='page'){
  const deco=page.locator('[data-bg="'+c.target.slice(11)+'"] > .kit-deco').first();
  await expect(deco).toHaveAttribute('aria-hidden','true');
  const style=await deco.evaluate(el=>{const s=getComputedStyle(el);return {image:s.backgroundImage,pointer:s.pointerEvents};});
  expect(style.image).not.toBe('none');expect(style.pointer).toBe('none');
 }
 if(c.kind==='purpose'){const bar=page.getByRole('progressbar');await expect(bar).toHaveAttribute('aria-valuenow',String(task.request.value));await expect(bar).toContainText(task.request.value+'%');}
 if(c.kind==='base'){
  const trigger=page.getByRole('combobox');await trigger.focus();await trigger.press('ArrowDown');await expect(trigger).toHaveAttribute('aria-expanded','true');
  const search=page.getByRole('searchbox');await search.fill(task.request.query);
  await expect(page.locator('[role=option][data-value="'+task.request.expected+'"]')).toBeVisible();
  await search.press('Enter');await expect(page.locator('input[type=hidden]')).toHaveValue(task.request.expected);
  await expect(trigger).toBeFocused();await trigger.press('ArrowDown');await page.keyboard.press('Escape');await expect(trigger).toBeFocused();await expect(trigger).toHaveAttribute('aria-expanded','false');
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 await info.attach('registered',{body:await page.screenshot(),contentType:'image/png'});
 await page.setContent(r.candidate);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 await info.attach('isolated-candidate',{body:await page.screenshot(),contentType:'image/png'});
 expect(errors).toEqual([]);expect(requests).toEqual([]);
});
