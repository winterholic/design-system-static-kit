import test from 'node:test';
import assert from 'node:assert/strict';
import {readState, purposeDetailHref, requestOf, writeState} from './assemble-state.ts';
import * as viewState from './component-view-state.ts';
const {contentOf, cqHref, readCQ, requestFor} = viewState;
import * as service from '@winterholic/design-system-static-kit/service';

const family = id => service.getPlatformMaterial({id}).value;
const detailContentFromRecovery = (state, purposeFamily) => {
  const href = purposeDetailHref(state, purposeFamily);
  const url = new URL(href, 'http://localhost');
  const query = Object.fromEntries(url.searchParams);
  const cq = readCQ(query, purposeFamily);
  return {href, cq, content: contentOf(purposeFamily, cq)};
};

test('recovery URL preserves a valid false notification boolean through the actual detail parser', () => {
  const notification = family('purpose:card.notification');
  const state = {
    purpose: 'work-dashboard', purposeComponent: 'card.notification', pvisual: 'soft',
    pvariant: {}, pprops: {size: 'medium', behavior: 'static', state: 'default'},
    pcontent: {title: '새 댓글', message: '결제 검토가 끝났습니다.', time: '방금 전', unread: false},
    pcontentIssues: ['title: 구조화 값이 올바른 JSON이 아니어서 전달하지 않았습니다.'],
  };
  const {href, cq, content} = detailContentFromRecovery(state, notification);
  assert.equal(new URL(href, 'http://localhost').searchParams.get('c_unread'), 'false');
  assert.equal(content.unread, false, 'readCQ → contentOf must not restore the example default true');
  assert.equal(content.title, '새 댓글');
  assert.equal(service.assembleComponents(requestFor(notification, cq)).ok, true, 'Core accepts the preserved false value');
  const nextUrl = new URL(cqHref('/components/purpose/card/notification', notification, cq, {device: 390}), 'http://localhost');
  assert.equal(contentOf(notification, readCQ(Object.fromEntries(nextUrl.searchParams), notification)).unread, false, 'subsequent detail navigation keeps typed values');
});

test('recovery URL keeps structured content and distinguishes editable text fields', () => {
  const profile = family('purpose:card.profile');
  const original = [{label: '프로젝트', value: '12'}, {label: '응답률', value: '98%'}];
  const state = {
    purpose: 'work-dashboard', purposeComponent: 'card.profile', pvisual: 'quiet',
    pvariant: {layout: 'stacked', actions: 'buttons'}, pprops: {},
    pcontent: {name: '민지', stats: original}, pcontentIssues: ['name: 잘못된 입력'],
  };
  const {cq, content} = detailContentFromRecovery(state, profile);
  assert.deepEqual(content.stats, original);
  assert.equal(content.name, '민지');
  assert.equal(service.assembleComponents(requestFor(profile, cq)).ok, true, 'Core accepts the preserved object array');
  const nextProfile = new URL(cqHref('/components/purpose/card/profile', profile, cq, {device: 390}), 'http://localhost');
  assert.deepEqual(contentOf(profile, readCQ(Object.fromEntries(nextProfile.searchParams), profile)).stats, original, 'subsequent detail navigation keeps structured arrays');

  const shortcut = family('purpose:info.keyboard-shortcut');
  const shortcutState = {
    purpose: 'saas-landing', purposeComponent: 'info.keyboard-shortcut', pvisual: 'soft',
    pvariant: {style: 'outline'}, pprops: {size: 'medium'},
    pcontent: {keys: ['Ctrl', 'K'], label: '검색 열기'}, pcontentIssues: ['label: 잘못된 입력'],
  };
  const {cq: shortcutCQ, content: shortcutContent} = detailContentFromRecovery(shortcutState, shortcut);
  assert.deepEqual(shortcutContent.keys, ['Ctrl', 'K']);
  assert.equal(shortcutContent.label, '검색 열기');
  assert.equal(service.assembleComponents(requestFor(shortcut, shortcutCQ)).ok, true, 'Core accepts the preserved editable string array');
});

