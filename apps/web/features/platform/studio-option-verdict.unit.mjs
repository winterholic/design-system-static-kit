import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingOptionVerdict, settleOptionVerdict} from './studio-option-verdict.mjs';

const options = [{value: '', label: '추천'}, {value: 'centered', label: 'Centered'}, {value: 'sidebar', label: 'Sidebar'}];

test('ERP choices stay disabled until the matching Core verdict arrives', () => {
  const pending = pendingOptionVerdict(options, 1);
  assert.equal(pending.status, 'pending');
  assert.equal(pending.options[0].disabled, undefined);
  assert.equal(pending.options[1].disabled, true);
  const ready = settleOptionVerdict(pending, 1, [
    {value: 'centered', ok: false, reason: '금지 조합'},
    {value: 'sidebar', ok: true},
  ]);
  assert.equal(ready.status, 'ready');
  assert.equal(ready.options[1].disabled, true);
  assert.equal(ready.options[2].disabled, false);
});

test('ERP option verdict failures and out-of-order responses never enable unverified choices', () => {
  const first = pendingOptionVerdict(options, 1);
  const second = pendingOptionVerdict(options, 2);
  const newer = settleOptionVerdict(second, 2, [{value: 'sidebar', ok: true}]);
  const stale = settleOptionVerdict(newer, 1, [{value: 'centered', ok: true}, {value: 'sidebar', ok: false}]);
  assert.equal(stale, newer, 'stale response is ignored');
  const failed = settleOptionVerdict(first, 1, null, '서버 오류');
  assert.equal(failed.status, 'failed');
  assert.ok(failed.options.slice(1).every(option => option.disabled && option.reason === '서버 오류'));
});
