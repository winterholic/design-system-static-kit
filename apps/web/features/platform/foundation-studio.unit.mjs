import test from 'node:test';
import assert from 'node:assert/strict';
import {foundationChoices,foundationStudioSelection,foundationStudioHref,foundationStudioResult,FOUNDATION_DEVICES} from './foundation-studio.mjs';
import {assembleFoundationSpecimen} from '@winterholic/design-system-static-kit/service';

test('every selected-only foundation workbench choice preserves exact Core replay over all supported widths',()=>{
 const choices=foundationChoices();assert.equal(choices.length,19);
 for(const choice of choices)for(const mode of ['light','dark']){
  const baseline=foundationStudioSelection(new URLSearchParams({material:choice.id,mode,device:'390'}));assert.ok(baseline);
  const result=foundationStudioResult(baseline);assert.equal(result.ok,true);
  assert.deepEqual(result.value.files,assembleFoundationSpecimen(JSON.parse(result.value.files['request.json'])).value.files);
  for(const device of FOUNDATION_DEVICES){
   const s=foundationStudioSelection(new URLSearchParams({material:choice.id,mode,device:String(device)}));assert.ok(s);
   assert.deepEqual(foundationStudioSelection(new URL(foundationStudioHref(s),'https://example.test').searchParams),s);
  }
 }
 const baseline=foundationStudioResult({material:'spacing:comfortable',mode:'light',device:390});
 for(const device of FOUNDATION_DEVICES)assert.deepEqual(foundationStudioResult({material:'spacing:comfortable',mode:'light',device}),baseline);
});
test('unknown and ambiguous URL choices cannot be substituted',()=>{
 for(const q of ['material=unknown','mode=light&mode=dark','device=999','extra=1','material=icon:area-action&material=spacing:compact','mode=auto','material=']) assert.equal(foundationStudioSelection(new URLSearchParams(q)),null);
});
