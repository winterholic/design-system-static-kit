import test from 'node:test';
import assert from 'node:assert/strict';
import {readState, requestOf, withQueryChoice, writeState} from './assemble-state.ts';
import * as service from '@winterholic/design-system-static-kit/service';
const {assembleDesign} = service;

const stateFrom = search => readState(new URLSearchParams(search));
const page = kind => service.listPlatformMaterials({kind, limit: 200}).value.items;
const purposeRegistry = {
  families: [service.getPlatformMaterial({id: 'purpose:card.kpi'}).value, service.getPlatformMaterial({id: 'purpose:card.pricing'}).value],
  visuals: page('family').map(x => x.id), palettes: page('palette').map(x => x.id),
  sets: page('subtoken-set').map(x => x.id), types: page('type-system').map(x => x.id),
};

test('Studio option probes apply the same URL field patch and preserve every other selection in the Core request', () => {
  const initial = stateFrom('purpose=saas-landing&style=brutalist&palette=ocean-cool&set=analytics&type=work-console&family=quiet&mode=dark&component=card-surface&cvisual=bold&ctitle=Metric&shell=sidebar&width=wide&density=compact&layout=dashboard-grid&state=error-alert&surface=hairline-panel&motion=still&background=solid&media=product-shot&c_title=Ops');
  const current = requestOf(initial);
  assert.deepEqual(withQueryChoice(initial, 'surface', 'soft-layered'), {...initial, surface: 'soft-layered'});
  const replacement = requestOf(withQueryChoice(initial, 'surface', 'soft-layered'));
  assert.equal(replacement.surface, 'surface:soft-layered');
  assert.equal(replacement.styleContext, current.styleContext);
  assert.equal(replacement.palette, current.palette);
  assert.equal(replacement.subtokenSet, current.subtokenSet);
  assert.equal(replacement.typeSystem, current.typeSystem);
  assert.deepEqual(replacement.families, current.families);
  assert.deepEqual(replacement.components, current.components);
  assert.equal(replacement.pattern, current.pattern);
  assert.deepEqual(replacement.states, current.states);
  assert.equal(replacement.mode, current.mode);
  assert.equal(replacement.density, current.density);
  assert.deepEqual(replacement.content, current.content);

  const removed = requestOf(withQueryChoice(initial, 'surface', null));
  assert.equal(Object.hasOwn(removed, 'surface'), false);
  for (const key of Object.keys(current)) if (key !== 'surface') assert.deepEqual(removed[key], current[key], `${key} survives removing surface`);
});

test('purpose-family handoff URL retains the registered purpose component choices in the Core request', () => {
  const handed = readState(new URLSearchParams('purpose=work-dashboard&step=compare&palette=ocean-cool&set=analytics&type=work-insight&mode=dark&pcid=card.kpi&pcvisual=bold&pcv_layout=stacked&pcp_state=default&pc_label=월간%20활성%20사용자&pc_value=12%2C400&pc_series=%5B4%2C5%5D'), purposeRegistry);
  const request = requestOf(handed);
  assert.deepEqual(request.components, [1, 2, 3].map(n => ({
    purpose: 'purpose:card.kpi', id: `purpose-${n}`, family: 'family:bold',
    variant: {layout: 'stacked'}, props: {state: 'default'},
    content: {label: '월간 활성 사용자', value: '12,400', series: [4, 5]},
  })));
  assert.deepEqual(request, requestOf(readState(new URL(writeState(handed), 'http://localhost').searchParams, purposeRegistry)));
  assert.equal(request.palette, 'palette:ocean-cool');
  assert.equal(request.subtokenSet, 'subtoken-set:analytics');
  assert.equal(request.typeSystem, 'type-system:work-insight');
  assert.equal(request.mode, 'dark');
});

