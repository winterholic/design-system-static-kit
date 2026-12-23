import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutChoices,layoutStudioSelection,layoutStudioHref,layoutStudioResult} from './layout-studio.mjs';
import {assembleLayoutSpecimen} from '@winterholic/design-system-static-kit/service';
test('all registered layout choices preserve exact Core specimen and exported files',()=>{
 const choices=layoutChoices();assert.equal(choices.length,24);
 for(const choice of choices){
  const s=layoutStudioSelection(new URLSearchParams({layout:choice.type}));
  assert.ok(s,choice.type);
  const r=layoutStudioResult(s);assert.equal(r.ok,true,choice.type+': '+r.reason);
  assert.equal(r.previewHtml,r.files['index.html']);
  const b=JSON.parse(r.files['blueprint.json']);assert.equal(b.layout,choice.type);
  const core=assembleLayoutSpecimen(b.layout,{density:b.density,mode:b.mode,fills:b.fills});
  assert.equal(core.ok,true,JSON.stringify(core.errors));assert.equal(r.files['tokens.css'],core.value.css+'\n');
  assert.deepEqual(layoutStudioSelection(new URL(layoutStudioHref(s),'https://local.test').searchParams),s);
 }
});
test('invalid, duplicate and disallowed choices do not return an export',()=>{
 for(const q of ['layout=unknown','mode=light&mode=dark','device=999','extra=1'])assert.equal(layoutStudioSelection(new URLSearchParams(q)),null);
 const s=layoutStudioSelection(new URLSearchParams('layout=layout:bento&density=compact'));
 assert.equal(layoutStudioResult(s).ok,false);
});
