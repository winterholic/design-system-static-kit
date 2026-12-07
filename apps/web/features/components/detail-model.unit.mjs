import test from 'node:test';
import assert from 'node:assert/strict';
import {DETAIL_TABS, buildTabs, visibleSlice, readDetailUrl, writeDetailUrl, exportedSources, createCompileCache, isCurrentRenderVerdict, renderDocumentVerdict, renderRequestIdentity, previewRequestDelay, renderResponseVerdict} from './detail-model.mjs';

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

test('실제 성공 HTML 컴파일 문서만 Playground Studio 허용한다', () => {
  const src = '/components/select-control/render?mode=multiple&search=local';
  const compiled = '<!doctype html><html><head><meta name="generator" content="Static Kit platform 0.9.0"></head><body><button data-component="component:select-control">선택</button></body></html>';
  assert.equal(renderDocumentVerdict(src, 200, 'text/html; charset=utf-8', compiled).ok, true);
});

test('204 text/html 빈 응답은 Playground Studio를 허용하지 않는다', () => {
  const src = '/components/select-control/render?mode=multiple&search=local';
  assert.equal(renderDocumentVerdict(src, 204, 'text/html; charset=utf-8', '').ok, false, '204 has no compiled document');
});

test('200 text/html 빈 응답은 Playground Studio를 허용하지 않는다', () => {
  const src = '/components/select-control/render?mode=multiple&search=local';
  assert.equal(renderDocumentVerdict(src, 200, 'text/html; charset=utf-8', '').ok, false, 'empty 200 has no compiled document');
});

test('200 text/html 공백 응답은 Playground Studio를 허용하지 않는다', () => {
  const src = '/components/select-control/render?mode=multiple&search=local';
  assert.equal(renderDocumentVerdict(src, 200, 'text/html; charset=utf-8', ' \n\t ').ok, false, 'whitespace 200 has no compiled document');
});

test('Playground verdict는 최종 URL, 응답 identity와 컴파일 문서를 모두 확인한다', () => {
  const requestUrl = '/components/select-control/render?mode=multiple&search=local&maxMenuHeight=192';
  const base = 'https://kit.example.test';
  const finalUrl = new URL(requestUrl, base).href;
  const identity = renderRequestIdentity(requestUrl, base);
  const body = '<!doctype html><html lang="ko"><head><meta name="generator" content="Static Kit platform 0.9.0"></head><body><button data-component="component:select-control">선택</button></body></html>';
  const verify = (overrides = {}) => renderResponseVerdict({requestUrl, responseUrl: finalUrl, status: 200, contentType: 'text/html; charset=utf-8', body, identity, base, ...overrides});
  assert.equal(verify().ok, true);
  const oldSuccess = {src: requestUrl, ok: true, reason: null};
  assert.equal(isCurrentRenderVerdict(oldSuccess, requestUrl), true);
  assert.equal(isCurrentRenderVerdict(oldSuccess, requestUrl.replace('search=local', 'search=remote')), false, '이전 선택의 성공은 새 선택을 허용하지 않음');
  assert.equal(verify({responseUrl: new URL(requestUrl.replace('search=local', 'search=remote'), base).href}).ok, false, '다른 선택으로 redirect는 거부');
  assert.equal(verify({responseUrl: new URL(requestUrl.replace('/render?', '/other?'), base).href}).ok, false, '다른 경로로 redirect는 거부');
  assert.equal(verify({identity: renderRequestIdentity('/components/select-control/render?mode=multiple&search=remote&maxMenuHeight=192', base)}).ok, false, '다른 요청 identity는 거부');
  assert.equal(verify({body: '<!doctype html><html><head><title>404</title></head><body>Not Found</body></html>'}).ok, false, '일반 에러 문서는 거부');
  assert.equal(verify({status: 500, body: '<!doctype html><html><head><title>error</title></head><body>Internal Server Error</body></html>'}).ok, false, 'HTML 500은 거부');
  const rejectedChoice = verify({status: 404, contentType: 'text/plain', body: 'shape는 family:soft가 pill로 고정합니다'});
  assert.equal(rejectedChoice.ok, false, '404는 거부');
  assert.equal(rejectedChoice.reason, 'shape는 family:soft가 pill로 고정합니다', 'Core의 실제 거부 이유를 유지');
  assert.equal(verify({contentType: 'application/json'}).ok, false, '잘못된 MIME은 거부');
});

test('preview coalesces only text edits; initial, material and route changes stay immediate', () => {
  const before = '/components/button/render?palette=zinc&exampleText=one';
  const typed = '/components/button/render?exampleText=two&palette=zinc';
  assert.equal(previewRequestDelay(null, before), 0);
  assert.equal(previewRequestDelay(before, before), 0);
  assert.equal(previewRequestDelay(before, typed), 250);
  assert.equal(previewRequestDelay(typed, '/components/button/render?palette=zinc'), 250);
  assert.equal(previewRequestDelay(before, '/components/button/render?palette=blue&exampleText=two'), 0);
  assert.equal(previewRequestDelay(before, '/components/card/render?palette=zinc&exampleText=two'), 0);
  assert.equal(previewRequestDelay(before, 'https://other.example/components/button/render?palette=zinc&exampleText=two'), 0);
});
