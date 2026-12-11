import {test,expect} from '@playwright/test';
import {getTypographySpecimen,getPlatformMaterial,getSubtokenColorDetail} from '@winterholic/design-system-static-kit/service';
import {SHELL_COLOR_REQUEST,projectShellColors} from '../shell/shell-theme.mjs';

for(const width of [390,1280]){
  test('web shell uses Core color roles on all main workspaces at '+width+'px',async({page})=>{
    const result=getSubtokenColorDetail(SHELL_COLOR_REQUEST);
    expect(result.ok).toBe(true);
    const expected=projectShellColors(result.value.vars);
    expect(expected).not.toBeNull();
    await page.setViewportSize({width,height:844});
    for(const path of ['/','/explore','/materials','/studio/assemble?purpose=work-dashboard&step=swap']){
      await page.goto(path);
      const root=page.locator('html');
      await expect(root).toHaveAttribute('data-shell-theme','core:static-kit/standard/light');
      const actual=await root.evaluate((el,keys)=>Object.fromEntries(keys.map(key=>[key,getComputedStyle(el).getPropertyValue(key).trim().toUpperCase()])),Object.keys(expected));
      expect(actual).toEqual(Object.fromEntries(Object.entries(expected).map(([key,value])=>[key,value.toUpperCase()])));
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
  });
}
test('shared input and selected button consume actual state roles',async({page})=>{
  await page.setViewportSize({width:1280,height:844});
  await page.goto('/explore');
  const input=page.getByRole('searchbox',{name:'검색'});
  const rgb=hex=>'rgb('+hex.slice(1).match(/../g).map(x=>parseInt(x,16)).join(', ')+')';
  const result=getSubtokenColorDetail(SHELL_COLOR_REQUEST);
  expect(result.ok).toBe(true);
  const expected=projectShellColors(result.value.vars);
  await expect(input).toHaveCSS('background-color',rgb(expected['--color-control-bg']));
  await input.focus();
  await expect(input).toHaveCSS('border-top-color',rgb(expected['--color-control-active-border']));
});

import {SHELL_TYPE_ID,SHELL_SPACING_ID,projectShellType,projectShellSpacing} from '../shell/shell-geometry.mjs';
for(const width of [320,390,768,1280]){
  test('shell typography and spacing use registered values at '+width+'px',async({page})=>{
    const type=getTypographySpecimen({id:SHELL_TYPE_ID});
    const spacing=getPlatformMaterial({id:SHELL_SPACING_ID});
    expect(type.ok).toBe(true);expect(spacing.ok).toBe(true);
    const typeVars=projectShellType(type.value),spacingVars=projectShellSpacing(spacing.value);
    expect(typeVars).not.toBeNull();expect(spacingVars).not.toBeNull();
    const expected={...typeVars,...spacingVars};
    await page.setViewportSize({width,height:844});
    await page.goto('/materials');
    const root=page.locator('html');
    await expect(root).toHaveAttribute('data-shell-type',SHELL_TYPE_ID);
    await expect(root).toHaveAttribute('data-shell-spacing',SHELL_SPACING_ID);
    const actual=await root.evaluate((el,keys)=>Object.fromEntries(keys.map(key=>[key,getComputedStyle(el).getPropertyValue(key).trim()])),Object.keys(expected));
    expect(actual).toEqual(expected);
    await expect(page.locator('body')).toHaveCSS('font-size','16px');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
