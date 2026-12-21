import {test,expect} from '@playwright/test';
import {assembleNativeStudy} from '../src/service/index.mjs';
for(const mode of ['light','dark'])for(const width of [390,1280])for(const motion of ['reduce','no-preference']){
 test('registered tabs motion '+mode+' '+width+' '+motion,async({page})=>{
  await page.setViewportSize({width,height:844});await page.emulateMedia({colorScheme:mode,reducedMotion:motion});
  const r=assembleNativeStudy({version:1,preset:'transition-panel',mode,content:{basis:'registered',panels:[{label:'Overview',body:'Scope'},{label:'Checks',body:'Evidence'}]}});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
  await page.setContent(r.value.standalone);const tabs=page.getByRole('tab'),panel=page.getByRole('tabpanel');
  await tabs.first().focus();await page.keyboard.press('ArrowRight');await expect(tabs.nth(1)).toBeFocused();await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');await expect(panel).toContainText('Evidence');
  expect(await panel.evaluate(el=>getComputedStyle(el).animationName)).toBe(motion==='reduce'?'none':'nrx-tab-enter');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 });
 test('registered card tilt '+mode+' '+width+' '+motion,async({page})=>{
  await page.setViewportSize({width,height:844});await page.emulateMedia({colorScheme:mode,reducedMotion:motion});
  const r=assembleNativeStudy({version:1,preset:'tilt-card',mode,content:{basis:'registered',label:'Feature overview',body:'Compare available settings.'}});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
  await page.setContent(r.value.standalone);const root=page.locator('[data-purpose="card.feature"]'),button=page.getByRole('button',{name:'Enable tilt'});
  await expect(root).toContainText('Feature overview');await expect(button).toHaveAttribute('aria-pressed','false');await button.click();await expect(button).toHaveAttribute('aria-pressed','true');
  const b=await root.boundingBox();await page.mouse.move(b.x+b.width*.75,b.y+b.height*.25);
  if(motion==='reduce'){await expect(root).not.toHaveAttribute('data-nrx-enabled','');expect(await root.evaluate(el=>el.style.getPropertyValue('--nrx-x'))).toBe('');}
  else{await expect(root).toHaveAttribute('data-nrx-enabled','');expect(await root.evaluate(el=>el.style.getPropertyValue('--nrx-x'))).not.toBe('');}
  await page.mouse.move(0,0);expect(await root.evaluate(el=>el.style.getPropertyValue('--nrx-x'))).toBe('');
  await button.click();await expect(button).toHaveAttribute('aria-pressed','false');expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 });
}

for(const mode of ['light','dark'])for(const width of [390,1280])for(const motion of ['reduce','no-preference'])test('registered semantic text transition '+mode+' '+width+' '+motion,async({page})=>{
 await page.setViewportSize({width,height:844});await page.emulateMedia({colorScheme:mode,reducedMotion:motion});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>{requests.push(r.request().url());return r.abort();});
 const r=assembleNativeStudy({version:1,preset:'text-morph',mode,content:{basis:'registered',labels:['검토 대기','Review complete']}});
 expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setContent(r.value.standalone);
 const badge=page.locator('[data-purpose="info.status-badge"]').getByRole('status'),text=badge.locator('.pf-status-text'),button=page.getByRole('button',{name:'Switch label'});
 await expect(text).toHaveText('검토 대기');await button.focus();await button.press('Enter');await expect(text).toHaveText('Review complete');await expect(button).toBeFocused();
 if(motion==='reduce')expect(await text.evaluate(el=>el.getAnimations().length)).toBe(0);
 await page.emulateMedia({reducedMotion:'reduce'});await expect(text).not.toHaveAttribute('data-nrx-morph','');
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await button.press('Enter');await expect(text).toHaveText('Review complete');
 await page.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});await button.press('Enter');await expect(text).toHaveText('검토 대기');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);expect(errors).toEqual([]);expect(requests).toEqual([]);
});

test('tab animation stays paused after pagehide until pageshow',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});const r=assembleNativeStudy({version:1,preset:'transition-panel',mode:'light',content:{basis:'registered',panels:[{label:'Overview',body:'Scope'},{label:'Checks',body:'Evidence'}]}});expect(r.ok).toBe(true);await page.setContent(r.value.standalone);
 const html=page.locator('html'),panel=page.getByRole('tabpanel');await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));document.dispatchEvent(new Event('visibilitychange'));});await expect(html).toHaveAttribute('data-nrx-paused','');expect(await panel.evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
 await page.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});await expect(html).not.toHaveAttribute('data-nrx-paused','');await page.getByRole('tab',{name:'Checks'}).click();await expect(panel).toContainText('Evidence');
});
test('tilt listeners are suspended and remount without duplicate toggles',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});const r=assembleNativeStudy({version:1,preset:'tilt-card',mode:'light',content:{basis:'registered',label:'Feature overview',body:'Compare available settings.'}});expect(r.ok).toBe(true);await page.setContent(r.value.standalone);
 const root=page.locator('[data-purpose="card.feature"]'),button=page.getByRole('button',{name:'Enable tilt'});await button.click();await expect(button).toHaveAttribute('aria-pressed','true');
 await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));document.dispatchEvent(new Event('visibilitychange'));});await expect(root).not.toHaveAttribute('data-nrx-enabled','');await button.click();await expect(button).toHaveAttribute('aria-pressed','true');
 await page.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});await expect(root).toHaveAttribute('data-nrx-enabled','');await button.click();await expect(button).toHaveAttribute('aria-pressed','false');await expect(root).not.toHaveAttribute('data-nrx-enabled','');
});
