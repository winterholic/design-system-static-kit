import test from 'node:test';
import assert from 'node:assert/strict';
import * as detailModel from './detail-model.mjs';
import {DETAIL_TABS, buildTabs, visibleSlice, readDetailUrl, writeDetailUrl, exportedSources, createCompileCache, componentFamilyPresets} from './detail-model.mjs';
import {getPlatformMaterial} from '@winterholic/design-system-static-kit/service';

const view = overrides => ({
  type: 'button', material: {states: {values: ['default', 'disabled']}, variants: {size: ['sm', 'md'], appearance: ['solid', 'outline']}, defaults: {size: 'md', appearance: 'solid'}, tokens: ['color.action'], blueprint: {node: 'button'}},
  variantGroups: [{name: 'size', values: ['sm', 'md']}], fields: [], parents: ['toolbar'], children: null,
  related: [{type: 'icon-button'}], example: {type: 'button'}, ...overrides,
});

test('탭은 상세 레지스트리 재료가 있을 때만 표시하고 순서를 고정한다', () => {
  assert.deepEqual(buildTabs(view()).map(x => x.id), DETAIL_TABS.map(x => x.id));
  assert.deepEqual(buildTabs(view({material: {...view().material, states: {values: []}, variants: {}, tokens: []}, variantGroups: [], children: null, parents: [], related: []})).map(x => x.id), ['overview', 'playground', 'code', 'accessibility']);
});

test('변형 비교는 요청한 창만 DOM용 데이터로 돌려준다', () => {
  const items = Array.from({length: 80}, (_, i) => i);
  assert.deepEqual(visibleSlice(items, 3, 4), {items: [12, 13, 14, 15], start: 12, end: 16, total: 80});
  assert.deepEqual(visibleSlice(items, 99, 4).items, [76, 77, 78, 79]);
});

test('상세 URL은 컴포넌트·탭·Playground 선택을 왕복한다', () => {
  const state = {component: 'button', tab: 'playground', axes: {palette: 'blue-slate', density: 'compact', state: 'disabled'}};
  const url = writeDetailUrl(state);
  assert.deepEqual(readDetailUrl(new URLSearchParams(url)), state);
  assert.deepEqual(readDetailUrl(new URLSearchParams('tab=missing&palette=bad')), {component: null, tab: 'overview', axes: {palette: 'bad'}});
});

test('Code source는 exporter 바이트를 그대로 반환한다', () => {
  const result = {html: '<button>확인</button>\n', css: ':root{--a:1}\n', tokens: '{"a":1}\n', blueprint: '{"node":"button"}\n'};
  assert.deepEqual(exportedSources(result), {html: result.html, css: result.css, tokens: result.tokens, blueprint: result.blueprint});
  const files = {'index.html': result.html, 'tokens.css': result.css, 'tokens.json': result.tokens, 'blueprint.json': result.blueprint};
  assert.deepEqual(exportedSources(files), {html: files['index.html'], css: files['tokens.css'], tokens: files['tokens.json'], blueprint: files['blueprint.json']});
});

test('동적 컴파일 캐시는 계약 버전을 키에 넣고 최대 크기를 지킨다', () => {
  const cache = createCompileCache(2, {platform: 'p1', contract: 'c1'});
  cache.set('a', 1); cache.set('b', 2); cache.set('c', 3);
  assert.equal(cache.size, 2);
  assert.equal(cache.has('a'), false);
  assert.notEqual(cache.key('same'), createCompileCache(2, {platform: 'p2', contract: 'c1'}).key('same'));
});

test('Studio component axes default locked values but preserve explicit selections for Core validation', () => {
  const soft = getPlatformMaterial({id: 'family:soft'});
  const quiet = getPlatformMaterial({id: 'family:quiet'});
  assert.equal(soft.ok, true);
  assert.equal(quiet.ok, true);
  const familyPresets = componentFamilyPresets('base-component:select-control', [soft.value, quiet.value]);
  const groups = [
    {name: 'shape', defaultValue: 'soft'},
    {name: 'mode', defaultValue: 'single'},
    {name: 'maxMenuHeight', defaultValue: 288},
  ];
  assert.deepEqual(detailModel.buildStudioComponentAxes(groups, {shape: 'soft', 'variant.mode': 'multiple', maxMenuHeight: 192}, familyPresets['family:soft']), {
    shape: 'pill', mode: 'multiple', maxMenuHeight: '192',
  });
  assert.deepEqual(detailModel.buildStudioComponentAxes(groups, {shape: 'square', 'variant.mode': 'multiple', maxMenuHeight: 192}, familyPresets['family:soft']), {
    shape: 'square', mode: 'multiple', maxMenuHeight: '192',
  });
  assert.deepEqual(detailModel.buildStudioComponentAxes(groups, {shape: 'pill', 'variant.mode': 'multiple', maxMenuHeight: 192}, familyPresets['family:quiet']), {
    shape: 'pill', mode: 'multiple', maxMenuHeight: '192',
  });
});

test('Studio link keeps ordinary component choices and leaves open axes alone', () => {
  const soft = getPlatformMaterial({id: 'family:soft'});
  const buttonPreset = soft.value.members['base-component:button-control'].preset;
  const tablePreset = soft.value.members['base-component:data-table'].preset;
  assert.deepEqual(detailModel.buildStudioComponentAxes([
    {name: 'appearance', defaultValue: 'solid'}, {name: 'size', defaultValue: 'md'}, {name: 'shape', defaultValue: 'soft'},
  ], {appearance: 'outline', size: 'lg', shape: 'soft'}, buttonPreset), {
    appearance: 'outline', size: 'lg', shape: 'pill',
  });
  assert.deepEqual(detailModel.buildStudioComponentAxes([
    {name: 'density', defaultValue: 'comfortable'}, {name: 'sortable', defaultValue: false},
  ], {'variant.density': 'compact', sortable: true}, tablePreset), {
    density: 'compact', sortable: 'true',
  });
  assert.deepEqual(componentFamilyPresets(null, [soft.value]), {});
});

test('Playground Studio link verdict comes from the matching render document and rejects stale successes', () => {
  assert.equal(typeof detailModel.renderDocumentVerdict, 'function', 'the render-backed verdict helper exists');
  assert.equal(typeof detailModel.isCurrentRenderVerdict, 'function', 'the current-request guard exists');
  const renderSrc = '/components/select-control/render?shape=square&visualFamily=family%3Asoft';
  const accepted = detailModel.renderDocumentVerdict(renderSrc, 200, 'text/html; charset=utf-8', '');
  const rejected = detailModel.renderDocumentVerdict(renderSrc, 404, 'text/plain; charset=utf-8', 'shape는 family:soft가 pill로 고정합니다');
  assert.deepEqual(accepted, {src: renderSrc, ok: true, reason: null});
  assert.deepEqual(rejected, {src: renderSrc, ok: false, reason: 'shape는 family:soft가 pill로 고정합니다'});
  assert.equal(detailModel.isCurrentRenderVerdict(accepted, renderSrc), true);
  assert.equal(detailModel.isCurrentRenderVerdict(accepted, '/components/select-control/render?shape=pill&visualFamily=family%3Asoft'), false);
});

test('HTML error documents cannot authorize the Playground Studio link without a successful HTTP response', () => {
  const renderSrc = '/components/select-control/render?shape=soft&visualFamily=family%3Asoft';
  const htmlError = detailModel.renderDocumentVerdict(renderSrc, 500, 'text/html; charset=utf-8', 'Internal Server Error');
  assert.deepEqual(htmlError, {src: renderSrc, ok: false, reason: 'Internal Server Error'});
});