test('recovery and detail navigation preserve Core-accepted keyboard shortcut string arrays exactly', () => {
  const shortcut = family('purpose:info.keyboard-shortcut');
  const arrays = [
    ['A|B', 'K'],
    ['  Ctrl  ', 'K'],
    ['x'.repeat(120), 'y'.repeat(120)],
  ];
  for (const keys of arrays) {
    const source = new URLSearchParams();
    source.set('purpose', 'saas-landing');
    source.set('pcid', 'info.keyboard-shortcut');
    source.set('pcvisual', 'soft');
    source.set('pcv_style', 'outline');
    source.set('pcp_size', 'medium');
    source.set('pcv', '1');
    source.set('pc_keys', JSON.stringify(keys));
    source.set('pc_label', JSON.stringify('검색 열기'));
    const state = readState(source, {families: [shortcut], visuals: ['family:soft'], palettes: [], sets: [], types: []});
    assert.deepEqual(state.pcontent.keys, keys, 'Studio recovery reader keeps exact string elements');
    assert.deepEqual(state.pcontentIssues, []);
    const studioUrl = new URL(writeState(state), 'http://localhost');
    const studioState = readState(studioUrl.searchParams, {families: [shortcut], visuals: ['family:soft'], palettes: [], sets: [], types: []});
    assert.deepEqual(studioState.pcontent.keys, keys, 'Studio URL keeps exact string elements');
    assert.equal(service.assembleDesign(requestOf(studioState)).ok, true, 'normal Studio Core request accepts the preserved content');

    const {href, cq, content} = detailContentFromRecovery(state, shortcut);
    assert.deepEqual(content.keys, keys, 'recovery detail reader and contentOf keep exact string elements');
    assert.equal(service.assembleComponents(requestFor(shortcut, cq)).ok, true, 'Core accepts the recovered content');
    const recoveredUrl = new URL(href, 'http://localhost');
    assert.deepEqual(JSON.parse(recoveredUrl.searchParams.get('c_keys')), keys, 'recovery URL uses structured array encoding');

    const nextUrl = new URL(cqHref('/components/purpose/info/keyboard-shortcut', shortcut, cq, {device: 390}), 'http://localhost');
    assert.deepEqual(contentOf(shortcut, readCQ(Object.fromEntries(nextUrl.searchParams), shortcut)).keys, keys, 'subsequent detail navigation keeps exact typed values');
  }
});

test('detail text form only patches fields whose values changed', () => {
  const shortcut = family('purpose:info.keyboard-shortcut');
  const registry = {families: [shortcut], visuals: ['family:soft'], palettes: [], sets: [], types: []};
  const state = readState(new URLSearchParams('purpose=saas-landing&pcid=info.keyboard-shortcut&pcv=1&pc_keys=%5B%22%20%20Ctrl%20%20%22%2C%22K%22%5D&pc_label=%22검색%20열기%22'), registry);
  const detailUrl = new URL(purposeDetailHref(state, shortcut), 'http://localhost');
  const original = contentOf(shortcut, readCQ(Object.fromEntries(detailUrl.searchParams), shortcut));
  const patch = viewState.contentFormPatch([{name: 'label', value: original.label}], {label: '빠른 검색'});
  assert.deepEqual(patch, {c_label: '빠른 검색'});
  for (const [key, value] of Object.entries(patch)) value === null ? detailUrl.searchParams.delete(key) : detailUrl.searchParams.set(key, value);
  const editedCQ = readCQ(Object.fromEntries(detailUrl.searchParams), shortcut);
  const edited = contentOf(shortcut, editedCQ);
  assert.deepEqual(edited.keys, ['  Ctrl  ', 'K'], 'unmodified typed query values survive the edit');
  assert.equal(edited.label, '빠른 검색');
  assert.equal(service.assembleComponents(requestFor(shortcut, editedCQ)).ok, true, 'Core accepts the edited content with preserved values');
});

