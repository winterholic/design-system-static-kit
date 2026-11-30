import assert from 'node:assert/strict';
import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {chromium,expect} from '@playwright/test';

const args = Object.fromEntries(process.argv.slice(2).reduce((all, value, index, values) => value.startsWith('--') ? [...all, [value.slice(2), values[index + 1]]] : all, []));
const baseUrl = args.url;
if (!baseUrl || !args.out) throw new Error('Usage: node scripts/perf/measure-interaction-followup.mjs --url URL --env NAME --sha SHA --buildId ID --out FILE');
const viewports = [{name:'390x844',width:390,height:844},{name:'1280x800',width:1280,height:800}];
const repetitions = 3;
const operations = ['samePageRevisit','fastTabSwitching','search','componentDetailNavigation','paletteChanges','typographyComparison'];
const rows = [];
class Unsupported extends Error {}
const elapsed = async (page, action, verify) => {
  const start = await page.evaluate(() => performance.now());
  await action();
  await verify();
  return +(await page.evaluate(start => performance.now() - start, start)).toFixed(2);
};
const has = async locator => (await locator.count()) > 0;
async function measure(browser, viewport, repetition, operation) {
  const context = await browser.newContext({viewport:{width:viewport.width,height:viewport.height}});
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.setDefaultNavigationTimeout(30000);
  const row = {operation,viewport:viewport.name,repetition,status:'failed',durationMs:null,details:{},error:null};
  try {
    if (operation === 'samePageRevisit') {
      const firstStart = performance.now();
      const firstResponse = await page.goto(`${baseUrl}/components`);
      const heading = page.getByRole('heading',{level:1});
      if (firstResponse?.status() === 404 || !(await has(heading))) throw new Unsupported(`/components has no page heading (HTTP ${firstResponse?.status() ?? 'unknown'})`);
      await heading.waitFor({state:'visible'});
      row.details.firstVisit = {status:firstResponse?.status(),durationMs:+(performance.now()-firstStart).toFixed(2),finalUrl:new URL(page.url()).pathname,heading:(await heading.innerText()).trim()};
      await page.goto(`${baseUrl}/materials`);
      const returnLink = page.locator('nav[aria-label="주요 메뉴"] a[href="/components"]');
      if (!(await has(returnLink))) throw new Unsupported('no visible UI link returns to /components from /materials');
      if (!(await returnLink.isVisible())) {
        const menu = page.getByRole('button',{name:/메뉴/});
        if (!(await has(menu)) || !(await menu.isVisible())) throw new Unsupported('Components navigation is hidden and no visible menu toggle exists');
        await menu.click();
        await expect(returnLink).toBeVisible();
      }
      row.durationMs = await elapsed(page, () => returnLink.click(), async () => {
        await page.waitForURL(url => url.pathname === '/components');
        await heading.waitFor({state:'visible'});
      });
      row.details.pairedFirstAndRevisitInSameContext = true;
      row.details.finalUrl = new URL(page.url()).pathname;
      assert.equal(row.details.finalUrl, '/components');
    } else if (operation === 'fastTabSwitching') {
      const response = await page.goto(`${baseUrl}/components/button-control`);
      if (response?.status() === 404) throw new Unsupported('baseline does not serve component detail route');
      const tabs = ['Tokens','Composition','Tokens','Composition','Tokens','Composition'];
      row.details.transitions = [];
      for (const name of tabs) {
        const tab = page.getByRole('tab',{name,exact:true});
        if (!(await has(tab))) throw new Unsupported(`tab ${name} not present on button-control`);
        const durationMs = await elapsed(page, () => tab.click(), async () => {
          await tab.waitFor({state:'visible'});
          await expect(tab).toHaveAttribute('aria-selected','true');
          await page.getByRole('tabpanel').waitFor({state:'visible'});
        });
        row.details.transitions.push({tab:name,durationMs,selected:true});
      }
      row.durationMs = +row.details.transitions.reduce((sum,item)=>sum+item.durationMs,0).toFixed(2);
      row.details.finalUrl = new URL(page.url()).pathname + new URL(page.url()).search;
      assert.match(row.details.finalUrl,/tab=composition/);
    } else if (operation === 'search') {
      await page.goto(`${baseUrl}/components`);
      const search = page.getByRole('searchbox',{name:'검색'});
      const button = page.getByRole('button',{name:'검색',exact:true});
      if (!(await has(search)) || !(await has(button))) throw new Unsupported('components search UI not present');
      await search.fill('hero');
      row.durationMs = await elapsed(page, () => button.click(), async () => {
        await page.waitForURL(url => url.pathname === '/components' && url.searchParams.get('q') === 'hero');
        await page.locator('a[href="/components/hero"]').waitFor({state:'visible'});
      });
      row.details.finalUrl = new URL(page.url()).pathname + new URL(page.url()).search;
      row.details.resultHref = await page.locator('a[href="/components/hero"]').getAttribute('href');
      assert.equal(row.details.resultHref,'/components/hero');
    } else if (operation === 'componentDetailNavigation') {
      row.details.hops = [];
      await page.goto(`${baseUrl}/components`);
      const search = page.getByRole('searchbox',{name:'검색'});
      const searchable = await has(search);
      for (const [index,id] of ['hero','select-control','data-table'].entries()) {
        if(searchable) {
          await search.fill(id);
          await page.getByRole('button',{name:'검색',exact:true}).click();
          await page.waitForURL(url=>url.pathname==='/components'&&url.searchParams.get('q')===id);
        }
        const link = page.locator(`a[href="/components/${id}"]`).first();
        try { await link.waitFor({state:'visible'}); }
        catch { throw new Unsupported(`/components catalog does not expose /components/${id}`); }
        const durationMs = await elapsed(page, () => link.click(), async () => {
          await page.waitForURL(url => url.pathname === `/components/${id}`);
          await page.getByRole('heading').first().waitFor({state:'visible'});
        });
        row.details.hops.push({id,durationMs,finalUrl:new URL(page.url()).pathname});
        if(index<2) {
          const catalogCrumb=page.locator('a[href="/components"]').last();
          if(!(await has(catalogCrumb))) throw new Unsupported(`detail /components/${id} has no catalog return link`);
          await catalogCrumb.click();
          await page.waitForURL(url=>url.pathname==='/components');
        }
      }
      row.durationMs = +row.details.hops.reduce((sum,item)=>sum+item.durationMs,0).toFixed(2);
      assert.equal(row.details.hops.length,3);
      assert.equal(row.details.hops.at(-1).finalUrl,'/components/data-table');
    } else if (operation === 'paletteChanges') {
      await page.goto(`${baseUrl}/materials/palettes?tab=library`);
      const cards = page.getByTestId('palette-list').locator(':scope > li > a[data-palette]');
      if (!(await has(cards))) throw new Unsupported('palette library cards not present');
      const ids = (await cards.evaluateAll(nodes => nodes.map(node=>node.getAttribute('data-palette')).filter(Boolean))).slice(0,6);
      if (ids.length < 3) throw new Unsupported(`palette library only exposes ${ids.length} selectable palettes`);
      row.details.transitions = [];
      for (const id of ids) {
        await page.goto(`${baseUrl}/materials/palettes?tab=library`);
        const card = page.locator(`[data-testid="palette-list"] a[data-palette="${id}"]`).first();
        const durationMs = await elapsed(page, () => card.click(), async () => {
          await page.waitForURL(url => url.searchParams.get('palette') === id);
          const selectedLabel = page.getByText('선택 팔레트',{exact:true}).locator('xpath=..').locator('strong');
          await selectedLabel.waitFor({state:'visible'});
        });
        const selected = new URL(page.url()).searchParams.get('palette');
        assert.equal(selected,id);
        const selectedLabel = await page.getByText('선택 팔레트',{exact:true}).locator('xpath=..').locator('strong').innerText();
        assert.ok(selectedLabel.trim().length>0,'selected palette label is visible');
        row.details.transitions.push({palette:id,durationMs,selected:true,selectedPaletteLabel:selectedLabel.trim()});
      }
      row.durationMs = +row.details.transitions.reduce((sum,item)=>sum+item.durationMs,0).toFixed(2);
      row.details.finalUrl = new URL(page.url()).pathname + new URL(page.url()).search;
    } else if (operation === 'typographyComparison') {
      const ids = ['work-insight','doc-essay','tech-erp','mkt-launch'];
      await page.goto(`${baseUrl}/materials/typography?scenario=saas&with=${ids.join(',')}`);
      const grid = page.locator('[data-testid="type-grid"] li[data-system]');
      if (!(await has(grid))) throw new Unsupported('typography comparison grid not present for requested systems');
      const count = await grid.count();
      if (count !== 4) throw new Unsupported(`requested comparison systems unavailable: rendered ${count}/4`);
      const group = page.getByRole('group',{name:'비교할 콘텐츠'});
      const scenarioLink = group.getByRole('link').nth(1);
      if (!(await has(scenarioLink))) throw new Unsupported('typography comparison content controls not present');
      const targetLabel = await scenarioLink.innerText();
      row.durationMs = await elapsed(page, () => scenarioLink.click(), async () => {
        await page.waitForURL(url => url.searchParams.has('scenario') && url.searchParams.get('scenario') !== 'saas');
        await page.locator('[data-testid="type-grid"] li[data-system]').nth(3).waitFor({state:'visible'});
      });
      const finalRows = await grid.evaluateAll(nodes => nodes.map(node=>({id:node.dataset.system,request:node.dataset.request ?? null})));
      assert.equal(finalRows.length,4);
      assert.ok(new URL(page.url()).searchParams.get('scenario'));
      row.details.selectedContentLabel = targetLabel;
      row.details.finalUrl = new URL(page.url()).pathname + new URL(page.url()).search;
      row.details.comparisonSystems = finalRows.map(item=>item.id);
      row.details.resultRows = finalRows.length;
    }
    row.status = 'success';
  } catch (error) {
    row.status = error instanceof Unsupported ? 'unsupported' : 'failed';
    row.error = `${error.name}: ${error.message}`;
  } finally {
    await context.close();
  }
  return row;
}
async function assertSelected(locator) {
  assert.equal(await locator.getAttribute('aria-selected'),'true');
}

