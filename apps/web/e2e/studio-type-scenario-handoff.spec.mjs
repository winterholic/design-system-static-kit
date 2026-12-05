import {expect, test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {SCENARIOS} from '../features/platform/type-scenarios.mjs';

// Fixed Core-verified examples: ERP/mobile accept their chosen systems; ERP rejects the education-only system.
const ERP_TYPE = 'type-system:tech-erp';
const MOBILE_TYPE = 'type-system:mobile-friendly';
const ERP_REJECTED_TYPE = 'type-system:doc-edu-friendly';

test('ERP 390px comparison opens Studio with the exact public scenario request and export', async ({page}) => {
  const scenario = SCENARIOS.erp;
  const typeSystem = ERP_TYPE;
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
  await expect(page.getByTestId('swap-preview').locator('img')).toHaveAttribute('width', '390');
  await page.reload();
  expect(JSON.parse(await page.getByTestId('swap-preview').getAttribute('data-request')).content).toEqual(scenario.content);
  await expect(page.getByTestId('swap-preview').locator('img')).toHaveAttribute('width', '390');
  await page.getByRole('link', {name: '콘텐츠 수정으로'}).click();
  await expect(page.getByTestId('content-preview').locator('img')).toHaveAttribute('width', '390');
  await page.getByLabel('제목').fill('Studio 직접 편집 제목');
  await page.getByRole('button', {name: '콘텐츠 적용'}).click();
  await expect(page.getByTestId('content-preview')).toHaveAttribute('data-request', /Studio 직접 편집 제목/);
  await expect(page.getByTestId('content-preview').locator('img')).toHaveAttribute('width', '390');
  await page.reload();
  await expect(page.getByTestId('content-preview').locator('img')).toHaveAttribute('width', '390');
  await page.getByRole('link', {name: '내보내기로'}).click();
  await expect(page.getByTestId('export-html')).toContainText('Studio 직접 편집 제목');
  const htmlDownload = page.locator('[data-testid="downloads"] a[data-part="html"]');
  const downloadHref = await htmlDownload.getAttribute('href');
  expect(downloadHref).toMatch(/part=html/);
  const response = await page.request.get(new URL(downloadHref, page.url()).toString());
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/html');
  expect(response.headers()['content-disposition']).toContain('attachment');
  expect(await response.text()).toContain('Studio 직접 편집 제목');
  const [download] = await Promise.all([page.waitForEvent('download'), htmlDownload.click()]);
  expect(download.suggestedFilename()).toContain('html');
  expect(await readFile(await download.path(), 'utf8')).toContain('Studio 직접 편집 제목');
});

test('ERP 1280px comparison opens a desktop-sized Studio preview with the same sample', async ({page}) => {
  const scenario = SCENARIOS.erp;
  const typeSystem = ERP_TYPE;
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
  const typeSystem = MOBILE_TYPE;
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
  await page.getByRole('link', {name: '콘텐츠 수정으로'}).click();
  await expect(page.getByTestId('content-preview').locator('img')).toHaveAttribute('width', '390');
  await expect(page.getByTestId('content-preview')).toHaveAttribute('data-request', /mobile-navigation/);
  await page.getByRole('link', {name: /4\. 재료 교체/}).click();
  await expect(page).toHaveURL(/device=390/);
  await expect(page.getByTestId('swap-preview').locator('img')).toHaveAttribute('width', '390');
});

test('Core-rejected comparison combinations remain unavailable for Studio', async ({page}) => {
  await page.goto(`/materials/typography?scenario=erp&width=390&with=${ERP_REJECTED_TYPE.slice('type-system:'.length)}`);
  const card = page.locator(`[data-testid="type-grid"] [data-system="${ERP_REJECTED_TYPE.slice('type-system:'.length)}"]`);
  await expect(card.getByTestId('type-compare-studio-unavailable')).toBeVisible();
  await expect(card.getByRole('link', {name: '이 시스템으로 Studio 열기'})).toHaveCount(0);
});

test('both PurposeStep routes discard a previous typography example after changing purpose', async ({page}) => {
  const common = 'purpose=work-dashboard&domainContext=mobile-app&type=mobile-friendly&typeScenario=mobile&device=390&step=purpose';

  await page.goto(`/studio/assemble?${common}`);
  const immediate = page.locator('[data-purpose="commerce"]').getByRole('link');
  await expect(immediate).not.toHaveAttribute('href', /typeScenario=mobile/);
  await immediate.click();
  await expect(page).toHaveURL(/purpose=commerce/);
  await expect(page).not.toHaveURL(/typeScenario=mobile/);

  await page.goto(`/studio/assemble?${common}&c_title=사용자%20제목`);
  await page.locator('[data-purpose="commerce"]').getByRole('link').click();
  const apply = page.getByTestId('impact-apply');
  await expect(apply).not.toHaveAttribute('href', /typeScenario=mobile/);
  await apply.click();
  await expect(page).toHaveURL(/purpose=commerce/);
  await expect(page).not.toHaveURL(/typeScenario=mobile/);
});
