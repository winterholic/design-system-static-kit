import test from 'node:test';
import assert from 'node:assert/strict';
import {getSubtokenColorDetail} from '@winterholic/design-system-static-kit/service';
import {SHELL_COLOR_REQUEST,SHELL_COLOR_MAP,projectShellColors} from '../../shell/shell-theme.mjs';

test('shell projects exactly the registered Core color roles, including interaction states',()=>{
  const result=getSubtokenColorDetail(SHELL_COLOR_REQUEST);
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const actual=projectShellColors(result.value.vars);
  assert.ok(actual);
  assert.deepEqual(actual,Object.fromEntries(Object.entries(SHELL_COLOR_MAP).map(([name,key])=>[name,result.value.vars[key]])));
});
test('shell refuses incomplete and non-hex projections rather than silently mixing palettes',()=>{
  const vars=Object.fromEntries(Object.values(SHELL_COLOR_MAP).map(role=>[role,'#123456']));
  assert.ok(projectShellColors(vars));
  assert.equal(projectShellColors({...vars,'--kit-action':undefined}),null);
  assert.equal(projectShellColors({...vars,'--kit-action':'url(https://example.test)'}),null);
  assert.equal(projectShellColors(undefined),null);
});
