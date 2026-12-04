import {expect, test} from '@playwright/test';
import {performance} from 'node:perf_hooks';

const RESPONSE_BUDGET_MS = 5_000;

async function clickAndMeasureRsc(page, query, click) {
  const started = performance.now();
  const responsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/studio/assemble'
      && Object.entries(query).every(([key, value]) => url.searchParams.get(key) === value)
      && response.request().headers().rsc === '1';
  });

  await click();
  const response = await responsePromise;
  await response.finished();
  const elapsed = performance.now() - started;
  console.log(`Studio RSC ${JSON.stringify(query)} completed in ${elapsed.toFixed(1)}ms (${response.status()})`);
  expect(response.status()).toBe(200);
  expect(elapsed, `RSC response for ${JSON.stringify(query)} should complete within the existing 5s assertion window`)
    .toBeLessThan(RESPONSE_BUDGET_MS);
}

test('390px ERP context selection completes its RSC response within the existing assertion window', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&c_title=Studio%20context');

  const select = page.locator('#s-domain-context');
  await select.click();
  await clickAndMeasureRsc(page, {domainContext: 'erp'}, () =>
    page.getByRole('option', {name: 'ERP 업무 화면', exact: true}).click());
  await expect(select).toHaveAttribute('data-value', 'erp');
});

test('390px W6B impact panel is returned by the page-type click RSC response within the existing assertion window', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=purpose&c_title=우리%20팀%20운영%20현황');

  await clickAndMeasureRsc(page, {pending: 'editorial-docs'}, () =>
    page.getByTestId('purpose-grid').locator('li[data-purpose="editorial-docs"]').getByRole('link').click());
  await expect(page.getByTestId('impact-panel')).toBeVisible();
});
