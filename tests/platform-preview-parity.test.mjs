// 사전 생성(scripts/build-catalog-index.mjs)이 보내는 사례 요청이 웹 Explore 가 보내는 요청과 같은지 확인한다.
// 같지 않으면 캐시 키가 달라져 목록 카드가 정적 미리보기를 못 찾는다(그 경우 카드는 동적 SVG 로 내려가 "목록 요청 컴파일 0회"가 깨진다).
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {canonicalize} from '../apps/web/lib/api/cache.mjs';
import {previewKeyOf} from '../apps/web/lib/api/preview-keys.mjs';
import {caseRequest} from '../scripts/lib/preview-requests.mjs';
import {w5ExploreLayoutRefusal} from '../scripts/lib/explore-layout-refusal.mjs';
import {toPreviewSvg} from '../apps/web/lib/api/preview-svg.mjs';
import {assembleDesign} from '../src/service/index.mjs';
import {LAYOUT_PAGE_PATTERN} from '../apps/web/features/platform/material-library.mjs';
import {SCENARIOS} from '../apps/web/features/platform/type-scenarios.mjs';

// 웹의 순수 TS(assemble-state.ts 는 확장자 없는 상대 import 를 쓴다)를 Studio 단위 시험과 같은 로더로 읽는다.
register('../apps/web/features/studio/node-ts-loader.mjs', import.meta.url);
const {PLATFORM_CASES} = await import('../apps/web/features/platform/cases.ts');
const {readState, requestOf, withMaterialChoice, writeState} = await import('../apps/web/features/platform/assemble-state.ts');

test('Explore 사례 카드가 보내는 요청 = 사전 생성이 만든 요청', () => {
  assert.ok(PLATFORM_CASES.length > 0);
  for (const k of PLATFORM_CASES) {
    // apps/web/app/explore/page.tsx 의 PlatformCases 와 같은 경로
    const state = readState(new URLSearchParams(writeState({...k.state, step: 'swap'}).split('?')[1]));
    const web = requestOf(state);
    assert.equal(canonicalize(web), canonicalize(caseRequest(k)), `${k.id}: 요청이 다르다`);
    assert.equal(previewKeyOf({kind: 'assemble', request: web}), previewKeyOf({kind: 'assemble', request: caseRequest(k)}));
  }
});

test('요청이 하나라도 다르면 키가 달라 다른 요청의 그림이 대신 나오지 않는다', () => {
  const [k] = PLATFORM_CASES;
  const request = caseRequest(k);
  assert.notEqual(previewKeyOf({kind: 'assemble', request: {...request, mode: 'dark'}}), previewKeyOf({kind: 'assemble', request}));
  assert.notEqual(previewKeyOf({kind: 'assemble', request: {...request, content: {title: 'x'}}}), previewKeyOf({kind: 'assemble', request}));
  assert.notEqual(previewKeyOf({kind: 'assemble', request, width: 390}), previewKeyOf({kind: 'assemble', request, width: 1280}));
});

test('Explore W5의 레이아웃 후보 사전 판정은 현재 Core 결과와 일치하고 fallback을 보존한다', () => {
  const manifest = JSON.parse(readFileSync(new URL('../site/previews/previews-data.json', import.meta.url), 'utf8'));
  const state = readState(new URLSearchParams({purpose: 'work-dashboard'}));
  const candidates = Object.entries(LAYOUT_PAGE_PATTERN)
    .filter(([layout]) => !['dashboard-grid', 'settings-layout'].includes(layout));
  const expectedRefusalKeys = [];

  for (const [layout, pattern] of candidates) {
    const request = requestOf(withMaterialChoice(state, 'layout', `layout:${layout}`));
    assert.deepEqual(request, {purpose: 'work-dashboard', candidates: 1, pattern});
    const core = assembleDesign(request, {include: ['standalone']});
    const reason = w5ExploreLayoutRefusal(core);

    const target = {kind: 'assemble', request, width: 390};
    const key = previewKeyOf(target);
    const refusals = manifest.skipped.filter(record => record.key === key);
    if (reason) {
      expectedRefusalKeys.push(key);
      assert.equal(core.ok, false);
      assert.equal(refusals.length, 1, `${layout}: Core 거부 요청을 한 번 기록한다`);
      assert.equal(refusals[0].kind, 'explore-layout-refusal');
      assert.equal(refusals[0].id, layout);
      assert.equal(refusals[0].reason, reason);
      assert.equal(manifest.items[key], undefined);
    } else {
      assert.equal(refusals.length, 0, `${layout}: Core 허용 또는 다른 오류는 거부 캐시에 넣지 않는다`);
    }

    const edited = {...request, content: {title: '내가 고친 대시보드'}};
    const editedKey = previewKeyOf({...target, request: edited});
    assert.equal(manifest.skipped.some(record => record.key === editedKey), false);
    assert.equal(manifest.items[editedKey], undefined, '사용자 지정 요청은 동적 검증 경로에 남는다');
    const otherPurpose = {...request, purpose: 'saas-landing'};
    const otherPurposeKey = previewKeyOf({...target, request: otherPurpose});
    assert.equal(manifest.skipped.some(record => record.key === otherPurposeKey), false);
    assert.equal(manifest.items[otherPurposeKey], undefined, '다른 목적은 동적 검증 경로에 남는다');
  }

  const refusalRecords = manifest.skipped.filter(record => record.kind === 'explore-layout-refusal');
  const refusalKeys = refusalRecords.map(record => record.key);
  assert.deepEqual([...refusalKeys].sort(), [...expectedRefusalKeys].sort(), '기록된 거부 키는 Core의 P_PAGE_PATTERN 결과와 같다');
  assert.equal(new Set(refusalKeys).size, refusalKeys.length, '거부 키 중복 없음');
  for (const key of refusalKeys) assert.equal(manifest.items[key], undefined, `${key}: 미리보기와 거부가 중복되지 않는다`);
});

