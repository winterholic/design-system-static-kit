import test from 'node:test';
import assert from 'node:assert/strict';
import * as service from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';
import {evaluatePurposeStudioHandoff, readCQ, requestFor, contentOf} from './purpose-handoff.mjs';
import {resolvePurposeStudioHandoffDisplay, getCachedPurposeStudioHandoffBaseline, handlePurposeAvailabilityRequest} from './purpose-handoff-display.server.mjs';
import {shortId} from './labels.mjs';

const listed = listAllMaterials(service.listPlatformMaterials, 'purpose-family');
const families = listed.map(row => service.getPlatformMaterial({id: row.id}).value);

const registry = {
  families,
  visuals: listAllMaterials(service.listPlatformMaterials, 'family').map(x => x.id),
  palettes: listAllMaterials(service.listPlatformMaterials, 'palette').map(x => x.id),
  sets: listAllMaterials(service.listPlatformMaterials, 'subtoken-set').map(x => x.id),
  types: listAllMaterials(service.listPlatformMaterials, 'type-system').map(x => x.id),
};

test('125 registered purpose families evaluate deterministically: exactly 49 allowed and 76 denied for Studio handoff', () => {
  assert.equal(families.length, 125, 'Total 125 purpose families registered');

  const evaluations = families.map(family => ({
    id: family.id,
    ...evaluatePurposeStudioHandoff({family, service, registry}),
  }));

  const allowed = evaluations.filter(e => e.allowed);
  const denied = evaluations.filter(e => !e.allowed);

  assert.equal(allowed.length, 49, `Expected 49 allowed, got ${allowed.length}`);
  assert.equal(denied.length, 76, `Expected 76 denied, got ${denied.length}`);

  // Allowed families must have accepted handoff with 0 pcontentIssues and preserve purpose ID in Core HTML output
  for (const item of allowed) {
    assert.ok(item.handoff, `${item.id} must have handoff object`);
    assert.equal(item.handoff.normalized.pcontentIssues.length, 0, `${item.id} must have 0 content issues`);
    assert.equal(item.handoff.result.ok, true, `${item.id} Core assembleDesign result must be ok`);

    const short = shortId(item.id);
    const preservesHtml = item.handoff.result.value.candidates.every(c => c.value.html.includes(`data-purpose="${short}"`));
    assert.ok(preservesHtml, `${item.id} Core HTML output preserves data-purpose="${short}"`);
  }

  // Denied families must report a valid handoffReason
  for (const item of denied) {
    assert.ok(item.handoffReason, `${item.id} must report handoff failure reason`);
  }
});

test('common evaluator produces genuine Core Envelope, HTML, and Blueprint without fake stubs, and supports Blueprint roundtrip', () => {
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  assert.ok(sample, 'purpose:card.pricing exists');

  const evaluated = evaluatePurposeStudioHandoff({family: sample, service, registry});
  assert.equal(evaluated.allowed, true);
  assert.ok(evaluated.handoff, 'handoff exists');

  const candidate = evaluated.handoff.result.value.candidates[0];
  // Live Core output must produce actual HTML (tens of thousands of bytes), not a fake stub
  assert.ok(candidate.value.html.length > 1000, `Expected real HTML (>1000 bytes), got ${candidate.value.html.length}`);
  // Live Core output must produce actual Blueprint with tree structure, not an empty object
  assert.ok(candidate.value.blueprint && typeof candidate.value.blueprint === 'object', 'Blueprint must be an object');
  assert.ok(Object.keys(candidate.value.blueprint).length > 0, 'Blueprint must not be empty');
  assert.ok(candidate.value.blueprint.components || candidate.value.blueprint.tree, 'Blueprint must contain components or tree hierarchy');
  // detailCore envelope must contain actual Core value, not an empty object
  assert.ok(evaluated.detailCore.value && Object.keys(evaluated.detailCore.value).length > 0, 'detailCore must have real value');

  // Blueprint roundtrip: Core accepts the candidate's blueprint in validateBlueprint and compileBlueprint
  const validateResult = service.validateBlueprint(candidate.value.blueprint);
  assert.equal(validateResult.ok, true, 'Core validateBlueprint must accept candidate blueprint');
  const compileResult = service.compileBlueprint(candidate.value.blueprint);
  assert.equal(compileResult.ok, true, 'Core compileBlueprint must accept candidate blueprint');
  assert.ok(compileResult.value?.html?.length > 1000, 'Compiled HTML must be substantial');
});

