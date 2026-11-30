import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const raw = join(root, 'tra03-raw');
const sources = [
  {name: 'main', sha: '1d33202445e1d5ed3247b9b2da67be3f67334367'},
  {name: 'candidate', sha: '013f2fb0c17513b0f4f03af87d008a2bc28dd013'},
];
const port = 4310;
const baseUrl = `http://127.0.0.1:${port}`;
const require = createRequire(join(root, 'package.json'));
const {chromium} = require('@playwright/test');

await mkdir(join(raw, 'logs'), {recursive: true});
await mkdir(join(raw, 'sources'), {recursive: true});
await writeFile(join(raw, 'environment.json'), JSON.stringify({
  runner: process.env.RUNNER_NAME ?? null,
  runnerOs: process.env.RUNNER_OS ?? process.platform,
  runnerArch: process.arch,
  node: process.version,
  chromium: chromium.executablePath(),
  browserCache: process.env.PLAYWRIGHT_BROWSERS_PATH ?? '~/.cache/ms-playwright',
  cachePolicy: 'fresh BrowserContext per first-entry sample; CDP Network.setCacheDisabled(true); Next production server kept warm during repetitions',
  viewportRuns: [{width: 390, height: 844}, {width: 1280, height: 900}],
  unsupportedMetrics: {cls: 'not measured; outside TRA-03 transfer scope', lcp: 'not measured; outside TRA-03 transfer scope', inp: 'not measured; outside TRA-03 transfer scope', w5: 'not measured; owned by separate W5 work', studio: 'not repeated; prior Studio run reused'},
  sourceShas: sources,
  ciSha: process.env.GITHUB_SHA ?? null,
  ciRunId: process.env.GITHUB_RUN_ID ?? null,
  host: 'GitHub-hosted ubuntu-latest; isolated local Next.js production server; no Vercel URL or deploy',
}, null, 2));

function classifyRequest(request, rootPath) {
  const url = new URL(request.url);
  const type = (request.contentType ?? '').toLowerCase();
  if (request.resourceType === 'document' && url.pathname === rootPath) return 'rootHtml';
  if (type.includes('text/x-component') || url.searchParams.has('_rsc')) return 'rsc';
  if (request.resourceType === 'document') return 'childDocuments';
  if (request.resourceType === 'script' || type.includes('javascript')) return 'js';
  if (request.resourceType === 'stylesheet' || type.includes('text/css')) return 'css';
  if (url.pathname.includes('/catalog-chunks/')) return 'listChunks';
  if (type.includes('image/svg+xml') || url.pathname.toLowerCase().endsWith('.svg')) return 'svg';
  return 'other';
}

function transferSummary(requests, requestErrors, rootPath) {
  const categories = ['rootHtml', 'childDocuments', 'rsc', 'js', 'css', 'listChunks', 'svg', 'other'];
  const buckets = Object.fromEntries(categories.map(category => [category, {requests: 0, sizedRequests: 0, responseHeadersBytes: 0, responseBodyBytes: 0, transferBytes: 0}]));
  for (const request of requests) {
    const category = classifyRequest(request, rootPath);
    request.category = category;
    const bucket = buckets[category];
    bucket.requests++;
    if (Number.isFinite(request.transferBytes)) {
      bucket.sizedRequests++;
      bucket.responseHeadersBytes += request.responseHeadersBytes ?? 0;
      bucket.responseBodyBytes += request.responseBodyBytes ?? 0;
      bucket.transferBytes += request.transferBytes;
    }
  }
  const all = Object.values(buckets).reduce((sum, bucket) => ({
    requests: sum.requests + bucket.requests,
    sizedRequests: sum.sizedRequests + bucket.sizedRequests,
    responseHeadersBytes: sum.responseHeadersBytes + bucket.responseHeadersBytes,
    responseBodyBytes: sum.responseBodyBytes + bucket.responseBodyBytes,
    transferBytes: sum.transferBytes + bucket.transferBytes,
  }), {requests: 0, sizedRequests: 0, responseHeadersBytes: 0, responseBodyBytes: 0, transferBytes: 0});
  const cancelled = requestErrors.filter(error => /ERR_ABORTED|CANCELLED|CANCELED|ABORT/i.test(error));
  const failed = requestErrors.filter(error => !/ERR_ABORTED|CANCELLED|CANCELED|ABORT/i.test(error));
  return {categories: buckets, all, requestErrors, cancelledRequests: cancelled, otherFailedRequests: failed};
}

