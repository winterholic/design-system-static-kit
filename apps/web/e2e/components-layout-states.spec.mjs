// Components CLS reservation must follow the pending first-page request only.
// These direct URL entries are kept separate from tab-click navigation so the
// layout-shift observer can retain hadRecentInput and source rectangles.
import {mkdir, writeFile} from 'node:fs/promises';
import {expect, test} from '@playwright/test';

const VIEWPORTS = [{width: 390, height: 844}, {width: 1280, height: 800}];

for (const viewport of VIEWPORTS) {
  test(`Components ${viewport.width}px settles first-page, empty, error, small-result and tab states`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      window.__componentsStateShifts = [];
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) window.__componentsStateShifts.push({
          value: entry.value,
          hadRecentInput: entry.hadRecentInput,
          sources: (entry.sources ?? []).map(source => ({
            tagName: source.node?.tagName ?? null,
            id: source.node?.id ?? null,
            testId: source.node?.getAttribute?.('data-testid') ?? null,
            className: typeof source.node?.className === 'string' ? source.node.className : null,
            text: source.node?.textContent?.trim().replace(/\s+/g, ' ').slice(0, 100) ?? null,
            previousRect: source.previousRect ? {x: source.previousRect.x, y: source.previousRect.y, width: source.previousRect.width, height: source.previousRect.height} : null,
            currentRect: source.currentRect ? {x: source.currentRect.x, y: source.currentRect.y, width: source.currentRect.width, height: source.currentRect.height} : null,
          })),
        });
      }).observe({type: 'layout-shift', buffered: true});
    });

    const readState = async (entryMode, state) => page.evaluate(({entryMode, state}) => {
      const panel = document.querySelector('[data-testid="components-list"]');
      const section = panel?.closest('section');
      const count = document.querySelector('[data-testid="components-count"]');
      const footer = document.querySelector('footer');
      const rect = element => {
        const value = element?.getBoundingClientRect();
        return value ? {x: value.x, y: value.y, width: value.width, height: value.height, top: value.top, bottom: value.bottom} : null;
      };
      const shifts = window.__componentsStateShifts.splice(0);
      return {
        entryMode,
        state,
        url: location.pathname + location.search,
        busy: panel?.getAttribute('aria-busy') ?? null,
        status: count?.textContent?.trim() ?? null,
        total: count?.getAttribute('data-total') ?? null,
        rows: panel?.querySelectorAll('li').length ?? null,
        error: panel?.querySelector('[role="alert"]')?.textContent?.trim() ?? null,
        pager: panel?.querySelector('nav[aria-label="쪽 이동"]')?.textContent?.trim() ?? null,
        reserved: section?.getAttribute('data-first-page-pending') ?? null,
        minHeight: section ? getComputedStyle(section).minHeight : null,
        sectionRect: rect(section),
        countRect: rect(count),
        footerRect: rect(footer),
        shifts,
        clsWithoutRecentInput: shifts.filter(entry => !entry.hadRecentInput).reduce((sum, entry) => sum + entry.value, 0),
      };
    }, {entryMode, state});

    const report = [];
    await page.route('**/catalog-chunks/all-1.json', async route => {
      await new Promise(resolve => setTimeout(resolve, 500));
      await route.continue();
    });
    await page.goto('/components', {waitUntil: 'domcontentloaded'});
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'true');
    report.push(await readState('direct-url', 'first-page-pending'));
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'false');
    report.push(await readState('direct-url', 'first-page-settled'));

    await page.goto('/components?q=catalog-empty-20261130-no-match', {waitUntil: 'domcontentloaded'});
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByTestId('components-count')).toHaveText('0개 재료');
    report.push(await readState('direct-url', 'empty-search'));

    let failInputsOnce = true;
    await page.route('**/catalog-chunks/inputs-1.json', route => {
      if (failInputsOnce) {
        failInputsOnce = false;
        return route.abort('failed');
      }
      return route.continue();
    });
    await page.goto('/components?category=inputs', {waitUntil: 'domcontentloaded'});
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('[data-testid="components-list"] [role="alert"]')).toBeVisible();
    report.push(await readState('direct-url', 'chunk-error'));

    await page.goto('/components?q=logo', {waitUntil: 'domcontentloaded'});
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByTestId('components-list').locator('li')).toHaveCount(1);
    await expect(page.getByTestId('components-count')).toHaveText('1개 재료');
    report.push(await readState('direct-url', 'one-result-search'));

    await page.goto('/components', {waitUntil: 'domcontentloaded'});
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'false');
    const beforeTab = await readState('tab-click', 'before-category-click');
    await page.unroute('**/catalog-chunks/inputs-1.json');
    let failTabOnce = true;
    await page.route('**/catalog-chunks/inputs-1.json', route => {
      if (failTabOnce) {
        failTabOnce = false;
        return route.abort('failed');
      }
      return route.continue();
    });
    await page.getByRole('tab', {name: /입력/}).click();
    await expect(page).toHaveURL(/[?&]category=inputs/);
    await expect(page.locator('[data-testid="components-list"] [role="alert"]')).toBeVisible();
    report.push(beforeTab, await readState('tab-click', 'category-click-error'));
    await page.getByRole('tab', {name: /버튼/}).click();
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'false');
    await page.getByRole('tab', {name: /입력/}).click();
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('[data-testid="components-list"] [role="alert"]')).toHaveCount(0);
    const retryCount = page.getByTestId('components-count');
    await expect(retryCount).not.toHaveText('불러오는 중…');
    await expect(retryCount).toHaveText(/^\d+개 재료$/);
    const retryTotal = Number(await retryCount.getAttribute('data-total'));
    expect(retryTotal).toBeGreaterThan(0);
    await expect(page.getByTestId('components-list').locator('li')).toHaveCount(retryTotal);
    await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy', 'false');
    report.push(await readState('tab-click', 'category-retry-success'));

    await mkdir('test-results', {recursive: true});
    const path = `test-results/components-layout-states-${viewport.width}.json`;
    await writeFile(path, JSON.stringify({viewport, states: report}, null, 2) + '\n');
    console.log(`COMPONENTS_LAYOUT_STATES ${JSON.stringify({viewport, states: report})}`);

    const settled = report.filter(item => ['empty-search', 'chunk-error', 'one-result-search'].includes(item.state));
    for (const state of settled) {
      expect(state.busy, `${state.state}: settled status`).toBe('false');
      expect(state.reserved, `${state.state}: settled state must release the first-page reservation; ${JSON.stringify(state)}`).toBeNull();
      expect(Number.parseFloat(state.minHeight), `${state.state}: settled CSS min-height must not reserve a viewport`).toBeLessThan(viewport.height);
      expect(state.sectionRect?.height, `${state.state}: settled section geometry`).toBeGreaterThan(0);
      expect(state.clsWithoutRecentInput, `${state.state}: direct URL CLS ≤ §3.6`).toBeLessThanOrEqual(0.1);
    }
    expect(report.find(item => item.state === 'first-page-pending')?.reserved, 'the first-page request reserves space while pending').toBe('true');
    expect(report.find(item => item.state === 'first-page-settled')?.rows, 'first page remains a 24-card chunk').toBeLessThanOrEqual(24);
    const firstPage = report.filter(item => ['first-page-pending', 'first-page-settled'].includes(item.state));
    const firstPageCls = firstPage.reduce((sum, item) => sum + item.clsWithoutRecentInput, 0);
    expect(firstPageCls, `first-page direct URL CLS ≤ §3.6 at ${viewport.width}px`).toBeLessThanOrEqual(0.1);
    expect(firstPage[0].countRect, 'the first-page result count keeps its initial geometry').toEqual(firstPage[1].countRect);
    expect(report.find(item => item.state === 'empty-search')?.rows).toBe(0);
    expect(report.find(item => item.state === 'chunk-error')?.error?.length).toBeGreaterThan(0);
    const tabError = report.find(item => item.state === 'category-click-error');
    expect(tabError?.status, 'a settled category error does not keep the prior count').toBe('0개 재료');
    expect(tabError?.total, 'a settled category error clears the stale total').toBe('0');
    expect(tabError?.pager, 'a settled category error clears stale pagination').toBeNull();
    expect(report.find(item => item.state === 'one-result-search')?.rows).toBe(1);
    expect(report.find(item => item.state === 'category-click-error')?.entryMode, 'tab clicks are reported separately from direct URL entry').toBe('tab-click');
  });
}
