import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin = 'https://design-system-static-kit.vercel.app';
const query = 'purpose=work-dashboard&step=swap&domainContext=erp&device=390';
const url = `${origin}/studio/assemble?${query}`;
const endpoint = `${origin}/api/studio/option-availability`;
const viewport = {width: 390, height: 844};
const expected = {
  gitCommitSha: 'd691f5901d0ef9a35f0cbaf43f3bbf991856955a',
  buildId: 'c7d09e5bb0439a36d8daa64e89cf3d3b',
};
const evidence = {
  startedAt: new Date().toISOString(), url, viewport, expected,
  githubSha: process.env.GITHUB_SHA, githubRunId: process.env.GITHUB_RUN_ID,
};
const filename = 'erp-palette-production-390.json';
let browser;
let context;
let page;
let clicked = false;

function measuredHeaders(headers) {
  const names = ['cache-control', 'content-type', 'date', 'server-timing', 'x-vercel-cache', 'x-vercel-id'];
  return Object.fromEntries(names.filter(name => headers[name] !== undefined).map(name => [name, headers[name]]));
}

async function version(label) {
  const response = await context.request.get(`${origin}/api/version`, {
    headers: {'cache-control': 'no-cache'}, timeout: 20_000,
  });
  const body = await response.json();
  evidence[label] = {
    at: new Date().toISOString(), status: response.status(),
    url: response.url(), headers: measuredHeaders(response.headers()), body,
  };
  assert.equal(response.status(), 200);
  assert.equal(response.url(), `${origin}/api/version`);
  assert.equal(body.gitCommitSha, expected.gitCommitSha);
  assert.equal(body.buildId, expected.buildId);
}

function instrument({endpoint}) {
  if (window.top !== window) return;
  const log = window.erpPaletteProbe = {timeOrigin: performance.timeOrigin, events: []};
  const popupSelector = '[data-select-popup="s-palette"]';
  const optionSelector = '[role="option"][data-value]:not([data-value=""])';
  const pendingLabel = 'Core 조합 판정 대기';
  const mark = (name, fields = {}) => {
    const event = {name, at: performance.now(), ...fields};
    log.events.push(event);
    return event;
  };

  let sawList = false;
  let sawReady = false;
  let observer;
  function recordPopup() {
    const popup = document.querySelector(popupSelector);
    if (!popup) return;
    const rect = popup.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || getComputedStyle(popup).visibility === 'hidden') return;
    const options = [...popup.querySelectorAll(optionSelector)];
    if (options.length !== 210) return;
    const pending = options.filter(option => option.title === pendingLabel).length;
    const enabled = options.filter(option => option.getAttribute('aria-disabled') !== 'true');
    if (!sawList) {
      sawList = true;
      mark('listVisible', {
        optionCount: options.length, pendingCount: pending, enabledCount: enabled.length,
        popupRect: rect.toJSON(),
      });
      requestAnimationFrame(() => mark('firstFrameWithList'));
    }
    if (sawReady || pending !== 0 || enabled.length === 0) return;
    sawReady = true;
    mark('firstValidatedEnabled', {
      optionCount: options.length, pendingCount: pending, enabledCount: enabled.length,
      value: enabled[0].dataset.value, label: enabled[0].querySelector('span span')?.textContent,
    });
    log.domOptions = options.map(option => ({
      value: option.dataset.value,
      disabled: option.getAttribute('aria-disabled') === 'true',
      title: option.title,
    }));
    observer.disconnect();
  }

  window.addEventListener('pointerdown', event => {
    if (event.target.closest?.('#s-palette')) {
      mark('pointerdownCapture', {eventTimestamp: event.timeStamp, trusted: event.isTrusted});
    }
  }, {capture: true});
  window.addEventListener('click', event => {
    if (!event.target.closest?.('#s-palette')) return;
    mark('clickCaptureBeforeHandler', {eventTimestamp: event.timeStamp, trusted: event.isTrusted});
    observer = new MutationObserver(recordPopup);
    observer.observe(document.body, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['title', 'aria-disabled', 'style', 'class'],
    });
  }, {capture: true});
  log.resources = () => performance.getEntriesByName(endpoint, 'resource').map(entry => entry.toJSON());
}