const browser = await chromium.launch({headless:true});
let versionEndpoint = null;
try {
  const response = await fetch(`${baseUrl}/api/version`);
  versionEndpoint = {status:response.status,body:response.ok ? await response.json() : null};
} catch (error) { versionEndpoint = {status:null,error:`${error.name}: ${error.message}`}; }
for (const viewport of viewports) {
  for (const operation of operations) {
    for (let repetition=1; repetition<=repetitions; repetition++) {
      const row = await measure(browser,viewport,repetition,operation);
      rows.push(row);
      process.stdout.write(`${row.status.toUpperCase()} ${operation} ${viewport.name} #${repetition}${row.durationMs == null ? '' : ` ${row.durationMs}ms`}${row.error ? ` ${row.error}` : ''}\n`);
    }
  }
}
await browser.close();
const payload = {
  schemaVersion:'1.0.0',measuredAt:new Date().toISOString(),
  identity:{environment:args.env ?? 'unspecified',productSha:args.sha ?? 'unverified',buildId:args.buildId ?? 'unverified',node:process.version,playwright:JSON.parse(fs.readFileSync(new URL('../../apps/web/package.json',import.meta.url),'utf8')).devDependencies['@playwright/test'],browser:`Playwright Chromium ${browser.version()}`,baseUrl,versionEndpoint},
  methodology:{viewports:viewports.map(({name})=>name),repetitions,operations,pairedRevisit:true},rows,
};
fs.writeFileSync(args.out,JSON.stringify(payload,null,2)+'\n');
