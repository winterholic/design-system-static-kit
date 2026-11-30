#!/usr/bin/env node
import {chromium} from '@playwright/test';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const baseUrl = (process.env.PERF_BASE_URL || 'http://127.0.0.1:4310').replace(/\/$/, '');
const out = process.env.PERF_OUT || 'perf-artifacts/root-cause';
const EXPECTED_SHA = '76132af3941046cb20eb7d7b791dfe26927aa8ba';
await mkdir(out, {recursive: true});

const initProbe = () => {
  const p = window.__rootCauseProbe = {startedAt: performance.now(), stages: [], shifts: [], events: [], imageLoads: [], imageIntersections: []};
  p.stage = (name) => p.stages.push({name, timeMs: performance.now()});
  p.stage('document-start');
  document.addEventListener('DOMContentLoaded', () => p.stage('domcontentloaded'), {once: true});
  window.addEventListener('load', () => p.stage('load'), {once: true});
  document.fonts?.ready?.then(() => p.stage('fonts-ready'));
  const watchedImages = new WeakSet();
  const watchImage = img => {
    if (!(img instanceof HTMLImageElement) || watchedImages.has(img)) return;
    watchedImages.add(img);
    try {
      new IntersectionObserver(entries => {
        for (const entry of entries) p.imageIntersections.push({src: img.currentSrc || img.src, timeMs: performance.now(), isIntersecting: entry.isIntersecting, intersectionRatio: entry.intersectionRatio, rect: {x: entry.boundingClientRect.x, y: entry.boundingClientRect.y, width: entry.boundingClientRect.width, height: entry.boundingClientRect.height}});
      }).observe(img);
    } catch {}
  };
  const watchExistingImages = () => document.querySelectorAll('img').forEach(watchImage);
  document.addEventListener('DOMContentLoaded', watchExistingImages, {once: true});
  new MutationObserver(watchExistingImages).observe(document, {subtree: true, childList: true});
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        p.shifts.push({
          startTime: entry.startTime,
          value: entry.value,
          hadRecentInput: entry.hadRecentInput,
          sources: (entry.sources || []).map(source => {
            const node = source.node;
            const selector = node ? [node.tagName?.toLowerCase(), node.id ? `#${node.id}` : '',
              typeof node.className === 'string' && node.className.trim() ? `.${node.className.trim().split(/\\s+/).slice(0, 3).join('.')}` : ''].join('') : null;
            return {selector, tagName: node?.tagName || null, text: node?.textContent?.trim().slice(0, 100) || null,
              previousRect: source.previousRect ? {x: source.previousRect.x, y: source.previousRect.y, width: source.previousRect.width, height: source.previousRect.height} : null,
              currentRect: source.currentRect ? {x: source.currentRect.x, y: source.currentRect.y, width: source.currentRect.width, height: source.currentRect.height} : null};
          }),
        });
      }
    }).observe({type: 'layout-shift', buffered: true});
  } catch (error) { p.shiftObserverError = String(error); }
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const node = entry.target;
        p.events.push({name: entry.name, entryType: entry.entryType, startTime: entry.startTime, duration: entry.duration,
          processingStart: entry.processingStart, processingEnd: entry.processingEnd, interactionId: entry.interactionId,
          target: node ? `${node.tagName?.toLowerCase()}${node.id ? `#${node.id}` : ''}${node.textContent?.trim() ? ` ${node.textContent.trim().slice(0, 70)}` : ''}` : null});
      }
    }).observe({type: 'event', buffered: true, durationThreshold: 16});
  } catch (error) { p.eventObserverError = String(error); }
  document.addEventListener('load', event => {
    if (event.target instanceof HTMLImageElement) p.imageLoads.push({src: event.target.currentSrc || event.target.src, timeMs: performance.now(), naturalWidth: event.target.naturalWidth});
  }, true);
};