test('purpose handoff uses Core purpose outputs and Blueprint round-trip for KPI and enterprise pricing', () => {
  for (const search of [
    'purpose=work-dashboard&pcid=card.kpi&pcvisual=bold&pcv_layout=stacked&pcv_trend=spark&pcp_size=medium&pcp_behavior=static&pcp_state=default&pc_label=활성%20사용자&pc_value=12%2C400&pc_delta=%2B8%25',
    'purpose=saas-landing&pcid=card.pricing&pcvisual=bold&pcv_emphasis=featured&pcp_size=large&pcp_state=default&pc_plan=엔터프라이즈&pc_price=₩129%2C000&pc_period=월&pc_description=기업용%20보안%20및%20지원&pc_features=%5B%22SSO%22%2C%22감사%20로그%22%5D&pc_ctaLabel=문의하기',
  ]) {
    const request = requestOf(readState(new URLSearchParams(search), purposeRegistry), 3);
    const assembled = assembleDesign(request, {include: ['blueprint', 'standalone', 'html', 'css']});
    assert.equal(assembled.ok, true, JSON.stringify(assembled.errors));
    const candidate = assembled.value.candidates[0];
    const componentId = request.components[0].purpose.slice('purpose:'.length);
    assert.equal((candidate.value.html.match(new RegExp(`data-purpose="${componentId}"`, 'g')) ?? []).length, 3);
    assert.match(candidate.value.html, /data-family="bold"/);
    assert.match(candidate.value.html, /엔터프라이즈|활성 사용자/);
    assert.deepEqual(candidate.value.blueprint.materials.purposes.map(x => x.visual), Array(3).fill('family:bold'));
    assert.match(JSON.stringify(candidate.value.blueprint), new RegExp(request.components[0].purpose.replace('.', '\\.')));
    const rebuilt = service.compileBlueprint(candidate.value.blueprint, {include: ['html', 'css']});
    assert.equal(rebuilt.ok, true, JSON.stringify(rebuilt.errors));
    assert.equal(rebuilt.value.html, candidate.value.standalone);
    assert.equal(rebuilt.value.css, candidate.value.css);
  }
});

test('Core-rejected purpose choices remain visible in handoff state and invalid URL values are bounded', () => {
  const selected = readState(new URLSearchParams('purpose=work-dashboard&pcid=card.kpi&pcvisual=soft&pcv_layout=inline&pcv_trend=spark&pcp_state=default&pc_unknown=x&pc_label=사용자&pc_value=4&pc_caption=' + 'x'.repeat(201)), purposeRegistry);
  assert.equal(selected.purposeComponent, 'card.kpi');
  assert.equal(selected.pvisual, 'soft');
  assert.deepEqual(selected.pvariant, {layout: 'inline', trend: 'spark'});
  assert.deepEqual(selected.pcontent, {label: '사용자', value: '4'}, 'oversized and unregistered content fields are discarded');
  const rejected = service.assembleComponents({context: 'dashboard', items: [{
    purpose: 'purpose:card.kpi', visual: 'family:soft', variant: selected.pvariant,
    props: {size: 'medium', behavior: 'static', state: 'default'}, content: selected.pcontent,
  }]});
  assert.equal(rejected.ok, false);
  assert.equal(rejected.errors[0].code, 'P_PURPOSE_COMBO');

  const unknown = readState(new URLSearchParams('purpose=work-dashboard&pcid=card.kpi&pcvisual=not-registered&palette=not-registered&set=not-registered&type=not-registered'), purposeRegistry);
  assert.equal(unknown.purposeComponent, 'card.kpi');
  assert.equal(unknown.pvisual, null);
  assert.equal(unknown.palette, null);
  assert.equal(unknown.set, null);
  assert.equal(unknown.type, null);
});