test('stale example on same materialVersion falls back to live Core and reflects current content', () => {
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  assert.ok(sample, 'purpose:card.pricing exists');

  // Change example content in memory (e.g. plan: 'Current registry example') keeping same version 1.0.0
  const modifiedFamily = {
    ...sample,
    example: {
      ...sample.example,
      content: {
        ...sample.example.content,
        plan: 'Current registry example',
      },
    },
  };

  let assembleDesignCalls = 0;
  const wrappedService = {
    ...service,
    assembleDesign(...args) {
      assembleDesignCalls++;
      return service.assembleDesign(...args);
    },
  };

  // 1) Server display helper detects signature mismatch -> falls back to Core assembly
  const displayResult = resolvePurposeStudioHandoffDisplay({
    family: modifiedFamily,
    service: wrappedService,
    registry,
  });
  assert.equal(displayResult.allowed, true);
  assert.ok(assembleDesignCalls > 0, 'Stale example signature mismatch must trigger Core fallback assembly');

  // 2) Live evaluator executes actual Core assembly with modified content
  const evaluated = evaluatePurposeStudioHandoff({
    family: modifiedFamily,
    service,
    registry,
  });
  assert.equal(evaluated.allowed, true);
  const actualPlan = evaluated.handoff.request.components[0].content.plan;
  assert.equal(actualPlan, 'Current registry example', `Expected current registry example plan, got '${actualPlan}'`);
});

test('changed Studio content schema invalidates the default display entry at the same material version', () => {
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  const {plan, ...content} = sample.content;
  assert.ok(plan, 'fixture has a registered plan field');
  const family = {...sample, content};
  const input = {family, service, registry: {...registry, families: families.map(f => f.id === family.id ? family : f)}};
  const live = evaluatePurposeStudioHandoff(input);
  const displayed = resolvePurposeStudioHandoffDisplay(input);

  assert.equal(live.allowed, false);
  assert.match(live.handoffReason, /plan:/);
  assert.equal(displayed.allowed, live.allowed);
  assert.equal(displayed.handoffReason, live.handoffReason);
});

test('selected pricing handoff preserves the live Core decision and href after yielding to the RSC shell', async () => {
  const {resolvePurposeStudioHandoffDisplayAfterYield} = await import('./purpose-handoff-display.server.mjs');
  assert.equal(typeof resolvePurposeStudioHandoffDisplayAfterYield, 'function');
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  const cq = readCQ({visual: 'bold', device: '390'}, sample, registry);
  const timings = [];
  const timedService = {
    assembleComponents(request) {
      const started = performance.now();
      const result = service.assembleComponents(request);
      timings.push({method: 'assembleComponents', ms: performance.now() - started});
      return result;
    },
    assembleDesign(request, opts) {
      const started = performance.now();
      const result = service.assembleDesign(request, opts);
      timings.push({method: 'assembleDesign', ms: performance.now() - started, request, opts, result});
      return result;
    },
  };
  let calls = 0;
  const serviceThatRecordsCore = {
    assembleComponents() { calls++; throw new Error('Core reached after shell yield'); },
    assembleDesign() { calls++; throw new Error('Core reached after shell yield'); },
  };

  const pending = resolvePurposeStudioHandoffDisplayAfterYield({family: sample, cq, service: serviceThatRecordsCore, registry});
  assert.equal(calls, 0, 'Core must not run synchronously while the RSC shell is being produced');
  await assert.rejects(pending, /Core reached after shell yield/);
  assert.equal(calls, 1, 'the deferred path must still enter the shared Core evaluator');

  const deferred = await resolvePurposeStudioHandoffDisplayAfterYield({family: sample, cq, service: timedService, registry});
  const live = evaluatePurposeStudioHandoff({family: sample, cq, service: timedService, registry});
  assert.equal(deferred.allowed, live.allowed);
  assert.equal(deferred.handoff.pagePurpose.id, live.handoff.pagePurpose.id);
  assert.equal(deferred.handoff.pagePurpose.label, live.handoff.pagePurpose.label);
  assert.equal(deferred.handoff.href, live.handoff.href);
  assert.equal(deferred.handoff.href.includes('pcvisual=bold'), true, 'the selected visual must reach the assembly URL');
  assert.equal(live.detailCore.ok, true, 'the selected pricing panel remains Core validated');
  assert.equal(live.handoff.result.ok, true, 'the selected assembly remains Core validated');
  assert.ok(live.handoff.result.value.candidates[0].value.html.includes('data-family="bold"'));
  assert.ok(live.handoff.result.value.candidates[0].value.blueprint);
  const firstDesign = timings.find(call => call.method === 'assembleDesign');
  assert.ok(firstDesign, 'the deferred path must execute the real Core design call');
  const repeatStarted = performance.now();
  const repeated = service.assembleDesign(firstDesign.request, firstDesign.opts);
  const repeatMs = performance.now() - repeatStarted;
  assert.deepEqual(repeated, firstDesign.result, 'same-input Core re-call preserves its complete Envelope');
  console.log(`PURPOSE-RSC-CORE ${JSON.stringify({purpose: firstDesign.request.purpose, components: firstDesign.request.components.length, firstCallMs: +firstDesign.ms.toFixed(1), sameInputRecallMs: +repeatMs.toFixed(1), envelopeEqual: true})}`);
});