async function counters(request) {
  try {
    const response = await request.get(`${baseUrl}/api/dev/perf-counters`, {headers: {'cache-control': 'no-store'}});
    const data = await response.json().catch(() => null);
    return {status: response.status(), enabled: data?.enabled ?? null, counters: data?.counters ?? null, raw: data};
  } catch (error) { return {error: String(error)}; }
}
async function resetCounters(request) {
  try {
    const response = await request.post(`${baseUrl}/api/dev/perf-counters`, {headers: {'cache-control': 'no-store'}});
    return {status: response.status(), body: await response.json().catch(() => null)};
  } catch (error) { return {error: String(error)}; }
}
function parseRenderUrl(urlString) {
  const url = new URL(urlString);
  if (url.pathname.startsWith('/previews/') && url.pathname.endsWith('.svg')) {
    return {kind: 'fixed-svg-preview', asset: url.pathname.slice('/previews/'.length)};
  }
  if (url.pathname !== '/platform/render') return null;
  const encoded = url.searchParams.get('r');
  let request = null;
  try { request = JSON.parse(Buffer.from(encoded || '', 'base64url').toString('utf8')); } catch {}
  return {kind: 'platform-render', part: url.searchParams.get('part'), payload: request, pattern: request?.pattern || null};
}
function makeNetworkRecorder(page) {
  let seq = 0;
  const requests = new Map();
  const rows = [];
  page.on('request', request => {
    const render = parseRenderUrl(request.url());
    if (!render) return;
    const item = {order: ++seq, method: request.method(), url: request.url(), render, requestTime: performance.now(), requestHeaders: null};
    requests.set(request, item); rows.push(item);
    request.allHeaders().then(headers => { item.requestHeaders = Object.fromEntries(['cache-control', 'if-none-match', 'if-modified-since', 'rsc', 'next-router-prefetch'].filter(key => headers[key]).map(key => [key, headers[key]])); }).catch(() => {});
  });
  page.on('response', response => {
    const item = requests.get(response.request());
    if (!item) return;
    item.response = {status: response.status(), timeMs: performance.now(), headers: null, fromServiceWorker: response.fromServiceWorker(), timing: response.request().timing()};
    response.allHeaders().then(headers => { item.response.headers = Object.fromEntries(['content-type', 'cache-control', 'etag', 'age', 'x-vercel-cache', 'x-nextjs-cache', 'vary', 'date'].filter(key => headers[key]).map(key => [key, headers[key]])); }).catch(() => {});
  });
  page.on('requestfailed', request => { const item = requests.get(request); if (item) item.failure = request.failure()?.errorText || 'unknown'; });
  return rows;
}
async function checkpoint(page, name) {
  return page.evaluate(stage => { window.__rootCauseProbe?.stage(stage); const nav = performance.getEntriesByType('navigation')[0]; return {timeMs: performance.now(), readyState: document.readyState, navigation: nav ? {domContentLoadedEventEnd: nav.domContentLoadedEventEnd, loadEventEnd: nav.loadEventEnd, responseStart: nav.responseStart} : null}; }, name).catch(error => ({error: String(error)}));
}
async function imageState(page) {
  return page.locator('[data-testid="compare-result"] img').evaluateAll(images => images.map(img => {
    const rect = img.getBoundingClientRect();
    const style = getComputedStyle(img);
    const inViewport = rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
    return {src: img.currentSrc || img.src, complete: img.complete, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight,
      visible: !!(rect.width && rect.height && style.visibility !== 'hidden' && style.display !== 'none'),
      inViewport,
      rect: {x: rect.x, y: rect.y, width: rect.width, height: rect.height}, loadTimeMs: window.__rootCauseProbe?.imageLoads.find(x => x.src === (img.currentSrc || img.src))?.timeMs ?? null};
  })).catch(() => []);
}
async function browserMetrics(page) {
  return page.evaluate(() => {
    const p = window.__rootCauseProbe || {};
    const allShifts = p.shifts || [];
    const stages = p.stages || [];
    const annotate = row => ({...row, stage: stages.filter(stage => stage.timeMs <= row.startTime).at(-1)?.name || 'before-first-checkpoint'});
    return {stages, layoutShifts: allShifts.map(annotate), clsAll: allShifts.reduce((sum, row) => sum + row.value, 0),
      clsWithoutRecentInput: allShifts.filter(row => !row.hadRecentInput).reduce((sum, row) => sum + row.value, 0),
      eventTiming: (p.events || []).map(annotate), imageLoads: p.imageLoads || [], imageIntersections: p.imageIntersections || [],
      navigation: (() => { const n = performance.getEntriesByType('navigation')[0]; return n ? {responseStart: n.responseStart, domContentLoadedEventEnd: n.domContentLoadedEventEnd, loadEventEnd: n.loadEventEnd} : null; })(),
      documentFontsStatus: document.fonts?.status || null,
      observerErrors: {layout: p.shiftObserverError || null, event: p.eventObserverError || null}};
  });
}
async function saveShot(page, name) {
  await page.screenshot({path: join(out, `${name}.png`), fullPage: false, animations: 'disabled'}).catch(() => {});
}
async function startContext(browser, width, height, traceName) {
  const context = await browser.newContext({viewport: {width, height}, isMobile: width === 390});
  await context.tracing.start({screenshots: true, snapshots: true, sources: true});
  const page = await context.newPage();
  await page.addInitScript(initProbe);
  const renders = makeNetworkRecorder(page);
  const tracePath = join(out, `${traceName}.zip`);
  return {context, page, renders, tracePath};
}
async function finishContext(context, tracePath) {
  await context.tracing.stop({path: tracePath}).catch(() => {});
  await context.close();
}

