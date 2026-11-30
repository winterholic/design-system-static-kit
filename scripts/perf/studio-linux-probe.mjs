#!/usr/bin/env node
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';

const baseUrl = process.env.PERF_BASE_URL ?? 'http://127.0.0.1:4310';
const sourceSha = '76132af3941046cb20eb7d7b791dfe26927aa8ba';
const viewports = [
  {id: 'mobile-390', width: 390, height: 844, isMobile: true},
  {id: 'desktop-1280', width: 1280, height: 800, isMobile: false},
];
const outputDir = 'perf-artifacts';
await mkdir(outputDir, {recursive: true});
const result = {
  sourceSha,
  scenario: 'Studio palette repeat-edit probe (isolated DSK_STUDIO_PROBE=1 production build)',
  denominator: {viewports: viewports.map(({id, width, height}) => ({id, width, height})), burstRunsPerViewport: 1, staleRaceRunsPerViewport: 1, expectedChromiumScenarios: 4, completedChromiumScenarios: 0},
  thresholds: {rapidEdits: 10, intervalMs: 15, debounceMs: 75, maxBurstAndCacheCompiles: 2, cacheRevisitAdditionalCompiles: 0},
  runs: [],
  assertionFailures: [],
};
const fail = (stage, message, observed = null) => result.assertionFailures.push({stage, message, observed});
const waitFor = async (page, predicate, timeout = 8000) => page.waitForFunction(predicate, null, {timeout});
const settleInitial = async page => {
  await page.goto(`${baseUrl}/studio?template=dashboard-overview`, {waitUntil: 'networkidle', timeout: 60000});
  await page.waitForSelector('[data-phase="ready"]', {timeout: 30000});
  await waitFor(page, () => window.__studio_api && typeof window.__studio_compile_count === 'number');
  await waitFor(page, () => Boolean(window.__studio_api?.state?.session?.lastValid?.html), 30000);
  await page.waitForTimeout(250);
  return page.evaluate(() => ({
    hookPresent: Boolean(window.__studio_api && typeof window.__studio_compile_count === 'number'),
    compileCount: window.__studio_compile_count,
    selected: window.__studio_api?.state?.document?.doc?.palette ?? null,
    preview: window.__studio_api?.state?.session?.lastValid?.doc?.palette ?? null,
    palettes: (window.__studio_api?.catalog?.palettes ?? []).map(p => p.id),
  }));
};
const currentPalette = page => page.evaluate(() => window.__studio_api?.state?.document?.doc?.palette ?? null);
const previewPalette = page => page.evaluate(() => window.__studio_api?.state?.session?.lastValid?.doc?.palette ?? null);
const compileCount = page => page.evaluate(() => window.__studio_compile_count);
const captureStudioState = page => page.evaluate(() => ({
  phase: window.__studio_api?.state?.phase ?? null,
  selected: window.__studio_api?.state?.document?.doc?.palette ?? null,
  preview: window.__studio_api?.state?.session?.lastValid?.doc?.palette ?? null,
  error: window.__studio_api?.state?.session?.error ?? null,
  compileErrors: window.__studio_api?.state?.session?.compileErrors ?? null,
  notices: window.__studio_api?.state?.session?.notices ?? null,
  editRevision: window.__studio_api?.state?.session?.seq ?? null,
  compileCount: window.__studio_compile_count ?? null,
}));
const edit = (page, palette) => page.evaluate(target => window.__studio_api.edit({kind: 'setPalette', palette: target}), palette);
const waitForPreview = async (page, palette) => page.waitForFunction(target => window.__studio_api?.state?.session?.lastValid?.doc?.palette === target, palette, {timeout: 15000});
const makeContext = async (browser, viewport) => browser.newContext({
  viewport: {width: viewport.width, height: viewport.height},
  isMobile: viewport.isMobile,
  deviceScaleFactor: 1,
});

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox']});
try {
  result.chromium = browser.version();
  for (const viewport of viewports) {
    // Ten actual Studio API edits at 15ms intervals, followed by a cold edit and a same-input cache revisit.
    {
      const context = await makeContext(browser, viewport);
      const page = await context.newPage();
      const requests = [];
      page.on('request', req => requests.push({url: req.url(), method: req.method(), resourceType: req.resourceType()}));
      const run = {viewport: viewport.id, width: viewport.width, height: viewport.height, scenario: '10 rapid edits + cold change + cache revisit', stage: 'initial-load', browserRequests: requests, editCalls: [], compileObservations: {before: null, afterBurst: null, afterCold: null, afterRevisit: null}, assertions: {hook: false, tenEdits: false, finalSelection: false, compileCap: false, cacheRevisitZero: false}};
      result.runs.push(run);
      try {
        const initial = await settleInitial(page);
        run.initial = initial;
        run.assertions.hook = initial.hookPresent;
        if (!initial.hookPresent) fail(`${viewport.id}/hook`, 'DSK_STUDIO_PROBE hooks absent in isolated measurement build', initial);
        if (initial.palettes.length < 3) throw new Error(`only ${initial.palettes.length} palette choices loaded`);
        const distinct = [...new Set(initial.palettes)];
        const picks = Array.from({length: 10}, (_, i) => distinct[(i + 1) % distinct.length]);
        run.compileObservations.before = initial.compileCount;
        run.stage = 'rapid-10-edits';
        const began = performance.now();
        for (let i = 0; i < picks.length; i++) {
          const at = performance.now();
          await edit(page, picks[i]);
          run.editCalls.push({index: i + 1, palette: picks[i], elapsedMs: Math.round(at - began)});
          if (i < picks.length - 1) await page.waitForTimeout(15);
        }
        run.rapidEditDurationMs = Math.round(performance.now() - began);
        run.assertions.tenEdits = run.editCalls.length === 10;
        const finalPalette = picks.at(-1);
        await waitForPreview(page, finalPalette);
        await page.waitForTimeout(180);
        run.compileObservations.afterBurst = await compileCount(page);
        run.afterBurst = {selected: await currentPalette(page), preview: await previewPalette(page)};
        run.assertions.finalSelection = run.afterBurst.selected === finalPalette && run.afterBurst.preview === finalPalette;
        if (!run.assertions.finalSelection) fail(`${viewport.id}/final-selection`, 'final rapid edit did not match selected and preview palettes', run.afterBurst);

        const alternate = distinct.find(id => id !== finalPalette && id !== initial.selected);
        run.stage = 'cold-change';
        await edit(page, alternate);
        await waitForPreview(page, alternate);
        await page.waitForTimeout(100);
        run.compileObservations.afterCold = await compileCount(page);
        run.stage = 'cache-revisit';
        await edit(page, finalPalette);
        await waitForPreview(page, finalPalette);
        await page.waitForTimeout(150);
        run.compileObservations.afterRevisit = await compileCount(page);
        run.cacheRevisit = {palette: finalPalette, selected: await currentPalette(page), preview: await previewPalette(page), additionalCompiles: run.compileObservations.afterRevisit - run.compileObservations.afterCold};
        run.compileDeltaThroughRevisit = run.compileObservations.afterRevisit - run.compileObservations.before;
        run.assertions.compileCap = run.compileDeltaThroughRevisit <= 2;
        run.assertions.cacheRevisitZero = run.cacheRevisit.additionalCompiles === 0;
        if (!run.assertions.compileCap) fail(`${viewport.id}/compile-cap`, 'rapid edits + cold change exceeded two real compiles', {observed: run.compileDeltaThroughRevisit, counts: run.compileObservations});
        if (!run.assertions.cacheRevisitZero) fail(`${viewport.id}/cache-revisit`, 'same-input cache revisit compiled again', run.cacheRevisit);
        run.requestCounts = {total: requests.length, byResourceType: Object.fromEntries([...new Set(requests.map(r => r.resourceType))].map(type => [type, requests.filter(r => r.resourceType === type).length]))};
        run.stage = 'complete';
        result.denominator.completedChromiumScenarios++;
      } catch (error) {
        run.error = {stage: run.stage, name: error.name, message: error.message};
        run.failureSnapshot = await captureStudioState(page).catch(snapshotError => ({snapshotError: snapshotError.message}));
        fail(`${viewport.id}/${run.stage}`, error.message, {name: error.name});
      } finally {
        await context.close();
      }
    }

    // Force an old compile response to finish after a newer palette. This makes stale-response rejection observable.
    {
      const context = await makeContext(browser, viewport);
      const page = await context.newPage();
      const requests = [];
      page.on('request', req => requests.push({url: req.url(), method: req.method(), resourceType: req.resourceType()}));
      const run = {viewport: viewport.id, width: viewport.width, height: viewport.height, scenario: 'controlled stale-response race', stage: 'initial-load', browserRequests: requests, assertions: {hook: false, bothCompilesStarted: false, newerPreviewFirst: false, oldResponseCompleted: false, staleResponseIgnored: false}};
      result.runs.push(run);
      try {
        const initial = await settleInitial(page);
        run.initial = initial;
        run.assertions.hook = initial.hookPresent;
        if (!initial.hookPresent) fail(`${viewport.id}/stale-hook`, 'probe hooks absent before stale-response test', initial);
        const picks = [...new Set(initial.palettes)].filter(id => id !== initial.selected).slice(0, 2);
        if (picks.length < 2) throw new Error('two palettes distinct from current selection are required');
        run.oldPalette = picks[0];
        run.newPalette = picks[1];
        run.compileObservations = {before: initial.compileCount};
        run.stage = 'install-controlled-delay';
        run.patchInfo = await page.evaluate(() => {
          const service = window.__studio_api.core.service;
          const originalMethod = service.compileBlueprint;
          const original = originalMethod.bind(service);
          window.__studio_forced_compile_events = [];
          service.compileBlueprint = async (doc, options) => {
            const palette = doc.palette;
            const delayMs = palette === window.__studio_stale_old ? 700 : 8;
            window.__studio_forced_compile_events.push({event: 'started', palette, delayMs, at: performance.now()});
            await new Promise(resolve => setTimeout(resolve, delayMs));
            const value = original(doc, options);
            window.__studio_forced_compile_events.push({event: 'completed', palette, at: performance.now()});
            return value;
          };
          return {servicePresent: Boolean(service), methodType: typeof service.compileBlueprint, replaced: service.compileBlueprint !== originalMethod, frozen: Object.isFrozen(service)};
        });
        await page.evaluate(old => { window.__studio_stale_old = old; }, run.oldPalette);
        run.stage = 'old-request-start';
        await edit(page, run.oldPalette);
        await waitFor(page, () => (window.__studio_forced_compile_events ?? []).some(e => e.event === 'started'));
        run.compileObservations.afterOldStarted = await compileCount(page);
        await page.waitForTimeout(110);
        run.stage = 'new-request-start';
        await edit(page, run.newPalette);
        await waitFor(page, () => window.__studio_forced_compile_events?.some(e => e.event === 'started' && e.palette !== window.__studio_stale_old));
        await waitForPreview(page, run.newPalette);
        run.assertions.newerPreviewFirst = true;
        run.compileObservations.afterNewPreview = await compileCount(page);
        run.stage = 'old-response-completion';
        await waitFor(page, () => window.__studio_forced_compile_events?.some(e => e.event === 'completed' && e.palette === window.__studio_stale_old), 12000);
        run.assertions.oldResponseCompleted = true;
        const observedPalettes = await page.evaluate(async old => {
          const seen = [];
          const until = performance.now() + 120;
          while (performance.now() < until) {
            const value = window.__studio_api?.state?.session?.lastValid?.doc?.palette ?? null;
            if (value && seen.at(-1) !== value) seen.push(value);
            await new Promise(resolve => setTimeout(resolve, 5));
          }
          return {seen, oldWasApplied: seen.includes(old), selected: window.__studio_api?.state?.document?.doc?.palette ?? null, preview: window.__studio_api?.state?.session?.lastValid?.doc?.palette ?? null, events: window.__studio_forced_compile_events};
        }, run.oldPalette);
        run.observedAfterRace = observedPalettes;
        run.assertions.bothCompilesStarted = (observedPalettes.events.filter(e => e.event === 'started').length === 2);
        run.assertions.oldResponseCompleted = observedPalettes.events.some(e => e.event === 'completed' && e.palette === run.oldPalette);
        run.assertions.staleResponseIgnored = !observedPalettes.oldWasApplied && observedPalettes.selected === run.newPalette && observedPalettes.preview === run.newPalette;
        if (!run.assertions.bothCompilesStarted) fail(`${viewport.id}/stale-two-starts`, 'controlled race did not start exactly two compiles', observedPalettes.events);
        if (!run.assertions.oldResponseCompleted) fail(`${viewport.id}/stale-old-completion`, 'old delayed compile did not complete', observedPalettes.events);
        if (!run.assertions.staleResponseIgnored) fail(`${viewport.id}/stale-response`, 'older response was applied after the newer preview', observedPalettes);
        run.compileObservations.afterRace = await compileCount(page);
        run.requestCounts = {total: requests.length, byResourceType: Object.fromEntries([...new Set(requests.map(r => r.resourceType))].map(type => [type, requests.filter(r => r.resourceType === type).length]))};
        run.stage = 'complete';
        result.denominator.completedChromiumScenarios++;
      } catch (error) {
        run.error = {stage: run.stage, name: error.name, message: error.message};
        run.failureSnapshot = await captureStudioState(page).catch(snapshotError => ({snapshotError: snapshotError.message}));
        run.forcedCompileEvents = await page.evaluate(() => window.__studio_forced_compile_events ?? []).catch(() => []);
        fail(`${viewport.id}/${run.stage}`, error.message, {name: error.name});
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}

await writeFile(`${outputDir}/studio-performance.json`, JSON.stringify(result, null, 2) + '\n');
await writeFile(`${outputDir}/studio-performance.log`, [
  `source_sha=${result.sourceSha}`,
  `chromium=${result.chromium ?? 'unavailable'}`,
  `scenarios=${result.denominator.completedChromiumScenarios}/${result.denominator.expectedChromiumScenarios}`,
  ...result.runs.map(run => `${run.viewport} ${run.scenario}: ${run.error ? `FAIL ${run.error.stage}: ${run.error.message}` : 'observed'}; assertions=${JSON.stringify(run.assertions)}; counts=${JSON.stringify(run.compileObservations ?? {})}`),
  ...result.assertionFailures.map(f => `ASSERTION_FAILURE ${f.stage}: ${f.message}; observed=${JSON.stringify(f.observed)}`),
].join('\n') + '\n');
console.log(JSON.stringify({scenario: result.scenario, denominator: result.denominator, runs: result.runs.map(r => ({viewport: r.viewport, scenario: r.scenario, stage: r.stage, assertions: r.assertions, compileObservations: r.compileObservations, error: r.error ?? null})), assertionFailures: result.assertionFailures}, null, 2));

try {
  assert.equal(result.denominator.completedChromiumScenarios, result.denominator.expectedChromiumScenarios, 'all Chromium scenario cells must execute');
  assert.deepEqual(result.assertionFailures, [], 'all Studio performance assertions must pass');
} catch (error) {
  console.error(`ASSERTION_FAILURE final: ${error.message}`);
  process.exitCode = 1;
}
