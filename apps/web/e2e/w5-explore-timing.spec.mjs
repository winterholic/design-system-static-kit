import {expect, test} from '@playwright/test';

const width = Number(process.env.W5_VIEWPORT_WIDTH);
test.use({viewport: {width, height: width === 390 ? 844 : 900}});

test('measure cold and warm Explore dashboard layout previews', async ({page}, testInfo) => {
  test.setTimeout(115_000);
  const route = '/explore/materials?purpose=work-dashboard&compare=layout';
  const images = page.locator('[data-testid=compare-result] img');
  const results = [];

  try {
    for (const phase of ['cold', 'warm']) {
      const start = performance.now();
      const row = {phase, width, responses: [], failures: []};
      results.push(row);
      const onResponse = response => {
        const url = new URL(response.url());
        if (url.pathname === '/platform/render' && url.searchParams.get('part') === 'svg') {
          const {pattern} = JSON.parse(Buffer.from(url.searchParams.get('r'), 'base64url'));
          row.responses.push({pattern, status: response.status(), contentType: response.headers()['content-type'], elapsedMs: performance.now() - start});
        }
      };
      const onFailure = request => {
        if (new URL(request.url()).pathname === '/platform/render') {
          row.failures.push({error: request.failure()?.errorText, elapsedMs: performance.now() - start});
        }
      };
      page.on('response', onResponse);
      page.on('requestfailed', onFailure);

      try {
        const response = await page.goto(route, {waitUntil: 'domcontentloaded'});
        row.document = {status: response?.status(), elapsedMs: performance.now() - start, timing: response?.request().timing()};
        expect(row.document.status).toBe(200);
        await expect(images).toHaveCount(2);
        const requests = await page.getByTestId('compare-result').evaluateAll(nodes =>
          nodes.map(node => JSON.parse(node.getAttribute('data-request'))));
        expect(requests.map(request => request.pattern)).toEqual(['dashboard-grid', 'admin-settings']);
        const waitStart = performance.now();
        row.beforePaintWaitMs = waitStart - start;
        // This window measures completion beyond the original 5 s assertion.
        // The workflow separately runs the unchanged regression from a fresh server.
        await expect.poll(() => images.evaluateAll(nodes => nodes.every(image =>
          image.complete && image.naturalWidth > 0)), {timeout: 30_000, intervals: [100, 250, 500]}).toBe(true);
        row.paintWaitMs = performance.now() - waitStart;
        row.withinOriginalWait = row.paintWaitMs <= 5_000;
        if (phase === 'cold') {
          expect(row.responses.map(item => item.pattern).sort()).toEqual(['admin-settings', 'dashboard-grid']);
          expect(row.responses.every(item => item.status === 200 && item.contentType?.startsWith('image/svg+xml'))).toBe(true);
        }
      } finally {
        row.resourceTiming = await page.evaluate(() => performance.getEntriesByType('resource')
          .filter(entry => new URL(entry.name).pathname === '/platform/render')
          .map(entry => ({startTime: entry.startTime, responseStart: entry.responseStart, responseEnd: entry.responseEnd})));
        page.off('response', onResponse);
        page.off('requestfailed', onFailure);
      }
    }
  } finally {
    await testInfo.attach('preview-timing.json', {body: JSON.stringify(results, null, 2), contentType: 'application/json'});
  }
});
