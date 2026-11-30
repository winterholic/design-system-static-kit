import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {chromium} from '@playwright/test';

const width = Number(process.env.PROBE_WIDTH);
const outputPath = resolve(process.env.PROBE_OUT || 'perf-artifacts/callsite.json');
assert([390, 1280].includes(width), `unsupported PROBE_WIDTH ${width}`);
const baseUrl = 'http://127.0.0.1:4310';
const route = '/explore/materials?purpose=work-dashboard&compare=layout';
const version = await (await fetch(`${baseUrl}/api/version`, {cache: 'no-store'})).json();
assert.equal(version.gitCommitSha, process.env.EXPECTED_PRODUCT_SHA);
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
await page.waitForLoadState('networkidle', {timeout: 30000});
const elapsedMs = Date.now() - started;
const refusalValues = ['documentation-layout', 'editorial-layout', 'commerce-grid', 'product-detail-layout'];
const visibleRefusals = await page.getByRole('combobox', {name: '왼쪽 재료'}).locator('option').evaluateAll(nodes =>
  nodes.filter(node => ['documentation-layout', 'editorial-layout', 'commerce-grid', 'product-detail-layout'].includes(node.value))
    .map(node => ({id: node.value, disabled: node.disabled, reason: node.title})),
);
assert.deepEqual(visibleRefusals.map(item => item.id).sort(), [...refusalValues].sort());
assert.ok(visibleRefusals.every(item => item.disabled && item.reason.length > 5), 'all four Core refusals remain disabled with a user reason');
const generated = JSON.parse(await readFile(resolve('site/previews/previews-data.json'), 'utf8'));
const expectedRefusals = generated.skipped.filter(item => item.kind === 'explore-layout-refusal')
  .map(({id, reason}) => ({id, reason})).sort((a, b) => a.id.localeCompare(b.id));
assert.deepEqual(visibleRefusals.map(({id, reason}) => ({id, reason})).sort((a, b) => a.id.localeCompare(b.id)), expectedRefusals);
const results = await page.locator('[data-testid="compare-result"]').evaluateAll(nodes => nodes.map(node => ({
  side: node.getAttribute('data-side'), value: node.getAttribute('data-value'), request: node.getAttribute('data-request'),
  image: (() => { const img = node.querySelector('img'); return img ? {src: img.currentSrc, width: img.naturalWidth, complete: img.complete} : null; })(),
})));
assert.deepEqual(results.map(result => [result.value, result.image?.src]), [
  ['dashboard-grid', `${baseUrl}/previews/965fc10a1627b5056586df526e24776a.svg`],
  ['settings-layout', `${baseUrl}/previews/683e3c68e536127f7c51d45bac364e65.svg`],
]);
assert.ok(previewRequests.length === 2 && previewRequests.every(item =>
  item.response?.status === 200 && item.response.headers['cache-control']?.includes('immutable')),
  'the two existing default SVGs remain 200 and immutable',
);
const after = await (await fetch(`${baseUrl}/api/dev/perf-counters`, {cache: 'no-store'})).json();
assert.equal(after.counters.total, 0, 'pre-generated success and refusal verdicts do not call Core');
const customResponse = await page.goto(`${baseUrl}${route}&c_title=${encodeURIComponent('내가 고친 대시보드')}`, {waitUntil: 'domcontentloaded', timeout: 60000});
const customRefusals = await page.getByRole('combobox', {name: '왼쪽 재료'}).locator('option').evaluateAll(nodes =>
  nodes.filter(node => ['documentation-layout', 'editorial-layout', 'commerce-grid', 'product-detail-layout'].includes(node.value))
    .map(node => ({id: node.value, disabled: node.disabled, reason: node.title})),
);
assert.equal(customResponse?.status(), 200);
assert.deepEqual(customRefusals.map(({id, reason}) => ({id, reason})).sort((a, b) => a.id.localeCompare(b.id)), expectedRefusals,
  'a user-edited request still uses live Core validation and shows the same refusal reasons');
const afterCustom = await (await fetch(`${baseUrl}/api/dev/perf-counters`, {cache: 'no-store'})).json();
const customDelta = afterCustom.counters.total - after.counters.total;
assert.ok(customDelta >= 4, `edited content must miss the pregenerated keys and reach Core, got ${customDelta}`);

const otherPurposeResponse = await page.goto(`${baseUrl}/explore/materials?purpose=saas-landing&compare=layout`, {waitUntil: 'domcontentloaded', timeout: 60000});
const unavailableCount = await page.getByTestId('compare-unavailable').count();
const afterOtherPurpose = await (await fetch(`${baseUrl}/api/dev/perf-counters`, {cache: 'no-store'})).json();
const otherPurposeDelta = afterOtherPurpose.counters.total - afterCustom.counters.total;
assert.equal(otherPurposeResponse?.status(), 200);
assert.equal(unavailableCount, 2);
assert.ok(otherPurposeDelta > 0, 'a different purpose must continue through live Core validation');
const result = {width, route, measuredProductSha: version.gitCommitSha, buildId: version.buildId, node: process.version,
  browser: browser.version(), processCountersBefore: before.counters, documentStatus: response?.status() ?? null,
  elapsedMs, compareResults: results, visibleRefusals, previewRequests, processCountersAfter: after.counters,
  fallback: {customResponseStatus: customResponse?.status() ?? null, customCoreCallDelta: customDelta,
    otherPurposeResponseStatus: otherPurposeResponse?.status() ?? null, otherPurposeUnavailableCount: unavailableCount,
    otherPurposeCoreCallDelta: otherPurposeDelta},
  counterDelta: {assembleDesign: after.counters.assembleDesign - before.counters.assembleDesign,
    compileBlueprint: after.counters.compileBlueprint - before.counters.compileBlueprint,
    assembleComponents: after.counters.assembleComponents - before.counters.assembleComponents,
    total: after.counters.total - before.counters.total}};
await context.close();
await browser.close();
await mkdir(dirname(outputPath), {recursive: true});
await writeFile(outputPath, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
