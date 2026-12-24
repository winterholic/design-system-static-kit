import test from 'node:test';
import assert from 'node:assert/strict';
import {replaceLayoutPurpose} from './layout-draft-state.mjs';
import {layoutStudioSelection,layoutStudioResult} from './layout-studio.mjs';
import {editLayoutSpecimen} from './layout-slot-edit.mjs';

test('same purpose selection is an identity-preserving no-op even with explicit custom content',()=>{
  const fills=[{slot:'primary',purpose:'purpose:card.article',variant:{example:'custom'},props:{a:1},content:{title:'keep me'}},{slot:'secondary',purpose:'purpose:card.feature'}];
  const before=structuredClone(fills);
  assert.equal(replaceLayoutPurpose(fills,0,fills[0].purpose),fills);
  assert.deepEqual(fills,before);
  assert.equal(replaceLayoutPurpose(fills,99,'purpose:card.feature'),fills);
  const changed=replaceLayoutPurpose(fills,0,'purpose:card.feature');
  assert.notEqual(changed,fills);
  assert.deepEqual(changed[0],{slot:'primary',purpose:'purpose:card.feature'});
  assert.equal(changed[1],fills[1]);
  assert.deepEqual(fills,before);
});

test('an actual distinct primary purpose yields distinct approved Core replay; same purpose leaves original document',()=>{
  const original=layoutStudioResult(layoutStudioSelection(new URLSearchParams({layout:'layout:two-column'})));
  assert.equal(original.ok,true);
  const b=JSON.parse(original.files['blueprint.json']),index=b.fills.findIndex(fill=>fill.slot==='primary');
  assert.ok(index>=0);
  const p=b.fills[index].purpose,replacement=p==='purpose:card.article'?'purpose:card.feature':'purpose:card.article';
  assert.equal(replaceLayoutPurpose(b.fills,index,p),b.fills);
  const result=editLayoutSpecimen({...b,fills:replaceLayoutPurpose(b.fills,index,replacement)});
  assert.equal(result.ok,true,result.reason);
  const approved=JSON.parse(result.files['blueprint.json']);
  assert.notDeepEqual(approved,b);
  assert.equal(approved.fills[index].purpose,replacement);
  assert.notEqual(result.files['index.html'],original.files['index.html']);
  assert.deepEqual(editLayoutSpecimen(approved),result);
  const restored=editLayoutSpecimen(b);assert.equal(restored.ok,true);
  for(const [name,bytes] of Object.entries(original.files))assert.equal(restored.files[name],bytes,name);
  assert.ok(JSON.parse(restored.files['manifest.json']));
});
