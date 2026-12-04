import {expect, test} from '@playwright/test';
import {performance} from 'node:perf_hooks';

const RESPONSE_BUDGET_MS = 5_000;

async function clickAndMeasureRsc(page, query, click, ready, stages) {
  const started = performance.now();
  const responsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/studio/assemble'
      && Object.entries(query).every(([key, value]) => url.searchParams.get(key) === value)
      && response.request().headers().rsc === '1';
  });

  await click();
  const response = await responsePromise;
  const firstResponseMs = performance.now() - started;
  console.log(`Studio RSC ${JSON.stringify(query)} first response in ${firstResponseMs.toFixed(1)}ms (${response.status()})`);
  await ready();
  const readyMs = performance.now() - started;
  console.log(`Studio DOM ${JSON.stringify(query)} ready in ${readyMs.toFixed(1)}ms`);
  console.log(`Studio server stages ${JSON.stringify(query)} ${await stages()}`);
  expect(response.status()).toBe(200);
  expect(firstResponseMs, `first RSC response for ${JSON.stringify(query)} should arrive within the existing 5s assertion window`)
    .toBeLessThan(RESPONSE_BUDGET_MS);
  expect(readyMs, `visible Studio response for ${JSON.stringify(query)} should be ready within the existing 5s assertion window`)
    .toBeLessThan(RESPONSE_BUDGET_MS);
}

test('390px ERP context selection completes its RSC response within the existing assertion window', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&c_title=Studio%20context');

  const select = page.locator('#s-domain-context');
  await select.click();
  await clickAndMeasureRsc(page, {domainContext: 'erp'}, () =>
    page.getByRole('option', {name: 'ERP 업무 화면', exact: true}).click(),
    () => expect(select).toHaveAttribute('data-value', 'erp'),
    () => page.getByTestId('swap-controls').getAttribute('data-server-stages'));
});

test('390px W6B impact panel is returned by the page-type click RSC response within the existing assertion window', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=purpose&c_title=우리%20팀%20운영%20현황');

  const card = page.getByTestId('purpose-grid').locator('li[data-purpose="editorial-docs"]');
  await expect(card.locator('[data-preview]')).toHaveAttribute('data-preview', 'static');
  await clickAndMeasureRsc(page, {pending: 'editorial-docs'}, () =>
    card.getByRole('link').click(),
    () => expect(page.getByTestId('impact-panel')).toBeVisible(),
    () => page.getByTestId('impact-panel').getAttribute('data-server-stages'));
});