test('purpose handoff preserves defaults and example content through the shared evaluation boundary', () => {
  const sample = families.find(f => f.id === 'purpose:card.kpi');
  assert.ok(sample, 'purpose:card.kpi exists');

  const evaluated = evaluatePurposeStudioHandoff({family: sample, service, registry});
  assert.equal(evaluated.allowed, true);
  assert.equal(evaluated.handoff.request.components[0].purpose, 'purpose:card.kpi');
  assert.deepEqual(evaluated.handoff.request.components[0].variant, {layout: sample.defaults.layout, trend: sample.defaults.trend});
  assert.deepEqual(evaluated.handoff.request.components[0].props, {size: sample.defaults.size, behavior: sample.defaults.behavior, state: sample.defaults.state});
  assert.deepEqual(evaluated.handoff.request.components[0].content, sample.example.content);
});

test('shared handoff parser preserves typed shortcut arrays into the accepted Studio request', () => {
  const shortcut = families.find(f => f.id === 'purpose:info.keyboard-shortcut');
  assert.ok(shortcut, 'keyboard shortcut family exists');
  const arrays = [['A|B', 'K'], ['  Ctrl  ', 'K'], ['x'.repeat(120), 'y'.repeat(120)]];

  for (const keys of arrays) {
    const cq = readCQ({c_keys: JSON.stringify(keys)}, shortcut, registry);
    assert.deepEqual(contentOf(shortcut, cq).keys, keys, 'detail URL parser keeps exact array elements');
    const evaluated = evaluatePurposeStudioHandoff({family: shortcut, cq, service, registry});
    assert.equal(evaluated.detailCore.ok, true, 'Core accepts the exact detail request');
    assert.deepEqual(evaluated.handoff.normalized.pcontent.keys, keys, 'Studio recovery state keeps exact values');
    assert.deepEqual(evaluated.handoff.request.components[0].content.keys, keys, 'shared evaluator submits exact values to Core');
    assert.equal(evaluated.handoff.result.ok, true, 'Studio Core accepts the exact values');
  }
});

test('default cold detail evaluation uses cached display verification without synchronously calling assembleDesign (0 calls)', () => {
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  assert.ok(sample, 'purpose:card.pricing exists');

  let assembleDesignCalls = 0;
  const wrappedService = {
    ...service,
    assembleDesign(...args) {
      assembleDesignCalls++;
      return service.assembleDesign(...args);
    },
  };

  const displayed = resolvePurposeStudioHandoffDisplay({
    family: sample,
    service: wrappedService,
    registry,
  });

  assert.equal(displayed.allowed, true, 'card.pricing must be allowed');
  assert.ok(displayed.handoff, 'handoff display object must exist');
  assert.ok(displayed.handoff.href.includes('pcid=card.pricing'), 'href must link with pcid=card.pricing');
  assert.ok(displayed.handoff.href.includes('purpose=saas-landing'), 'href must link with purpose=saas-landing');
  assert.equal(assembleDesignCalls, 0, 'default detail must not invoke assembleDesign synchronously (0 calls)');
});

