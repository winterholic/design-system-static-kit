import test from 'node:test';
import assert from 'node:assert/strict';
import * as service from '@winterholic/design-system-static-kit/service';
import {readState, requestOf, withQueryChoice} from './assemble-state.ts';

function verdict(param, value) {
  const state = readState(new URLSearchParams('purpose=work-dashboard&domainContext=erp&step=swap&device=390'));
  const selected = withQueryChoice(state, param, value);
  const request = requestOf(selected, 1);
  const result = service.assembleDesign(request, {include: []});
  // Multiple rejected patterns can report the same code; compare reason categories, not pattern count.
  return result.ok ? {ok: true} : {ok: false, reasons: [...new Set(result.errors.map(error => error.code))]};
}

test('ERP 390px Core rejects centered narrow and accepts sidebar full', () => {
  const centeredNarrow = service.assembleDesign({purpose: 'work-dashboard', domainContext: 'erp', shell: 'centered', width: 'narrow', candidates: 1}, {include: []});
  const sidebarFull = service.assembleDesign({purpose: 'work-dashboard', domainContext: 'erp', shell: 'sidebar', width: 'full', candidates: 1}, {include: []});
  assert.equal(centeredNarrow.ok, false, JSON.stringify(centeredNarrow));
  assert.ok(centeredNarrow.errors.some(error => error.code === 'P_ATTR_AXIS'), JSON.stringify(centeredNarrow.errors));
  assert.equal(sidebarFull.ok, true, JSON.stringify(sidebarFull.errors));
});

test('ERP candidate verdicts use the complete current selection with only the chosen axis changed', () => {
  assert.deepEqual(verdict('shell', 'centered'), {ok: false, reasons: ['P_ATTR_AXIS']});
  assert.deepEqual(verdict('shell', 'sidebar'), {ok: true});
  assert.deepEqual(verdict('width', 'narrow'), {ok: false, reasons: ['P_ATTR_AXIS']});
  assert.deepEqual(verdict('width', 'full'), {ok: true});
});
