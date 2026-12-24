import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {assembleFoundationSpecimen,FOUNDATION_SPECIMEN_SCHEMA,SPACING_ROLES,SPACING_MATERIALS,ICON_MATERIALS} from '@winterholic/design-system-static-kit/service';

test('foundation catalog links to exact selected Core spacing preview and exported request at all four real widths',async({page})=>{
 test.setTimeout(90_000);
 await page.goto('/materials/foundations?category=spacing');
 await expect(page.getByTestId('foundation-studio-handoff')).toHaveCount(3);
 await page.getByTestId('foundation-studio-handoff').first().click();
 await expect(page).toHaveURL(/\/studio\/foundations/);
 const choice=page.locator('#foundation-studio-choice'),id=await choice.inputValue();
 const material=SPACING_MATERIALS.find(m=>m.id===id);
 const frame=page.frameLocator('[data-testid="foundation-studio-preview"]');
 const expected=assembleFoundationSpecimen({schema:FOUNDATION_SPECIMEN_SCHEMA,material:id,mode:'light'}).value.files;
 await expect(page.getByTestId('foundation-studio-preview')).toHaveAttribute('srcdoc',expected['index.html']);
 for(const width of [320,390,768,1280]){
  await page.getByRole('link',{name:width+'px',exact:true}).click();
  await expect(page.getByTestId('foundation-studio-preview')).toHaveAttribute('width',String(width));
  await expect(frame.locator('[data-spacing-role]')).toHaveCount(9);
  const actual=await frame.locator('[data-spacing-role]').evaluateAll(nodes=>nodes.map(n=>{
   const cs=getComputedStyle(n);return[n.getAttribute('data-spacing-role'),cs.gap,cs.paddingBlockStart,cs.paddingInlineStart,n.ownerDocument.documentElement.scrollWidth,n.ownerDocument.documentElement.clientWidth];
  }));
  for(const row of actual){const role=SPACING_ROLES.find(r=>r.id===row[0]),px=material.tokens[material.roles[role.id]]+'px';assertRole(role,row,px);expect(row[4]).toBeLessThanOrEqual(row[5]);}
 }
 const download=page.waitForEvent('download');await page.getByTestId('foundation-export-files').click();const d=await download;
 assertExact(JSON.parse(await readFile(await d.path(),'utf8')).files,expected);
});
function assertRole(role,row,px){expect(role.prop==='gap'?row[1]:row[2]).toBe(px);if(role.prop==='padding')expect(row[3]).toBe(px);}
function assertExact(actual,expected){expect(actual).toEqual(expected);}

test('icon area handoff exposes the same allowed symbols, nominal/minimum sizes, and decorative semantics',async({page})=>{
 test.setTimeout(90_000);
 await page.goto('/materials/foundations?category=icon');
 await expect(page.getByTestId('foundation-studio-handoff')).toHaveCount(16);
 await page.getByTestId('foundation-studio-handoff').first().click();
 const id=await page.locator('#foundation-studio-choice').inputValue(),material=ICON_MATERIALS.find(m=>m.id===id);
 await page.getByRole('link',{name:'다크',exact:true}).click();
 const frame=page.frameLocator('[data-testid="foundation-studio-preview"]');
 await expect(frame.locator('[data-foundation-symbol]')).toHaveCount(material.symbols.length);
 for(const name of material.symbols){
  const specimen=frame.locator('[data-foundation-symbol="'+name+'"]');
  await expect(specimen.locator('[role=img]')).toHaveAttribute('aria-label',name);
  await expect(specimen.locator('[role=img] svg')).toHaveCSS('width',material.size+'px');
  await expect(specimen.locator('svg[data-icon-size=sm]')).toHaveCSS('width',material.minSize+'px');
  await expect(specimen.locator('svg[data-icon-size=sm]')).toHaveAttribute('aria-hidden','true');
 }
 const expected=assembleFoundationSpecimen({schema:FOUNDATION_SPECIMEN_SCHEMA,material:id,mode:'dark'}).value.files;
 await expect(page.getByTestId('foundation-studio-preview')).toHaveAttribute('srcdoc',expected['index.html']);
 await page.goto('/studio/foundations?material=unknown');
 await expect(page.getByTestId('foundation-studio-invalid')).toBeVisible();
 await expect(page.getByTestId('foundation-export-files')).toHaveCount(0);
});
