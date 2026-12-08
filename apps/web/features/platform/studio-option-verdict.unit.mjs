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

test('visible ERP batches enable only checked values and retain other verdicts', async () => {
  const {settleVisibleOptionVerdict} = await import('./studio-option-verdict.mjs');
  const pending = pendingOptionVerdict(options, 7);
  const first = settleVisibleOptionVerdict(pending, ['sidebar'], [{value: 'sidebar', ok: true}]);
  assert.equal(first.options[1].reason, 'Core 조합 판정 대기');
  assert.equal(first.options[1].disabled, true);
  assert.equal(first.options[2].disabled, false);
  const bad = settleVisibleOptionVerdict(first, ['centered'], [{value: 'sidebar', ok: true}]);
  assert.equal(bad.status, 'failed');
  assert.equal(bad.options[1].disabled, true);
  assert.equal(bad.options[2], first.options[2]);
  const resolved = settleVisibleOptionVerdict(bad, ['centered'], [{value: 'centered', ok: false, reason: '금지 조합'}]);
  assert.equal(resolved.options[1].reason, '금지 조합');
  assert.equal(resolved.options[2], first.options[2]);
});

test('ERP viewport changes prioritize the new visible values and keep batches serial', async () => {
  const {createVisibleOptionQueue} = await import('./studio-option-verdict.mjs');
  const queue = createVisibleOptionQueue();
  const values = Array.from({length: 210}, (_, i) => String(i));
  const calls = [];
  let release;
  const load = async batch => {
    calls.push(batch);
    if (calls.length === 1) await new Promise(resolve => { release = resolve; });
    return true;
  };
  const first = queue.show(values.slice(0, 20), load);
  assert.deepEqual(calls, [values.slice(0, 12)]);
  await queue.show(values.slice(-4), load);
  assert.equal(calls.length, 1);
  release();
  await first;
  assert.deepEqual(calls, [values.slice(0, 12), values.slice(-4)]);
  await queue.show(values.slice(-4), load);
  assert.equal(calls.length, 2, 'checked choices do not rerun');
  for (let i = 0; i < values.length; i += 15) {
    await queue.show(values.slice(i, i + 15), load);
  }
  assert.deepEqual(calls.flat().sort(), values.toSorted());
});

test('a failed visible ERP batch retries on reopening without a request loop', async () => {
  const {createVisibleOptionQueue} = await import('./studio-option-verdict.mjs');
  const queue = createVisibleOptionQueue();
  const calls = [];
  const load = async batch => {
    calls.push(batch);
    return calls.length > 1;
  };
  await queue.show(['sidebar'], load);
  await queue.show(['sidebar'], load);
  assert.deepEqual(calls, [['sidebar']]);
  queue.reopen();
  await queue.show(['sidebar'], load);
  assert.deepEqual(calls, [['sidebar'], ['sidebar']]);
});

test('reopening the same visible ERP choice during a failing request retries it once', async () => {
  const {createVisibleOptionQueue, settleVisibleOptionVerdict} = await import('./studio-option-verdict.mjs');
  const queue = createVisibleOptionQueue();
  const calls = [];
  let verdict = pendingOptionVerdict(options, 1);
  let failFirst;
  const first = queue.show(['sidebar'], async batch => {
    calls.push(batch);
    if (calls.length === 1) {
      verdict = settleVisibleOptionVerdict(verdict, batch, null, '전송 오류');
      return await new Promise(resolve => { failFirst = () => resolve(false); });
    }
    verdict = settleVisibleOptionVerdict(verdict, batch, [{value: 'sidebar', ok: true}]);
    return true;
  });

  queue.reopen();
  const reopened = queue.show(['sidebar'], async () => true);
  failFirst();
  await Promise.all([first, reopened]);

  assert.deepEqual(calls, [['sidebar'], ['sidebar']]);
  assert.equal(verdict.options[1].disabled, true, 'unchecked choice remains locked');
  assert.equal(verdict.options[2].disabled, false, 'successful Core verdict enables the requested choice');
});

test('a failed automatic ERP retry stays failed until another explicit reopen', async () => {
  const {createVisibleOptionQueue} = await import('./studio-option-verdict.mjs');
  const queue = createVisibleOptionQueue();
  const calls = [];
  let failFirst;
  const first = queue.show(['sidebar'], async batch => {
    calls.push(batch);
    if (calls.length === 1) return await new Promise(resolve => { failFirst = () => resolve(false); });
    return false;
  });
  queue.reopen();
  const reopened = queue.show(['sidebar'], async () => false);
  failFirst();
  await Promise.all([first, reopened]);
  assert.equal(calls.length, 2, 'one automatic retry follows the in-flight failure');

  await queue.show(['sidebar'], async () => true);
  assert.equal(calls.length, 2, 'the same open state does not start a retry loop');
});

test('full option checks preserve order, deduplicate and limit each request to twelve values', async () => {
  const {splitOptionBatches} = await import('./studio-option-verdict.mjs');
  const values = Array.from({length: 41}, (_, i) => String(i));
  const batches = splitOptionBatches([...values, '2', '0']);
  assert.deepEqual(batches.map(batch => batch.length), [12, 12, 12, 5]);
  assert.deepEqual(batches.flat(), values);
  assert.deepEqual(splitOptionBatches([]), []);
});

test('visible palette verdict distinguishes pending, transport failure and actual Core rejection', async () => {
  const {settleVisibleOptionVerdict} = await import('./studio-option-verdict.mjs');
  const pending = pendingOptionVerdict(options, 1);
  assert.equal(pending.options[1].verdictState, 'pending');
  const failed = settleVisibleOptionVerdict(pending, ['centered'], null);
  assert.equal(failed.options[1].verdictState, 'failed');
  const denied = settleVisibleOptionVerdict(failed, ['centered'], [{value:'centered', ok:false, reason:'blocked'}]);
  assert.equal(denied.options[1].verdictState, 'checked');
  assert.equal(denied.options[1].disabled, true);
  assert.equal(denied.options[2].verdictState, 'pending');
});


test('returning to a previous query scope never resurrects its old checked options', async () => {
  const {optionVerdictForScope} = await import('./studio-option-verdict.mjs');
  const old = {...settleOptionVerdict(pendingOptionVerdict(options, 1), 1, [{value:'sidebar',ok:true},{value:'centered',ok:false}]), scope:'A'};
  assert.equal(optionVerdictForScope(old,options,'A',1),old);
  const other = optionVerdictForScope(old,options,'B',2);
  assert.equal(other.scope,'B');
  assert.equal(other.options[2].disabled,true);
  const returned = optionVerdictForScope(old,options,'A',3);
  assert.equal(returned.sequence,3);
  assert.equal(returned.status,'pending');
  assert.equal(returned.options[2].disabled,true);
  assert.equal(returned.options[2].verdictState,'pending');
  assert.equal(returned.options[0],options[0]);
  assert.equal(optionVerdictForScope(null,options,'A',0).status,'pending');
});
