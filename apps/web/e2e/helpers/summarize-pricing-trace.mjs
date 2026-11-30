import fs from 'node:fs';

const widths = [390, 1280];
const result = {productSha: process.env.PRODUCT_SHA, overlaySha: process.env.GITHUB_SHA, widths: [], checks: []};
const readJson = path => fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf8')) : null;
const readServerEvents = path => fs.existsSync(path) ? fs.readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean).map(line => {
  const json = line.startsWith('[ci-rsc-server] ') ? line.slice('[ci-rsc-server] '.length) : line.startsWith('[w6b-app] ') ? line.slice('[w6b-app] '.length) : line;
  return JSON.parse(json);
}) : [];
const time = value => value ? Date.parse(value) : NaN;
const check = (name, passed, detail) => result.checks.push({name, passed, detail});

for (const width of widths) {
  const browser = readJson(`evidence/focus-${width}-browser.json`);
  const server = readServerEvents(`evidence/focus-${width}-server.jsonl`);
  if (!browser) {
    result.widths.push({width, missing: `evidence/focus-${width}-browser.json`});
    check(`${width}px browser trace exists`, false, 'browser trace file is missing');
    continue;
  }

  const click = browser.events.find(event => event.stage === 'bold-click-start');
  const clickAt = time(click?.at);
  const clickRequest = browser.events.filter(event => event.stage === 'browser-request'
    && event.path === '/components/purpose/card/pricing'
    && event.selection?.visual === 'bold'
    && time(event.at) >= clickAt).sort((a, b) => time(a.at) - time(b.at))[0];
  const matchedRequest = server.filter(event => event.stage === 'request-received'
    && event.route === 'pricing-rsc' && event.selection?.visual === 'bold')
    .map(event => ({event, deltaMs: Math.abs(time(event.at) - time(clickRequest?.at))}))
    .sort((a, b) => a.deltaMs - b.deltaMs)[0];
  const requestId = matchedRequest?.event.requestId;
  const rsc = server.filter(event => event.requestId === requestId);
  const rscFirstHeaders = rsc.find(event => event.stage === 'first-headers-sent');
  const rscFirstBytes = rsc.find(event => event.stage === 'first-response-bytes');
  const rscFinished = rsc.find(event => event.stage === 'response-finished');
  const uiReady = browser.events.find(event => event.stage === 'bold-url-and-chip-within-5s');
  const uiTimedOut = browser.events.find(event => event.stage === 'bold-url-or-chip-missed-5s');
  const availabilityRequest = server.filter(event => event.stage === 'request-received'
    && event.route === 'purpose-availability' && event.selection?.visual === 'bold'
    && time(event.at) >= time(rscFinished?.at)).sort((a, b) => time(a.at) - time(b.at))[0];
  const availabilityEvents = server.filter(event => event.requestId === availabilityRequest?.requestId);
  const coreStarts = server.filter(event => event.stage === 'availability-core-start' && event.requestId === availabilityRequest?.requestId);
  const coreEnds = server.filter(event => event.stage === 'availability-core-end' && event.requestId === availabilityRequest?.requestId);
  const availabilityFinished = availabilityEvents.find(event => event.stage === 'response-finished');
  const featuredClick = browser.events.find(event => event.stage === 'featured-click-start');
  const featuredRequest = browser.events.filter(event => event.stage === 'browser-request'
    && event.path === '/components/purpose/card/pricing' && event.selection?.visual === 'bold'
    && event.selection?.v_emphasis === 'featured' && time(event.at) >= time(featuredClick?.at))
    .sort((a, b) => time(a.at) - time(b.at))[0];
  const featuredMatched = server.filter(event => event.stage === 'request-received'
    && event.route === 'pricing-rsc' && event.selection?.visual === 'bold' && event.selection?.v_emphasis === 'featured')
    .map(event => ({event, deltaMs: Math.abs(time(event.at) - time(featuredRequest?.at))}))
    .sort((a, b) => a.deltaMs - b.deltaMs)[0];
  const featuredServerEvents = server.filter(event => event.requestId === featuredMatched?.event.requestId);
  const featuredFinished = featuredServerEvents.find(event => event.stage === 'response-finished');
  const linkReady = browser.events.find(event => event.stage === 'bold-studio-link-ready');
  const studio = browser.events.find(event => event.stage === 'studio-navigation-complete');
  const back = browser.events.find(event => event.stage === 'browser-back-restored-bold');
  const ordered = Boolean(rscFinished && availabilityRequest && coreStarts.length && coreEnds.length && availabilityFinished
    && time(rscFinished.at) <= time(availabilityRequest.at)
    && time(availabilityRequest.at) <= time(coreStarts[0].at)
    && time(coreStarts[0].at) <= time(coreEnds.at(-1).at)
    && time(coreEnds.at(-1).at) <= time(availabilityFinished.at));

  check(`${width}px bold UI reflected within 5s`, Boolean(browser.uiWithinFiveSeconds), uiReady?.at ?? uiTimedOut?.at ?? 'no UI timing event');
  check(`${width}px RSC body precedes availability Core`, ordered, {requestId, availabilityRequestId: availabilityRequest?.requestId, rscFinished: rscFinished?.at, availabilityRequestAt: availabilityRequest?.at, firstCoreStart: coreStarts[0]?.at, lastCoreEnd: coreEnds.at(-1)?.at, availabilityFinished: availabilityFinished?.at});
  const secondDuringColdCore = Boolean(coreStarts[0] && coreEnds.at(-1) && featuredClick && featuredRequest && featuredMatched?.event && featuredFinished
    && time(coreStarts[0].at) <= time(featuredMatched.event.at)
    && time(featuredMatched.event.at) <= time(featuredFinished.at)
    && Math.abs(time(featuredRequest.at) - time(featuredMatched.event.at)) <= 250
    && time(featuredFinished.at) < time(coreEnds.at(-1).at));
  check(`${width}px featured RSC completes while cold Core is running`, secondDuringColdCore, {
    coldCoreMs: coreEnds.at(-1)?.durationMs,
    coldCoreStart: coreStarts[0]?.at,
    coldCoreEnd: coreEnds.at(-1)?.at,
    secondBrowserRequestAt: featuredRequest?.at,
    secondOriginRequestReceivedAt: featuredMatched?.event.at,
    secondResponseFinishedAt: featuredFinished?.at,
    secondOriginRequestId: featuredMatched?.event.requestId,
  });
  check(`${width}px Studio click and back restore`, Boolean(studio && back), {studioAt: studio?.at, url: studio?.studioUrl, backAt: back?.at});
  result.widths.push({
    width,
    apiVersion: browser.apiVersion,
    firstDocumentCommit: browser.events.find(event => event.stage === 'pricing-document-commit'),
    pricingShellVisible: browser.events.find(event => event.stage === 'pricing-shell-visible'),
    clickAt: click?.at,
    rsc: {requestId, serverRequestAt: matchedRequest?.event.at, firstHeaders: rscFirstHeaders?.at, firstHeadersElapsedMs: rscFirstHeaders?.elapsedMs, firstBytes: rscFirstBytes?.at, firstBytesElapsedMs: rscFirstBytes?.elapsedMs, firstChunkBytes: rscFirstBytes?.chunkBytes, responseFinished: rscFinished?.at, responseFinishedElapsedMs: rscFinished?.elapsedMs, responseBytes: rscFinished?.byteCount},
    ui: {withinFiveSeconds: browser.uiWithinFiveSeconds, readyAt: uiReady?.at, timeoutObservedAt: uiTimedOut?.at, latestStudioHref: linkReady?.href},
    availability: {requestId: availabilityRequest?.requestId, requestAt: availabilityRequest?.at, coreCalls: coreStarts.map((event, index) => ({start: event.at, end: coreEnds[index]?.at, durationMs: coreEnds[index]?.durationMs, allowed: coreEnds[index]?.allowed, selection: event.selection})), responseFinished: availabilityFinished?.at, responseBytes: availabilityFinished?.byteCount},
    secondSelection: {browserRequestAt: featuredRequest?.at, originRequestReceivedAt: featuredMatched?.event.at, responseFinishedAt: featuredFinished?.at, coldCoreMs: coreEnds.at(-1)?.durationMs, completedDuringColdCore: secondDuringColdCore},
    studioAt: studio?.at,
    studioUrl: studio?.studioUrl,
    backAt: back?.at,
    backUrl: back?.url,
  });
}

