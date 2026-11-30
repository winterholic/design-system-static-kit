#!/usr/bin/env node
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const baseUrl = (process.env.PERF_BASE_URL || 'http://127.0.0.1:4310').replace(/\/$/, '');
const out = process.env.PERF_OUT || 'perf-artifacts/components-cls';
const productSha = process.env.PERF_PRODUCT_SHA || process.env.GITHUB_SHA || 'unknown';
const expected = process.env.PERF_EXPECT || 'green';
const viewportRuns = (process.env.PERF_VIEWPORTS || '390,1280').split(',').map(Number).map(width => ({width, height: width === 390 ? 844 : 800}));
const runCount = Math.max(1, Number(process.env.PERF_RUNS) || 3);
await mkdir(out, {recursive: true});

// Shares the original root-cause probe's buffered PerformanceObserver and source rectangles.
const initProbe = () => {
  window.__componentsLayoutShifts = [];
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      window.__componentsLayoutShifts.push({
        startTime: entry.startTime,
        value: entry.value,
        sources: (entry.sources || []).map(source => ({
          selector: source.node ? `${source.node.tagName.toLowerCase()}${source.node.id ? `#${source.node.id}` : ''}` : null,
          tagName: source.node?.tagName || null,
          text: source.node?.textContent?.trim().replace(/\s+/g, ' ').slice(0, 100) || null,
          previousRect: source.previousRect ? {x: source.previousRect.x, y: source.previousRect.y, width: source.previousRect.width, height: source.previousRect.height} : null,
          currentRect: source.currentRect ? {x: source.currentRect.x, y: source.currentRect.y, width: source.currentRect.width, height: source.currentRect.height} : null,
        })),
      });
    }
  }).observe({type: 'layout-shift', buffered: true});
};

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox']});
const report = {
  schemaVersion: 1,
  productSha,
  chromium: browser.version(),
  node: process.version,
  runner: {name: process.env.RUNNER_NAME || null, os: process.env.RUNNER_OS || null, arch: process.env.RUNNER_ARCH || null},
  baseUrl,
  startedAt: new Date().toISOString(),
  instrumentation: 'Existing root-cause PerformanceObserver method: layout-shift entries, hadRecentInput=false, source rectangles.',
  expected,
  scenarios: [],
};

