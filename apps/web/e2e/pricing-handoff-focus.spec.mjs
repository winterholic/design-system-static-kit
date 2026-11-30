import {test, expect} from '@playwright/test';

const detailPath = '/components/purpose/card/pricing';

for (const width of [390, 1280]) {
  test(`pricing handoff focus ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 800});
    const trace = {viewport: width, startedAt: new Date().toISOString(), events: []};
    const mark = (stage, extra = {}) => trace.events.push({stage, at: new Date().toISOString(), url: page.url(), ...extra});
    const responseByRequest = new Map();
    page.on('request', request => {
      if (new URL(request.url()).pathname === detailPath) mark('browser-request', {method: request.method(), resourceType: request.resourceType(), url: request.url()});
    });
    page.on('response', response => {
      if (new URL(response.url()).pathname === detailPath) {
        const item = {status: response.status(), url: response.url(), headersAt: new Date().toISOString()};
        responseByRequest.set(response.request(), item);
        mark('browser-response-headers', item);
      }
    });
    page.on('requestfinished', request => {
      if (new URL(request.url()).pathname === detailPath) mark('browser-response-finished', {url: request.url(), response: responseByRequest.get(request)});
    });

    mark('navigate-start', {path: detailPath});
    const response = await page.goto(detailPath, {waitUntil: 'commit', timeout: 25_000});
    mark('document-commit', {status: response?.status(), headers: response?.headers()});
    const version = await page.evaluate(async () => {
      const response = await fetch('/api/version', {cache: 'no-store'});
      return {status: response.status, value: await response.json()};
    });
    trace.apiVersion = version.value;
    mark('api-version', version);
    expect(trace.apiVersion.commitSha).toBe(process.env.PRODUCT_SHA);
    expect(trace.apiVersion.buildId).toBe(process.env.STATIC_KIT_BUILD_ID);
    expect(trace.apiVersion.engineVersion).toBeTruthy();
    await expect(page.getByRole('heading', {name: '가격 카드'})).toBeVisible();
    mark('pricing-shell-visible', {heading: await page.locator('h1').innerText()});
    await expect(page.locator('[data-testid="controls"]')).toBeVisible();
    await page.waitForLoadState('networkidle');

    await expect(page.locator('[data-testid="to-assemble"], [data-testid="assemble-pending"]').first()).toBeVisible({timeout: 30_000});
    const previousLink = page.getByTestId('to-assemble');
    const previousHref = await previousLink.count() ? await previousLink.getAttribute('href') : null;
    mark('initial-studio-link-resolved', {previousHref, pending: await page.getByTestId('assemble-pending').count() > 0});
    expect(previousHref, '기본 선택의 Studio 링크가 제공되어야 합니다').toBeTruthy();

    const bold = page.locator('[data-testid="controls"] a[href*="visual=bold"]').first();
    await expect(bold).toBeVisible();
    mark('bold-click-start', {href: await bold.getAttribute('href'), previousHref});
    await bold.click({noWaitAfter: true});
    mark('bold-click-returned', {previousLinkPresent: await page.getByTestId('to-assemble').count() > 0, currentLinkHref: await page.getByTestId('to-assemble').getAttribute('href').catch(() => null)});
    let urlWithinFiveSeconds = true;
    try {
      await expect(page).toHaveURL(/visual=bold/);
    } catch (error) {
      urlWithinFiveSeconds = false;
      mark('url-not-reflected-within-5s', {url: page.url(), assertion: String(error)});
    }
    if (!urlWithinFiveSeconds) await expect(page).toHaveURL(/visual=bold/, {timeout: 30_000});
    await expect(page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[aria-current="true"]')).toBeVisible();
    await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
    const latestHref = await page.getByTestId('to-assemble').getAttribute('href');
    mark('bold-selected-studio-link-resolved', {latestHref, ariaCurrent: await page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[aria-current="true"]').getAttribute('aria-current')});
    expect(latestHref).toBeTruthy();
    expect(latestHref).not.toBe(previousHref);

    await page.getByTestId('to-assemble').click();
    await expect(page).toHaveURL(/\/studio\/assemble\?/);
    const studioUrl = page.url();
    mark('studio-navigation-complete', {studioUrl});
    expect(studioUrl).toContain('pcid=card.pricing');
    expect(studioUrl).toContain('pcvisual=bold');
    await page.goBack();
    await expect(page).toHaveURL(/\/components\/purpose\/card\/pricing\?visual=bold/);
    await expect(page.locator('[data-testid="controls"] section[aria-labelledby="c-visual"] a[aria-current="true"]')).toBeVisible();
    await expect(page.getByTestId('to-assemble')).toBeVisible({timeout: 30_000});
    mark('browser-back-restored-selection', {restoredHref: await page.getByTestId('to-assemble').getAttribute('href')});
    trace.finishedAt = new Date().toISOString();
    trace.urlReflectionWithinFiveSeconds = urlWithinFiveSeconds;
    await test.info().attach(`pricing-focus-${width}.json`, {body: JSON.stringify(trace, null, 2), contentType: 'application/json'});
    expect(urlWithinFiveSeconds, 'bold 선택 URL은 기존 5초 기준 안에 반영되어야 합니다').toBe(true);
  });
}
