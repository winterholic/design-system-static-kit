import test from 'node:test';
import assert from 'node:assert/strict';
import * as verdict from './studio-option-verdict.mjs';

test('current query scope makes a prior ready verdict pending before interaction', () => {
  assert.equal(typeof verdict.optionVerdictForScope, 'function');
  const options = [{value: '', label: '추천'}, {value: 'sidebar', label: 'Sidebar'}];
  const ready = verdict.settleOptionVerdict(verdict.pendingOptionVerdict(options, 1), 1, [{value: 'sidebar', ok: true}]);
  const scoped = {...ready, scope: 'purpose=work-dashboard&domainContext=erp&width=full'};
  const current = verdict.optionVerdictForScope(scoped, options, 'purpose=work-dashboard&domainContext=erp&width=narrow', 2);
  assert.equal(current.status, 'pending');
  assert.equal(current.options[1].disabled, true);
  const changedOptions = verdict.optionVerdictForScope(ready, [...options, {value: 'rail', label: 'Rail'}], 'purpose=work-dashboard&domainContext=erp&width=full', 3);
  assert.equal(changedOptions.status, 'pending', 'option changes also discard a ready verdict');
});

test('ordinary Studio choices keep synchronous Core reasons while ERP defers candidate probes', () => {
  assert.equal(typeof verdict.resolveOptionProbe, 'function');
  const option = {value: 'centered', label: 'Centered'};
  let calls = 0;
  const probe = () => { calls++; return {ok: false, reason: 'P_ATTR_AXIS'}; };
  const ordinary = verdict.resolveOptionProbe(option, {width: 'narrow'}, probe);
  assert.equal(ordinary.disabled, true);
  assert.equal(ordinary.reason, 'P_ATTR_AXIS');
  assert.equal(calls, 1);
  const erp = verdict.resolveOptionProbe(option, {width: 'narrow'}, probe, true);
  assert.deepEqual(erp, option);
  assert.equal(calls, 1, 'ERP render does not compile every candidate');
  const structural = verdict.resolveOptionProbe({...option, disabled: true, reason: 'structural'}, {}, probe, false, true);
  assert.equal(structural.reason, 'structural');
  assert.equal(calls, 1, 'structurally forbidden layouts are never probed into an enabled choice');
  const immutable = {value: 'primitive-card', label: '카드 단위', disabled: true, immutable: true, reason: '페이지 패턴이 아닙니다.'};
  const pending = verdict.pendingOptionVerdict([immutable], 2);
  const settled = verdict.settleOptionVerdict(pending, 2, [{value: immutable.value, ok: true}]);
  assert.equal(settled.options[0].disabled, true);
  assert.equal(settled.options[0].reason, immutable.reason);
});
