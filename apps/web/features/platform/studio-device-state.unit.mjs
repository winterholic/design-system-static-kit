import test from 'node:test';
import assert from 'node:assert/strict';
import {studioDeviceOf, studioHrefWithDevice, studioOptionQuery} from './studio-device-state.mjs';
import {readState, requestOf, withQueryChoice} from './assemble-state.ts';

test('device changes preserve material and content queries and never change Core requests', () => {
  const href = '/studio/assemble?purpose=work-dashboard&step=swap&width=wide&c_title=%ED%8C%80&device=390';
  const mobile = new URL(href, 'http://local');
  const desktop = new URL(studioHrefWithDevice(href,1280), 'http://local');
  assert.equal(studioDeviceOf(mobile.search),390);
  assert.equal(studioDeviceOf(desktop.search),1280);
  assert.equal(studioHrefWithDevice(desktop.pathname+desktop.search,390),href);
  assert.equal(studioOptionQuery(mobile.search),studioOptionQuery(desktop.search));
  assert.deepEqual(requestOf(readState(mobile.searchParams)),requestOf(readState(desktop.searchParams)));
  assert.deepEqual(requestOf(withQueryChoice(readState(mobile.searchParams),'palette','ocean-cool')),requestOf(withQueryChoice(readState(desktop.searchParams),'palette','ocean-cool')));
  assert.equal(studioHrefWithDevice('/studio/assemble?step=content&device=390',1280),'/studio/assemble?step=content');
  assert.notEqual(studioOptionQuery('width=wide'),studioOptionQuery('width=narrow'));
});