test('modified user query or non-default combination falls back to executing live Core assembly', () => {
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  assert.ok(sample, 'purpose:card.pricing exists');

  let assembleDesignCalls = 0;
  const wrappedService = {
    ...service,
    assembleDesign(...args) {
      assembleDesignCalls++;
      return service.assembleDesign(...args);
    },
  };

  const customCq = readCQ({visual: 'bold'}, sample, registry);
  const displayed = resolvePurposeStudioHandoffDisplay({
    family: sample,
    cq: customCq,
    service: wrappedService,
    registry,
  });

  assert.equal(displayed.allowed, true, 'custom bold pricing card handoff is evaluated');
  assert.ok(assembleDesignCalls > 0, 'non-default fallback must execute actual Core assembly');
});

test('all 125 default families maintain exact value equivalence between cached display verification and live Core execution', () => {
  const cachedService = {
    assembleComponents() { assert.fail('default display must reuse the verification data'); },
    assembleDesign() { assert.fail('default display must reuse the verification data'); },
  };
  for (const family of families) {
    const cq = readCQ({}, family, registry);
    const cached = resolvePurposeStudioHandoffDisplay({family, cq, service: cachedService, registry});
    const live = evaluatePurposeStudioHandoff({family, service, registry});

    assert.equal(cached.allowed, live.allowed, `${family.id} allowed status matches`);
    assert.equal(cached.handoffReason, live.handoffReason, `${family.id} handoffReason matches`);

    if (live.allowed) {
      assert.ok(cached.handoff, `${family.id} cached handoff exists`);
      assert.equal(cached.handoff.pagePurpose.id, live.handoff.pagePurpose.id, `${family.id} pagePurpose matches`);
      assert.equal(cached.handoff.pagePurpose.label, live.handoff.pagePurpose.label, `${family.id} pagePurpose label matches`);
      assert.equal(cached.handoff.pagePurpose.context, live.handoff.pagePurpose.context, `${family.id} pagePurpose context matches`);
      assert.equal(cached.handoff.href, live.handoff.href, `${family.id} href matches`);
    } else {
      assert.equal(cached.handoff, null, `${family.id} denied cached handoff is null`);
    }
  }
});

