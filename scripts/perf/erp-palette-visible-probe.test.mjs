import test from 'node:test';
import assert from 'node:assert/strict';
import {validateVisibleBatch, validateKeyboardFollowup} from './erp-palette-visible-probe-validation.mjs';

const allValues = Array.from({length: 210}, (_, index) => `palette-${index + 1}`);
const domOptions = allValues.map(value => ({value, disabled: true, title: 'Core 조합 판정 대기'}));

test('matches a visible batch verdict to its DOM rows while preserving all unrequested locks', () => {
  const batchValues = allValues.slice(0, 12);
  const results = batchValues.map((value, index) => ({value, ok: index === 2, reason: index === 2 ? undefined : 'unsupported'}));
  const observed = domOptions.map(option => ({...option}));
  for (let index = 0; index < batchValues.length; index++) {
    observed[index] = {
      value: batchValues[index], disabled: index !== 2,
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
      value: batchValues[index], disabled: index !== 0,
      title: index === 0 ? undefined : 'unsupported',
    };
  }
  observed[20] = {value: allValues[20], disabled: false};
  assert.throws(
    () => validateVisibleBatch({allValues, batchValues, results, domOptions: observed}),
    /unrequested option palette-21 became enabled/,
  );
});

test('records the keyboard-opened last row independently against its own HTTP result', () => {
  const targetValue = allValues.at(-1);
  assert.deepEqual(validateKeyboardFollowup({
    targetValue,
    result: {value: targetValue, ok: false, reason: 'incompatible'},
    option: {value: targetValue, disabled: true, title: 'incompatible'},
  }), {value: targetValue, ok: false, disabled: true});
  assert.throws(() => validateKeyboardFollowup({
    targetValue,
    result: {value: targetValue, ok: false, reason: 'incompatible'},
    option: {value: targetValue, disabled: false},
  }), /palette-210/);
});
