import {test,expect} from '@playwright/test';
import {LAYOUT_PART_SCHEMA,layoutPartSpecimen} from '../apps/web/features/platform/layout-parts-studio.mjs';
async function render(page,part,option,mode='light'){
 const result=layoutPartSpecimen({schema:LAYOUT_PART_SCHEMA,part,option,mode});expect(result.ok).toBe(true);
 await page.setContent('<iframe title="Selected Core layout part" width="1280" height="700" sandbox="allow-scripts"></iframe>');
 await page.locator('iframe').evaluate((frame,html)=>{frame.srcdoc=html;},result.files['index.html']);
 return page.frameLocator('iframe');
}
test('direct layout stack gaps and container widths are real computed Core styles in both modes',async({page})=>{
 await page.setViewportSize({width:1500,height:900});
 for(const mode of ['light','dark']){
  let frame=await render(page,'component:stack','tight-start',mode);
  let stack=frame.locator('[data-component="component:stack"]');
  await expect(stack).toHaveAttribute('data-gap','tight');
  await expect(stack).toHaveCSS('align-items',/^(flex-start|flow-start|start)$/);
  const initial=await stack.evaluate(el=>{const r=el.getBoundingClientRect(),child=el.firstElementChild.getBoundingClientRect();return {gap:parseFloat(getComputedStyle(el).gap),offset:child.left-r.left,childWidth:child.width,stackWidth:r.width};});
  expect(Math.abs(initial.offset)).toBeLessThanOrEqual(1);
  expect(initial.childWidth).toBeLessThan(initial.stackWidth);
  frame=await render(page,'component:stack','gap-stretch',mode);stack=frame.locator('[data-component="component:stack"]');
  await expect(stack).toHaveAttribute('data-gap','gap');await expect(stack).toHaveCSS('align-items','stretch');
  const stretched=await stack.evaluate(el=>({gap:parseFloat(getComputedStyle(el).gap),childWidth:el.firstElementChild.getBoundingClientRect().width,stackWidth:el.getBoundingClientRect().width}));
  expect(stretched.gap).toBeGreaterThan(initial.gap);
  expect(Math.abs(stretched.childWidth-stretched.stackWidth)).toBeLessThanOrEqual(1);
  frame=await render(page,'component:container','narrow',mode);
  let box=frame.locator('[data-component="component:container"]');
  await expect(box).toHaveAttribute('data-width','narrow');
  const narrow=await box.evaluate(el=>el.getBoundingClientRect().width);
  frame=await render(page,'component:container','full',mode);box=frame.locator('[data-component="component:container"]');
  await expect(box).toHaveAttribute('data-width','full');
  expect(await box.evaluate(el=>el.getBoundingClientRect().width)).toBeGreaterThan(narrow);
 }
});
test('direct resizable panel keyboard interaction works inside opaque sandbox in both orientations',async({page})=>{
 for(const direction of ['horizontal','vertical']){
  const frame=await render(page,'component:resizable-panel',direction+'-30');
  const handle=frame.getByRole('separator');
  await expect(handle).toHaveAttribute('aria-valuenow','30');
  await expect(handle).toHaveAttribute('aria-orientation',direction==='horizontal'?'vertical':'horizontal');
  const inaccessible=await page.locator('iframe').evaluate(frame=>{try{return frame.contentWindow.document===null;}catch(e){return e.name==='SecurityError';}});
  expect(inaccessible).toBe(true);
  await handle.focus();await handle.press(direction==='horizontal'?'ArrowRight':'ArrowDown');
  await expect(handle).toHaveAttribute('aria-valuenow','35');
  await handle.press('End');await expect(handle).toHaveAttribute('aria-valuenow','85');
  await handle.press('Home');await expect(handle).toHaveAttribute('aria-valuenow','15');
  const first=frame.locator('.kit-panel-first');
  await expect(first).toHaveCSS('flex-basis','15%');
 }
});
