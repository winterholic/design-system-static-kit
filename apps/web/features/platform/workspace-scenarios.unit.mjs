import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign,compileBlueprint} from '@winterholic/design-system-static-kit/service';
import {WORKSPACE_SCENARIOS,workspaceRequest,workspaceHref,readWorkspaceSelection} from './workspace-scenarios.mjs';
import {encodeRequest,MAX_REQUEST_TOKEN} from './render-url.ts';
test('registered professional workspaces assemble and replay using Core only',()=>{
 for(const scenario of WORKSPACE_SCENARIOS)for(const mode of ['light','dark']){
  const request=workspaceRequest(scenario.id,mode);
  assert.ok(encodeRequest(request).length<=MAX_REQUEST_TOKEN);
  const r=assembleDesign(request,{include:['standalone','css','blueprint']});assert.equal(r.ok,true,JSON.stringify(r.errors));
  const out=r.value.candidates[0].value;
  for(const id of scenario.materials)assert.ok(out.standalone.includes('data-purpose="'+id+'"'),id);
  const replay=compileBlueprint(JSON.parse(JSON.stringify(out.blueprint)),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));assert.equal(replay.value.html,out.standalone);assert.equal(replay.value.css,out.css);
 }
});
test('workspace URL preserves only named recipe, mode, viewport; invalid selections fail closed',()=>{
 const input={id:'api',mode:'dark',device:390};
 const q=new URL(workspaceHref(input),'https://studio.local').searchParams;
 assert.deepEqual(readWorkspaceSelection(q),input);
 assert.equal(workspaceRequest('missing'),null);assert.equal(workspaceRequest('api','invalid'),null);
 for(const raw of ['scenario=missing','mode=neon','device=999','scenario=ide&scenario=api'])assert.equal(readWorkspaceSelection(new URLSearchParams(raw)),null);
 assert.deepEqual(workspaceRequest(input.id,input.mode),workspaceRequest('api','dark'));
});