const report = {schemaVersion: 1, measuredSourceSha: EXPECTED_SHA, workflowSha: process.env.GITHUB_SHA || null,
  baseUrl, startedAt: new Date().toISOString(), scenarios: {exploreColdWarm: [], componentsCls: [], componentsDetailEventTiming: [], explorePagination205ms: []}};
const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox']});
report.chromium = browser.version();

// Reuses the previous W5 route, two fixed patterns, cold then same-context revisit at each viewport.
for (const width of [390, 1280]) {
  const name = `w5-${width}`;
  const {context, page, renders, tracePath} = await startContext(browser, width, width === 390 ? 844 : 900, `${name}-cold-warm`);
  const row = {width, route: '/explore/materials?purpose=work-dashboard&compare=layout', phases: []};
  report.scenarios.exploreColdWarm.push(row);
  row.counterReset = await resetCounters(page.request);
  for (const phase of ['cold', 'warm']) {
    const start = Date.now();
    const before = await counters(page.request);
    const phaseRow = {phase, startedAt: new Date().toISOString(), requestStartIndex: renders.length, beforeCounters: before};
    row.phases.push(phaseRow);
    const response = await page.goto(`${baseUrl}${row.route}`, {waitUntil: 'domcontentloaded', timeout: 60000});
    phaseRow.document = {status: response?.status() ?? null, elapsedMs: Date.now() - start, headers: response ? await response.allHeaders() : null};
    phaseRow.checkpoints = {domContentLoaded: await checkpoint(page, 'domcontentloaded')};
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="compare-result"] img').length === 2, {timeout: 30000}).catch(() => {});
    phaseRow.beforePaintWaitMs = Date.now() - start;
    phaseRow.imagesAtCount = await imageState(page);
    const paintStart = Date.now();
    await page.waitForFunction(() => {
      const imgs = [...document.querySelectorAll('[data-testid="compare-result"] img')];
      return imgs.length === 2 && imgs.every(img => img.complete && img.naturalWidth > 0);
    }, {timeout: 30000}).catch(() => {});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))).catch(() => {});
    phaseRow.imagesPaintedAtMs = await page.evaluate(() => performance.now());
    phaseRow.paintWaitMs = Date.now() - paintStart;
    phaseRow.paintWaitSinceNavigationMs = Date.now() - start;
    phaseRow.imagesAfterPaint = await imageState(page);
    await page.waitForLoadState('load', {timeout: 30000}).catch(() => {});
    phaseRow.checkpoints.load = await checkpoint(page, 'load');
    await page.waitForLoadState('networkidle', {timeout: 30000}).catch(() => {});
    phaseRow.checkpoints.networkIdle = await checkpoint(page, 'network-idle');
    await page.waitForTimeout(20);
    phaseRow.renderRequests = renders.slice(phaseRow.requestStartIndex);
    phaseRow.resourceTiming = await page.evaluate(() => performance.getEntriesByType('resource').filter(entry => ['/platform/render'].includes(new URL(entry.name).pathname) || new URL(entry.name).pathname.startsWith('/previews/')).map(entry => ({name: entry.name, startTime: entry.startTime, responseStart: entry.responseStart, responseEnd: entry.responseEnd, transferSize: entry.transferSize, encodedBodySize: entry.encodedBodySize, decodedBodySize: entry.decodedBodySize, nextHopProtocol: entry.nextHopProtocol}))).catch(() => []);
    phaseRow.metrics = await browserMetrics(page);
    phaseRow.afterCounters = await counters(page.request);
    phaseRow.compileCounterDelta = {before: before.counters?.total ?? null, after: phaseRow.afterCounters.counters?.total ?? null,
      delta: before.counters?.total != null && phaseRow.afterCounters.counters?.total != null ? phaseRow.afterCounters.counters.total - before.counters.total : null};
    await saveShot(page, `${name}-${phase}`);
  }
  row.allRenderRequests = renders;
  await finishContext(context, tracePath);
}

