import test from 'node:test';
import assert from 'node:assert/strict';
import {variantCases} from '../scripts/design-qa/quality-variant-cases.mjs';
const catalog=[{id:'a',theme:'quiet',pageType:'landing'},{id:'b',theme:'bold',pageType:'data'}];
const themeMap=Object.fromEntries(['quiet','bold','terminal'].map(id=>[id,{palettes:[id],variants:[]}]));
const make=(id,theme,palette,{layout})=>({name:id,theme,palette,mode:'light',tree:{id,layout:layout??{}}});
const opts={catalog,themeMap,slotsFor:id=>id==='a'?[{id:'layout',options:[{id:'two',recommended:true},{id:'bad',recommended:false}]}]:[],make,compile:()=>({ok:true})};
test('variant selector covers each template, every theme, every eligible changed layout, and is stable',()=>{
 const x=variantCases(opts);
 assert.deepEqual(x,variantCases(opts));assert.deepEqual(x.uncovered,[]);
 assert.equal(x.coverage.alternateTemplates,2);assert.equal(x.coverage.actualThemes,3);assert.equal(x.coverage.changedLayouts,1);
 assert.ok(x.cases.every(c=>c.requested.layout.layout!=='bad'));
 assert.ok(x.cases.filter(c=>c.lane==='alternate-theme').every(c=>c.requested.theme!==catalog.find(t=>t.id===c.templateId).theme));
});
test('invalid requests and no-op layouts are recorded, never silently counted',()=>{
 const x=variantCases({...opts,make:(id,theme,palette,o)=>make(id,theme,palette,{...o,layout:{}}),compile:b=>b.theme==='terminal'?{ok:false,errors:[{code:'TEST'}]}:{ok:true}});
 assert.ok(x.attempts.some(a=>a.reason==='layout did not change tree'));assert.ok(x.uncovered.some(a=>a.lane==='changed-layout'));assert.ok(x.uncovered.some(a=>a.theme==='terminal'));
});
