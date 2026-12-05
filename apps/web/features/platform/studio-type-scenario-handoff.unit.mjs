import test from 'node:test';
import assert from 'node:assert/strict';
import {studioForTypeSystem} from '../materials/studio-link.ts';
import {changePurpose, readState, requestOf, writeState} from './assemble-state.ts';
import {SCENARIOS} from './type-scenarios.mjs';
import {assembleDesign} from '@winterholic/design-system-static-kit/service';

test('ERP 390px comparison handoff restores its public sample, width, and selected type in Studio export', () => {
  const href = studioForTypeSystem('type-system:tech-erp', 'work-dashboard', {scenario: 'erp', device: 390});
  const url = new URL(href, 'https://static-kit.local');
  const state = readState(url.searchParams);
  const request = requestOf(state, 1);
  assert.equal(state.device, 390);
  assert.deepEqual(request?.content, SCENARIOS.erp.content);
  assert.equal(request?.typeSystem, 'type-system:tech-erp');
  const compiled = assembleDesign(request);
  assert.equal(compiled.ok, true, JSON.stringify(compiled.errors));
  assert.equal(compiled.value.candidates[0].value.blueprint.materials.typeSystem, 'type-system:tech-erp');
  assert.match(compiled.value.candidates[0].value.html, /12,840/);
  assert.match(compiled.value.candidates[0].value.html, /김서연/);
});

test('mobile comparison handoff restores the registered pattern and keeps direct Studio edits over its public sample', () => {
  const href = studioForTypeSystem('type-system:mobile-friendly', 'work-dashboard', {scenario: 'mobile', device: 390, domainContext: 'mobile-app'});
  const state = readState(new URL(href, 'https://static-kit.local').searchParams);
  const request = requestOf(state, 1);
  assert.equal(state.device, 390);
  assert.equal(request?.pattern, SCENARIOS.mobile.pattern);
  assert.deepEqual(request?.content, SCENARIOS.mobile.content);
  const edited = readState(new URLSearchParams(writeState({...state, content: {title: '내가 고친 제목'}}).split('?')[1]));
  const editedRequest = requestOf(edited, 1);
  assert.equal(editedRequest?.content.title, '내가 고친 제목');
  assert.equal(editedRequest?.content.list.items[0].title, SCENARIOS.mobile.content.list.items[0].title);
  assert.equal(assembleDesign(editedRequest).ok, true);
});

test('invalid scenario identifiers do not serialize sample content into Studio URLs', () => {
  const href = studioForTypeSystem('type-system:doc-essay', 'editorial-docs', {scenario: 'arbitrary-user-content', device: 390});
  const query = new URL(href, 'https://static-kit.local').searchParams;
  assert.equal(query.has('scenario'), false);
  assert.equal([...query.keys()].some(key => key.startsWith('c_')), false);
  assert.equal([...query.values()].some(value => value.includes('arbitrary-user-content')), false);
});

test('Studio state and request retain registered scenario, selected type, and viewport through refresh serialization', () => {
  const href = studioForTypeSystem('type-system:tech-erp', 'work-dashboard', {scenario: 'erp', device: 390, mode: 'dark'});
  const url = new URL(href, 'https://static-kit.local');
  const refreshed = readState(url.searchParams);
  const refreshedRequest = requestOf(refreshed, 1);
  assert.equal(refreshedRequest?.domainContext, undefined);
  assert.equal(refreshedRequest?.mode, 'dark');
  assert.equal(refreshedRequest?.typeSystem, 'type-system:tech-erp');
  assert.equal(refreshed.device, 390);
  assert.deepEqual(refreshedRequest?.content, SCENARIOS.erp.content);
});

