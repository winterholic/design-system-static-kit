import {expect, test} from '@playwright/test';
import * as service from '@winterholic/design-system-static-kit/service';
import {SCENARIOS} from '../features/platform/type-scenarios.mjs';

const typeSystems = (() => {
  const result = service.listPlatformMaterials({kind: 'type-system', limit: 200});
  return result.value.items.map(item => item.id);
})();

const acceptedTypes = scenario => typeSystems.filter(typeSystem => service.assembleDesign({
  purpose: scenario.purpose,
  ...(scenario.domainContext ? {domainContext: scenario.domainContext} : {}),
  ...(scenario.pattern ? {pattern: scenario.pattern} : {}),
  content: scenario.content,
  typeSystem,
  mode: 'light',
  candidates: 1,
}).ok);

test('ERP 390px comparison opens Studio with the exact public scenario request and export', async ({page}) => {
  const scenario = SCENARIOS.erp;
  const typeSystem = acceptedTypes(scenario).find(id => id === 'type-system:tech-erp') ?? acceptedTypes(scenario)[0];
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(`/materials/typography?scenario=erp&width=390&mode=light&with=${typeSystem.slice('type-system:'.length)}`);
  const card = page.locator(`[data-testid="type-grid"] [data-system="${typeSystem.slice('type-system:'.length)}"]`);
  await expect(card).toBeVisible();
  const studioLink = card.getByRole('link', {name: '이 시스템으로 Studio 열기'});
  await expect(studioLink).toHaveAttribute('href', /typeScenario=erp/);
  await expect(studioLink).toHaveAttribute('href', /device=390/);
  await expect(studioLink).toHaveAttribute('href', /mode=light/);
  await studioLink.click();
  await expect(page).toHaveURL(/\/studio\/assemble\?.*typeScenario=erp.*device=390/);
  const request = await page.getByTestId('swap-preview').getAttribute('data-request');
  const parsed = JSON.parse(request);
  expect(parsed.purpose).toBe(scenario.purpose);
  expect(parsed.typeSystem).toBe(typeSystem);
  expect(parsed.content).toEqual(scenario.content);
  await page.reload();
  expect(JSON.parse(await page.getByTestId('swap-preview').getAttribute('data-request')).content).toEqual(scenario.content);
  await page.getByRole('link', {name: '콘텐츠 수정으로'}).click();
  await page.getByLabel('제목').fill('Studio 직접 편집 제목');
  await page.getByRole('button', {name: '콘텐츠 적용'}).click();
  await expect(page.getByTestId('content-preview')).toHaveAttribute('data-request', /Studio 직접 편집 제목/);
  await page.getByRole('link', {name: '내보내기로'}).click();
  await expect(page.getByTestId('export-html')).toContainText('Studio 직접 편집 제목');
});

test('ERP 1280px comparison opens a desktop-sized Studio preview with the same sample', async ({page}) => {
  const scenario = SCENARIOS.erp;
  const typeSystem = acceptedTypes(scenario).find(id => id === 'type-system:tech-erp') ?? acceptedTypes(scenario)[0];
  await page.setViewportSize({width: 1280, height: 900});
  await page.goto(`/materials/typography?scenario=erp&width=1280&with=${typeSystem.slice('type-system:'.length)}`);
  const card = page.locator(`[data-testid="type-grid"] [data-system="${typeSystem.slice('type-system:'.length)}"]`);
  await card.getByRole('link', {name: '이 시스템으로 Studio 열기'}).click();
  await expect(page).toHaveURL(/\/studio\/assemble\?.*typeScenario=erp/);
  const parsed = JSON.parse(await page.getByTestId('swap-preview').getAttribute('data-request'));
  expect(parsed.typeSystem).toBe(typeSystem);
  expect(parsed.content).toEqual(scenario.content);
  await expect(page.getByTestId('swap-preview').locator('img')).toHaveAttribute('width', '1280');
});

test('mobile comparison opens Studio with its registered pattern and the same 390px viewport', async ({page}) => {
  const scenario = SCENARIOS.mobile;
  const typeSystem = 'type-system:mobile-friendly';
  expect(acceptedTypes(scenario)).toContain(typeSystem);
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(`/materials/typography?scenario=mobile&width=390&with=${typeSystem.slice('type-system:'.length)}`);
  const card = page.locator(`[data-testid="type-grid"] [data-system="${typeSystem.slice('type-system:'.length)}"]`);
  const studioLink = card.getByRole('link', {name: '이 시스템으로 Studio 열기'});
  await studioLink.click();
  const parsed = JSON.parse(await page.getByTestId('swap-preview').getAttribute('data-request'));
  expect(parsed.purpose).toBe(scenario.purpose);
  expect(parsed.domainContext).toBe(scenario.domainContext);
  expect(parsed.pattern).toBe(scenario.pattern);
  expect(parsed.typeSystem).toBe(typeSystem);
  expect(parsed.content).toEqual(scenario.content);
  await expect(page.getByTestId('swap-preview').locator('img')).toHaveAttribute('width', '390');
});

test('Core-rejected comparison combinations remain unavailable for Studio', async ({page}) => {
  const scenario = SCENARIOS.erp;
  const accepted = new Set(acceptedTypes(scenario));
  const rejected = typeSystems.find(id => !accepted.has(id));
  expect(rejected).toBeTruthy();
  await page.goto(`/materials/typography?scenario=erp&width=390&with=${rejected.slice('type-system:'.length)}`);
  const card = page.locator(`[data-testid="type-grid"] [data-system="${rejected.slice('type-system:'.length)}"]`);
  await expect(card.getByTestId('type-compare-studio-unavailable')).toBeVisible();
  await expect(card.getByRole('link', {name: '이 시스템으로 Studio 열기'})).toHaveCount(0);
});
