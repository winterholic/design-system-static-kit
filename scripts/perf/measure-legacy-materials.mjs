import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium, expect} from '@playwright/test';

const args = Object.fromEntries(process.argv.slice(2).reduce((all, value, index, values) => value.startsWith('--') ? [...all, [value.slice(2), values[index + 1]]] : all, []));
if (!args.url || !args.out) throw new Error('Usage: node scripts/perf/measure-legacy-materials.mjs --url URL --sha SHA --buildId ID --out FILE');
const viewports = [{name: '390x844', width: 390, height: 844}, {name: '1280x800', width: 1280, height: 800}];
const rows = [];
class Unsupported extends Error {}

async function elapsed(page, action, verify) {
  const started = await page.evaluate(() => performance.now());
  await action();
  await verify();
  return +(await page.evaluate(start => performance.now() - start, started)).toFixed(2);
}

async function unavailable(page, response, route) {
  const notice = page.getByTestId('platform-unavailable');
  if (await notice.count()) {
    const text = (await notice.innerText()).trim().replace(/\s+/g, ' ');
    throw new Unsupported(`runtime platformReady unavailable at ${route}; HTTP ${response?.status() ?? 'unknown'}; notice=${text}`);
  }
}

async function measure(browser, viewport, repetition, operation) {
  const context = await browser.newContext({viewport: {width: viewport.width, height: viewport.height}});
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.setDefaultNavigationTimeout(30000);
  const row = {operation, viewport: viewport.name, repetition, status: 'failed', durationMs: null, details: {}, error: null};
  try {
    if (operation === 'legacyPaletteListToDetail') {
      const response = await page.goto(`${args.url}/materials/palettes`);
      row.details.httpStatus = response?.status() ?? null;
      await page.getByRole('heading', {level: 1, name: '팔레트'}).waitFor({state: 'visible'});
      await unavailable(page, response, '/materials/palettes');
      const list = page.getByRole('list', {name: '팔레트 목록'});
      await list.waitFor({state: 'visible'});
      const cards = list.getByRole('link');
      const count = await cards.count();
      if (count < 2) throw new Unsupported(`palette list rendered only ${count} card(s); cannot choose a different palette`);
      const listRole = await list.getAttribute('aria-label');
      const source = await cards.nth(0).getAttribute('href');
      const target = await cards.nth(1).getAttribute('href');
      if (!source || !target || source === target) throw new Error(`invalid palette card hrefs: ${source}, ${target}`);
      const sourceLabel = (await cards.nth(0).innerText()).trim().split('\n')[0];
      const targetLabel = (await cards.nth(1).innerText()).trim().split('\n')[0];
      row.durationMs = await elapsed(page, () => cards.nth(1).click(), async () => {
        await page.waitForURL(url => url.pathname === target);
        await page.getByRole('heading', {level: 1, name: targetLabel}).waitFor({state: 'visible'});
        await page.locator('[data-testid="set-grid"]').waitFor({state: 'visible'});
      });
      const active = page.locator('nav[aria-label="재료 종류"] a[aria-current="page"]');
      const activeLinks = await active.evaluateAll(nodes => nodes.map(n => ({text: n.innerText.trim(), href: n.getAttribute('href'), current: n.getAttribute('aria-current')})));
      const resultGrid = page.locator('[data-testid="set-grid"]');
      row.details = {
        listRole, listCount: count, sourceCardHref: source, sourceLabel, targetCardHref: target, targetLabel,
        activeLinks, finalUrl: new URL(page.url()).pathname + new URL(page.url()).search,
        comparison: {setCount: await resultGrid.locator(':scope > li').count(), setLabels: await resultGrid.locator(':scope > li h3').allInnerTexts()},
      };
      assert.equal(row.details.finalUrl, target);
      assert.ok(activeLinks.some(link => link.href === '/materials/palettes' && link.current === 'page'));
      assert.ok(row.details.comparison.setCount > 0, 'palette comparison result cells rendered');
    } else if (operation === 'legacyTypographySampleAndSystemSelection') {
      const response = await page.goto(`${args.url}/materials/typography?with=doc-essay,work-console,mkt-launch`);
      row.details.httpStatus = response?.status() ?? null;
      await page.getByRole('heading', {level: 1, name: '역할로 나눈 글자 스타일'}).waitFor({state: 'visible'});
      await unavailable(page, response, '/materials/typography');
      const compare = page.getByTestId('type-compare');
      await compare.waitFor({state: 'visible'});
      const sampleGroup = compare.getByRole('group', {name: '샘플'});
      const sampleLink = sampleGroup.getByRole('link', {name: '대시보드 샘플', exact: true});
      if (!(await sampleLink.count())) throw new Unsupported('TypeCompare sample links not rendered in runtime UI');
      const sampleMs = await elapsed(page, () => sampleLink.click(), async () => {
        await page.waitForURL(url => url.searchParams.get('sample') === 'dash');
        await expect(sampleLink).toHaveAttribute('aria-current', 'true');
        await compare.getByTestId('type-grid').waitFor({state: 'visible'});
      });
      const systems = compare.locator('ul[aria-label="비교할 시스템"] a');
      const allSystemLinks = await systems.evaluateAll(nodes => nodes.map(n => ({text: n.innerText.trim(), href: n.getAttribute('href'), current: n.getAttribute('aria-current')})));
      const selectedIndex = allSystemLinks.findIndex(link => new URL(link.href, location.href).searchParams.get('with')?.split(',').includes('tech-erp'));
      if (selectedIndex < 0) throw new Unsupported('TypeCompare does not expose dashboard-compatible tech-erp selection');
      const unselected = allSystemLinks[selectedIndex];
      const targetSystemUrl = new URL(unselected.href, args.url);
      const targetSystems = targetSystemUrl.searchParams.get('with')?.split(',') ?? [];
      const systemLink = systems.nth(selectedIndex);
      const systemMs = await elapsed(page, () => systemLink.click(), async () => {
        await expect(systemLink).toHaveAttribute('aria-current', 'true');
        await page.waitForURL(url => url.searchParams.get('with') === targetSystems.join(',') && url.searchParams.get('sample') === 'dash');
      });
      const selectedResult = compare.getByTestId('type-grid').locator(`li[data-system="tech-erp"]`);
      await selectedResult.scrollIntoViewIfNeeded();
      const resultFrame = selectedResult.locator('iframe');
      await resultFrame.waitFor({state: 'attached'});
      const finalRows = await compare.getByTestId('type-grid').locator(':scope > li').evaluateAll(nodes => nodes.map(n => ({system: n.dataset.system, resultStatus: n.querySelector('[role="status"]')?.innerText.trim() ?? null, frame: [...n.querySelectorAll('iframe')].map(frame => ({src: frame.getAttribute('src'), title: frame.getAttribute('title')}))})));
      const currentSamples = await sampleGroup.locator('a[aria-current="true"]').evaluateAll(nodes => nodes.map(n => ({text: n.innerText.trim(), href: n.getAttribute('href')})));
      const activeSystems = await systems.evaluateAll(nodes => nodes.filter(n => n.getAttribute('aria-current') === 'true').map(n => ({text: n.innerText.trim(), href: n.getAttribute('href')})));
      row.durationMs = +(sampleMs + systemMs).toFixed(2);
      row.details = {
        transitions: [{kind: 'sample', label: '대시보드 샘플', durationMs: sampleMs}, {kind: 'system', label: unselected.text, durationMs: systemMs}],
        activeSampleLinks: currentSamples, activeSystemLinks: activeSystems,
        finalUrl: new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash,
        comparisonRows: finalRows, comparisonRowCount: finalRows.length,
      };
      assert.ok(currentSamples.some(link => link.href.includes('sample=dash')));
      assert.ok(activeSystems.some(link => link.href === unselected.href));
      assert.ok(finalRows.length > 0, 'type comparison rows rendered');
      assert.ok(finalRows.some(result => result.system === 'tech-erp' && result.resultStatus === null && result.frame.length > 0), 'dashboard-compatible system result rendered in an iframe');
    } else throw new Error(`unknown operation ${operation}`);
    row.status = 'success';
  } catch (error) {
    row.status = error instanceof Unsupported ? 'unsupported' : 'failed';
    row.error = `${error.name}: ${error.message}`;
    row.details.finalUrl ??= page.url();
    row.details.platformUnavailableVisible ??= (await page.getByTestId('platform-unavailable').count().catch(() => 0)) > 0;
    row.details.h1 ??= await page.getByRole('heading', {level: 1}).first().innerText().catch(() => null);
  } finally {
    await context.close();
  }
  return row;
}