function run(command, args, {cwd = root, env = process.env, logPath} = {}) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, {cwd, env, stdio: ['ignore', 'pipe', 'pipe']});
    const chunks = [];
    child.stdout.on('data', chunk => chunks.push(chunk));
    child.stderr.on('data', chunk => chunks.push(chunk));
    child.on('error', error => chunks.push(Buffer.from(`\nSPAWN_ERROR: ${error.stack}\n`)));
    child.on('close', async code => {
      const output = Buffer.concat(chunks).toString('utf8');
      if (logPath) await writeFile(logPath, output);
      resolvePromise({code: code ?? 1, output});
    });
  });
}

async function waitServer(child, logPath) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`next start exited ${child.exitCode}; see ${logPath}`);
    try {
      const response = await fetch(`${baseUrl}/components`, {cache: 'no-store'});
      if (response.ok) return;
    } catch {}
    await new Promise(resolvePromise => setTimeout(resolvePromise, 500));
  }
  throw new Error(`server readiness timeout; see ${logPath}`);
}

async function withServer(source, callback) {
  const logPath = join(raw, 'logs', `${source.name}-server.log`);
  const chunks = [];
  const child = spawn('npm', ['--workspace', 'apps/web', 'run', 'start', '--', '--hostname', '127.0.0.1', '--port', String(port)], {
    cwd: source.path,
    env: {
      ...process.env,
      STATIC_KIT_BUILD_GIT_SHA: source.sha,
      STATIC_KIT_BUILD_ID: `tra03-${source.name}-${source.sha.slice(0, 12)}`,
      VERCEL_GIT_COMMIT_SHA: source.sha,
      NEXT_PUBLIC_GIT_SHA: source.sha,
      GIT_COMMIT_SHA: source.sha,
      GITHUB_SHA: source.sha,
      BUILD_ID: `tra03-${source.name}-${source.sha.slice(0, 12)}`,
      DSK_PERF_METRICS: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  let closed = false;
  child.once('close', () => { closed = true; });
  child.stdout.on('data', chunk => chunks.push(chunk));
  child.stderr.on('data', chunk => chunks.push(chunk));
  try {
    await waitServer(child, logPath);
    return await callback();
  } finally {
    const waitForClose = milliseconds => closed ? Promise.resolve() : Promise.race([
      new Promise(resolvePromise => child.once('close', resolvePromise)),
      new Promise(resolvePromise => setTimeout(resolvePromise, milliseconds)),
    ]);
    const signalGroup = signal => {
      try { process.kill(-child.pid, signal); }
      catch { if (child.exitCode === null) child.kill(signal); }
    };
    signalGroup('SIGTERM');
    await waitForClose(10000);
    if (!closed) {
      signalGroup('SIGKILL');
      await waitForClose(5000);
    }
    await writeFile(logPath, Buffer.concat(chunks));
  }
}

async function captureEntry(page, label, path) {
  const requests = [];
  const errors = [];
  const responseTasks = [];
  const onResponse = async response => {
    const request = response.request();
    let sizes = null;
    try { sizes = await request.sizes(); } catch (error) { errors.push(`sizes ${request.url()}: ${error.message}`); }
    requests.push({
      url: response.url(), method: request.method(), resourceType: request.resourceType(),
      status: response.status(), contentType: response.headers()['content-type'] ?? null,
      contentEncoding: response.headers()['content-encoding'] ?? 'identity-or-omitted',
      responseHeadersBytes: sizes?.responseHeadersSize ?? null,
      responseBodyBytes: sizes?.responseBodySize ?? null,
      transferBytes: sizes ? sizes.responseHeadersSize + sizes.responseBodySize : null,
      fromServiceWorker: response.fromServiceWorker(),
    });
  };
  const onRequestFailed = request => errors.push(`request failed ${request.url()}: ${request.failure()?.errorText ?? 'unknown'}`);
  const trackResponse = response => {
    const task = onResponse(response);
    responseTasks.push(task);
  };
  page.on('response', trackResponse);
  page.on('requestfailed', onRequestFailed);
  const resetCounters = await fetch(`${baseUrl}/api/dev/perf-counters`, {method: 'POST', cache: 'no-store'}).then(async response => ({status: response.status, body: await response.json()})).catch(error => ({error: error.message}));
  await page.goto(`${baseUrl}${path}`, {waitUntil: 'domcontentloaded', timeout: 45000});
  await page.waitForSelector('[data-testid="components-list"]', {timeout: 30000}).catch(() => {});
  await page.waitForTimeout(1000);
  await Promise.allSettled(responseTasks);
  await Promise.allSettled([]);
  const pageInfo = await page.evaluate(() => ({
    title: document.title,
    cards: document.querySelectorAll('[data-testid="components-list"] li').length || document.querySelectorAll('ul[class*="grid"] > li').length,
    countText: document.querySelector('[data-testid="components-count"]')?.textContent?.trim() ?? null,
    cardLabels: [...(document.querySelectorAll('[data-testid="components-list"] h3').length
      ? document.querySelectorAll('[data-testid="components-list"] h3')
      : document.querySelectorAll('ul[class*="grid"] > li h3'))].map(node => node.textContent?.trim()).filter(Boolean),
    tabNames: [...document.querySelectorAll('[role="tab"]')].map(node => ({label: node.textContent?.trim(), selected: node.getAttribute('aria-selected')})),
    pager: document.querySelector('nav[aria-label="쪽 이동"]')?.innerText ?? null,
    errors: [...document.querySelectorAll('[role="alert"]')].map(node => node.textContent?.trim()),
  }));
  const api = await fetch(`${baseUrl}/api/version`, {cache: 'no-store'}).then(async response => ({status: response.status, body: await response.json()})).catch(error => ({error: error.message}));
  const coreCounters = await fetch(`${baseUrl}/api/dev/perf-counters`, {cache: 'no-store'}).then(async response => ({status: response.status, body: await response.json()})).catch(error => ({error: error.message}));
  const entries = await page.evaluate(() => performance.getEntriesByType('resource').map(entry => ({name: entry.name, transferSize: entry.transferSize, encodedBodySize: entry.encodedBodySize, decodedBodySize: entry.decodedBodySize})).filter(entry => entry.name.startsWith(location.origin)));
  page.off('response', trackResponse);
  page.off('requestfailed', onRequestFailed);
  return {label, path, pageInfo, api, resetCounters, coreCounters, requests, requestErrors: errors, transfers: transferSummary(requests, errors, new URL(path, baseUrl).pathname), performanceEntries: entries};
}

async function newPage(browser, width, height) {
  const context = await browser.newContext({viewport: {width, height}, deviceScaleFactor: 1, isMobile: width < 500, reducedMotion: 'reduce'});
  const page = await context.newPage();
  const trace = {requests: [], errors: [], cursor: 0, pending: new Set()};
  page.on('response', response => {
    const task = (async () => {
    const request = response.request();
    let sizes = null;
    try { sizes = await request.sizes(); } catch (error) { trace.errors.push(`sizes ${request.url()}: ${error.message}`); }
    trace.requests.push({url: response.url(), method: request.method(), resourceType: request.resourceType(), status: response.status(), contentType: response.headers()['content-type'] ?? null,
      responseHeadersBytes: sizes?.responseHeadersSize ?? null, responseBodyBytes: sizes?.responseBodySize ?? null,
      transferBytes: sizes ? sizes.responseHeadersSize + sizes.responseBodySize : null, fromServiceWorker: response.fromServiceWorker()});
    })();
    trace.pending.add(task);
    task.finally(() => trace.pending.delete(task));
  });
  page.on('requestfailed', request => trace.errors.push(`request failed ${request.url()}: ${request.failure()?.errorText ?? 'unknown'}`));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', {cacheDisabled: true});
  return {context, page, cdp, trace};
}

async function measureViewport(browser, source, width, height) {
  const entries = [];
  for (let rep = 1; rep <= 3; rep++) {
    const {context, page} = await newPage(browser, width, height);
    try { entries.push(await captureEntry(page, `initial-${rep}`, '/components')); }
    catch (error) { entries.push({label: `initial-${rep}`, error: error.stack}); }
    await context.close();
  }
  const result = {viewport: {width, height}, initial: entries, interactions: [], note: 'Only first entry measured; page, tab, and search interactions intentionally omitted.'};
  await writeFile(join(raw, 'sources', `${source.name}-${width}x${height}.json`), JSON.stringify(result, null, 2));
  return result;
}

async function captureSnapshot(page, label, detail = null, trace) {
  await page.waitForTimeout(1000);
  await Promise.allSettled([...trace.pending]);
  const pageInfo = await page.evaluate(() => ({
    url: location.pathname + location.search,
    cards: document.querySelectorAll('[data-testid="components-list"] li').length || document.querySelectorAll('ul[class*="grid"] > li').length,
    countText: document.querySelector('[data-testid="components-count"]')?.textContent?.trim() ?? null,
    cardLabels: [...(document.querySelectorAll('[data-testid="components-list"] h3').length
      ? document.querySelectorAll('[data-testid="components-list"] h3')
      : document.querySelectorAll('ul[class*="grid"] > li h3'))].map(node => node.textContent?.trim()).filter(Boolean),
    selectedTab: document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim() ?? null,
    pager: document.querySelector('nav[aria-label="쪽 이동"]')?.innerText ?? null,
    alerts: [...document.querySelectorAll('[role="alert"]')].map(node => node.textContent?.trim()),
  }));
  const resources = await page.evaluate(() => performance.getEntriesByType('resource').map(entry => ({name: entry.name, transferSize: entry.transferSize, encodedBodySize: entry.encodedBodySize, decodedBodySize: entry.decodedBodySize})).filter(entry => entry.name.startsWith(location.origin)));
  const counters = await fetch(`${baseUrl}/api/dev/perf-counters`, {cache: 'no-store'}).then(async response => ({status: response.status, body: await response.json()})).catch(error => ({error: error.message}));
  const requests = trace.requests.slice(trace.cursor);
  const errors = trace.errors.slice();
  trace.cursor = trace.requests.length;
  trace.errors.length = 0;
  return {label, detail, pageInfo, requests, requestErrors: errors, resources, coreCounters: counters};
}

const overall = {startedAt: new Date().toISOString(), sources: []};
async function saveProgress() {
  await writeFile(join(raw, 'progress.json'), JSON.stringify({...overall, updatedAt: new Date().toISOString()}, null, 2));
}
let browser;
try {
  browser = await chromium.launch({headless: true, executablePath: chromium.executablePath(), args: ['--no-sandbox']});
  overall.chromiumVersion = browser.version();
} catch (error) {
  overall.browserSetupError = error.stack;
  await saveProgress();
  await writeFile(join(raw, 'summary.json'), JSON.stringify(overall, null, 2));
  process.exitCode = 1;
}

if (browser) {
  await saveProgress();
  for (const source of sources) {
    const sourceResult = {name: source.name, sha: source.sha, stages: [], viewports: []};
    overall.sources.push(sourceResult);
    await saveProgress();
    source.path = join(root, '..', 'tra03-worktrees', source.name);
    await mkdir(dirname(source.path), {recursive: true});
    const checkout = await run('git', ['worktree', 'add', '--detach', source.path, source.sha], {logPath: join(raw, 'logs', `${source.name}-checkout.log`)});
    sourceResult.stages.push({stage: 'checkout', exitCode: checkout.code});
    await saveProgress();
    if (checkout.code !== 0) continue;
    const install = await run('npm', ['ci'], {cwd: source.path, logPath: join(raw, 'logs', `${source.name}-npm-ci.log`)});
    sourceResult.stages.push({stage: 'npm-ci', exitCode: install.code});
    await saveProgress();
    if (install.code !== 0) {
      await run('git', ['worktree', 'remove', '--force', source.path], {logPath: join(raw, 'logs', `${source.name}-cleanup.log`)});
      continue;
    }
    const build = await run('npm', ['--workspace', 'apps/web', 'run', 'build'], {
      cwd: source.path,
      env: {
        ...process.env,
        STATIC_KIT_BUILD_GIT_SHA: source.sha,
        STATIC_KIT_BUILD_ID: `tra03-${source.name}-${source.sha.slice(0, 12)}`,
        VERCEL_GIT_COMMIT_SHA: source.sha,
        NEXT_PUBLIC_GIT_SHA: source.sha,
        GIT_COMMIT_SHA: source.sha,
        GITHUB_SHA: source.sha,
        BUILD_ID: `tra03-${source.name}-${source.sha.slice(0, 12)}`,
      },
      logPath: join(raw, 'logs', `${source.name}-build.log`),
    });
    sourceResult.stages.push({stage: 'web-build', exitCode: build.code});
    await saveProgress();
    if (build.code !== 0) {
      await run('git', ['worktree', 'remove', '--force', source.path], {logPath: join(raw, 'logs', `${source.name}-cleanup.log`)});
      continue;
    }
    sourceResult.nextBuildId = (await readFile(join(source.path, 'apps/web/.next/BUILD_ID'), 'utf8').catch(() => '')).trim() || null;
    const sampleStage = {stage: 'components-network-samples', status: 'running'};
    sourceResult.stages.push(sampleStage);
    await saveProgress();
    try {
      await withServer(source, async () => {
        for (const [width, height] of [[390, 844], [1280, 900]]) {
          sourceResult.viewports.push(await measureViewport(browser, source, width, height));
          await saveProgress();
        }
      });
      Object.assign(sampleStage, {status: 'completed', exitCode: 0});
    } catch (error) {
      Object.assign(sampleStage, {status: 'failed', exitCode: 1, error: error.stack});
      await writeFile(join(raw, 'logs', `${source.name}-sample-error.log`), error.stack ?? String(error));
    }
    await saveProgress();
    await run('git', ['worktree', 'remove', '--force', source.path], {logPath: join(raw, 'logs', `${source.name}-cleanup.log`)});
  }
  await browser.close();
  overall.finishedAt = new Date().toISOString();
  await saveProgress();
  await writeFile(join(raw, 'summary.json'), JSON.stringify(overall, null, 2));
  if (overall.sources.some(item => item.stages.some(stage => stage.exitCode !== 0))) process.exitCode = 1;
}

