import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {validateKeyboardFollowup, validateVisibleBatch} from './erp-palette-visible-probe-validation.mjs';

const origin = 'https://design-system-static-kit.vercel.app';
const query = 'purpose=work-dashboard&step=swap&domainContext=erp&device=390';
const url = `${origin}/studio/assemble?${query}`;
const endpoint = `${origin}/api/studio/option-availability`;
const viewport = {width: 390, height: 844};
const expected = {
  gitCommitSha: process.env.ERP_EXPECTED_PRODUCT_SHA,
  buildId: process.env.ERP_EXPECTED_BUILD_ID,
};
const evidence = {
  startedAt: new Date().toISOString(), url, viewport, expected,
  measurementScope: 'first visible palette activation only; keyboard End followup is separate; not the full 210-option completion time',
  diagnostic: {
    gitCommitSha: process.env.GITHUB_SHA,
    runId: process.env.GITHUB_RUN_ID,
    runAttempt: process.env.GITHUB_RUN_ATTEMPT,
    ref: process.env.GITHUB_REF,
  },
};
const filename = 'erp-palette-production-390.json';
let browser;
let context;
let page;
let requests = [];
let responses = [];
const requestIds = new Map();
const responseTasks = [];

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
  assert.equal(body.gitCommitSha, expected.gitCommitSha, `${label} product SHA mismatch`);
  assert.equal(body.buildId, expected.buildId, `${label} product Build ID mismatch`);
}

function instrument({endpoint}) {
  if (window.top !== window) return;
  const log = window.erpPaletteProbe = {
    timeOrigin: performance.timeOrigin, events: [], successfulBatches: [], firstActivation: null,
  };
  const popupSelector = '[data-select-popup="s-palette"]';
  const optionSelector = '[role="option"][data-value]:not([data-value=""])';
  const pendingLabel = 'Core 조합 판정 대기';
  const mark = (name, fields = {}) => {
    const event = {name, at: performance.now(), ...fields};
    log.events.push(event);
    return event;
  };
  const snapshot = options => options.map(option => ({
    value: option.dataset.value,
    disabled: option.getAttribute('aria-disabled') === 'true',
    title: option.title || undefined,
    label: option.querySelector('span span')?.textContent,
  }));
  let sawList = false;
  let observer;

  function recordPopup() {
    const popup = document.querySelector(popupSelector);
    if (!popup) return;
    const rect = popup.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || getComputedStyle(popup).visibility === 'hidden') return;
    const options = [...popup.querySelectorAll(optionSelector)];
    if (options.length !== 210) return;
    if (!sawList) {
      sawList = true;
      const domOptions = snapshot(options);
      mark('listVisible', {
        optionCount: options.length,
        pendingCount: domOptions.filter(option => option.title === pendingLabel).length,
        enabledCount: domOptions.filter(option => !option.disabled).length,
        popupRect: rect.toJSON(), domOptions,
      });
      requestAnimationFrame(() => mark('firstFrameWithList'));
    }
    if (log.firstActivation) return;
    const firstEnabled = options.find(option => option.getAttribute('aria-disabled') !== 'true');
    if (!firstEnabled) return;
    log.firstActivation = {
      at: performance.now(), value: firstEnabled.dataset.value,
      label: firstEnabled.querySelector('span span')?.textContent,
      domOptions: snapshot(options),
    };
    mark('firstOptionEnabled', {value: log.firstActivation.value});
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
    requestAnimationFrame(recordPopup);
  }, {capture: true});
  log.acceptBatch = batch => log.successfulBatches.push({...batch, observedAt: performance.now()});
  log.resources = () => performance.getEntriesByName(endpoint, 'resource').map(entry => entry.toJSON());
}

function installNetworkCapture() {
  page.on('request', request => {
    if (request.method() !== 'POST' || request.url() !== endpoint) return;
    const body = request.postDataJSON();
    if (body?.param !== 'palette') return;
    const id = `palette-${String(requests.length + 1).padStart(3, '0')}`;
    const record = {id, query: body.query, values: body.values, method: request.method(), url: request.url()};
    requests.push(record);
    requestIds.set(request, id);
  });
  page.on('response', response => {
    const id = requestIds.get(response.request());
    if (!id) return;
    const task = (async () => {
      const record = {
        id, status: response.status(), headers: measuredHeaders(response.headers()),
        fromServiceWorker: response.fromServiceWorker(),
      };
      try {
        record.body = await response.json();
      } catch (error) {
        record.bodyError = String(error);
      }
      responses.push(record);
      if (record.status === 200 && Array.isArray(record.body?.results)) {
        await page.evaluate(batch => window.erpPaletteProbe.acceptBatch(batch), {
          id, status: record.status, results: record.body.results,
        });
      }
    })();
    responseTasks.push(task);
  });
}