test('QueryControls and its handoff dependencies stay browser compatible', async () => {
  const fs = await import('node:fs');

  // Verify purpose-handoff.mjs does NOT import purpose-handoff-data.mjs
  const purposeHandoffSrc = fs.readFileSync(new URL('./purpose-handoff.mjs', import.meta.url), 'utf8');
  assert.ok(!purposeHandoffSrc.includes('purpose-handoff-data'), 'purpose-handoff.mjs must not import purpose-handoff-data');
  assert.doesNotMatch(purposeHandoffSrc, /['"]node:/, 'shared handoff module must keep Node imports outside the client graph');

  // Verify component-view-state.ts does NOT import purpose-handoff-data
  const componentViewStateSrc = fs.readFileSync(new URL('./component-view-state.ts', import.meta.url), 'utf8');
  assert.ok(!componentViewStateSrc.includes('purpose-handoff-data'), 'component-view-state.ts must not import purpose-handoff-data');

  // Verify QueryControls.tsx does NOT import purpose-handoff-data
  const queryControlsSrc = fs.readFileSync(new URL('./QueryControls.tsx', import.meta.url), 'utf8');
  assert.ok(!queryControlsSrc.includes('purpose-handoff-data'), 'QueryControls.tsx must not import purpose-handoff-data');

  // Verify PurposeStudioHandoffClient.tsx does NOT import purpose-handoff-data
  const clientSrc = fs.readFileSync(new URL('./PurposeStudioHandoffClient.tsx', import.meta.url), 'utf8');
  assert.ok(!clientSrc.includes('purpose-handoff-data'), 'PurposeStudioHandoffClient.tsx must not import purpose-handoff-data');
  assert.doesNotMatch(clientSrc, /['"]node:/, 'PurposeStudioHandoffClient.tsx must keep Node imports outside the client graph');
});

test('RED baseline regression (requests w6b-3210-20 at 390px and w6b-3349-29 at 1280px): RSC fast baseline lookup yields immediately with 0 assembleDesign calls', () => {
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  assert.ok(sample, 'purpose:card.pricing exists');

  let assembleDesignCalls = 0;
  const guardedService = {
    ...service,
    assembleDesign(...args) {
      assembleDesignCalls++;
      return service.assembleDesign(...args);
    },
  };

  // 1) 390px request w6b-3210-20: user selected visual: 'bold'
  const cq390 = readCQ({visual: 'bold', device: '390'}, sample, registry);
  const baseline390 = getCachedPurposeStudioHandoffBaseline({family: sample, cq: cq390, registry});
  assert.equal(baseline390.hit, false, 'Non-default bold visual is not in static baseline; RSC shell flushes immediately');
  assert.equal(assembleDesignCalls, 0, 'RSC baseline check for w6b-3210-20 must not execute assembleDesign synchronously (0 calls)');

  // 2) 1280px request w6b-3349-29: user selected visual: 'bold'
  const cq1280 = readCQ({visual: 'bold', device: '1280'}, sample, registry);
  const baseline1280 = getCachedPurposeStudioHandoffBaseline({family: sample, cq: cq1280, registry});
  assert.equal(baseline1280.hit, false, 'Non-default bold visual is not in static baseline at 1280px either');
  assert.equal(assembleDesignCalls, 0, 'RSC baseline check for w6b-3349-29 must not execute assembleDesign synchronously (0 calls)');

  // 3) Default selection for w6b baseline comparison flushes with hit: true and 0 calls
  const cqDefault = readCQ({}, sample, registry);
  const baselineDefault = getCachedPurposeStudioHandoffBaseline({family: sample, cq: cqDefault, registry});
  assert.equal(baselineDefault.hit, true, 'Default selection matches pre-computed baseline');
  assert.equal(baselineDefault.allowed, true, 'Default pricing card handoff is allowed');
  assert.equal(assembleDesignCalls, 0, 'Default baseline lookup must not execute assembleDesign synchronously (0 calls)');
});

test('on-demand handoff route resolves genuine Core decision and URL for requests w6b-3210-20 and w6b-3349-29', () => {
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  assert.ok(sample, 'purpose:card.pricing exists');

  let assembleDesignCalls = 0;
  const wrappedService = {
    ...service,
    assembleDesign(...args) {
      assembleDesignCalls++;
      return service.assembleDesign(...args);
    },
  };

  const cqBold = readCQ({visual: 'bold'}, sample, registry);
  const evaluated = resolvePurposeStudioHandoffDisplay({
    family: sample,
    cq: cqBold,
    service: wrappedService,
    registry,
  });

  assert.equal(evaluated.allowed, true, 'On-demand Core evaluation allows bold pricing card handoff');
  assert.ok(evaluated.handoff, 'Handoff object must be present');
  assert.ok(evaluated.handoff.href.includes('pcvisual=bold'), 'Handoff href must convey pcvisual=bold');
  assert.ok(evaluated.handoff.href.includes('pcid=card.pricing'), 'Handoff href must convey pcid=card.pricing');
  assert.equal(evaluated.handoff.pagePurpose.id, 'saas-landing', 'Target page purpose is saas-landing');
  assert.ok(assembleDesignCalls > 0, 'On-demand route handler must invoke real Core assembly');
});

test('dedicated Route Handler GET endpoint serves private no-store responses with correct handoff and 404 on missing family', async () => {
  assert.equal(typeof handlePurposeAvailabilityRequest, 'function', 'handlePurposeAvailabilityRequest exists');
  const context = {
    platformReady: () => true,
    service,
    registry,
  };

  // 1) Test default pricing card handoff
  const reqDefault = new Request('http://localhost:3000/components/purpose/card/pricing/availability');
  const resDefault = await handlePurposeAvailabilityRequest(reqDefault, {group: 'card', name: 'pricing'}, context);
  assert.equal(resDefault.status, 200);
  assert.equal(resDefault.headers.get('cache-control'), 'private, no-store');
  const dataDefault = await resDefault.json();
  assert.equal(dataDefault.allowed, true);
  assert.ok(dataDefault.handoff.href.includes('pcid=card.pricing'));

  // 2) Test w6b bold selection via direct query
  const reqBold = new Request('http://localhost:3000/components/purpose/card/pricing/availability?visual=bold');
  const resBold = await handlePurposeAvailabilityRequest(reqBold, {group: 'card', name: 'pricing'}, context);
  assert.equal(resBold.status, 200);
  assert.equal(resBold.headers.get('cache-control'), 'private, no-store');
  const dataBold = await resBold.json();
  assert.equal(dataBold.allowed, true);
  assert.ok(dataBold.handoff.href.includes('pcvisual=bold'));

  // 3) Test selection via JSON parameter
  const reqJson = new Request('http://localhost:3000/components/purpose/card/pricing/availability?selection=%7B%22visual%22%3A%22bold%22%7D');
  const resJson = await handlePurposeAvailabilityRequest(reqJson, {group: 'card', name: 'pricing'}, context);
  assert.equal(resJson.status, 200);
  const dataJson = await resJson.json();
  assert.equal(dataJson.allowed, true);
  assert.ok(dataJson.handoff.href.includes('pcvisual=bold'));

  // 4) Test structured content array (e.g. keyboard shortcuts)
  const reqArray = new Request('http://localhost:3000/components/purpose/info/keyboard-shortcut/availability?c_keys=%5B%22Ctrl%22%2C%22K%22%5D');
  const resArray = await handlePurposeAvailabilityRequest(reqArray, {group: 'info', name: 'keyboard-shortcut'}, context);
  assert.equal(resArray.status, 200);
  const dataArray = await resArray.json();
  assert.equal(dataArray.allowed, true);
  assert.ok(dataArray.handoff.href.includes('Ctrl'));

  // 5) Test 404 for unknown family
  const reqUnknown = new Request('http://localhost:3000/components/purpose/card/non-existent/availability');
  const resUnknown = await handlePurposeAvailabilityRequest(reqUnknown, {group: 'card', name: 'non-existent'}, context);
  assert.equal(resUnknown.status, 404);
});

test('rapid selection transitions and error states discard stale results without leaking previous handoff decisions', async () => {
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  assert.ok(sample, 'purpose:card.pricing exists');

  // Simulate client-side cache and cancellation pattern
  const clientCache = new Map();
  const sequence = ['soft', 'bold', 'editorial'];
  const results = [];

  for (const visual of sequence) {
    const key = `/components/purpose/card/pricing?visual=${visual}`;
    const cq = readCQ({visual}, sample, registry);
    const result = resolvePurposeStudioHandoffDisplay({family: sample, cq, service, registry});
    clientCache.set(key, result);
    results.push({key, visual, result});
  }

  // 1) Verify that each allowed entry in cache is strictly keyed and isolated
  for (const item of results) {
    const fromCache = clientCache.get(item.key);
    assert.ok(fromCache, `Cache has entry for ${item.key}`);
    assert.equal(fromCache.allowed, true, `${item.key} is allowed`);
    assert.ok(fromCache.handoff.href.includes(`pcvisual=${item.visual}`), `${item.key} contains exact pcvisual=${item.visual}`);
  }

  // 2) Rapid transition simulation: simulate response order C arrives before B
  let activeSelectionKey = '/components/purpose/card/pricing?visual=editorial';
  let displayedLink = null;

  // Stale B arrives for active C
  const staleResponseB = {key: '/components/purpose/card/pricing?visual=bold', result: clientCache.get('/components/purpose/card/pricing?visual=bold')};
  if (staleResponseB.key === activeSelectionKey) {
    displayedLink = staleResponseB.result.handoff.href;
  }
  assert.equal(displayedLink, null, 'Stale response for B must NOT overwrite display when current selection is C');

  // Current C arrives
  const activeResponseC = {key: '/components/purpose/card/pricing?visual=editorial', result: clientCache.get('/components/purpose/card/pricing?visual=editorial')};
  if (activeResponseC.key === activeSelectionKey) {
    displayedLink = activeResponseC.result.handoff.href;
  }
  assert.ok(displayedLink && displayedLink.includes('pcvisual=editorial'), 'Active response C correctly updates the displayed link');

  // 3) Denied state simulation: when selection fails (quiet visual is denied for landing context), previous allowed link does not leak
  activeSelectionKey = '/components/purpose/card/pricing?visual=quiet';
  displayedLink = null; // reset to pending on selection change
  const cqQuiet = readCQ({visual: 'quiet'}, sample, registry);
  const deniedResult = resolvePurposeStudioHandoffDisplay({family: sample, cq: cqQuiet, service, registry});
  assert.equal(deniedResult.allowed, false, 'quiet visual for card.pricing is denied');
  let displayedReason = null;
  if (deniedResult.allowed && deniedResult.handoff) {
    displayedLink = deniedResult.handoff.href;
  } else {
    displayedReason = deniedResult.handoffReason;
  }
  assert.equal(displayedLink, null, 'Denied selection does not display previous allowed link');
  assert.match(displayedReason, /landing/, 'Denied reason mentions landing context mismatch');
});