test('Core가 허용하는 미래 레이아웃 매핑은 식별자와 관계없이 사전 거부하지 않는다', () => {
  const manifest = JSON.parse(readFileSync(new URL('../site/previews/previews-data.json', import.meta.url), 'utf8'));
  const futureMappedLayout = {
    id: 'future-admin-overview',
    pattern: LAYOUT_PAGE_PATTERN['dashboard-grid'],
  };
  const request = {purpose: 'work-dashboard', candidates: 1, pattern: futureMappedLayout.pattern};
  const core = assembleDesign(request, {include: ['standalone']});
  const target = {kind: 'assemble', request, width: 390};
  const key = previewKeyOf(target);

  assert.equal(core.ok, true);
  assert.equal(w5ExploreLayoutRefusal(core), null);
  assert.ok(manifest.items[key], '대표 dashboard-grid 미리보기를 재사용한다');
  assert.equal(manifest.skipped.some(record => record.key === key), false, '허용 매핑을 거부 캐시에 기록하지 않는다');
  assert.equal(w5ExploreLayoutRefusal({
    ok: false,
    errors: [{code: 'P_OTHER', message: '다른 오류는 거부 캐시 대상이 아니다'}],
  }), null);
  assert.equal(w5ExploreLayoutRefusal({
    ok: false,
    errors: [
      {code: 'P_PAGE_PATTERN', message: '페이지 패턴'},
      {code: 'P_OTHER', message: '추가 오류'},
    ],
  }), null);
});

test('Explore 업무 대시보드의 기본 비교 미리보기는 정확한 Core 요청으로 사전 생성한다', () => {
  const manifest = JSON.parse(readFileSync(new URL('../site/previews/previews-data.json', import.meta.url), 'utf8'));
  const defaults = [
    ['layout', 'dashboard-grid'],
    ['layout', 'settings-layout'],
    ['style', 'bank'],
    ['style', 'cloud'],
  ];
  for (const [axis, choice] of defaults) {
    const params = new URLSearchParams({purpose: 'work-dashboard', [axis]: choice});
    const request = requestOf(readState(params));
    const target = {kind: 'assemble', request, width: 390};
    const key = previewKeyOf(target);
    const preview = manifest.items[key];
    assert.ok(preview, `${axis}=${choice}: 기본 비교 미리보기가 등록된다`);
    assert.equal(preview.height, 720);
    assert.equal(preview.path, `/previews/${key}.svg`);

    const result = assembleDesign(request, {include: ['standalone']});
    assert.equal(result.ok, true);
    const svg = toPreviewSvg(result.value.candidates[0].value.standalone, preview);
    assert.equal(readFileSync(new URL(`../site${preview.path}`, import.meta.url), 'utf8'), svg);
    const edited = {...request, content: {title: '나만의 대시보드'}};
    assert.equal(manifest.items[previewKeyOf({...target, request: edited})], undefined);
  }
});

test('work-insight’s fixed responsive Specimen previews match Core at both widths', () => {
  const manifest = JSON.parse(readFileSync(new URL('../site/previews/previews-data.json', import.meta.url), 'utf8'));
  const {purpose, content} = SCENARIOS.erp;
  const request = {purpose, content, typeSystem: 'type-system:work-insight', mode: 'light', candidates: 1};
  const result = assembleDesign(request, {include: ['standalone']});
  assert.equal(result.ok, true);
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const key = previewKeyOf({kind: 'assemble', request, width});
    const preview = manifest.items[key];
    assert.ok(preview, `work-insight ${width}px: fixed Specimen preview is registered`);
    assert.equal(preview.height, height);
    assert.equal(preview.path, `/previews/${key}.svg`);
    const svg = toPreviewSvg(result.value.candidates[0].value.standalone, {width, height, title: '미리보기'});
    assert.equal(readFileSync(new URL(`../site${preview.path}`, import.meta.url), 'utf8'), svg);
  }
});

test('the fixed light ERP comparison reuses Core SVGs and exact refusals at the request key', () => {
  const manifest = JSON.parse(readFileSync(new URL('../site/previews/previews-data.json', import.meta.url), 'utf8'));
  const {purpose, content} = SCENARIOS.erp;
  for (const id of ['tech-erp', 'doc-essay', 'mkt-launch']) {
    const request = {purpose, content, typeSystem: `type-system:${id}`, mode: 'light', candidates: 1};
    const result = assembleDesign(request, {include: ['standalone']});
    assert.equal(result.ok, id === 'tech-erp');
    const key = previewKeyOf({kind: 'assemble', request, width: 1280});
    if (!result.ok) {
      assert.equal(manifest.skipped.find(item => item.key === key)?.reason, result.errors.map(error => error.message).join(' '));
      continue;
    }
    for (const [width, height] of [[390, 844], [1280, 800]]) {
      const target = {kind: 'assemble', request, width};
      const preview = manifest.items[previewKeyOf(target)];
      assert.ok(preview, `${id} ${width}px is prebuilt`);
      const expected = toPreviewSvg(result.value.candidates[0].value.standalone, {width, height, title: '미리보기'});
      assert.equal(readFileSync(new URL(`../site${preview.path}`, import.meta.url), 'utf8'), expected);
      assert.equal(manifest.items[previewKeyOf({...target, request: {...request, mode: 'dark'}})], undefined);
      assert.equal(manifest.items[previewKeyOf({...target, request: {...request, content: {title: '사용자 제목'}}})], undefined);
    }
  }
});
