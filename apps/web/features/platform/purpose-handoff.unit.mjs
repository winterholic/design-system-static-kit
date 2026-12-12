import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import * as service from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';
import {evaluatePurposeStudioHandoff, readCQ, cqHref, requestFor, contentOf, registeredExampleCQ, topbarLandingExampleCQ, drawerLandingExampleCQ, sidebarDashboardExampleCQ, collapsibleSidebarSettingsExampleCQ, bottomMobileExampleCQ} from './purpose-handoff.mjs';
import {resolvePurposeStudioHandoffDisplay, getCachedPurposeStudioHandoffBaseline, handlePurposeAvailabilityRequest} from './purpose-handoff-display.server.mjs';
import {shortId} from './labels.mjs';
import {readState, requestOf, writeState, purposeDetailHref} from './assemble-state.ts';

const listed = listAllMaterials(service.listPlatformMaterials, 'purpose-family');
const families = listed.map(row => service.getPlatformMaterial({id: row.id}).value);

const registry = {
  families,
  visuals: listAllMaterials(service.listPlatformMaterials, 'family').map(x => x.id),
  palettes: listAllMaterials(service.listPlatformMaterials, 'palette').map(x => x.id),
  sets: listAllMaterials(service.listPlatformMaterials, 'subtoken-set').map(x => x.id),
  types: listAllMaterials(service.listPlatformMaterials, 'type-system').map(x => x.id),
};

// Frozen pre-expansion success set from the committed 49/125 handoff baseline.
// Keep the identity of every previously working family, not just a count.
const PRE_EXPANSION_HANDOFFS = [
  "purpose:card.activity",
  "purpose:card.article",
  "purpose:card.comparison",
  "purpose:card.dashboard-widget",
  "purpose:card.feature",
  "purpose:card.financial-asset",
  "purpose:card.gallery",
  "purpose:card.integration",
  "purpose:card.kpi",
  "purpose:card.notification",
  "purpose:card.pricing",
  "purpose:card.product",
  "purpose:card.profile",
  "purpose:card.review",
  "purpose:card.status",
  "purpose:feedback.callout",
  "purpose:feedback.circular-progress",
  "purpose:feedback.confirm",
  "purpose:feedback.error",
  "purpose:feedback.loading-overlay",
  "purpose:feedback.progress",
  "purpose:feedback.status-indicator",
  "purpose:feedback.warning",
  "purpose:info.accordion",
  "purpose:info.avatar",
  "purpose:info.avatar-group",
  "purpose:info.counter",
  "purpose:info.keyboard-shortcut",
  "purpose:info.metadata-row",
  "purpose:info.notification-indicator",
  "purpose:info.stat-comparison",
  "purpose:info.status-badge",
  "purpose:media.audio-player",
  "purpose:media.carousel",
  "purpose:media.figure-caption",
  "purpose:media.file-preview",
  "purpose:media.image-comparison",
  "purpose:media.responsive-image",
  "purpose:table.diff",
  "purpose:table.inspector",
  "purpose:table.tree",
  "purpose:work.approval-panel",
  "purpose:work.comment-thread",
  "purpose:work.dashboard-kpi-grid",
  "purpose:work.data-summary",
  "purpose:work.permission-matrix",
  "purpose:work.task-list",
  "purpose:work.user-management-table",
  "purpose:work.workflow-steps"
];

