import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents} from '@winterholic/design-system-static-kit/service';
import {LAYOUT_PART_SCHEMA,LAYOUT_PART_DEVICES,layoutPartChoices,layoutPartSpecimen,layoutPartSelection,layoutPartHref,layoutPartResult} from './layout-parts-studio.mjs';
test('all registered direct layout part options and both modes render exact Core and replay bytes',()=>{
 const choices=layoutPartChoices();assert.deepEqual(choices.map(x=>x.id).sort(),['component:container','component:resizable-panel','component:stack']);
 for(const c of choices)for(const mode of ['light','dark']){
  const hashes=new Set();
  for(const option of c.options){
   const s=layoutPartSelection(new URLSearchParams({part:c.id,option:option.id,mode,device:'390'}));assert.ok(s);
   const r=layoutPartResult(s);assert.ok(r.ok,c.id+' '+option.id+': '+r.reason);
   const files=r.files,request=JSON.parse(files['request.json']),assembly=JSON.parse(files['assembly.json']);
   assert.deepEqual(layoutPartSpecimen(request),r);
   assert.equal(assembly.layouts[0].component,c.id);
   const core=assembleComponents(assembly,{include:['standalone']});assert.ok(core.ok);
   assert.equal(files['index.html'],core.value.standalone);
   assert.equal(files['tokens.css'],core.value.css+'\n');
   assert.ok(files['index.html'].includes('data-component="'+c.id+'"'));
   assert.ok(files['index.html'].includes("connect-src 'none'"));
   const manifest=JSON.parse(files['manifest.json']);assert.equal(manifest.scope,'standalone-layout-part-specimen');assert.deepEqual(manifest.coreManifest,core.value.manifest);
   if(c.id==='component:resizable-panel'){assert.ok(files['index.html'].includes('data-resizable-handle'));assert.ok(files['index.html'].includes('aria-valuenow="'+assembly.layouts[0].props.value+'"'));assert.ok(core.value.script.includes('ArrowLeft'));}
   hashes.add(files['index.html']);
   for(const device of LAYOUT_PART_DEVICES){const next=layoutPartSelection(new URL(layoutPartHref({...s,device}),'https://example.test').searchParams);assert.deepEqual(next,{...s,device});assert.deepEqual(layoutPartResult(next),r);}
  }
  assert.equal(hashes.size,c.options.length,c.id+' distinct output options');
 }
});
test('unknown, duplicate and cross-part selections reject without files',()=>{
 for(const q of ['part=component:unknown','part=component:container&option=tight-start','option=invalid','mode=auto','mode=light&mode=dark','device=999','extra=1'])assert.equal(layoutPartSelection(new URLSearchParams(q)),null);
 const good={schema:LAYOUT_PART_SCHEMA,part:'component:stack',option:'tight-start',mode:'light'};
 for(const bad of [{...good,props:{html:'<script>'}},{...good,part:'component:unknown'},{...good,option:'full'},{...good,mode:'auto'},{...good,schema:'other'},null]){const r=layoutPartSpecimen(bad);assert.equal(r.ok,false);assert.equal(r.files,undefined);}
});
