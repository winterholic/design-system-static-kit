import test from 'node:test';
import assert from 'node:assert/strict';
import * as requestShape from './studio-option-availability-request.mjs';

test('option availability accepts JSON objects and rejects null, arrays, and primitives', () => {
  assert.equal(typeof requestShape.isJsonObject, 'function');
  assert.equal(requestShape.isJsonObject({query: '', param: 'state', values: ['empty-inline']}), true);
  assert.equal(requestShape.isJsonObject(null), false);
  assert.equal(requestShape.isJsonObject([]), false);
  assert.equal(requestShape.isJsonObject('null'), false);
  assert.equal(requestShape.isJsonObject(1), false);
});
