import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {attachFormControls,formControlRuntime} from '../src/materials/form-controls.mjs';
test('canonical form-control source preserves original Node bytes and is mirrored',()=>{
 assert.equal(formControlRuntime,attachFormControls.toString());
 const s=readFileSync(new URL('../src/materials/form-controls.mjs',import.meta.url),'utf8');
 assert.equal(s,readFileSync(new URL('../site/src/materials/form-controls.mjs',import.meta.url),'utf8'));
 assert.ok(s.includes('export const formControlRuntime = '+JSON.stringify(attachFormControls.toString())+';'));
});
