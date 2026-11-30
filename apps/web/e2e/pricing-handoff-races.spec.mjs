import {test, expect} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

const detailPath = '/components/purpose/card/pricing';
const currentVisual = page => page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[aria-current="true"]');
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return {promise, resolve};
};

for (const width of [390, 1280]) {
  test(`availability response inversion keeps latest Studio link ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: width === 390 ? 844 : 900});
    const trace = {viewport: width, events: []};
    const mark = (stage, extra = {}) => trace.events.push({stage, at: new Date().toISOString(), url: page.url(), ...extra});
    const boldFetched = deferred();
    const releaseBold = deferred();
    const editorialDelivered = deferred();
    const boldDelivered = deferred();
    let heldBold = false;
    await page.goto(detailPath, {waitUntil: 'commit'});
    await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
    const initialHref = await page.getByTestId('to-assemble').getAttribute('href');
    await page.waitForLoadState('networkidle');
    await page.route('**/components/purpose/card/pricing/availability?*', async route => {
      const url = new URL(route.request().url());
      const visual = url.searchParams.get('visual');
      const response = await route.fetch();
      mark('availability-core-result-ready', {visual, status: response.status()});
      if (visual === 'bold' && !heldBold) {
        heldBold = true;
        boldFetched.resolve();
        await releaseBold.promise;
      }
      await route.fulfill({response});
      mark('availability-response-delivered', {visual});
      if (visual === 'editorial') editorialDelivered.resolve();
      if (visual === 'bold' && heldBold) boldDelivered.resolve();
    });

    try {
      await page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[href*="visual=bold"]').first().click({noWaitAfter: true});
      await boldFetched.promise;
      await expect(page).toHaveURL(/visual=bold/);
      await expect(currentVisual(page)).toHaveAttribute('href', /visual=bold/);
      mark('bold-pending-link-state', {studioLinkCount: await page.getByTestId('to-assemble').count(), oldHref: initialHref});
      await expect(page.getByTestId('to-assemble')).toHaveCount(0);
      await expect(page.getByTestId('assemble-pending')).toBeVisible();

      await page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[href*="visual=editorial"]').first().click({noWaitAfter: true});
      await expect(page).toHaveURL(/visual=editorial/);
      await expect(currentVisual(page)).toHaveAttribute('href', /visual=editorial/);
      mark('editorial-pending-link-state', {studioLinkCount: await page.getByTestId('to-assemble').count()});
      await expect(page.getByTestId('to-assemble')).toHaveCount(0);
      await editorialDelivered.promise;
      await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
      const latestHref = await page.getByTestId('to-assemble').getAttribute('href');
      mark('editorial-link-ready-before-old-response', {href: latestHref});
      expect(new URL(latestHref, page.url()).searchParams.get('pcvisual')).toBe('editorial');

      releaseBold.resolve();
      await boldDelivered.promise;
      await page.waitForTimeout(250);
      const afterOldResponse = await page.getByTestId('to-assemble').getAttribute('href');
      mark('after-delayed-bold-response', {href: afterOldResponse});
      expect(new URL(afterOldResponse, page.url()).searchParams.get('pcvisual')).toBe('editorial');
    } finally {
      releaseBold.resolve();
      trace.finishedAt = new Date().toISOString();
      if (process.env.W6B_TRACE_DIR) writeFileSync(join(process.env.W6B_TRACE_DIR, `race-${width}-browser.json`), `${JSON.stringify(trace, null, 2)}\n`);
      await test.info().attach(`pricing-race-${width}.json`, {body: JSON.stringify(trace, null, 2), contentType: 'application/json'});
      await page.unrouteAll({behavior: 'wait'});
    }
  });

  test(`availability failure is retried after another selection ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: width === 390 ? 844 : 900});
    const trace = {viewport: width, events: []};
    const mark = (stage, extra = {}) => trace.events.push({stage, at: new Date().toISOString(), url: page.url(), ...extra});
    let boldAttempts = 0;
    await page.goto(detailPath, {waitUntil: 'commit'});
    await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
    await page.waitForLoadState('networkidle');
    await page.route('**/components/purpose/card/pricing/availability?*', async route => {
      const visual = new URL(route.request().url()).searchParams.get('visual');
      if (visual === 'bold' && ++boldAttempts === 1) {
        mark('first-bold-availability-aborted');
        await route.abort('failed');
        return;
      }
      const response = await route.fetch();
      mark('availability-response', {visual, status: response.status(), boldAttempts});
      await route.fulfill({response});
    });

    try {
      await page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[href*="visual=bold"]').first().click({noWaitAfter: true});
      await expect(page).toHaveURL(/visual=bold/);
      await expect(currentVisual(page)).toHaveAttribute('href', /visual=bold/);
      await expect(page.getByTestId('assemble-pending')).toContainText('판정 요청에 실패했습니다.');
      mark('failure-presented-without-caching');

      await page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[href*="visual=editorial"]').first().click({noWaitAfter: true});
      await expect(page).toHaveURL(/visual=editorial/);
      await expect(currentVisual(page)).toHaveAttribute('href', /visual=editorial/);
      await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
      const editorialHref = await page.getByTestId('to-assemble').getAttribute('href');
      expect(new URL(editorialHref, page.url()).searchParams.get('pcvisual')).toBe('editorial');
      mark('other-selection-link-restored', {href: editorialHref});

      await page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[href*="visual=bold"]').first().click({noWaitAfter: true});
      await expect(page).toHaveURL(/visual=bold/);
      await expect(currentVisual(page)).toHaveAttribute('href', /visual=bold/);
      await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
      const retriedHref = await page.getByTestId('to-assemble').getAttribute('href');
      expect(new URL(retriedHref, page.url()).searchParams.get('pcvisual')).toBe('bold');
      expect(boldAttempts).toBe(2);
      mark('bold-reselection-link-restored', {href: retriedHref, boldAttempts});
    } finally {
      trace.finishedAt = new Date().toISOString();
      if (process.env.W6B_TRACE_DIR) writeFileSync(join(process.env.W6B_TRACE_DIR, `retry-${width}-browser.json`), `${JSON.stringify(trace, null, 2)}\n`);
      await test.info().attach(`pricing-failure-retry-${width}.json`, {body: JSON.stringify(trace, null, 2), contentType: 'application/json'});
      await page.unrouteAll({behavior: 'wait'});
    }
  });
}
