import {test,expect} from '@playwright/test';
import {assembleFoundationSpecimen,FOUNDATION_SPECIMEN_SCHEMA,SPACING_MATERIALS,SPACING_ROLES,ICON_MATERIALS} from '../src/service/index.mjs';

test('Core foundation specimen spacing roles resolve at actual mobile and desktop widths in both modes',async({page})=>{
 test.setTimeout(90_000);
 for(const material of SPACING_MATERIALS)for(const mode of ['light','dark'])for(const width of [320,1280]){
  const r=assembleFoundationSpecimen({schema:FOUNDATION_SPECIMEN_SCHEMA,material:material.id,mode});expect(r.ok).toBe(true);
  await page.setViewportSize({width,height:900});await page.setContent(r.value.files['index.html']);
  const rows=await page.locator('[data-spacing-role]').evaluateAll(nodes=>nodes.map(node=>{
   const cs=getComputedStyle(node);return {id:node.getAttribute('data-spacing-role'),gap:cs.gap,block:cs.paddingBlockStart,inline:cs.paddingInlineStart};
  }));
  expect(rows).toHaveLength(9);
  for(const row of rows){const role=SPACING_ROLES.find(r=>r.id===row.id),px=material.tokens[material.roles[role.id]]+'px';expect(role.prop==='gap'?row.gap:row.block).toBe(px);if(role.prop==='padding')expect(row.inline).toBe(px);}
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
});
test('every Core icon area preserves real nominal/minimum size and accessible/decorative pair',async({page})=>{
 test.setTimeout(90_000);
 for(const [i,material] of ICON_MATERIALS.entries()){
  const mode=i%2?'dark':'light',width=i%2?390:1280;
  const r=assembleFoundationSpecimen({schema:FOUNDATION_SPECIMEN_SCHEMA,material:material.id,mode});expect(r.ok).toBe(true);
  await page.setViewportSize({width,height:900});await page.setContent(r.value.files['index.html']);
  await expect(page.locator('[data-foundation-symbol]')).toHaveCount(material.symbols.length);
  for(const symbol of material.symbols){
   const row=page.locator('[data-foundation-symbol="'+symbol+'"]');
   await expect(row.locator('[role=img]')).toHaveAttribute('aria-label',symbol);
   await expect(row.locator('[role=img] svg')).toHaveCSS('width',material.size+'px');
   await expect(row.locator('svg[data-icon-size=sm]')).toHaveCSS('width',material.minSize+'px');
   await expect(row.locator('svg[data-icon-size=sm]')).toHaveAttribute('aria-hidden','true');
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
});
