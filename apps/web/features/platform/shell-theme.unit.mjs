import test from 'node:test';
import assert from 'node:assert/strict';
import {getTypographySpecimen,getPlatformMaterial,getSubtokenColorDetail} from '@winterholic/design-system-static-kit/service';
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

import {SHELL_TYPE_ID,SHELL_SPACING_ID,SHELL_SPACING_MAP,projectShellType,projectShellSpacing} from '../../shell/shell-geometry.mjs';
test('web spacing aliases preserve the registered comfortable scale and 44px target',()=>{
  const spacing=getPlatformMaterial({id:SHELL_SPACING_ID});
  assert.equal(spacing.ok,true);
  const vars=projectShellSpacing(spacing.value);
  assert.ok(vars);
  for(const [name,key] of Object.entries(SHELL_SPACING_MAP))assert.equal(vars[name],spacing.value.tokens[key]+'px');
  assert.equal(vars['--tap-min'],'44px');
  assert.equal(projectShellSpacing({...spacing.value,tokens:{...spacing.value.tokens,control:40}}),null);
});
test('web typography projects registered Korean-capable roles without shrinking body text',()=>{
  const result=getTypographySpecimen({id:SHELL_TYPE_ID});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const vars=projectShellType(result.value);
  assert.ok(vars);
  assert.equal(vars['--font-sans'],result.value.roles['body-md'].fontFamily);
  assert.equal(vars['--font-heading'],result.value.roles['heading-1'].fontFamily);
  assert.equal(vars['--text-md'],'1rem');
  assert.equal(vars['--leading-body'],String(result.value.roles['body-md'].lineHeight));
  assert.equal(projectShellType({...result.value,roles:{...result.value.roles,'body-md':{...result.value.roles['body-md'],sizePx:{mobile:14}}}}),null);
});