// Same list interaction selected by measure.mjs: first visible matching tab, pagination link or button.
const genericSelector = ['a[role="tab"]', 'button[role="tab"]', 'a[class*="segItem"]', 'a[href*="mode="]', 'a[href*="sample="]', 'a[href*="page="]', 'button[class*="button"]'].map(s => `${s}:not([disabled]):not([aria-disabled="true"])`).join(', ');
async function measureClickScenario({id, path, width, height, count, exactSelector = null, explore = false}) {
  const rows = [];
  for (let run = 1; run <= count; run++) {
    const name = `${id}-${width}-run${run}`;
    const {context, page, renders, tracePath} = await startContext(browser, width, height, `${name}-trace`);
    const row = {run, path, width, interaction: null, requestStartIndex: 0};
    rows.push(row);
    const routeRequests = [];
    const routeRequestMap = new Map();
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/explore' || url.searchParams.get('page') !== '2') return;
      const item = {order: routeRequests.length + 1, url: request.url(), startTimeMs: performance.now(), headers: null};
      routeRequests.push(item); routeRequestMap.set(request, item);
      request.allHeaders().then(headers => { item.headers = Object.fromEntries(['rsc', 'next-router-prefetch', 'purpose', 'cache-control'].filter(key => headers[key]).map(key => [key, headers[key]])); }).catch(() => {});
    });
    page.on('response', response => {
      const item = routeRequestMap.get(response.request());
      if (!item) return;
      item.response = {status: response.status(), timeMs: performance.now(), timing: response.request().timing(), fromServiceWorker: response.fromServiceWorker(), headers: null};
      response.allHeaders().then(headers => { item.response.headers = Object.fromEntries(['content-type', 'cache-control', 'etag', 'age', 'x-vercel-cache', 'x-nextjs-cache', 'vary', 'date'].filter(key => headers[key]).map(key => [key, headers[key]])); }).catch(() => {});
    });
    row.counterReset = await resetCounters(page.request);
    const before = await counters(page.request);
    row.beforeCounters = before;
    const response = await page.goto(`${baseUrl}${path}`, {waitUntil: 'networkidle', timeout: 60000});
    row.document = {status: response?.status() ?? null, headers: response ? await response.allHeaders() : null};
    row.loadMetrics = await browserMetrics(page);
    row.requestStartIndex = renders.length;
    const target = exactSelector ? page.locator(exactSelector).first() : page.locator(genericSelector).filter({visible: true}).first();
    row.target = await target.evaluate(el => ({tag: el.tagName.toLowerCase(), text: el.textContent?.trim().replace(/\\s+/g, ' ').slice(0, 90), href: el.getAttribute('href'), role: el.getAttribute('role'), className: typeof el.className === 'string' ? el.className.slice(0, 120) : ''})).catch(error => ({error: String(error)}));
    row.targetVisible = await target.isVisible().catch(() => false);
    if (row.targetVisible) {
      row.preInteractionRequestCount = renders.length;
      row.preInteractionTargetRequest = routeRequests.filter(item => item.startTimeMs < (row.clickStartedAt ?? Infinity));
      const clickStart = await page.evaluate(() => performance.now());
      row.clickStartedAt = clickStart;
      await page.evaluate(() => window.__rootCauseProbe?.stage('interaction-start'));
      await target.click({timeout: 5000}).then(() => { row.clickSucceeded = true; }, error => { row.clickSucceeded = false; row.clickError = String(error); });
      if (row.clickSucceeded) {
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))).catch(() => {});
        row.clickToTwoAnimationFramesMs = await page.evaluate(start => Math.round(performance.now() - start), clickStart);
        await page.waitForTimeout(300);
      }
      await page.evaluate(() => window.__rootCauseProbe?.stage('interaction-settled')).catch(() => {});
      row.postInteractionUrl = page.url();
      row.navigated = page.url() !== `${baseUrl}${path}`;
      row.afterInteractionMetrics = await browserMetrics(page);
      row.interactionEventTiming = row.afterInteractionMetrics.eventTiming.filter(event => event.startTime >= clickStart - 50);
      row.trustedInteractionEventTiming = row.interactionEventTiming.filter(event => event.interactionId > 0);
      row.interactionDurationMaxMs = Math.max(0, ...row.trustedInteractionEventTiming.map(event => event.duration));
      row.legacyLargestEventEntryMs = Math.max(0, ...row.afterInteractionMetrics.eventTiming.map(event => event.duration));
      row.afterCounters = await counters(page.request);
      row.compileCounterDelta = {before: before.counters?.total ?? null, after: row.afterCounters.counters?.total ?? null,
        delta: before.counters?.total != null && row.afterCounters.counters?.total != null ? row.afterCounters.counters.total - before.counters.total : null};
      row.renderRequests = renders.slice(row.requestStartIndex);
    }
    if (explore) {
      await page.waitForTimeout(50);
      row.explorePage2Requests = routeRequests;
      row.nextLinkPrefetchObservedBeforeClick = routeRequests.some(item => item.startTimeMs < (row.clickStartedAt ?? Infinity));
      row.currentResourceTiming = await page.evaluate(() => performance.getEntriesByType('resource').filter(entry => /\/explore\?page=2/.test(entry.name)).map(entry => ({name: entry.name, startTime: entry.startTime, responseStart: entry.responseStart, responseEnd: entry.responseEnd, transferSize: entry.transferSize, encodedBodySize: entry.encodedBodySize}))).catch(() => []);
    }
    await saveShot(page, name);
    await finishContext(context, tracePath);
  }
  return rows;
}