try {
  for (const viewport of viewportRuns) {
    for (let run = 1; run <= runCount; run++) {
      const name = `components-cls-${viewport.width}-run${run}`;
      const context = await browser.newContext({viewport, isMobile: viewport.width === 390});
      await context.tracing.start({screenshots: true, snapshots: true, sources: true});
      const page = await context.newPage();
      await page.addInitScript(initProbe);
      await page.route('**/catalog-chunks/all-1.json', async route => {
        await new Promise(resolve => setTimeout(resolve, 500));
        await route.continue();
      });
      const counterReset = await page.request.post(`${baseUrl}/api/dev/perf-counters`).then(async response => ({status: response.status(), body: await response.json()})).catch(error => ({error: String(error)}));
      const response = await page.goto(`${baseUrl}/components`, {waitUntil: 'domcontentloaded', timeout: 60000});
      await page.waitForFunction(() => document.querySelector('[data-testid="components-list"]')?.getAttribute('aria-busy') === 'true', {timeout: 30000});
      const pending = await page.evaluate(() => {
        const section = document.querySelector('[data-testid="components-list"]')?.parentElement;
        const footer = document.querySelector('footer');
        const count = document.querySelector('[data-testid="components-count"]');
        return {
          busy: document.querySelector('[data-testid="components-list"]')?.getAttribute('aria-busy'),
          rows: document.querySelectorAll('[data-testid="components-list"] li').length,
          footerTop: footer?.getBoundingClientRect().top ?? null,
          countText: count?.textContent?.trim() ?? null,
          countRect: count ? (() => { const rect = count.getBoundingClientRect(); return {x: rect.x, y: rect.y, width: rect.width, height: rect.height}; })() : null,
          reservation: section?.getAttribute('data-first-page-pending') ?? null,
        };
      });
      await page.waitForFunction(() => document.querySelector('[data-testid="components-list"]')?.getAttribute('aria-busy') === 'false', {timeout: 30000});
      await page.waitForLoadState('networkidle', {timeout: 30000}).catch(() => {});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const settled = await page.evaluate(() => {
        const footer = document.querySelector('footer');
        const count = document.querySelector('[data-testid="components-count"]');
        const shifts = window.__componentsLayoutShifts || [];
        const sources = shifts.flatMap(entry => entry.sources);
        return {
          rows: document.querySelectorAll('[data-testid="components-list"] li').length,
          total: Number(count?.getAttribute('data-total') || 0),
          footerTop: footer?.getBoundingClientRect().top ?? null,
          countText: count?.textContent?.trim() ?? null,
          countWidth: count?.getBoundingClientRect().width ?? null,
          countRect: count ? (() => { const rect = count.getBoundingClientRect(); return {x: rect.x, y: rect.y, width: rect.width, height: rect.height}; })() : null,
          cls: shifts.reduce((sum, entry) => sum + entry.value, 0),
          shifts,
          footerMoved: sources.some(source => source.tagName === 'FOOTER'),
          resultCountMoved: false,
          iframes: document.querySelectorAll('iframe').length,
          dynamicPreviews: document.querySelectorAll('[data-preview="dynamic"]').length,
        };
      });
      const counters = await page.request.get(`${baseUrl}/api/dev/perf-counters`).then(async response => ({status: response.status(), body: await response.json()})).catch(error => ({error: String(error)}));
      await page.screenshot({path: join(out, `${name}.png`), fullPage: false, animations: 'disabled'});
      await context.tracing.stop({path: join(out, `${name}-trace.zip`)});
      await context.close();
      const scenario = {viewport, run, responseStatus: response?.status() ?? null, counterReset, pending, settled, counters};
      settled.resultCountMoved = JSON.stringify(pending.countRect) !== JSON.stringify(settled.countRect);
      report.scenarios.push(scenario);
      assert.equal(response?.status(), 200, `${name}: route status`);
      assert.equal(pending.busy, 'true', `${name}: captured the actual first-chunk pending DOM`);
      assert.equal(settled.rows <= 24, true, `${name}: initial DOM is capped at 24 cards`);
      assert.equal(settled.iframes, 0, `${name}: list iframe count`);
      assert.equal(settled.dynamicPreviews, 0, `${name}: dynamic preview count`);
      if (expected === 'red') {
        assert.equal(viewport.width, 1280, 'RED evidence is measured at the §3.6 desktop viewport');
        assert.equal(settled.cls > 0.1, true, `${name}: baseline did not reproduce CLS > 0.1`);
        assert.equal(pending.footerTop < viewport.height, true, `${name}: baseline footer did not begin in the viewport`);
        assert.equal(settled.footerMoved, true, `${name}: baseline shift was not tied to the real footer`);
        assert.equal(settled.resultCountMoved, true, `${name}: baseline shift was not tied to the real result count`);
        assert.notDeepEqual(pending.countRect, settled.countRect, `${name}: baseline result count did not move`);
      } else {
        assert.equal(viewport.width !== 1280 || settled.cls <= 0.1, true, `${name}: CLS ${settled.cls} exceeds the §3.6 desktop target`);
        assert.equal(pending.footerTop >= viewport.height, true, `${name}: footer is reserved below the viewport while loading`);
        assert.equal(settled.footerTop >= viewport.height, true, `${name}: footer remains below the viewport after loading`);
        assert.equal(settled.footerMoved, false, `${name}: footer contributed a layout shift`);
        assert.equal(settled.resultCountMoved, false, `${name}: result count contributed a layout shift`);
        assert.deepEqual(pending.countRect, settled.countRect, `${name}: result count geometry changed`);
      }
      assert.deepEqual(counters.body?.counters, {compileBlueprint: 0, assembleDesign: 0, assembleComponents: 0, total: 0}, `${name}: list triggered dynamic Core work`);
      console.log(JSON.stringify({name, cls: settled.cls, rows: settled.rows, total: settled.total, pendingFooterTop: pending.footerTop, settledFooterTop: settled.footerTop, countWidth: settled.countWidth, footerMoved: settled.footerMoved, resultCountMoved: settled.resultCountMoved}));
    }
  }
} finally {
  await browser.close();
}

report.completedAt = new Date().toISOString();
await writeFile(join(out, 'components-cls.json'), `${JSON.stringify(report, null, 2)}\n`);
