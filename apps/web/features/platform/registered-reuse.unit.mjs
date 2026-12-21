import test from 'node:test';
import assert from 'node:assert/strict';
import {registeredReuse} from './registered-reuse.mjs';
import {readState,requestOf} from './assemble-state.ts';
import {assembleDesign} from '@winterholic/design-system-static-kit/service';
for(const [preset,target,purpose] of [['dot-pattern','background:brand-tint-dots','saas-landing'],['grid-pattern','background:blueprint-grid-lines','work-dashboard'],['noise-texture','background:noise-grain','editorial-docs']])for(const mode of ['light','dark'])test('registered handoff retains exact Core background '+preset+' '+mode,()=>{
 const h=registeredReuse(preset,mode,390),s=readState(new URL(h.href,'https://example.test').searchParams),q=requestOf(s);
 assert.equal(h.target,target);assert.equal(s.device,390);assert.equal(q.background,target);assert.equal(q.purpose,purpose);assert.equal(q.mode,mode);
 const r=assembleDesign(q,{include:['blueprint','standalone']});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(r.value.candidates[0].value.blueprint.materials.background,target);
});
test('component destinations and invalid requests',()=>{
 const p=registeredReuse('animated-circular-progress-bar','dark',1280),b=registeredReuse('typeahead-listbox','light',390);
 assert.equal(p.target,'purpose:feedback.circular-progress');assert.equal(new URL(p.href,'https://example.test').pathname,'/components/purpose/feedback/circular-progress');assert.equal(new URL(p.href,'https://example.test').searchParams.get('mode'),'dark');
 assert.equal(b.target,'base-component:select-control');assert.equal(new URL(b.href,'https://example.test').searchParams.get('kind'),'base-component');
 for(const id of ['gesture','toString','__proto__','unknown'])assert.equal(registeredReuse(id,'light',390),null);
 assert.equal(registeredReuse('dot-pattern','auto',390),null);assert.equal(registeredReuse('dot-pattern','light',500),null);
});