report.scenarios.componentsCls = await measureClickScenario({id: 'components-cls', path: '/components', width: 1280, height: 800, count: 3, exactSelector: 'button[class*="button"]'});
report.scenarios.componentsDetailEventTiming = await measureClickScenario({id: 'components-detail-event', path: '/components/card', width: 390, height: 844, count: 3, exactSelector: 'button[role="tab"]'});
report.scenarios.explorePagination205ms = await measureClickScenario({id: 'explore-page2', path: '/explore', width: 1280, height: 800, count: 3, exactSelector: 'a[href="/explore?page=2"]', explore: true});

await browser.close();
report.completedAt = new Date().toISOString();
await writeFile(join(out, 'root-cause.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({output: join(out, 'root-cause.json'), measuredSourceSha: report.measuredSourceSha, chromium: report.chromium,
  explore: report.scenarios.exploreColdWarm.map(row => ({width: row.width, phases: row.phases.map(phase => ({phase: phase.phase, status: phase.document?.status, paintWaitMs: phase.paintWaitMs, images: phase.imagesAfterPaint?.map(img => img.naturalWidth), renderStatus: phase.renderRequests?.map(req => req.response?.status), counterDelta: phase.compileCounterDelta?.delta}))})),
  componentCls: report.scenarios.componentsCls.map(row => ({run: row.run, cls: row.afterInteractionMetrics?.clsWithoutRecentInput ?? row.loadMetrics?.clsWithoutRecentInput, shifts: row.afterInteractionMetrics?.layoutShifts?.length ?? row.loadMetrics?.layoutShifts?.length, target: row.target})),
  detailEvents: report.scenarios.componentsDetailEventTiming.map(row => ({run: row.run, target: row.target, maxEventMs: Math.max(0, ...(row.interactionEventTiming || []).map(event => event.duration)), events: row.interactionEventTiming?.length})),
  exploreClick: report.scenarios.explorePagination205ms.map(row => ({run: row.run, target: row.target, clickToTwoAnimationFramesMs: row.clickToTwoAnimationFramesMs, navigated: row.navigated}))}, null, 2));