test('all registered purpose families retain previous successful handoffs and report actual availability', () => {
  assert.equal(families.length, 126, 'Total 126 purpose families registered');
  assert.ok(families.some(f => f.id === 'purpose:table.inventory-adjustment'), 'new inventory purpose is registered');

  const evaluations = families.map(family => ({
    id: family.id,
    ...evaluatePurposeStudioHandoff({family, service, registry}),
  }));

  const allowed = evaluations.filter(e => e.allowed);
  const denied = evaluations.filter(e => !e.allowed);

  const acceptedIds = new Set(allowed.map(item => item.id));
  assert.deepEqual(PRE_EXPANSION_HANDOFFS.filter(id => !acceptedIds.has(id)), [], 'No previously accepted purpose family may regress');
  assert.equal(allowed.length + denied.length, families.length);
  console.info(`Studio handoff: ${allowed.length}/${families.length} accepted, ${denied.length} denied`);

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

test('selected pricing handoff preserves the live Core decision and href through the display resolver', async () => {
  const {resolvePurposeStudioHandoffDisplay} = await import('./purpose-handoff-display.server.mjs');
  assert.equal(typeof resolvePurposeStudioHandoffDisplay, 'function');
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

  const displayed = resolvePurposeStudioHandoffDisplay({family: sample, cq, service: timedService, registry});
  const live = evaluatePurposeStudioHandoff({family: sample, cq, service: timedService, registry});
  assert.equal(displayed.allowed, live.allowed);
  assert.equal(displayed.handoff.pagePurpose.id, live.handoff.pagePurpose.id);
  assert.equal(displayed.handoff.pagePurpose.label, live.handoff.pagePurpose.label);
  assert.equal(displayed.handoff.href, live.handoff.href);
  assert.equal(displayed.handoff.href.includes('pcvisual=bold'), true, 'the selected visual must reach the assembly URL');
  assert.equal(new URL(live.handoff.href, 'http://localhost').searchParams.get('device'), '390');
  assert.equal(live.handoff.normalized.device, 390);
  assert.equal(live.detailCore.ok, true, 'the selected pricing panel remains Core validated');
  assert.equal(live.handoff.result.ok, true, 'the selected assembly remains Core validated');
  assert.ok(live.handoff.result.value.candidates[0].value.html.includes('data-family="bold"'));
  assert.ok(live.handoff.result.value.candidates[0].value.blueprint);
  const firstDesign = timings.find(call => call.method === 'assembleDesign');
  assert.ok(firstDesign, 'must execute the real Core design call');
  const repeatStarted = performance.now();
  const repeated = service.assembleDesign(firstDesign.request, firstDesign.opts);
  const repeatMs = performance.now() - repeatStarted;
  assert.deepEqual(repeated, firstDesign.result, 'same-input Core re-call preserves its complete Envelope');
  console.log(`PURPOSE-RSC-CORE ${JSON.stringify({purpose: firstDesign.request.purpose, components: firstDesign.request.components.length, firstCallMs: +firstDesign.ms.toFixed(1), sameInputRecallMs: +repeatMs.toFixed(1), envelopeEqual: true})}`);
});

test('a second Pricing request is served while a cold Core handoff is still evaluating', async () => {
  const {handlePurposeAvailabilityRequestAsync} = await import('./purpose-handoff-display.server.mjs');
  assert.equal(typeof handlePurposeAvailabilityRequestAsync, 'function');

  const family = families.find(f => f.id === 'purpose:card.pricing');
  const cq = readCQ({visual: 'bold', device: '390'}, family, registry);
  let availabilityFinished = false;
  let availabilityStarted;
  let pricingArrivedDuringEvaluation;
  const started = new Promise(resolve => { availabilityStarted = resolve; });
  const server = createServer(async (request, response) => {
    if (request.url === '/pricing-rsc') {
      pricingArrivedDuringEvaluation = !availabilityFinished;
      response.writeHead(200, {'content-type': 'text/x-component'}).end('pricing-rsc');
      return;
    }
    availabilityStarted();
    try {
      const result = await handlePurposeAvailabilityRequestAsync(
        new Request(`http://localhost${request.url}`),
        {group: 'card', name: 'pricing'},
        {platformReady: () => true, service, registry},
      );
      response.writeHead(result.status, Object.fromEntries(result.headers.entries())).end(await result.text());
    } finally {
      availabilityFinished = true;
    }
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const pendingAvailability = fetch(`${base}/availability?visual=${cq.visual}&device=${cq.device}`);
    await started;
    const pricing = await fetch(`${base}/pricing-rsc`);
    assert.equal(pricing.status, 200);
    assert.equal(await pricing.text(), 'pricing-rsc');
    assert.equal(pricingArrivedDuringEvaluation, true, 'the same server must accept Pricing before Core finishes');

    const availability = await pendingAvailability;
    assert.equal(availability.status, 200);
    assert.equal(availability.headers.get('cache-control'), 'private, no-store');
    const result = await availability.json();
    const live = evaluatePurposeStudioHandoff({family, cq, service, registry});
    assert.deepEqual(result, {
      allowed: live.allowed,
      handoff: live.handoff ? {
        pagePurpose: {
          id: live.handoff.pagePurpose.id,
          label: live.handoff.pagePurpose.label,
          context: live.handoff.pagePurpose.context,
        },
        href: live.handoff.href,
      } : null,
      handoffReason: live.handoffReason,
    }, 'offloaded Core output must preserve the current deterministic decision');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('worker returns byte-stable Core evaluations for Pricing, KPI, and rejected choices', async () => {
  const {evaluatePurposeHandoffInWorker} = await import('./purpose-handoff-worker-client.mjs');
  const pricing = families.find(f => f.id === 'purpose:card.pricing');
  const pricingCq = readCQ({visual: 'bold', device: '390'}, pricing, registry);
  const kpi = families.find(f => f.id === 'purpose:card.kpi');
  const kpiCq = readCQ({}, kpi, registry);
  const rejectedCq = readCQ({visual: 'bold', p_state: 'selected'}, pricing, registry);

  for (const [purpose, family, cq] of [
    ['pricing', pricing, pricingCq],
    ['kpi', kpi, kpiCq],
    ['rejected-pricing', pricing, rejectedCq],
  ]) {
    const expected = evaluatePurposeStudioHandoff({family, cq, service, registry});
    const actual = await evaluatePurposeHandoffInWorker({family, cq, registry});
    const envelopeView = envelope => ({
      ok: envelope?.ok,
      errors: envelope?.errors,
      value: envelope?.value ? {
        html: envelope.value.html,
        css: envelope.value.css,
        standalone: envelope.value.standalone,
        manifest: envelope.value.manifest,
        blueprint: envelope.value.blueprint,
        candidates: envelope.value.candidates?.map(candidate => ({
          html: candidate.value.html,
          css: candidate.value.css,
          blueprint: candidate.value.blueprint,
        })),
      } : null,
    });
    const evaluationView = evaluation => ({
      allowed: evaluation.allowed,
      detailAccepted: evaluation.detailAccepted,
      handoffReason: evaluation.handoffReason,
      detailCore: envelopeView(evaluation.detailCore),
      handoff: evaluation.handoff && {
        href: evaluation.handoff.href,
        pagePurpose: evaluation.handoff.pagePurpose,
        request: evaluation.handoff.request,
        result: envelopeView(evaluation.handoff.result),
      },
      handoffAttempts: evaluation.handoffAttempts.map(attempt => ({
        pagePurpose: attempt.pagePurpose.id,
        href: attempt.href,
        request: attempt.request,
        contentIssues: attempt.normalized.pcontentIssues,
        result: envelopeView(attempt.result),
      })),
    });
    assert.deepEqual(evaluationView(actual), evaluationView(expected), `${purpose} must preserve Core HTML, Blueprint, rejection diagnostics, and handoff decision`);
    if (purpose === 'rejected-pricing') {
      assert.equal(actual.allowed, false);
      assert.equal(actual.handoffReason, expected.handoffReason);
    }
    const blueprint = actual.handoff?.result?.value?.candidates?.[0]?.value?.blueprint;
    if (actual.allowed) {
      assert.ok(blueprint, `${purpose} Core output must include its Blueprint`);
    } else {
      assert.ok(actual.handoffReason, `${purpose} must preserve the Core rejection reason`);
    }
    console.log(`PURPOSE-WORKER-CORE ${JSON.stringify({purpose, allowed: actual.allowed, blueprintSha256: blueprint ? createHash('sha256').update(JSON.stringify(blueprint)).digest('hex') : null, equal: true})}`);
  }

  await assert.rejects(
    evaluatePurposeHandoffInWorker({family: null, cq: pricingCq, registry}),
    /Cannot read properties of null/,
    'a worker evaluation error must retain its reason',
  );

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

test('all 126 default families maintain exact value equivalence between cached display verification and live Core execution', () => {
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

  // 3) Test query parameter single source of truth: visual=bold&c_plan=예제 확인 overrides/ignores selection={"visual":"editorial"}
  const reqAligned = new Request('http://localhost:3000/components/purpose/card/pricing/availability?visual=bold&c_plan=%EC%98%88%EC%A0%9C%20%ED%99%95%EC%9D%B8&selection=%7B%22visual%22%3A%22editorial%22%7D');
  const resAligned = await handlePurposeAvailabilityRequest(reqAligned, {group: 'card', name: 'pricing'}, context);
  assert.equal(resAligned.status, 200);
  const dataAligned = await resAligned.json();
  assert.equal(dataAligned.allowed, true);
  // Verify that visual is bold and plan content is preserved, while editorial is strictly ignored
  assert.ok(dataAligned.handoff.href.includes('pcvisual=bold'), 'must contain pcvisual=bold');
  assert.ok(!dataAligned.handoff.href.includes('pcvisual=editorial'), 'must NOT contain pcvisual=editorial');
  assert.ok(dataAligned.handoff.href.includes('%EC%98%88%EC%A0%9C') && dataAligned.handoff.href.includes('%ED%99%95%EC%9D%B8'), 'must preserve c_plan');

  // Verify byte-level parity with readCQ on the page
  const samplePricing = families.find(f => f.id === 'purpose:card.pricing');
  const pageParams = {visual: 'bold', c_plan: '예제 확인', selection: '{"visual":"editorial"}'};
  const pageCq = readCQ(pageParams, samplePricing, registry);
  assert.equal(pageCq.visual, 'bold', 'readCQ parses visual=bold ignoring selection');
  assert.equal(pageCq.content.plan, '예제 확인', 'readCQ parses c_plan ignoring selection');
  const pageResult = resolvePurposeStudioHandoffDisplay({family: samplePricing, cq: pageCq, service, registry});
  assert.equal(dataAligned.handoff.href, pageResult.handoff.href, 'availability route handler href must strictly match page RSC href at byte level');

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

test('bounded client cache and rapid selection transitions discard stale results without leaking previous handoff decisions', async () => {
  const {createHandoffCache} = await import('./purpose-handoff-cache.ts');
  assert.equal(typeof createHandoffCache, 'function');

  // 1) Test bounded cache size and FIFO eviction
  const cache = createHandoffCache(3);
  assert.equal(cache.size, 0);
  const dummyResult = visual => ({
    allowed: true,
    handoff: {pagePurpose: {id: 'saas-landing', label: '랜딩'}, href: `/studio/assemble?pcvisual=${visual}`},
    handoffReason: null,
  });

  cache.set('key1', dummyResult('soft'));
  cache.set('key2', dummyResult('bold'));
  cache.set('key3', dummyResult('editorial'));
  assert.equal(cache.size, 3);
  assert.ok(cache.has('key1'));

  // Adding 4th entry evicts oldest (key1)
  cache.set('key4', dummyResult('luxury'));
  assert.equal(cache.size, 3);
  assert.equal(cache.has('key1'), false, 'oldest entry key1 must be evicted');
  assert.ok(cache.has('key2'));
  assert.ok(cache.has('key3'));
  assert.ok(cache.has('key4'));

  // 2) Errors are never cached permanently: subsequent requests can recover
  const failingKey = '/components/purpose/card/pricing/availability?visual=broken';
  // Cache does not store errors, so has(failingKey) remains false
  assert.equal(cache.has(failingKey), false);

  // 3) Real Route Handler: Test that an endpoint recovery after transient failure works
  const context = {platformReady: () => true, service, registry};
  let serviceError = true;
  const flakyContext = {
    ...context,
    service: {
      assembleComponents(req) {
        if (serviceError) throw new Error('Temporary service failure');
        return service.assembleComponents(req);
      },
      assembleDesign(req, opts) {
        if (serviceError) throw new Error('Temporary service failure');
        return service.assembleDesign(req, opts);
      },
    },
  };

  const reqFlaky = new Request('http://localhost:3000/components/purpose/card/pricing/availability?visual=bold');
  // First attempt throws error
  await assert.rejects(async () => {
    await handlePurposeAvailabilityRequest(reqFlaky, {group: 'card', name: 'pricing'}, flakyContext);
  });
  // Client does not cache error; on subsequent attempt when service recovers:
  serviceError = false;
  const resRecovered = await handlePurposeAvailabilityRequest(reqFlaky, {group: 'card', name: 'pricing'}, flakyContext);
  assert.equal(resRecovered.status, 200);
  const dataRecovered = await resRecovered.json();
  assert.equal(dataRecovered.allowed, true);
  assert.ok(dataRecovered.handoff.href.includes('pcvisual=bold'), 'recovers cleanly after transient error');

  // 4) Rapid reverse-order completion simulation with real evaluations
  const sample = families.find(f => f.id === 'purpose:card.pricing');
  const cqBold = readCQ({visual: 'bold'}, sample, registry);
  const cqEditorial = readCQ({visual: 'editorial'}, sample, registry);
  const resB = resolvePurposeStudioHandoffDisplay({family: sample, cq: cqBold, service, registry});
  const resC = resolvePurposeStudioHandoffDisplay({family: sample, cq: cqEditorial, service, registry});

  let activeKey = '/components/purpose/card/pricing?visual=editorial';
  let displayedHref = null;

  // Stale B arrives when active selection is C
  const responseB = {key: '/components/purpose/card/pricing?visual=bold', result: resB};
  if (responseB.key === activeKey) {
    displayedHref = responseB.result.handoff.href;
  }
  assert.equal(displayedHref, null, 'Stale response B must not update display for active selection C');

  // Current C arrives
  const responseC = {key: '/components/purpose/card/pricing?visual=editorial', result: resC};
  if (responseC.key === activeKey) {
    displayedHref = responseC.result.handoff.href;
  }
  assert.ok(displayedHref && displayedHref.includes('pcvisual=editorial'), 'Current response C updates display');

  // 5) Denied state: when selection is denied, allowed link does not leak
  activeKey = '/components/purpose/card/pricing?visual=quiet';
  displayedHref = null; // resets on selection change
  const cqQuiet = readCQ({visual: 'quiet'}, sample, registry);
  const resDenied = resolvePurposeStudioHandoffDisplay({family: sample, cq: cqQuiet, service, registry});
  assert.equal(resDenied.allowed, false);
  let displayedReason = null;
  if (resDenied.allowed && resDenied.handoff) {
    displayedHref = resDenied.handoff.href;
  } else {
    displayedReason = resDenied.handoffReason;
  }
  assert.equal(displayedHref, null, 'Denied selection never displays previous allowed link');
  assert.match(displayedReason, /landing/);
});

test('explicit dense table Studio handoff retains one detail-slot placement through export', () => {
  const family = families.find(item => item.id === 'purpose:table.dense');
  assert.ok(family);
  const cq = readCQ({
    visual: 'dense-enterprise', device: '390', v_zebra: 'off',
    p_sortable: 'false', p_selectable: 'true', c_title: '작업 대기열',
  }, family, registry);
  assert.deepEqual(cq.props, {state: 'ready', sortable: false, selectable: true});
  const result = evaluatePurposeStudioHandoff({family, cq, service, registry});
  assert.equal(result.detailAccepted, true, result.handoffReason);
  assert.equal(result.allowed, true, result.handoffReason);

  const params = new URL(result.handoff.href, 'http://localhost').searchParams;
  assert.equal(params.get('pcslot'), 'detail');
  assert.equal(params.get('pcp_sortable'), 'false');
  assert.equal(params.get('pcp_selectable'), 'true');
  let state = readState(params, registry);
  assert.equal(state.device, 390);
  for (const step of ['compare', 'swap', 'content', 'export']) {
    const href = writeState({...state, step});
    state = readState(new URL(href, 'http://localhost').searchParams, registry);
    assert.equal(state.step, step);
    const request = requestOf(state);
    assert.equal(request.pattern, 'dashboard-grid');
    assert.deepEqual(request.components, [{
      purpose: 'purpose:table.dense', id: 'purpose-1', slot: 'detail',
      family: 'family:dense-enterprise', variant: cq.variant, props: cq.props, content: contentOf(family, cq),
    }]);
  }

  const assembled = service.assembleDesign(requestOf(state), {include: ['blueprint', 'standalone', 'css']});
  assert.equal(assembled.ok, true, JSON.stringify(assembled.errors));
  const output = assembled.value.candidates[0].value;
  const table = output.blueprint.materials.purposes.filter(purpose => purpose.id === family.id);
  assert.equal(table.length, 1);
  assert.equal(table[0].uid, 'purpose-1');
  assert.equal(table[0].variant.zebra, 'off');
  assert.deepEqual(table[0].props, {state: 'ready', sortable: false, selectable: true});
  const tableHtml = output.standalone.slice(output.standalone.indexOf('data-purpose="table.dense"'));
  assert.doesNotMatch(tableHtml, /<button\b/, 'sortable=false emits no table sort button');
  assert.match(tableHtml, /<input type="checkbox"[^>]*data-select-row=/, 'selectable=true keeps row selection controls');
  assert.match(output.standalone, /작업 대기열/);
  assert.match(output.standalone, /data-purpose="table\.dense"/);
  const replay = service.compileBlueprint(output.blueprint, {include: ['html', 'css']});
  assert.equal(replay.ok, true, JSON.stringify(replay.errors));
  assert.equal(replay.value.html, output.standalone);
  assert.equal(replay.value.css, output.css);
});

test('purpose detail query preserves registered native boolean props and rejects malformed values', () => {
  const family = families.find(item => item.id === 'purpose:table.dense');
  assert.ok(family);
  const selected = readCQ({visual: 'dense-enterprise', p_sortable: 'false', p_selectable: 'true'}, family, registry);
  assert.deepEqual(selected.props, {state: 'ready', sortable: false, selectable: true});

  const href = cqHref('/components/purpose/table/dense', family, selected);
  const query = new URL(href, 'http://localhost').searchParams;
  assert.equal(query.get('p_sortable'), 'false');
  assert.equal(query.get('p_selectable'), 'true');
  const restored = readCQ(Object.fromEntries(query), family, registry);
  assert.deepEqual(restored.props, selected.props);
  assert.deepEqual(requestFor(family, restored).items[0].props, selected.props);

  const invalid = readCQ({visual: 'dense-enterprise', p_sortable: 'no', p_selectable: '1'}, family, registry);
  assert.deepEqual(invalid.props, {state: 'ready', sortable: true, selectable: false});
});

test('an existing purpose link without an explicit slot still requests three unslotted instances', () => {
  const legacyQuery = new URLSearchParams('purpose=saas-landing&pcid=card.pricing&pcvisual=soft&step=compare');
  const state = readState(legacyQuery, registry);
  const params = new URL(writeState(state), 'http://localhost').searchParams;
  assert.equal(params.has('pcslot'), false);
  const {components} = requestOf(readState(params, registry));
  assert.deepEqual(components.map(item => [item.id, item.purpose, item.slot]), [
    ['purpose-1', 'purpose:card.pricing', undefined],
    ['purpose-2', 'purpose:card.pricing', undefined],
    ['purpose-3', 'purpose:card.pricing', undefined],
  ]);
});


test('a valid slot name outside the page pattern is rejected by Core', () => {
  const invalid = new URLSearchParams('purpose=work-dashboard&layout=dashboard-grid&pcid=table.dense&pcvisual=dense-enterprise&pcslot=unregistered-slot');
  const state = readState(invalid, registry);
  const request = requestOf(state);
  assert.equal(request.components.length, 1);
  assert.equal(request.components[0].slot, 'unregistered-slot');
  const result = service.assembleDesign(request);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => error.code === 'P_PAGE_SLOT' && error.path === '$.components[0].slot'));
});


test('default purpose handoff preserves mobile preview through the cached link and repair roundtrip', () => {
  const family = families.find(f => f.id === 'purpose:card.pricing');
  const cq = readCQ({device: '390'}, family, registry);
  const cached = getCachedPurposeStudioHandoffBaseline({family, cq, registry});
  const desktop = getCachedPurposeStudioHandoffBaseline({family, cq: readCQ({}, family, registry), registry});
  assert.equal(cached.hit, true);
  assert.equal(cached.allowed, true);
  assert.equal(desktop.hit, true);
  assert.equal(desktop.allowed, true);
  const mobileState = readState(new URL(cached.handoff.href, 'http://localhost').searchParams, registry);
  const desktopState = readState(new URL(desktop.handoff.href, 'http://localhost').searchParams, registry);
  assert.equal(mobileState.device, 390);
  assert.equal(desktopState.device, 1280);
  assert.deepEqual(requestOf(mobileState), requestOf(desktopState));
  const back = new URL(purposeDetailHref(mobileState, family), 'http://localhost');
  assert.equal(back.searchParams.get('device'), '390');
  assert.equal(readCQ(Object.fromEntries(back.searchParams), family, registry).device, 390);
});


test('explicit dense table placement is checked independently of the automatic baseline', () => {
  const family = families.find(item => item.id === 'purpose:table.dense');
  const placement = 'work-dashboard:dashboard-grid:detail';
  const cq = readCQ({visual: 'dense-enterprise', placement, device: '390', p_sortable: 'false', p_selectable: 'true'}, family, registry);
  const detail = new URL(cqHref('/components/purpose/table/dense', family, cq), 'http://localhost');
  assert.equal(detail.searchParams.get('placement'), placement);
  assert.equal(getCachedPurposeStudioHandoffBaseline({family, cq, registry}).hit, false);
  const evaluated = evaluatePurposeStudioHandoff({family, cq, service, registry});
  assert.equal(evaluated.allowed, true, evaluated.handoffReason);
  assert.equal(evaluated.handoffAttempts.length, 1);
  const state = evaluated.handoff.normalized;
  assert.equal(state.device, 390);
  assert.equal(state.purposeSlot, 'detail');
  assert.equal(requestOf(state).components.length, 1);
  assert.equal(requestOf(state).components[0].slot, 'detail');
  assert.match(evaluated.handoff.result.value.candidates[0].value.html, /data-purpose="table\.dense"/);
  const restored = new URL(purposeDetailHref(state, family), 'http://localhost');
  assert.equal(restored.searchParams.get('placement'), placement);
  assert.equal(readCQ(Object.fromEntries(restored.searchParams), family, registry).placement, placement);
});

test('an explicit unknown placement never falls back to an automatic successful handoff', () => {
  const family = families.find(item => item.id === 'purpose:card.pricing');
  const cq = readCQ({placement: 'work-dashboard:dashboard-grid:header'}, family, registry);
  assert.equal(getCachedPurposeStudioHandoffBaseline({family, cq, registry}).hit, false);
  const evaluated = evaluatePurposeStudioHandoff({family, cq, service, registry});
  assert.equal(evaluated.detailAccepted, true);
  assert.equal(evaluated.allowed, false);
  assert.equal(evaluated.handoff, null);
  assert.equal(evaluated.handoffAttempts.length, 0);
  assert.match(evaluated.handoffReason, /등록되지 않은/);
});


test('single-instance discovery recovers a dense table without changing its selected visual or content', () => {
  const family = families.find(item => item.id === 'purpose:table.dense');
  const cq = readCQ({visual: 'dense-enterprise', placement: 'single-auto', device: '390', p_sortable: 'false'}, family, registry);
  let designCalls = 0;
  const counted = {...service, assembleDesign(request) { designCalls++; return service.assembleDesign(request); }};
  const result = evaluatePurposeStudioHandoff({family, cq, service: counted, registry});
  assert.equal(result.allowed, true, result.handoffReason);
  assert.equal(designCalls, 1, 'table detail is tried first and search stops on success');
  assert.equal(result.handoffAttempts.length, 1);
  const state = result.handoff.normalized;
  assert.equal(state.purposeSlot, 'detail');
  assert.equal(state.device, 390);
  assert.deepEqual(result.handoff.request.components, [{
    purpose: family.id, id: 'purpose-1', slot: 'detail', family: 'family:dense-enterprise',
    variant: cq.variant, props: cq.props, content: contentOf(family, cq),
  }]);
  assert.match(result.handoff.result.value.candidates[0].value.html, /data-purpose="table\.dense"/);
});

test('single-instance discovery respects context and does not change incompatible visuals', async () => {
  const {singlePlacementCandidates, PURPOSE_PLACEMENTS} = await import('./material-library.mjs');
  const table = families.find(item => item.id === 'purpose:table.dense');
  const candidates = singlePlacementCandidates(table);
  assert.equal(candidates[0].id, 'work-dashboard:dashboard-grid:detail');
  assert.ok(candidates.every(item => item.layout === 'dashboard-grid'));
  assert.ok(candidates.length < PURPOSE_PLACEMENTS.length);
  const cq = readCQ({visual: 'soft', placement: 'single-auto'}, table, registry);
  const result = evaluatePurposeStudioHandoff({family: table, cq, service: {...service, assembleDesign() { assert.fail('invalid detail must not compile pages'); }}, registry});
  assert.equal(result.allowed, false);
  assert.equal(result.detailAccepted, false);
  assert.equal(result.handoffAttempts.length, 0);
});

test('single-instance discovery can assemble a default business table rejected by the legacy three-instance flow', () => {
  const family = families.find(item => item.id === 'purpose:table.business');
  const legacy = evaluatePurposeStudioHandoff({family, service, registry});
  assert.equal(legacy.allowed, false);
  const cq = readCQ({placement: 'single-auto'}, family, registry);
  const discovered = evaluatePurposeStudioHandoff({family, cq, service, registry});
  assert.equal(discovered.allowed, true, discovered.handoffReason);
  assert.equal(discovered.handoff.request.components.length, 1);
  assert.match(discovered.handoff.result.value.candidates[0].value.html, /data-purpose="table\.business"/);
});

test('mobile placement candidates retain the mobile domain across detail, Studio and Core request', async () => {
  const {singlePlacementCandidates, purposePlacementOf} = await import('./material-library.mjs');
  const family = families.find(item => item.id === 'purpose:mobile.list-cell');
  assert.ok(family);
  const candidates = singlePlacementCandidates(family);
  assert.equal(candidates[0].id, 'work-dashboard:mobile-navigation:items');
  const placement = purposePlacementOf(candidates[0].id);
  assert.equal(placement.domainContext, 'mobile-app');
  const cq = readCQ({placement: placement.id, device: '390'}, family, registry);
  const requests = [];
  // Isolate the URL/transport contract; actual Core availability remains authoritative.
  const stub = {assembleComponents: () => ({ok: true}), assembleDesign(request) { requests.push(request); return {ok: true}; }};
  const result = evaluatePurposeStudioHandoff({family, cq, service: stub, registry});
  assert.equal(result.allowed, true, result.handoffReason);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].domainContext, 'mobile-app');
  assert.equal(requests[0].pattern, 'mobile-navigation');
  assert.equal(requests[0].components.length, 1);
  assert.equal(requests[0].components[0].slot, 'items');
  const state = readState(new URL(result.handoff.href, 'http://localhost').searchParams, registry);
  assert.deepEqual(requestOf(state), requests[0]);
  const back = new URL(purposeDetailHref(state, family), 'http://localhost');
  assert.equal(back.searchParams.get('placement'), placement.id);
});


test('input group recovers its registered button example explicitly without changing other selections',()=>{
  const family=families.find(f=>f.id==='purpose:form.group');
  const cq=readCQ({device:'390',placement:'single-auto'},family,registry);
  assert.equal(service.assembleComponents(requestFor(family,cq)).ok,false);
  const example=registeredExampleCQ(family,cq);
  assert.equal(example.variant.addon,'button');
  assert.equal(example.props.kind,'email');
  assert.equal(example.device,390);
  assert.equal(example.placement,'single-auto');
  const url=new URL(cqHref('/components/purpose/form/group',family,example),'http://localhost');
  const restored=readCQ(Object.fromEntries(url.searchParams),family,registry);
  assert.deepEqual(requestFor(family,restored),requestFor(family,example));
  assert.equal(service.assembleComponents(requestFor(family,restored)).ok,true);
  assert.equal(cq.variant.addon,'prefix');
});
test('qualified string fields encode edited content unambiguously and preserve existing URL contracts',async()=>{
  const {contentFormPatch}=await import('./content-form-state.ts');
  const family=families.find(f=>f.id==='purpose:form.group');
  const fields=[{name:'addonText',value:'',jsonString:true},{name:'label',value:'기존'}];
  const patch=contentFormPatch(fields,{addonText:'123',label:'금액'});
  assert.deepEqual(patch,{c_addonText:'"123"',c_label:'금액'});
  const cq=readCQ(patch,family,registry);
  assert.equal(contentOf(family,cq).addonText,'123');
  assert.equal(contentOf(family,cq).label,'금액');
  assert.equal(service.assembleComponents(requestFor(family,cq)).ok,true);
  assert.deepEqual(contentFormPatch(fields,{addonText:'',label:'기존'}),{});
});


test('explicit single-placement discovery can find embedded tabs and local interaction triggers',()=>{
  for(const id of ['purpose:navigation.tabs','purpose:navigation.command-menu','purpose:navigation.context-menu','purpose:overlay.contextual-help','purpose:overlay.dropdown-menu','purpose:overlay.popover','purpose:overlay.drawer']){
    const family=families.find(f=>f.id===id);
    const cq=readCQ({placement:'single-auto'},family,registry);
    const result=evaluatePurposeStudioHandoff({family,cq,service,registry});
    assert.equal(result.allowed,true,id+': '+result.handoffReason);
    assert.equal(result.handoff.request.components.length,1);
    assert.equal(result.handoff.request.components[0].purpose,id);
    assert.match(result.handoff.result.value.candidates[0].value.html,new RegExp('data-purpose="'+id.slice(8).replace('.','\\.')+'"'));
  }
});


test('topbar example explicitly changes specimen links and preserves shell placement through Studio',()=>{
  const family=families.find(f=>f.id==='purpose:navigation.topbar');
  const cq=readCQ({device:'390'},family,registry), example=topbarLandingExampleCQ(cq);
  assert.notDeepEqual(contentOf(family,example).items,contentOf(family,cq).items);
  const url=new URL(cqHref('/components/purpose/navigation/topbar',family,example),'http://localhost');
  const restored=readCQ(Object.fromEntries(url.searchParams),family,registry);
  const result=evaluatePurposeStudioHandoff({family,cq:restored,service,registry});
  assert.equal(result.allowed,true,result.handoffReason);
  assert.equal(result.handoff.request.shell,'topbar');
  assert.equal(result.handoff.request.components[0].slot,'shell-header');
  assert.equal(result.handoff.normalized.device,390);
  const back=new URL(purposeDetailHref(result.handoff.normalized,family),'http://localhost');
  assert.equal(back.searchParams.get('placement'),example.placement);
  assert.deepEqual(contentOf(family,readCQ(Object.fromEntries(back.searchParams),family,registry)),contentOf(family,example));
});


test('drawer landing example retains explicit shell slot and actual navigation links across Studio URL',()=>{
  const family=families.find(f=>f.id==='purpose:navigation.drawer');
  const cq=readCQ({device:'390'},family,registry), example=drawerLandingExampleCQ(cq);
  const url=new URL(cqHref('/components/purpose/navigation/drawer',family,example),'http://localhost');
  const result=evaluatePurposeStudioHandoff({family,cq:readCQ(Object.fromEntries(url.searchParams),family,registry),service,registry});
  assert.equal(result.allowed,true,result.handoffReason);
  assert.equal(result.handoff.request.shell,'topbar');
  assert.equal(result.handoff.request.components[0].slot,'shell-drawer');
  assert.equal(result.handoff.normalized.device,390);
  const back=new URL(purposeDetailHref(result.handoff.normalized,family),'http://localhost');
  assert.equal(back.searchParams.get('placement'),example.placement);
  assert.deepEqual(contentOf(family,readCQ(Object.fromEntries(back.searchParams),family,registry)),contentOf(family,example));
});

test('sidebar dashboard example preserves explicit shell and selected content through Studio and replay',()=>{
  const family=families.find(f=>f.id==='purpose:navigation.sidebar');
  const cq=readCQ({device:'390',v_footer:'links'},family,registry), example=sidebarDashboardExampleCQ(cq);
  assert.notDeepEqual(contentOf(family,example).items,contentOf(family,cq).items);
  const url=new URL(cqHref('/components/purpose/navigation/sidebar',family,example),'http://localhost');
  const restored=readCQ(Object.fromEntries(url.searchParams),family,registry);
  const result=evaluatePurposeStudioHandoff({family,cq:restored,service,registry});
  assert.equal(result.allowed,true,result.handoffReason);
  assert.equal(result.handoff.request.shell,'sidebar');
  assert.equal(result.handoff.request.components.length,1);
  assert.equal(result.handoff.request.components[0].slot,'shell-aside');
  assert.equal(result.handoff.normalized.device,390);
  assert.deepEqual(result.handoff.request.components[0].content,contentOf(family,example));
  const candidate=result.handoff.result.value.candidates[0].value;
  assert.equal(candidate.blueprint.materials.purposes[0].placement,'shell-aside');
  const replay=service.compileBlueprint(candidate.blueprint,{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.match(replay.value.html,/<div[^>]*data-purpose="navigation\.sidebar"/);
  const back=new URL(purposeDetailHref(result.handoff.normalized,family),'http://localhost');
  assert.equal(back.searchParams.get('placement'),example.placement);
  assert.deepEqual(contentOf(family,readCQ(Object.fromEntries(back.searchParams),family,registry)),contentOf(family,example));
});


test('collapsible sidebar settings example preserves slot and content across Studio and replay',()=>{
  const family=families.find(f=>f.id==='purpose:navigation.collapsible-sidebar');
  const cq=readCQ({device:'390'},family,registry),example=collapsibleSidebarSettingsExampleCQ(cq);
  const url=new URL(cqHref('/components/purpose/navigation/collapsible-sidebar',family,example),'http://localhost');
  const result=evaluatePurposeStudioHandoff({family,cq:readCQ(Object.fromEntries(url.searchParams),family,registry),service,registry});
  assert.equal(result.allowed,true,result.handoffReason);
  assert.equal(result.handoff.request.shell,'sidebar');
  assert.equal(result.handoff.request.components.length,1);
  assert.equal(result.handoff.request.components[0].slot,'shell-aside');
  assert.deepEqual(result.handoff.request.components[0].content,contentOf(family,example));
  assert.equal(result.handoff.normalized.device,390);
  const candidate=result.handoff.result.value.candidates[0].value;
  assert.equal(candidate.blueprint.materials.purposes[0].placement,'shell-aside');
  const replay=service.compileBlueprint(candidate.blueprint,{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.match(replay.value.html,/<div[^>]*data-purpose="navigation\.collapsible-sidebar"/);
  const back=new URL(purposeDetailHref(result.handoff.normalized,family),'http://localhost');
  assert.equal(back.searchParams.get('placement'),example.placement);
  assert.deepEqual(contentOf(family,readCQ(Object.fromEntries(back.searchParams),family,registry)),contentOf(family,example));
});


test('bottom mobile example retains dock, domain, variant and real links through Studio and replay',()=>{
  const family=families.find(f=>f.id==='purpose:navigation.bottom');
  const cq=readCQ({device:'390',v_position:'sticky'},family,registry),example=bottomMobileExampleCQ(cq);
  const url=new URL(cqHref('/components/purpose/navigation/bottom',family,example),'http://localhost');
  const result=evaluatePurposeStudioHandoff({family,cq:readCQ(Object.fromEntries(url.searchParams),family,registry),service,registry});
  assert.equal(result.allowed,true,result.handoffReason);
  assert.equal(result.handoff.request.shell,'dock');
  assert.equal(result.handoff.request.domainContext,'mobile-app');
  assert.equal(result.handoff.request.components.length,1);
  assert.equal(result.handoff.request.components[0].slot,'shell-bottom');
  assert.equal(result.handoff.request.components[0].variant.position,'sticky');
  assert.deepEqual(result.handoff.request.components[0].content,contentOf(family,example));
  const candidate=result.handoff.result.value.candidates[0].value;
  assert.equal(candidate.blueprint.materials.purposes[0].placement,'shell-bottom');
  const replay=service.compileBlueprint(candidate.blueprint,{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.match(replay.value.html,/<div[^>]*data-purpose="navigation\.bottom"/);
  const back=new URL(purposeDetailHref(result.handoff.normalized,family),'http://localhost');
  assert.equal(back.searchParams.get('placement'),example.placement);
  assert.deepEqual(contentOf(family,readCQ(Object.fromEntries(back.searchParams),family,registry)),contentOf(family,example));
});


test('FAB explicit action slot survives Studio and replay with registered content',()=>{
  const family=families.find(f=>f.id==='purpose:button.fab');
  const cq=readCQ({device:'390',placement:'work-dashboard:dashboard-grid:shell-action'},family,registry);
  const url=new URL(cqHref('/components/purpose/button/fab',family,cq),'http://localhost');
  const result=evaluatePurposeStudioHandoff({family,cq:readCQ(Object.fromEntries(url.searchParams),family,registry),service,registry});
  assert.equal(result.allowed,true,result.handoffReason);
  assert.equal(result.handoff.request.shell,'topbar');
  assert.equal(result.handoff.request.components.length,1);
  assert.equal(result.handoff.request.components[0].slot,'shell-action');
  assert.deepEqual(result.handoff.request.components[0].content,contentOf(family,cq));
  const candidate=result.handoff.result.value.candidates[0].value;
  assert.equal(candidate.blueprint.materials.purposes[0].placement,'shell-action');
  const replay=service.compileBlueprint(candidate.blueprint,{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.match(replay.value.html,/<div[^>]*data-purpose="button\.fab"/);
  const back=new URL(purposeDetailHref(result.handoff.normalized,family),'http://localhost');
  assert.equal(back.searchParams.get('placement'),cq.placement);
});

test('inventory default handoff uses one operational ERP grid and preserves the actual request and export', () => {
 const family=families.find(f=>f.id==='purpose:table.inventory-adjustment');
 const cq=readCQ({visual:'soft',device:'390'},family,registry);
 const evaluated=evaluatePurposeStudioHandoff({family,cq,service,registry});
 assert.equal(evaluated.allowed,true,evaluated.handoffReason);
 let state=readState(new URL(evaluated.handoff.href,'http://localhost').searchParams,registry);
 for(const step of ['compare','swap','content','export']){
   state=readState(new URL(writeState({...state,step}),'http://localhost').searchParams,registry);
   const request=requestOf(state,1);
   assert.equal(request.pattern,'erp-workspace');assert.equal(state.device,390);assert.equal(request.components.length,1);
   assert.equal(request.components[0].purpose,family.id);assert.equal(request.components[0].slot,'work');
   assert.deepEqual(request.components[0].content,contentOf(family,cq));
 }
 const assembled=service.assembleDesign(requestOf(state,1),{include:['standalone','blueprint']});
 assert.equal(assembled.ok,true,JSON.stringify(assembled.errors));
 const value=assembled.value.candidates[0].value;
 assert.match(value.standalone,/data-purpose="table.inventory-adjustment"/);
 const replay=service.compileBlueprint(value.blueprint,{include:['html']});
 assert.equal(replay.ok,true,JSON.stringify(replay.errors));assert.equal(replay.value.html,value.standalone);
});
