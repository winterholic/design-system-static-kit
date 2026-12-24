import test from 'node:test';
import assert from 'node:assert/strict';
import {purposeContentReady, purposeDetailHref, readState, requestOf, withQueryChoice, writeState} from './assemble-state.ts';
import * as service from '@winterholic/design-system-static-kit/service';
const {assembleDesign} = service;

const stateFrom = search => readState(new URLSearchParams(search));
const page = kind => service.listPlatformMaterials({kind, limit: 200}).value.items;
const purposeRegistry = {
  families: ['purpose:card.kpi', 'purpose:card.pricing', 'purpose:card.article', 'purpose:card.notification', 'purpose:card.product', 'purpose:card.profile', 'purpose:feedback.circular-progress']
    .map(id => service.getPlatformMaterial({id}).value),
  visuals: page('family').map(x => x.id), palettes: page('palette').map(x => x.id),
  sets: page('subtoken-set').map(x => x.id), types: page('type-system').map(x => x.id),
};

test('purpose detail content keeps schema-backed strings, enum strings, numbers, booleans and structured arrays through the Studio URL and Core output', () => {
  const samples = [
    {id: 'purpose:card.article', content: {date: '2026-11-29', mediaIcon: 'book', href: '#purpose-article'}},
    {id: 'purpose:card.kpi', content: {deltaDirection: 'down', series: [7, 3, 1]}},
    {id: 'purpose:card.notification', content: {unread: false}},
    {id: 'purpose:card.product', content: {rating: 4.8}},
    {id: 'purpose:card.profile', content: {stats: [{label: '프로젝트', value: '12'}, {label: '응답률', value: '98%'}]}},
    {id: 'purpose:feedback.circular-progress', content: {value: 73}},
  ];
  for (const {id, content} of samples) {
    const family = purposeRegistry.families.find(x => x.id === id);
    const state = {purpose: 'work-dashboard', step: 'compare', purposeComponent: id.slice('purpose:'.length), pvisual: 'quiet', pvariant: family.example.variant, pprops: family.example.props, pcontent: {...family.example.content, ...content}};
    const firstRequest = requestOf(readState(new URL(writeState(state), 'http://localhost').searchParams, purposeRegistry), 1);
    assert.deepEqual(firstRequest.components[0].content, state.pcontent, `${id} content survives detail → Studio URL → requestOf`);
    const secondRequest = requestOf(readState(new URL(writeState(readState(new URL(writeState(state), 'http://localhost').searchParams, purposeRegistry)), 'http://localhost').searchParams, purposeRegistry), 1);
    assert.deepEqual(secondRequest, firstRequest, `${id} content survives a direct-link refresh round trip`);
    const assembled = assembleDesign(firstRequest, {include: ['blueprint', 'standalone', 'html', 'css']});
    assert.equal(assembled.ok, true, `${id} is accepted by Core: ${JSON.stringify(assembled.errors)}`);
    assert.deepEqual(assembled.value.candidates[0].value.blueprint.materials.purposes[0].content, state.pcontent);
    const rebuilt = service.compileBlueprint(assembled.value.candidates[0].value.blueprint, {include: ['html', 'css']});
    assert.equal(rebuilt.ok, true, JSON.stringify(rebuilt.errors));
    assert.equal(rebuilt.value.html, assembled.value.candidates[0].value.standalone);
    assert.equal(rebuilt.value.css, assembled.value.candidates[0].value.css);
  }
});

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

