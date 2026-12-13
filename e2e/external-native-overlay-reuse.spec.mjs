import {test,expect} from '@playwright/test';import {overlayWorkspace} from '../tests/fixtures/external-native-overlay.mjs';
const root=(page,id)=>page.locator('[data-purpose="'+id+'"]');
const trigger=r=>r.locator('[data-ehi-trigger]').first();
// A floating nonmodal panel may physically cover the next trigger. Use the native
// keyboard activation path to test closeOthers without forced or intercepted clicks.
const activate=async r=>{await trigger(r).focus();await trigger(r).press('Enter');};
for(const width of [390,1280])for(const mode of ['light','dark']){
 test('native navigation workspace coexistence '+width+' '+mode,async({page},info)=>{
 page.setDefaultTimeout(5000);const a=overlayWorkspace('navigation',mode);expect(a.ok,JSON.stringify(a.errors)).toBe(true);await page.setViewportSize({width,height:800});await page.setContent(a.value.standalone);
 const sidebar=root(page,'navigation.collapsible-sidebar'),drawer=root(page,'navigation.drawer'),command=root(page,'navigation.command-menu'),context=root(page,'navigation.context-menu');
 await trigger(sidebar).click();await expect(trigger(sidebar)).toHaveAttribute('aria-expanded','true');
 await trigger(command).click();await expect(command.getByRole('menu')).toBeVisible();
 await activate(context);await expect(command.getByRole('menu')).toBeHidden();await expect(context.getByRole('menu')).toBeVisible();
 await activate(drawer);await expect(context.getByRole('menu')).toBeHidden();await expect(drawer.getByRole('dialog')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.style.overflow)).toBe('hidden');await page.keyboard.press('Escape');await expect(trigger(drawer)).toBeFocused();expect(await page.evaluate(()=>document.documentElement.style.overflow)).toBe('');
 await expect(trigger(sidebar)).toHaveAttribute('aria-expanded','true');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:info.outputPath('navigation.png')});
 });
 test('native overlay and form coexistence '+width+' '+mode,async({page},info)=>{
 page.setDefaultTimeout(5000);const a=overlayWorkspace('overlays',mode);expect(a.ok,JSON.stringify(a.errors)).toBe(true);await page.setViewportSize({width,height:800});await page.setContent(a.value.standalone);
 const drawer=root(page,'overlay.drawer'),pop=root(page,'overlay.popover'),menu=root(page,'overlay.dropdown-menu'),help=root(page,'overlay.contextual-help'),form=root(page,'form.group');
 const input=form.locator('input').first();await input.fill('reader@example.com');
 await trigger(pop).click();await expect(pop.getByRole('dialog')).toBeVisible();
 await activate(menu);await expect(pop.getByRole('dialog')).toBeHidden();await expect(menu.getByRole('menu')).toBeVisible();
 await page.keyboard.press('Escape');await expect(trigger(menu)).toBeFocused();
 await activate(drawer);await expect(drawer.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(drawer.getByRole('dialog')).toBeHidden();
 await expect(input).toHaveValue('reader@example.com');await trigger(help).focus();await expect(help.getByRole('tooltip')).toBeVisible();await page.keyboard.press('Escape');await expect(help.getByRole('tooltip')).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.style.overflow)).toBe('');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:info.outputPath('overlays.png')});
 });
}
