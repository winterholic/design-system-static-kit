import {expect,test} from '@playwright/test';
import * as service from '@winterholic/design-system-static-kit/service';

const purpose='work-dashboard';
const palette='palette:static-kit';
const set='subtoken-set:analytics';
const typeFit=service.recommendMaterials({kind:'type-system',selected:[palette,set],context:'dashboard',fit:true});
if(!typeFit.ok||!typeFit.value.ranked[0]) throw new Error('Core returned no recommended type system for analytics/work-dashboard');
const recommendedType=typeFit.value.ranked[0].id;

for(const mode of ['light','dark']) test(`analytics Studio round-trip keeps Core recommendation in ${mode}`,async({page,request})=>{
  await page.goto(`/materials/color?palette=static-kit&set=analytics&mode=${mode}&tab=tokens`);
  await expect(page.getByTestId('token-preview')).toHaveAttribute('data-color-source','core');
  const sourceRequest=JSON.parse(await page.getByTestId('token-preview').getAttribute('data-core-request'));
  expect(sourceRequest).toMatchObject({purpose,palette,subtokenSet:set,mode});

  await page.getByRole('link',{name:'Studio 시작'}).click();
  await expect(page).toHaveURL(/\/studio\/assemble\?/);
  await expect(page.getByTestId('selection-summary')).toContainText('업무 대시보드');
  await expect(page.getByTestId('selection-summary')).toContainText('static-kit');
  await expect(page.getByTestId('selection-summary')).toContainText('analytics');
  await expect(page.getByTestId('swap-preview')).toBeVisible();

  // Read live controls in the Studio material area; the URL is not used as proof of selection.
  await expect(page.locator('#s-palette')).toHaveAttribute('data-value','static-kit');
  await expect(page.locator('#s-set')).toHaveAttribute('data-value','analytics');
  await expect(page.locator('#s-type')).toHaveAttribute('data-value',recommendedType.slice('type-system:'.length));
  await expect(page.getByLabel('색 모드').getByRole('link',{name:mode==='dark'?'다크':'라이트'})).toHaveAttribute('aria-current','true');

  const studioRequest=JSON.parse(await page.getByTestId('swap-preview').getAttribute('data-request'));
  expect(studioRequest).toMatchObject({purpose,palette,subtokenSet:set,typeSystem:recommendedType,mode,candidates:1});
  const result=await request.post('/api/v1/assemble',{data:studioRequest});
  expect(result.status()).toBe(200);
  const assembly=await result.json();
  expect(assembly.ok).toBe(true);
  const actual=assembly.value.candidates[0];
  expect(actual.selection).toMatchObject({palette,subtokenSet:set,typeSystem:recommendedType});
  expect(actual.value.manifest.mode).toBe(mode);
  expect(actual.value.html.length).toBeGreaterThan(100);
});
