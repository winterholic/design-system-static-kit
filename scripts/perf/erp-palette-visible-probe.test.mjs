import test from 'node:test';
import assert from 'node:assert/strict';
import {validateKeyboardFollowup, validateRequestTimings, validateVisibleBatch} from './erp-palette-visible-probe-validation.mjs';

const allValues = Array.from({length: 210}, (_, index) => `palette-${index + 1}`);
const domOptions = allValues.map(value => ({value, ariaDisabled: 'true', title: 'Core 조합 판정 대기'}));

test('matches a visible batch verdict to its DOM rows while preserving all unrequested locks', () => {
  const batchValues = allValues.slice(0, 12);
  const results = batchValues.map((value, index) => ({value, ok: index === 2, reason: index === 2 ? undefined : 'unsupported'}));
  const observed = domOptions.map(option => ({...option}));
  for (let index = 0; index < batchValues.length; index++) {
    observed[index] = {
      value: batchValues[index], ariaDisabled: index === 2 ? null : 'true',
      title: index === 2 ? undefined : 'unsupported',
    };
  }
  const checked = validateVisibleBatch({allValues, batchValues, results, domOptions: observed});
  assert.equal(checked.firstEnabledValue, batchValues[2]);
  assert.equal(checked.unrequestedLockedCount, 198);
});

test('names a visible row when its DOM lock disagrees with a successful result', () => {
  const batchValues = allValues.slice(0, 12);
  const results = batchValues.map(value => ({value, ok: value === batchValues[0], reason: value === batchValues[0] ? undefined : 'unsupported'}));
  const observed = domOptions.map(option => ({...option}));
  assert.throws(
    () => validateVisibleBatch({allValues, batchValues, results, domOptions: observed}),
    /palette-1/,
  );

  for (let index = 0; index < batchValues.length; index++) {
    observed[index] = {
      value: batchValues[index], ariaDisabled: index === 0 ? null : 'true',
      title: index === 0 ? undefined : 'unsupported',
    };
  }
  observed[20] = {value: allValues[20], ariaDisabled: null};
  assert.throws(
    () => validateVisibleBatch({allValues, batchValues, results, domOptions: observed}),
    /unrequested option palette-21 must remain disabled/,
  );
});

test('records the keyboard-opened last row independently against its own HTTP result', () => {
  const targetValue = allValues.at(-1);
  assert.deepEqual(validateKeyboardFollowup({
    targetValue,
    result: {value: targetValue, ok: false, reason: 'incompatible'},
    option: {value: targetValue, ariaDisabled: 'true', title: 'incompatible'},
  }), {value: targetValue, ok: false, disabled: true});
  assert.throws(() => validateKeyboardFollowup({
    targetValue,
    result: {value: targetValue, ok: false, reason: 'incompatible'},
    option: {value: targetValue, ariaDisabled: null},
  }), /palette-210/);
});

test('accepts both absent and false aria-disabled on active rows and rejects a missing DOM row', () => {
  const batchValues = allValues.slice(0, 2);
  const results = batchValues.map(value => ({value, ok: true}));
  const observed = domOptions.map(option => ({...option, ariaDisabled: 'true'}));
  observed[0] = {value: batchValues[0], ariaDisabled: null};
  observed[1] = {value: batchValues[1], ariaDisabled: 'false'};
  assert.equal(validateVisibleBatch({allValues, batchValues, results, domOptions: observed}).firstEnabledValue, batchValues[0]);
  assert.throws(
    () => validateVisibleBatch({allValues, batchValues, results, domOptions: observed.slice(1)}),
    /DOM must retain all 210/,
  );
});

test('requires true for disabled rows and preserves an active keyboard followup with null aria-disabled', () => {
  const targetValue = allValues.at(-1);
  assert.deepEqual(validateKeyboardFollowup({
    targetValue, result: {value: targetValue, ok: true},
    option: {value: targetValue, ariaDisabled: null},
  }), {value: targetValue, ok: true, disabled: false});
  assert.throws(() => validateKeyboardFollowup({
    targetValue, result: {value: targetValue, ok: false, reason: 'locked'},
    option: {value: targetValue, ariaDisabled: null},
  }), /aria-disabled/);
});

test('requires timing through the completed milestone but ignores a later in-flight request', () => {
  const requests = [
    {id: 'palette-001', values: ['a']},
    {id: 'palette-002', values: ['b']},
    {id: 'palette-003', values: ['c']},
  ];
  const resources = [
    {requestStart: 1, responseStart: 2, responseEnd: 3},
    {requestStart: 4, responseStart: 5, responseEnd: 6},
  ];
  assert.deepEqual(validateRequestTimings({requests, resourceEntries: resources, throughRequestId: 'palette-002'}), requests.slice(0, 2));
  assert.throws(() => validateRequestTimings({requests, resourceEntries: resources.slice(0, 1), throughRequestId: 'palette-002'}), /Timing entry for palette-002/);
  assert.throws(() => validateRequestTimings({
    requests,
    resourceEntries: [
      {requestStart: 1, responseStart: 2, responseEnd: 5},
      {requestStart: 4, responseStart: 4.5, responseEnd: 6},
    ],
    throughRequestId: 'palette-002',
  }), /overlapped/);
});