test('direct legacy pipe text inputs remain editable as arrays', () => {
  const shortcut = family('purpose:info.keyboard-shortcut');
  const content = contentOf(shortcut, readCQ({c_keys: 'Ctrl|K'}, shortcut));
  assert.deepEqual(content.keys, ['Ctrl', 'K']);
});

test('legacy c_keys pipe URL keeps its Core request and HTML through device navigation', () => {
  const shortcut = family('purpose:info.keyboard-shortcut');
  const beforeCQ = readCQ(Object.fromEntries(new URLSearchParams('c_keys=Alt%7CJ')), shortcut);
  const beforeContent = contentOf(shortcut, beforeCQ);
  const beforeRequest = requestFor(shortcut, beforeCQ);
  const beforeCore = service.assembleComponents(beforeRequest);
  assert.equal(beforeCore.ok, true);

  const next = new URL(cqHref('/components/purpose/info/keyboard-shortcut', shortcut, beforeCQ, {device: 390}), 'http://localhost');
  const afterCQ = readCQ(Object.fromEntries(next.searchParams), shortcut);
  const afterContent = contentOf(shortcut, afterCQ);
  const afterRequest = requestFor(shortcut, afterCQ);
  const afterCore = service.assembleComponents(afterRequest);

  assert.deepEqual(beforeContent.keys, ['Alt', 'J']);
  assert.deepEqual(afterContent.keys, ['Alt', 'J']);
  assert.deepEqual(afterRequest, beforeRequest, 'Core receives exactly the same typed request');
  assert.equal(afterCore.ok, true);
  assert.equal(afterCore.value.html, beforeCore.value.html, 'Core HTML output is unchanged by detail navigation');
});

test('structured string arrays retain the URL reader item and count limits', () => {
  const shortcut = family('purpose:info.keyboard-shortcut');
  for (const keys of [['x'.repeat(201)], Array.from({length: 21}, (_, index) => `K${index}`)]) {
    const state = readState(new URLSearchParams(`purpose=saas-landing&pcid=info.keyboard-shortcut&pcv=1&pc_keys=${encodeURIComponent(JSON.stringify(keys))}`), {
      families: [shortcut], visuals: ['family:soft'], palettes: [], sets: [], types: [],
    });
    assert.equal(Object.hasOwn(state.pcontent, 'keys'), false, 'over-limit Studio data is excluded from the request');
    assert.equal(state.pcontentIssues.length, 1);
    assert.deepEqual(contentOf(shortcut, readCQ({c_keys: JSON.stringify(keys)}, shortcut)).keys, shortcut.example.content.keys, 'over-limit detail URL falls back to registered content');
  }
});

test('malformed Studio field is isolated while valid values stay available at the repair destination', () => {
  const notification = family('purpose:card.notification');
  const registry = {families: [notification], visuals: ['family:soft'], palettes: [], sets: [], types: []};
  const invalid = readState(new URLSearchParams('purpose=work-dashboard&pcid=card.notification&pcvisual=soft&pcp_size=medium&pcp_behavior=static&pcp_state=default&pc_title=%7B&pc_message=%22본문%22&pc_time=%22방금%22&pc_unread=false&pcv=1&step=export'), registry);
  assert.equal(invalid.pcontentIssues.length, 1);
  assert.deepEqual(invalid.pcontent, {message: '본문', time: '방금', unread: false});
  const {content} = detailContentFromRecovery(invalid, notification);
  assert.equal(content.title, notification.example.content.title, 'bad title falls back to the registered default for correction');
  assert.equal(content.unread, false, 'valid boolean survives correction of the unrelated title field');
  assert.equal(invalid.pcontentIssues.length, 1, 'the other valid fields do not add recovery errors');
});