test('changing purpose in either PurposeStep path removes the old example and assembles without its pattern', () => {
  const mobileHref = studioForTypeSystem('type-system:mobile-friendly', 'work-dashboard', {scenario: 'mobile', device: 390, domainContext: 'mobile-app'});
  const source = readState(new URL(mobileHref, 'https://static-kit.local').searchParams);
  const paths = [
    ['un-edited purpose selection', source, 'commerce'],
    ['edited confirmation and apply', {...source, content: {title: '내가 고친 제목'}, pending: 'commerce'}, 'commerce'],
  ];

  for (const [path, state, purpose] of paths) {
    const changedState = changePurpose(state, purpose);
    const changed = readState(new URLSearchParams(writeState({...changedState, step: 'direction'}).split('?')[1]));
    assert.equal(changed.typeScenario, null, `${path} must not serialize the old example id`);
    const request = requestOf(changed, 1);
    assert.equal(request?.pattern, undefined, `${path} must drop the mobile-only pattern`);
    assert.deepEqual(request?.content, state.content?.title ? {title: '내가 고친 제목'} : undefined);
    assert.equal(assembleDesign(request).ok, true, path);

    const returnedState = changePurpose(changed, 'work-dashboard');
    const returned = readState(new URLSearchParams(writeState(returnedState).split('?')[1]));
    assert.equal(returned.typeScenario, null, `${path} must not revive the prior example when returning`);
    assert.equal(requestOf(returned, 1)?.pattern, undefined);
  }

  const directMismatch = readState(new URLSearchParams('purpose=commerce&typeScenario=mobile'));
  assert.equal(requestOf(directMismatch, 1)?.pattern, undefined, 'direct mismatched URLs must ignore the other purpose pattern');
  assert.equal(readState(new URLSearchParams(writeState(directMismatch).split('?')[1])).typeScenario, null);
});

test('confirming a new purpose lets Core evaluate the previous type selection', () => {
  const state = readState(new URLSearchParams('purpose=work-dashboard&domainContext=mobile-app&type=mobile-friendly&typeScenario=mobile&c_title=Edited'));
  const changed = changePurpose(state, 'commerce', {keepType: true});
  const request = requestOf(changed);
  assert.equal(request?.typeSystem, 'type-system:mobile-friendly');
  assert.equal(request?.pattern, undefined);
  assert.deepEqual(request?.content, {title: 'Edited'});
});

test('same-purpose layout and manual text override the scenario while the default mobile pattern remains', () => {
  const href = studioForTypeSystem('type-system:mobile-friendly', 'work-dashboard', {scenario: 'mobile', device: 390, domainContext: 'mobile-app'});
  const state = readState(new URL(href, 'https://static-kit.local').searchParams);
  const defaultRequest = requestOf(state, 1);
  assert.equal(defaultRequest?.pattern, SCENARIOS.mobile.pattern);
  assert.equal(assembleDesign(defaultRequest).ok, true);

  const changed = readState(new URLSearchParams(writeState({...state, layout: 'dashboard-grid', content: {title: '직접 입력 제목'}}).split('?')[1]));
  const request = requestOf(changed, 1);
  assert.equal(request?.pattern, 'dashboard-grid');
  assert.equal(request?.content.title, '직접 입력 제목');
  assert.equal(request?.content.list.items[0].title, SCENARIOS.mobile.content.list.items[0].title);
  assert.equal(request?.width, undefined);
  assert.equal(request?.shell, undefined);
  const assembled = assembleDesign(request);
  assert.equal(assembled.ok, true, JSON.stringify(assembled.errors));
  assert.equal(Object.hasOwn(assembled.value.candidates[0].value.blueprint, 'device'), false);
});

test('the canonical preview device survives ContentStep and later-step URLs without entering the Core request', () => {
  const mobile = readState(new URL(studioForTypeSystem('type-system:mobile-friendly', 'work-dashboard', {scenario: 'mobile', device: 390, domainContext: 'mobile-app'}), 'https://static-kit.local').searchParams);
  const content = readState(new URLSearchParams(writeState({...mobile, step: 'content'}).split('?')[1]));
  assert.equal(content.device, 390);
  assert.equal(requestOf(content, 1)?.width, undefined);
  const exported = readState(new URLSearchParams(writeState({...content, step: 'export'}).split('?')[1]));
  assert.equal(exported.device, 390);
  assert.equal(exported.step, 'export');

  const desktop = readState(new URLSearchParams(writeState({...content, device: 1280}).split('?')[1]));
  assert.equal(desktop.device, 1280);
  assert.deepEqual(requestOf(desktop, 1), requestOf(content, 1), 'preview device must not enter the Core request or Blueprint inputs');
});
