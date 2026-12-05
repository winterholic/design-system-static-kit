import test from 'node:test';
import assert from 'node:assert/strict';
import {studioForTypeSystem} from '../apps/web/features/materials/studio-link.ts';
import {readState, requestOf, writeState} from '../apps/web/features/platform/assemble-state.ts';
import {SCENARIOS} from '../apps/web/features/platform/type-scenarios.mjs';
import {assembleDesign} from '../src/service/index.mjs';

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