function resourceFor(resourceEntries, id) {
  const index = Number(id.slice('palette-'.length)) - 1;
  return resourceEntries[index];
}

try {
  assert.match(expected.gitCommitSha ?? '', /^[a-f0-9]{40}$/i, 'ERP_EXPECTED_PRODUCT_SHA must be a full 40-character commit SHA configured independently of this diagnostic ref');
  assert(expected.buildId, 'ERP_EXPECTED_BUILD_ID must be configured independently of this diagnostic ref');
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

  installNetworkCapture();
  await page.evaluate(() => window.erpPaletteProbe.events.push({name: 'beforeClickCommand', at: performance.now()}));
  await page.locator('#s-palette').click({timeout: 15_000});
  await page.waitForFunction(() => {
    const probe = window.erpPaletteProbe;
    return probe.events.some(event => event.name === 'listVisible');
  }, null, {timeout: 30_000});
  const initial = await page.evaluate(() => window.erpPaletteProbe.events.find(event => event.name === 'listVisible'));
  assert.equal(initial.optionCount, 210);
  assert.equal(initial.pendingCount, 210);
  assert.equal(initial.enabledCount, 0);

  await page.waitForFunction(() => {
    const probe = window.erpPaletteProbe;
    const value = probe.firstActivation?.value;
    return value && probe.successfulBatches.some(batch => batch.results.some(result => result.value === value && result.ok));
  }, null, {timeout: 180_000});
  await Promise.allSettled(responseTasks);
  const firstActivation = await page.evaluate(() => window.erpPaletteProbe.firstActivation);
  const batch = responses.find(response => response.status === 200 &&
    response.body?.results?.some(result => result.value === firstActivation.value && result.ok));
  assert(batch, `no HTTP 200 verdict enabled ${firstActivation.value}`);
  const batchRequest = requests.find(request => request.id === batch.id);
  assert(batchRequest, `request ID missing for ${batch.id}`);
  assert.equal(batchRequest.query, query);
  assert(batchRequest.values.includes(firstActivation.value));
  const batchResult = batch.body.results.find(result => result.value === firstActivation.value);
  assert.equal(batchResult.ok, true);
  assert.equal(batch.fromServiceWorker, false);
  assert.match(batch.headers['cache-control'], /no-store/);
  const previousSuccessfulValues = new Set(responses
    .filter(response => response.status === 200 && Number(response.id.slice(8)) < Number(batch.id.slice(8)))
    .flatMap(response => response.body?.results?.map(result => result.value) ?? []));
  const pendingValues = initial.domOptions.map(option => option.value)
    .filter(value => !batchRequest.values.includes(value) && !previousSuccessfulValues.has(value));
  const visibleCheck = validateVisibleBatch({
    allValues: initial.domOptions.map(option => option.value),
    batchValues: batchRequest.values,
    results: batch.body.results,
    domOptions: firstActivation.domOptions,
    pendingValues,
  });
  assert.equal(visibleCheck.firstEnabledValue, firstActivation.value);
  evidence.firstActivation = {
    clickAt: (await page.evaluate(() => window.erpPaletteProbe.events.find(event => event.name === 'clickCaptureBeforeHandler').at)),
    listVisibleAt: (await page.evaluate(() => window.erpPaletteProbe.events.find(event => event.name === 'listVisible').at)),
    activatedAt: firstActivation.at,
    activatedValue: firstActivation.value,
    requestId: batch.id,
    requestValues: batchRequest.values,
    httpStatus: batch.status,
    result: batchResult,
    resolvedDomOption: firstActivation.domOptions.find(option => option.value === firstActivation.value),
    visibleCheck,
  };

  const keyboardStartedAt = await page.evaluate(() => performance.now());
  await page.locator('#s-palette').press('End');
  assert.equal(await page.locator('#s-palette').evaluate(element => document.activeElement === element), true);
  evidence.keyboardFollowup = {startedAt: keyboardStartedAt, key: 'End'};
  const lastValue = initial.domOptions.at(-1).value;
  await page.waitForFunction(value => {
    const probe = window.erpPaletteProbe;
    return probe.successfulBatches.some(batch => batch.results.some(result => result.value === value));
  }, lastValue, {timeout: 180_000});
  await Promise.allSettled(responseTasks);
  const followupResponse = responses.find(response => response.status === 200 &&
    response.body?.results?.some(result => result.value === lastValue));
  assert(followupResponse, `keyboard End did not produce an HTTP 200 verdict for ${lastValue}`);
  const followupResult = followupResponse.body.results.find(result => result.value === lastValue);
  await page.waitForFunction(value => {
    const option = document.querySelector(`[data-select-popup="s-palette"] [role="option"][data-value="${value}"]`);
    return option && option.title !== 'Core 조합 판정 대기';
  }, lastValue, {timeout: 30_000});
  const followupDom = await page.locator(`[data-select-popup="s-palette"] [role="option"][data-value="${lastValue}"]`).evaluate(option => ({
    value: option.dataset.value,
    disabled: option.getAttribute('aria-disabled') === 'true',
    title: option.title || undefined,
  }));
  evidence.keyboardFollowup = {
    ...evidence.keyboardFollowup,
    value: lastValue,
    requestId: followupResponse.id,
    requestValues: requests.find(request => request.id === followupResponse.id)?.values,
    httpStatus: followupResponse.status,
    result: followupResult,
    domOption: followupDom,
    checked: validateKeyboardFollowup({targetValue: lastValue, result: followupResult, option: followupDom}),
    domObservedAt: await page.evaluate(() => performance.now()),
    firstActivationStillEnabled: await page.locator(`[data-select-popup="s-palette"] [role="option"][data-value="${firstActivation.value}"]`).getAttribute('aria-disabled') === 'false',
  };
  assert(evidence.keyboardFollowup.requestValues.includes(lastValue));
  assert.equal(evidence.keyboardFollowup.firstActivationStillEnabled, true);

  const clock = await page.evaluate(() => ({
    timeOrigin: window.erpPaletteProbe.timeOrigin,
    events: window.erpPaletteProbe.events,
    successfulBatches: window.erpPaletteProbe.successfulBatches,
    firstActivation: window.erpPaletteProbe.firstActivation,
    resourceEntries: window.erpPaletteProbe.resources(),
  }));
  evidence.browserClock = clock;
  const click = clock.events.find(event => event.name === 'clickCaptureBeforeHandler');
  const beforeClick = clock.events.find(event => event.name === 'beforeClickCommand');
  const list = clock.events.find(event => event.name === 'listVisible');
  const firstFrame = clock.events.find(event => event.name === 'firstFrameWithList');
  assert(click?.trusted, 'palette click must be browser-trusted');
  assert(beforeClick && beforeClick.at <= click.at, 'click must follow the before-click command marker');
  assert(click.at <= list.at && list.at <= firstActivation.at);
  assert(firstFrame.at >= list.at);

  const resourceEntries = clock.resourceEntries;
  assert.equal(resourceEntries.length, requests.length, 'each captured palette request must have one Timing resource entry');
  const firstResource = resourceFor(resourceEntries, batch.id);
  assert(firstResource, `missing Timing resource entry for ${batch.id}`);
  assert.equal(firstResource.initiatorType, 'fetch');
  assert(firstResource.requestStart > 0);
  assert(click.at <= firstResource.requestStart);
  assert(list.at <= firstResource.requestStart);
  assert(firstResource.requestStart <= firstResource.responseStart && firstResource.responseStart <= firstResource.responseEnd);
  assert(firstResource.responseEnd <= firstActivation.at);
  const followupResource = resourceFor(resourceEntries, followupResponse.id);
  assert(followupResource, `missing Timing resource entry for ${followupResponse.id}`);
  assert(Number(followupResponse.id.slice(8)) > Number(batch.id.slice(8)), 'keyboard End must issue a later request than first activation');
  assert(followupResource.startTime >= keyboardStartedAt, 'last-row request must start after keyboard End');
  assert(followupResource.responseEnd <= evidence.keyboardFollowup.domObservedAt);
  const beforeActivationRequests = requests.filter(request => Number(request.id.slice(8)) <= Number(batch.id.slice(8)));
  const beforeActivationResponses = responses.filter(response => Number(response.id.slice(8)) <= Number(batch.id.slice(8)));
  assert.equal(beforeActivationRequests.length, beforeActivationResponses.length, 'each request through first activation must have completed');
  for (const request of beforeActivationRequests) {
    assert(request.values.length > 0 && request.values.length <= 12, `${request.id} exceeded the 12-option batch limit`);
    assert.equal(request.query, query);
  }
  for (let index = 1; index < beforeActivationRequests.length; index++) {
    const previous = resourceFor(resourceEntries, beforeActivationRequests[index - 1].id);
    const current = resourceFor(resourceEntries, beforeActivationRequests[index].id);
    assert(previous && current, 'serial batch order requires a Timing resource for every request');
    assert(previous.responseEnd <= current.requestStart, `${beforeActivationRequests[index].id} overlapped its previous batch`);
  }
  const throughKeyboardRequest = requests.filter(request => Number(request.id.slice(8)) <= Number(followupResponse.id.slice(8)));
  const throughKeyboardResponses = responses.filter(response => Number(response.id.slice(8)) <= Number(followupResponse.id.slice(8)));
  assert.equal(throughKeyboardRequests.length, throughKeyboardResponses.length, 'each request through keyboard End must have completed');
  for (const request of throughKeyboardRequests) {
    assert(request.values.length > 0 && request.values.length <= 12, `${request.id} exceeded the 12-option batch limit`);
    assert.equal(request.query, query);
  }
  for (let index = 1; index < throughKeyboardRequests.length; index++) {
    const previous = resourceFor(resourceEntries, throughKeyboardRequests[index - 1].id);
    const current = resourceFor(resourceEntries, throughKeyboardRequests[index].id);
    assert(previous && current, 'sequential visible batches require a Timing resource for every request');
    assert(previous.responseEnd <= current.requestStart, `${throughKeyboardRequests[index].id} overlapped its previous batch`);
  }
  const elapsed = time => Math.round((time - click.at) * 1000) / 1000;
  const keyElapsed = time => Math.round((time - keyboardStartedAt) * 1000) / 1000;
  evidence.elapsedFromClickMs = {
    initialListVisible: elapsed(list.at),
    firstFrameWithList: elapsed(firstFrame.at),
    firstBatchRequestStart: elapsed(firstResource.requestStart),
    firstBatchResponseStart: elapsed(firstResource.responseStart),
    firstBatchResponseEnd: elapsed(firstResource.responseEnd),
    requestToResponseStart: Math.round((firstResource.responseStart - firstResource.requestStart) * 1000) / 1000,
    firstActivation: elapsed(firstActivation.at),
  };
  evidence.keyboardFollowup.elapsedFromKeyMs = {
    requestStart: keyElapsed(followupResource.requestStart),
    responseEnd: keyElapsed(followupResource.responseEnd),
    domResolved: keyElapsed(evidence.keyboardFollowup.domObservedAt),
  };
  evidence.requestsThroughFirstActivation = beforeActivationRequests;
  evidence.responsesThroughFirstActivation = beforeActivationResponses;
  evidence.requestsThroughKeyboardFollowup = throughKeyboardRequests;
  evidence.responsesThroughKeyboardFollowup = throughKeyboardResponses;
  evidence.allRequests = requests;
  evidence.allResponses = responses;
} catch (error) {
  evidence.error = String(error.stack ?? error);
} finally {
  if (page) {
    try {
      evidence.browserClock = await page.evaluate(() => ({
        timeOrigin: window.erpPaletteProbe.timeOrigin,
        events: window.erpPaletteProbe.events,
        successfulBatches: window.erpPaletteProbe.successfulBatches,
        firstActivation: window.erpPaletteProbe.firstActivation,
        resourceEntries: window.erpPaletteProbe.resources(),
      }));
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

evidence.finishedAt = new Date().toISOString();
await writeFile(filename, JSON.stringify(evidence, null, 2) + '\n');
if (!evidence.elapsedFromClickMs || evidence.error || evidence.clockError || evidence.versionAfterError) {
  console.error(evidence.error ?? evidence.clockError ?? evidence.versionAfterError ?? 'probe evidence is incomplete');
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({
    sha: evidence.versionAfter.body.gitCommitSha, build: evidence.versionAfter.body.buildId,
    firstActivationValue: evidence.firstActivation.activatedValue,
    requestId: evidence.firstActivation.requestId,
    ...evidence.elapsedFromClickMs,
    keyboardValue: evidence.keyboardFollowup.value,
    keyboardRequestId: evidence.keyboardFollowup.requestId,
  }));
}