const browser = await chromium.launch({headless: true});
try {
  for (const viewport of viewports) {
    for (const operation of ['legacyPaletteListToDetail', 'legacyTypographySampleAndSystemSelection']) {
      for (let repetition = 1; repetition <= 3; repetition++) {
        const row = await measure(browser, viewport, repetition, operation);
        rows.push(row);
        process.stdout.write(`${row.status.toUpperCase()} ${operation} ${viewport.name} #${repetition}${row.durationMs == null ? '' : ` ${row.durationMs}ms`}${row.error ? ` ${row.error}` : ''}\n`);
      }
    }
  }
} finally {
  await browser.close();
}
const payload = {
  schemaVersion: '1.0.0', measuredAt: new Date().toISOString(),
  identity: {environment: 'baseline-linux-prod', productSha: args.sha ?? 'unverified', buildId: args.buildId ?? 'unverified', node: process.version, playwright: JSON.parse(fs.readFileSync(new URL('../../apps/web/package.json', import.meta.url), 'utf8')).devDependencies['@playwright/test'], browser: `Playwright Chromium ${browser.version()}`, baseUrl: args.url},
  methodology: {viewports: viewports.map(({name}) => name), repetitions: 3, operations: ['legacyPaletteListToDetail', 'legacyTypographySampleAndSystemSelection']},
  rows,
};
fs.writeFileSync(args.out, JSON.stringify(payload, null, 2) + '\n');
