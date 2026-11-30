import {test, expect} from '@playwright/test';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const detailPath = '/components/purpose/card/pricing';
const currentVisual = page => page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[aria-current="true"]');
const markUrl = (page, stage, extra = {}) => ({stage, at: new Date().toISOString(), url: page.url(), ...extra});

for (const width of [390, 1280]) {
  test(`pricing handoff focus ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: width === 390 ? 844 : 900});
    const trace = {viewport: width, events: []};
    const mark = (stage, extra = {}) => trace.events.push(markUrl(page, stage, extra));
    const responses = new Map();
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname === detailPath || url.pathname === `${detailPath}/availability`) {
        mark('browser-request', {method: request.method(), resourceType: request.resourceType(), path: url.pathname, selection: Object.fromEntries([...url.searchParams].filter(([key]) => key !== '_rsc'))});
      }
    });
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.pathname === detailPath || url.pathname === `${detailPath}/availability`) {
        const event = {status: response.status(), path: url.pathname, url: response.url(), at: new Date().toISOString()};
        responses.set(response.request(), event);
        mark('browser-response-headers', event);
      }
    });
    page.on('requestfinished', request => {
      const url = new URL(request.url());
      if (url.pathname === detailPath || url.pathname === `${detailPath}/availability`) {
        mark('browser-response-finished', {path: url.pathname, url: request.url(), response: responses.get(request)});
      }
    });
    page.on('requestfailed', request => {
      const url = new URL(request.url());
      if (url.pathname === detailPath || url.pathname === `${detailPath}/availability`) {
        mark('browser-request-failed', {path: url.pathname, failure: request.failure()?.errorText});
      }
    });

    let navigationError = null;
    try {
      mark('pricing-document-navigation-start', {path: detailPath});
      const response = await page.goto(detailPath, {waitUntil: 'commit', timeout: 25_000});
      mark('pricing-document-commit', {status: response?.status()});
      await expect(page.getByRole('heading', {name: '가격 카드'})).toBeVisible();
      mark('pricing-shell-visible', {heading: await page.locator('h1').innerText()});
      const versionResponse = await page.evaluate(async () => {
        const response = await fetch('/api/version', {cache: 'no-store'});
        return {status: response.status, body: await response.json()};
      });
      trace.apiVersion = versionResponse.body;
      mark('api-version', {status: versionResponse.status, body: versionResponse.body});
      expect(trace.apiVersion.commitSha).toBe(process.env.PRODUCT_SHA);
      expect(trace.apiVersion.buildId).toBe(process.env.STATIC_KIT_BUILD_ID);
      expect(trace.apiVersion.engineVersion).toBeTruthy();
      await expect(page.locator('[data-testid="controls"]')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
      const oldHref = await page.getByTestId('to-assemble').getAttribute('href');
      mark('default-studio-link-ready', {href: oldHref});

      const bold = page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[href*="visual=bold"]').first();
      await expect(bold).toBeVisible();
      mark('bold-click-start', {href: await bold.getAttribute('href'), oldHref});
      await bold.click({noWaitAfter: true});
      mark('bold-click-returned', {oldLinkStillVisible: await page.getByTestId('to-assemble').count() > 0});
      let uiWithinFiveSeconds = true;
      try {
        await Promise.all([
          expect(page).toHaveURL(/visual=bold/),
          expect(currentVisual(page)).toHaveAttribute('href', /visual=bold/),
        ]);
        mark('bold-url-and-chip-within-5s', {href: await currentVisual(page).getAttribute('href')});
      } catch (error) {
        uiWithinFiveSeconds = false;
        mark('bold-url-or-chip-missed-5s', {error: String(error)});
      }
      trace.uiWithinFiveSeconds = uiWithinFiveSeconds;
      await expect(page).toHaveURL(/visual=bold/, {timeout: 30_000});
      await expect(currentVisual(page)).toHaveAttribute('href', /visual=bold/, {timeout: 30_000});

      let coldCoreStart = null;
      await expect.poll(() => {
        if (!process.env.W6B_DIAGNOSTICS_PATH || !existsSync(process.env.W6B_DIAGNOSTICS_PATH)) return null;
        const lines = readFileSync(process.env.W6B_DIAGNOSTICS_PATH, 'utf8').split(/\r?\n/).filter(Boolean);
        for (const line of lines) {
          if (!line.startsWith('[w6b-app] ')) continue;
          const event = JSON.parse(line.slice('[w6b-app] '.length));
          if (event.stage === 'availability-core-start' && event.family === 'purpose:card.pricing') coldCoreStart = event;
        }
        return coldCoreStart;
      }, {timeout: 25_000}).not.toBeNull();
      mark('cold-core-start-observed', {requestId: coldCoreStart.requestId, at: coldCoreStart.at, selection: coldCoreStart.selection});

      const featured = page.locator('[data-testid="controls"] a[href*="v_emphasis=featured"]').first();
      mark('featured-click-start', {href: await featured.getAttribute('href')});
      await featured.click({noWaitAfter: true});
      await expect(page).toHaveURL(/v_emphasis=featured/, {timeout: 30_000});
      mark('featured-url-reflected');

      await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
      const latestHref = await page.getByTestId('to-assemble').getAttribute('href');
      mark('bold-studio-link-ready', {href: latestHref, currentChip: await currentVisual(page).getAttribute('href')});
      expect(latestHref).not.toBe(oldHref);
      expect(new URL(latestHref, page.url()).searchParams.get('pcvisual')).toBe('bold');

      await page.getByTestId('to-assemble').click();
      await expect(page).toHaveURL(/\/studio\/assemble\?/, {timeout: 30_000});
      mark('studio-navigation-complete', {studioUrl: page.url()});
      expect(page.url()).toContain('pcid=card.pricing');
      expect(page.url()).toContain('pcvisual=bold');
      await page.goBack();
      await expect(page).toHaveURL(/\/components\/purpose\/card\/pricing\?visual=bold/, {timeout: 30_000});
      await expect(currentVisual(page)).toHaveAttribute('href', /visual=bold/);
      await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
      mark('browser-back-restored-bold', {href: await page.getByTestId('to-assemble').getAttribute('href')});
      expect(uiWithinFiveSeconds, 'Pricing URL과 활성 chip은 bold 클릭 뒤 기존 5초 안에 반영되어야 합니다').toBe(true);
    } catch (error) {
      navigationError = String(error);
      throw error;
    } finally {
      trace.navigationError = navigationError;
      trace.finishedAt = new Date().toISOString();
      if (process.env.W6B_TRACE_DIR) writeFileSync(join(process.env.W6B_TRACE_DIR, `focus-${width}-browser.json`), `${JSON.stringify(trace, null, 2)}\n`);
      await test.info().attach(`pricing-focus-${width}.json`, {body: JSON.stringify(trace, null, 2), contentType: 'application/json'});
    }
  });
}