try {
  browser = await chromium.launch();
  evidence.chromium = browser.version();
  context = await browser.newContext({viewport});
  await version('versionBefore');
  page = await context.newPage();
  await page.addInitScript(instrument, {endpoint});
  const navigation = await page.goto(url, {waitUntil: 'load', timeout: 45_000});
  evidence.navigation = {status: navigation.status(), url: page.url()};
  assert.equal(navigation.status(), 200);
  assert.equal(page.url(), url);
  evidence.browser = await page.evaluate(() => ({
    userAgent: navigator.userAgent, width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio,
  }));
  assert.equal(evidence.browser.width, viewport.width);
  assert.equal(evidence.browser.height, viewport.height);

  const requests = [];
  page.on('request', request => {
    if (request.method() === 'POST' && request.url() === endpoint) requests.push(request.postDataJSON());
  });
  await page.evaluate(() => {
    const probe = window.erpPaletteProbe;
    probe.events.push({name: 'beforeClickCommand', at: performance.now()});
  });
  const paletteResponse = page.waitForResponse(response =>
    response.url() === endpoint && response.request().method() === 'POST' &&
    response.request().postDataJSON()?.param === 'palette', {timeout: 75_000},
  );
  const [response] = await Promise.all([
    paletteResponse,
    page.locator('#s-palette').click({timeout: 15_000}),
  ]);
  clicked = true;
  evidence.availability = {
    requests, status: response.status(), headers: measuredHeaders(response.headers()),
    url: response.url(), fromServiceWorker: response.fromServiceWorker(),
    body: await response.json(),
  };
  assert.equal(response.status(), 200);
  assert.equal(response.fromServiceWorker(), false);
  assert.match(evidence.availability.headers['cache-control'], /no-store/);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].query, query);
  assert.equal(requests[0].values.length, 210);
  assert.equal(new Set(requests[0].values).size, 210);
  assert.deepEqual(evidence.availability.body.results.map(result => result.value), requests[0].values);
  await page.waitForFunction(() => {
    const probe = window.erpPaletteProbe;
    return probe.domOptions && probe.resources().some(entry => entry.responseEnd > 0);
  }, null, {timeout: 15_000});
} catch (error) {
  evidence.error = String(error.stack ?? error);
} finally {
  if (page) {
    try {
      evidence.browserClock = await page.evaluate(() => {
        const {timeOrigin, events, domOptions, resources} = window.erpPaletteProbe;
        return {timeOrigin, events, domOptions, resourceEntries: resources()};
      });
    } catch (error) {
      evidence.clockError = String(error.stack ?? error);
    }
  }
  if (context) {
    try {
      await version('versionAfter');
    } catch (error) {
      evidence.versionAfterError = String(error.stack ?? error);
    }
  }
  await browser?.close();
}

if (!evidence.error && !evidence.clockError && !evidence.versionAfterError) {
  try {
    assert(clicked);
    const {events, resourceEntries, domOptions} = evidence.browserClock;
    const event = name => {
      const matches = events.filter(entry => entry.name === name);
      assert.equal(matches.length, 1, name);
      return matches[0];
    };
    const click = event('clickCaptureBeforeHandler');
    const list = event('listVisible');
    const ready = event('firstValidatedEnabled');
    assert.equal(click.trusted, true);
    assert(event('beforeClickCommand').at <= click.at);
    assert.equal(list.optionCount, 210);
    assert.equal(list.pendingCount, 210);
    assert.equal(list.enabledCount, 0);
    assert.equal(ready.optionCount, 210);
    assert.equal(ready.pendingCount, 0);
    assert.equal(resourceEntries.length, 1);
    const resource = resourceEntries[0];
    assert.equal(resource.initiatorType, 'fetch');
    assert(click.at <= resource.startTime && resource.requestStart > 0);
    assert(click.at <= list.at && list.at <= resource.responseEnd);
    assert(resource.requestStart <= resource.responseStart && resource.responseStart <= resource.responseEnd);
    assert(resource.responseEnd <= ready.at);
    const verdicts = new Map(evidence.availability.body.results.map(result => [result.value, result]));
    assert.equal(domOptions.length, verdicts.size);
    assert.equal(new Set(domOptions.map(option => option.value)).size, 210);
    for (const option of domOptions) {
      const verdict = verdicts.get(option.value);
      assert.equal(typeof verdict.ok, 'boolean', option.value);
      assert.equal(option.disabled, !verdict.ok, option.value);
      if (!verdict.ok) assert.equal(option.title, verdict.reason, option.value);
    }
    assert.equal(verdicts.get(ready.value)?.ok, true);
    const elapsed = time => Math.round((time - click.at) * 1000) / 1000;
    evidence.elapsedFromClickMs = {
      requestStart: elapsed(resource.requestStart), listVisible: elapsed(list.at),
      firstFrameWithList: elapsed(event('firstFrameWithList').at),
      responseStart: elapsed(resource.responseStart), responseEnd: elapsed(resource.responseEnd),
      firstValidatedEnabled: elapsed(ready.at),
      requestToResponseStart: Math.round((resource.responseStart - resource.requestStart) * 1000) / 1000,
    };
  } catch (error) {
    evidence.assertionError = String(error.stack ?? error);
  }
}

evidence.finishedAt = new Date().toISOString();
await writeFile(filename, JSON.stringify(evidence, null, 2) + '\n');
if (!evidence.elapsedFromClickMs) {
  console.error(evidence.error ?? evidence.clockError ?? evidence.versionAfterError ?? evidence.assertionError);
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({
    sha: evidence.versionAfter.body.gitCommitSha, build: evidence.versionAfter.body.buildId,
    ...evidence.elapsedFromClickMs,
  }));
}
