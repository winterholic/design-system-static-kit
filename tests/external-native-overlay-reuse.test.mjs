import test from 'node:test';import assert from 'node:assert/strict';
import {overlayWorkspace,OVERLAY_WORKSPACES} from './fixtures/external-native-overlay.mjs';
import {EHI_RUNTIME} from '../src/platform/families/action.mjs';
for(const [name,ids] of Object.entries(OVERLAY_WORKSPACES))for(const mode of ['light','dark'])test('native multi-material '+name+' '+mode,()=>{
 const a=overlayWorkspace(name,mode);assert.equal(a.ok,true,JSON.stringify(a.errors));assert.deepEqual(a,overlayWorkspace(name,mode));
 for(const id of ids)assert.ok(a.value.html.includes('data-purpose="'+id.slice(8)+'"'),id);
 assert.equal(a.value.script.split(EHI_RUNTIME).length,2,'one shared EHI runtime for the whole document');
 const all=[...a.value.html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(all).size,all.length);
 for(const target of a.value.html.matchAll(/aria-controls="([^"]+)"/g))assert.ok(all.includes(target[1]),target[1]);
 assert.ok(a.value.standalone.includes(a.value.html));
});