test('Studio option patches cover separate state axes without collapsing their sibling request data', () => {
  const initial = stateFrom('purpose=work-dashboard&palette=ocean-cool&set=analytics&family=glass&component=card-surface&layout=dashboard-grid&density=spacious&state=error-alert&style=console');
  const changed = requestOf(withQueryChoice(initial, 'component', 'metric-card'));
  assert.equal(changed.components[0].base, 'base-component:metric-card');
  assert.equal(changed.pattern, 'dashboard-grid');
  assert.equal(changed.density, 'spacious');
  assert.equal(changed.palette, 'palette:ocean-cool');
  assert.equal(changed.subtokenSet, 'subtoken-set:analytics');
  assert.deepEqual(changed.families, ['family:glass']);
  assert.deepEqual(changed.states, {error: 'state-pattern:error-alert'});

  const replacedLayout = requestOf(withQueryChoice(initial, 'layout', 'dashboard-list'));
  assert.equal(replacedLayout.pattern, 'dashboard-list');
  assert.equal(replacedLayout.components[0].base, 'base-component:card-surface');
  assert.equal(replacedLayout.density, 'spacious');
});

test('hairline and brutalist replacement probes match public Core results in both directions', () => {
  const accepted = state => assembleDesign(requestOf(state)).ok;
  const bare = stateFrom('purpose=saas-landing');
  const withHairline = withQueryChoice(bare, 'surface', 'hairline-panel');
  assert.equal(accepted(withHairline), true, '방향 선택 전 헤어라인 패널은 활성');

  const brutal = withQueryChoice(bare, 'style', 'brutalist');
  assert.equal(accepted(brutal), true, '브루탈 방향 자체는 허용');
  const brutalHairline = withQueryChoice(brutal, 'surface', 'hairline-panel');
  assert.equal(accepted(brutalHairline), false, '브루탈 방향과 헤어라인 패널은 함께 거부');

  const hairlineFirst = stateFrom('purpose=saas-landing&surface=hairline-panel');
  const brutalAfterHairline = withQueryChoice(hairlineFirst, 'style', 'brutalist');
  assert.equal(accepted(brutalAfterHairline), false, '헤어라인 패널 유지 상태에서 브루탈 방향은 거부');

  for (const [state, key, value] of [[bare, 'surface', 'hairline-panel'], [brutal, 'surface', 'hairline-panel'], [hairlineFirst, 'style', 'brutalist']]) {
    const patched = new URL(writeState(withQueryChoice(state, key, value)), 'http://localhost');
    assert.deepEqual(requestOf(readState(patched.searchParams)), requestOf(withQueryChoice(state, key, value)), `${key} URL patch request matches the probe request`);
  }
});

test('layout change preserves Core material compatibility and matches probe request in both directions', () => {
  const editorial = stateFrom('purpose=editorial-docs&layout=editorial-layout&step=swap');
  const mixedSerifState = withQueryChoice(editorial, 'type', 'doc-exp-mixed-serif');
  const mixedSerifReq = requestOf(mixedSerifState);
  assert.equal(mixedSerifReq.pattern, 'editorial-article');
  assert.equal(mixedSerifReq.typeSystem, 'type-system:doc-exp-mixed-serif');
  const mixedSerifAssemble = assembleDesign(mixedSerifReq);
  assert.equal(mixedSerifAssemble.ok, true, 'editorial-layout에서 doc-exp-mixed-serif는 Core 조립 성공');

  const erpTypeState = withQueryChoice(editorial, 'type', 'tech-erp');
  const erpTypeReq = requestOf(erpTypeState);
  const erpTypeAssemble = assembleDesign(erpTypeReq);
  assert.equal(erpTypeAssemble.ok, false, 'editorial-layout에서 tech-erp는 Core 조립 거절');

  const erpLayout = stateFrom('purpose=work-dashboard&layout=erp-workspace&step=swap');
  for (const [key, value, expectedSlot, expectedId] of [
    ['type', 'doc-newsroom', 'typeSystem', 'type-system:doc-newsroom'],
    ['background', 'brand-tint-dots', 'background', 'background:brand-tint-dots'],
    ['media', 'bold-poster', 'media', 'media:bold-poster'],
  ]) {
    const patched = withQueryChoice(erpLayout, key, value);
    const req = requestOf(patched);
    assert.equal(req.pattern, 'erp-workspace');
    assert.equal(req[expectedSlot], expectedId);
    const res = assembleDesign(req);
    assert.equal(res.ok, true, `layout=erp-workspace에서 ${key}=${value}는 Core 조립 성공`);
  }
});