test('base-only Studio URLs keep the original component request path', () => {
  const state = readState(new URLSearchParams('purpose=work-dashboard&component=card-surface&ctitle=Metric'));
  const request = requestOf(state);
  assert.equal(state.purposeComponent, null);
  assert.equal(Object.hasOwn(request, 'pcontentIssues'), false);
  assert.deepEqual(request.components[0], {
    base: 'base-component:card-surface',
    content: {id: 'c1', title: 'Metric 1', body: 'Metric 1 내용'},
  });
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

test('Studio restores registered native boolean purpose props into its Core request', () => {
  const family = service.getPlatformMaterial({id: 'purpose:table.dense'}).value;
  const registry = {...purposeRegistry, families: [...purposeRegistry.families, family]};
  const source = new URLSearchParams('purpose=work-dashboard&layout=dashboard-grid&pcid=table.dense&pcvisual=dense-enterprise&pcslot=detail&pcp_sortable=false&pcp_selectable=true');
  const restored = readState(new URL(writeState(readState(source, registry)), 'http://localhost').searchParams, registry);
  assert.deepEqual(restored.pprops, {sortable: false, selectable: true});
  const request = requestOf(restored, 1);
  assert.deepEqual(request.components, [{
    purpose: 'purpose:table.dense', id: 'purpose-1', slot: 'detail', family: 'family:dense-enterprise',
    props: {sortable: false, selectable: true}, content: {},
  }]);

  const invalid = readState(new URLSearchParams('purpose=work-dashboard&pcid=table.dense&pcp_sortable=no&pcp_selectable=1'), registry);
  assert.deepEqual(invalid.pprops, {});
  assert.equal(Object.hasOwn(requestOf(invalid, 1).components[0], 'props'), false);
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
  assert.match(selected.pcontentIssues.join(' '), /caption.*200자를 넘어/);
  assert.match(selected.pcontentIssues.join(' '), /unknown.*등록되지 않은/);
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

test('purpose content serialization reports malformed, unknown, and oversized values instead of silently dropping them', () => {
  const malformed = readState(new URLSearchParams('purpose=work-dashboard&pcid=card.kpi&pcv=1&pc_series=%5B1%2C'), purposeRegistry);
  assert.deepEqual(malformed.pcontent, {});
  assert.match(malformed.pcontentIssues.join(' '), /series.*올바른 JSON/);
  const afterNavigation = readState(new URL(writeState({...malformed, step: 'compare'}), 'http://localhost').searchParams, purposeRegistry);
  assert.match(afterNavigation.pcontentIssues.join(' '), /series.*올바른 JSON/);
  assert.equal(readState(new URLSearchParams('purpose=work-dashboard&pcid=card.kpi&pc_label=j%3Aliteral'), purposeRegistry).pcontent.label, 'j:literal');

  const tooLargeUrl = writeState({purpose: 'work-dashboard', purposeComponent: 'card.kpi', pcontent: {label: 'x'.repeat(2500)}});
  const tooLarge = readState(new URL(tooLargeUrl, 'http://localhost').searchParams, purposeRegistry);
  assert.deepEqual(tooLarge.pcontent, {});
  assert.match(tooLarge.pcontentIssues.join(' '), /label.*2000자를 넘어/);

  const notSerializable = readState(new URL(writeState({purpose: 'work-dashboard', purposeComponent: 'card.kpi', pcontent: {label: undefined}}), 'http://localhost').searchParams, purposeRegistry);
  assert.match(notSerializable.pcontentIssues.join(' '), /label.*직렬화할 수 없는 값/);

  const tooLongUrl = writeState({purpose: 'work-dashboard', purposeComponent: 'card.kpi', pcontent: Object.fromEntries(Array.from({length: 8}, (_, i) => [`field${i}`, 'x'.repeat(1800)]))});
  const tooLong = readState(new URL(tooLongUrl, 'http://localhost').searchParams, purposeRegistry);
  assert.match(tooLong.pcontentIssues.join(' '), /URL 길이 제한 12000자를 넘어/);
});

test('malformed purpose URL blocks assembly at every Studio step and returns to the matching detail editor', () => {
  const query = new URLSearchParams('purpose=work-dashboard&pcid=card.notification&pcvisual=soft&pcp_size=medium&pcp_behavior=static&pcp_state=default&pc_title=%22새 댓글%22&pc_message=%22결제 화면 검토에 댓글이 추가됐습니다.%22&pc_time=%22방금 전%22&pc_unread=%7B&pcv=1&step=export');
  const family = purposeRegistry.families.find(x => x.id === 'purpose:card.notification');
  const registry = {...purposeRegistry, families: [family]};
  const invalid = readState(query, registry);
  const request = requestOf(invalid, 1);
  assert.equal(invalid.pcontentIssues.length, 1);
  assert.ok(request);
  assert.equal(Object.hasOwn(request.components[0].content, 'unread'), false, 'the malformed value is absent from the partial Core request');
  assert.equal(assembleDesign(request).ok, true, 'the Core accepts that partial request, so Studio must enforce this boundary');
  assert.equal(purposeContentReady(invalid), false, 'the invalid direct URL cannot enter preview or export');
  for (const step of ['direction', 'compare', 'swap', 'content', 'export']) {
    const atStep = readState(new URLSearchParams(query.toString().replace('step=export', `step=${step}`)), registry);
    assert.equal(purposeContentReady(atStep), false, `${step} remains blocked`);
  }
  const detail = new URL(purposeDetailHref(invalid, family), 'http://localhost');
  assert.equal(detail.pathname, '/components/purpose/card/notification');
  assert.equal(detail.searchParams.get('p_state'), 'default');
  assert.equal(detail.searchParams.get('c_title'), '새 댓글', 'valid content is preserved for editing');
  assert.equal(detail.searchParams.has('c_unread'), false, 'malformed content is not copied back as if it were valid');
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

test('Studio preserves the product domain through edits and restores it from the shared URL', () => {
  const initial = stateFrom('purpose=work-dashboard&domainContext=erp&step=swap&c_title=Studio%20ERP');
  const edited = withQueryChoice(initial, 'palette', 'static-kit');
  const restored = stateFrom(new URL(writeState({...edited, step: 'export'}), 'http://localhost').search);
  const request = requestOf(restored);
  assert.equal(request.domainContext, 'erp');
  assert.equal(request.palette, 'palette:static-kit');
  assert.equal(request.content.title, 'Studio ERP');
  const result = assembleDesign(request, {include: ['blueprint', 'standalone', 'css']});
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.value.plan.domainContext, 'erp');
  assert.equal(result.value.plan.pattern, 'erp-workspace');
  const output = result.value.candidates[0].value;
  const compiled = service.compileBlueprint(output.blueprint, {include: ['html', 'css']});
  assert.equal(compiled.ok, true, JSON.stringify(compiled.errors));
  assert.equal(compiled.value.html, output.standalone);
  assert.equal(compiled.value.css, output.css);
  assert.equal(Object.hasOwn(requestOf(stateFrom('purpose=work-dashboard')), 'domainContext'), false);

  const disallowed = assembleDesign(requestOf(stateFrom('purpose=commerce&domainContext=erp')));
  assert.equal(disallowed.ok, false);
  assert.ok(disallowed.errors.some(error => error.code === 'P_CONTEXT_PURPOSE_MISMATCH'));
});

test('Studio chart selection and typed overrides survive navigation and reach the actual page compiler', () => {
  const data = {title: '실제 매출', categories: ['1월', '2월', '3월'], series: [{name: '신규', values: [10, 20, 30]}, {name: '기존', values: [5, 8, 12]}], labels: 'values'};
  const query = new URLSearchParams({purpose: 'work-dashboard', layout: 'dashboard-grid', chart: 'analytics-grouped-bar', chartData: JSON.stringify(data), c_title: '월별 실적'});
  const first = stateFrom(query.toString());
  const next = stateFrom(new URL(writeState({...first, step: 'export'}), 'http://localhost').search);
  const request = requestOf(next);
  assert.deepEqual(request.content.charts, [{...data, preset: 'chart-preset:analytics-grouped-bar'}]);
  assert.equal(request.content.title, '월별 실적');
  const result = assembleDesign(request, {include: ['standalone', 'blueprint', 'css']});
  assert.ok(result.ok, JSON.stringify(result.errors));
  const value = result.value.candidates[0].value;
  assert.match(value.standalone, /data-kind="grouped-bar"/);
  assert.match(value.standalone, /실제 매출/);
  const replay = service.compileBlueprint(value.blueprint, {include: ['html', 'css']});
  assert.ok(replay.ok, JSON.stringify(replay.errors));
  assert.equal(replay.value.html, value.standalone);
  assert.equal(replay.value.css, value.css);
});
test('invalid chart transport does not fall back to the default page', () => {
  for (const chartData of ['{', '[]', '{"preset":"other"}', 'x'.repeat(2001)]) {
    const state = stateFrom(new URLSearchParams({purpose: 'work-dashboard', chart: 'analytics-grouped-bar', chartData}).toString());
    assert.equal(requestOf(state), null);
    assert.equal(requestOf(stateFrom(new URL(writeState(state), 'http://localhost').search)), null);
  }
  const original = stateFrom('purpose=work-dashboard');
  assert.ok(requestOf(original));
  assert.equal(requestOf(original).content?.charts, undefined);
});

test('multiple Studio charts keep order, individual overrides and Blueprint output', () => {
  const entries = [
    {preset: 'finance-monthly-close', data: JSON.stringify({title: '월말 잔액'})},
    {preset: 'marketing-channel-share', data: JSON.stringify({title: '채널 비중'})},
  ];
  const initial = stateFrom(new URLSearchParams({purpose: 'work-dashboard', layout: 'dashboard-grid', charts: JSON.stringify(entries)}).toString());
  const restored = stateFrom(new URL(writeState({...initial, step: 'export'}), 'http://localhost').search);
  const request = requestOf(restored);
  assert.deepEqual(request.content.charts, entries.map(({preset, data}) => ({...JSON.parse(data), preset: 'chart-preset:' + preset})));
  const result = assembleDesign(request, {include: ['standalone', 'css', 'blueprint']});
  assert.ok(result.ok, JSON.stringify(result.errors));
  const value = result.value.candidates[0].value;
  assert.match(value.standalone, /data-kind="line"/);
  assert.match(value.standalone, /data-kind="donut"/);
  const replay = service.compileBlueprint(value.blueprint, {include: ['html', 'css']});
  assert.ok(replay.ok, JSON.stringify(replay.errors));
  assert.equal(replay.value.html, value.standalone);
  assert.equal(replay.value.css, value.css);
});
test('multi-chart URL rejects malformed, oversized, mixed and over-capacity input atomically', () => {
  const entry = {preset: 'finance-monthly-close', data: '{}'};
  for (const charts of ['{', 'null', JSON.stringify(Array(7).fill(entry)), JSON.stringify([entry, {...entry, data: '['}]), 'x'.repeat(6001)]) {
    const state = stateFrom(new URLSearchParams({purpose: 'work-dashboard', charts}).toString());
    assert.equal(requestOf(state), null);
    assert.equal(requestOf(stateFrom(new URL(writeState(state), 'http://localhost').search)), null);
  }
  assert.equal(requestOf(stateFrom(new URLSearchParams({purpose: 'work-dashboard', charts: JSON.stringify([entry]), chart: entry.preset}).toString())), null);
});


for (const revision of ['responsive-1','responsive-2','responsive-3','responsive-4']) test('renderer revision '+revision+' is explicit through Studio share, material edits, purpose changes and Core replay', () => {
  const base = stateFrom('purpose=saas-landing&step=swap');
  assert.equal(Object.hasOwn(requestOf(base), 'renderRevision'), false);
  const revised = stateFrom('purpose=saas-landing&step=swap&renderRevision='+revision);
  const restored = stateFrom(new URL(writeState({...revised, step: 'export'}), 'https://example.test').search);
  assert.deepEqual(requestOf(restored), requestOf(revised));
  assert.equal(requestOf(withQueryChoice(restored, 'mode', 'dark')).renderRevision, revision);
  const result = assembleDesign(requestOf(restored), {include: ['blueprint','standalone','css']});
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  const v = result.value.candidates[0].value;
  assert.equal(v.blueprint.materials.renderRevision, revision);
  assert.equal(service.compileBlueprint(v.blueprint,{include:['html']}).value.html, v.standalone);
  for (const raw of ['unregistered','']) {
    const invalid = stateFrom('purpose=saas-landing&renderRevision='+raw);
    const replay = stateFrom(new URL(writeState(invalid), 'https://example.test').search);
    assert.equal(requestOf(replay).renderRevision, raw);
    assert.equal(assembleDesign(requestOf(replay)).ok, false, 'unknown explicit revision must not use the legacy renderer');
  }
});
