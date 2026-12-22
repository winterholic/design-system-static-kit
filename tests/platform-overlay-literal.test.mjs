import {test} from 'node:test';
import assert from 'node:assert/strict';
import {escapeHTML} from '../src/escape-html.mjs';
import {assembleComponents} from '../src/service/index.mjs';
import {navigationDrawer,overlayDrawer,overlayPopover} from '../src/platform/families/ehi.mjs';
const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const literal='R&D <태그> "문구" &amp; $&';
const request=(family,mode,explicit)=>({...config,mode,items:[{purpose:family.id,id:'literal-overlay',visual:'family:quiet',variant:family.example.variant,props:family.example.props,content:{...family.example.content,label:literal,...(explicit?{triggerLabel:literal+' 열기'}:{})}}]});
for(const mode of ['light','dark'])test('overlay labels escape once and replay deterministically '+mode,()=>{
 for(const family of [navigationDrawer,overlayDrawer,overlayPopover])for(const explicit of [false,true]){
  const req=request(family,mode,explicit),r=assembleComponents(req);assert.ok(r.ok,JSON.stringify(r.errors));
  const label=explicit?literal+' 열기':'열기: '+literal;
  assert.ok(r.value.html.includes('class="kit-ctl-label">'+escapeHTML(label)+'</span>'),family.id);
  assert.ok(r.value.html.includes('aria-label="'+escapeHTML(literal)+'"'));
  assert.equal(assembleComponents(req).value.standalone,r.value.standalone);
 }
});
