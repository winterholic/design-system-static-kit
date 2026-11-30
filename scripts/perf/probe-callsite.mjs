import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {chromium} from '@playwright/test';

const width = Number(process.env.PROBE_WIDTH);
const outputPath = resolve(process.env.PROBE_OUT || 'perf-artifacts/callsite.json');
assert([390, 1280].includes(width), `unsupported PROBE_WIDTH ${width}`);
const baseUrl = 'http://127.0.0.1:4310';
const route = '/explore/materials?purpose=work-dashboard&compare=layout';
const version = await (await fetch(`${baseUrl}/api/version`, {cache: 'no-store'})).json();
assert.equal(version.gitCommitSha, '76132af3941046cb20eb7d7b791dfe26927aa8ba');
const before = await (await fetch(`${baseUrl}/api/dev/perf-counters`, {cache: 'no-store'})).json();
assert.equal(before.enabled, true);
assert.equal(before.counters.total, 0, 'fresh process must start at zero');

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox']});
const context = await browser.newContext({viewport: {width, height: width === 390 ? 844 : 900}, isMobile: width === 390});
const page = await context.newPage();
const previewRequests = [];
page.on('request', request => {
  const url = new URL(request.url());
  if (url.pathname.startsWith('/previews/')) previewRequests.push({url: url.href, method: request.method()});
});
page.on('response', response => {
  const url = new URL(response.url());
  if (!url.pathname.startsWith('/previews/')) return;
  const item = previewRequests.find(row => row.url === response.url());
  if (item) item.response = {status: response.status(), headers: response.headers()};
});
const started = Date.now();
const response = await page.goto(`${baseUrl}${route}`, {waitUntil: 'domcontentloaded', timeout: 60000});
await page.waitForFunction(() => {
  const images = [...document.querySelectorAll('[data-testid="compare-result"] img')];
  return images.length === 2 && images.every(img => img.complete && img.naturalWidth > 0);
}, {timeout: 30000});
await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
await page.waitForLoadState('networkidle', {timeout: 3000}).catch(() => {});
const elapsedMs = Date.now() - started;
const results = await page.locator('[data-testid="compare-result"]').evaluateAll(nodes => nodes.map(node => ({
  side: node.getAttribute('data-side'), value: node.getAttribute('data-value'), request: node.getAttribute('data-request'),
  image: (() => { const img = node.querySelector('img'); return img ? {src: img.currentSrc, width: img.naturalWidth, complete: img.complete} : null; })(),
})));
const after = await (await fetch(`${baseUrl}/api/dev/perf-counters`, {cache: 'no-store'})).json();
const result = {width, route, measuredProductSha: version.gitCommitSha, buildId: version.buildId, node: process.version,
  browser: browser.version(), processCountersBefore: before.counters, documentStatus: response?.status() ?? null,
  elapsedMs, compareResults: results, previewRequests, processCountersAfter: after.counters,
  counterDelta: {assembleDesign: after.counters.assembleDesign - before.counters.assembleDesign,
    compileBlueprint: after.counters.compileBlueprint - before.counters.compileBlueprint,
    assembleComponents: after.counters.assembleComponents - before.counters.assembleComponents,
    total: after.counters.total - before.counters.total}};
await context.close();
await browser.close();
await mkdir(dirname(outputPath), {recursive: true});
await writeFile(outputPath, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