for (const width of widths) {
  const race = readJson(`evidence/race-${width}-browser.json`);
  const retry = readJson(`evidence/retry-${width}-browser.json`);
  const pending = race?.events.find(event => event.stage === 'bold-pending-link-state');
  const editorialPending = race?.events.find(event => event.stage === 'editorial-pending-link-state');
  const latestBeforeOld = race?.events.find(event => event.stage === 'editorial-link-ready-before-old-response');
  const afterOld = race?.events.find(event => event.stage === 'after-delayed-bold-response');
  const raceOk = Boolean(pending && pending.studioLinkCount === 0 && editorialPending && editorialPending.studioLinkCount === 0 && latestBeforeOld && afterOld
    && new URL(latestBeforeOld.href, 'http://localhost').searchParams.get('pcvisual') === 'editorial'
    && new URL(afterOld.href, 'http://localhost').searchParams.get('pcvisual') === 'editorial');
  check(`${width}px out-of-order availability keeps latest link`, raceOk, {boldPendingLinks: pending?.studioLinkCount, editorialPendingLinks: editorialPending?.studioLinkCount, beforeOld: latestBeforeOld?.href, afterOld: afterOld?.href});

  const failed = retry?.events.find(event => event.stage === 'first-bold-availability-aborted');
  const other = retry?.events.find(event => event.stage === 'other-selection-link-restored');
  const retried = retry?.events.find(event => event.stage === 'bold-reselection-link-restored');
  const retryOk = Boolean(failed && other && retried && retried.boldAttempts === 2
    && new URL(other.href, 'http://localhost').searchParams.get('pcvisual') === 'editorial'
    && new URL(retried.href, 'http://localhost').searchParams.get('pcvisual') === 'bold');
  check(`${width}px failed request recovers after reselection`, retryOk, {failureSeen: Boolean(failed), otherSelectionHref: other?.href, retryHref: retried?.href, attempts: retried?.boldAttempts});
}

const w6b = readJson('evidence/w6b-playwright.json');
result.w6bStats = w6b?.stats ?? null;
check('original W6B B ran', Boolean(w6b?.stats && (w6b.stats.expected + w6b.stats.unexpected > 0)), w6b?.stats ?? 'Playwright JSON missing');
const passed = result.checks.every(item => item.passed);
result.passed = passed;
fs.writeFileSync('evidence/focus-order.json', `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
if (!passed) process.exitCode = 1;