test('palette patch keeps the exact full request: existing style-surface conflict rejects and normal brutalist request assembles', () => {
  const invalid = stateFrom('purpose=saas-landing&style=brutalist&surface=hairline-panel&step=swap');
  const invalidRequest = requestOf(invalid);
  const invalidResult = assembleDesign(invalidRequest);
  assert.equal(invalidResult.ok, false);
  assert.equal(invalidResult.errors[0].code, 'P_REL_STYLE_FORBID');

  const invalidPalette = withQueryChoice(invalid, 'palette', 'ocean-cool');
  const invalidUrl = new URL(writeState(invalidPalette), 'http://localhost');
  const invalidFromUrl = readState(invalidUrl.searchParams);
  const patchedInvalidRequest = requestOf(invalidFromUrl);
  assert.deepEqual(patchedInvalidRequest, requestOf(invalidPalette), '실제 palette URL patch가 style·surface를 유지한다');
  const patchedInvalidResult = assembleDesign(patchedInvalidRequest);
  assert.equal(patchedInvalidResult.ok, false);
  assert.equal(patchedInvalidResult.errors[0].code, 'P_REL_STYLE_FORBID');

  const normal = stateFrom('purpose=saas-landing&style=brutalist&step=swap');
  assert.equal(assembleDesign(requestOf(normal)).ok, true, '표면 충돌이 없는 brutalist 기본 요청');
  const normalPalette = withQueryChoice(normal, 'palette', 'ocean-cool');
  const normalUrl = new URL(writeState(normalPalette), 'http://localhost');
  const normalFromUrl = readState(normalUrl.searchParams);
  const patchedNormalRequest = requestOf(normalFromUrl);
  assert.deepEqual(patchedNormalRequest, requestOf(normalPalette), '정상 palette URL patch는 다른 축을 유지한다');
  assert.equal(assembleDesign(patchedNormalRequest).ok, true, 'palette만 선택한 정상 요청은 Core 조립 성공');
});

test('palette fast-path scope: every registered palette assembles for both default Studio purposes without a subtoken set', () => {
  const palettes = [];
  let cursor;
  do {
    const page = service.listPlatformMaterials({kind: 'palette', limit: 200, ...(cursor ? {cursor} : {})});
    palettes.push(...page.value.items);
    cursor = page.value.nextCursor;
  } while (cursor);
  assert.ok(palettes.length > 0, 'Core palette registry is non-empty');

  for (const purpose of ['work-dashboard', 'saas-landing']) {
    for (const palette of palettes) {
      const result = assembleDesign({purpose, candidates: 1, palette: palette.id});
      assert.equal(result.ok, true, `${purpose} + ${palette.id} without subtoken-set is Core-accepted`);
    }
  }
});

test('palette recommendations never miss a Core-rejected palette for any Core-accepted subtoken set', () => {
  const list = kind => {
    const items = [];
    let cursor;
    do {
      const page = service.listPlatformMaterials({kind, limit: 200, ...(cursor ? {cursor} : {})});
      items.push(...page.value.items);
      cursor = page.value.nextCursor;
    } while (cursor);
    return items;
  };
  const palettes = list('palette');
  const sets = list('subtoken-set');
  for (const purpose of ['work-dashboard', 'saas-landing']) {
    for (const set of sets) {
      const base = {purpose, candidates: 1, subtokenSet: set.id};
      if (!assembleDesign(base).ok) continue;
      const recommendation = service.recommendMaterials({kind: 'palette', selected: [set.id]});
      assert.equal(recommendation.ok, true, `Core recommendations for ${purpose}/${set.id}`);
      const blocked = new Set(recommendation.value.blocked.map(item => item.id));
      for (const palette of palettes) {
        const full = assembleDesign({...base, palette: palette.id});
        if (!full.ok) assert.ok(blocked.has(palette.id), `${purpose}/${set.id}/${palette.id}: a fast-path miss cannot hide Core rejection`);
      }
    }
  }
});
