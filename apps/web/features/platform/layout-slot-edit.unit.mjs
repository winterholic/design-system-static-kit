import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutChoices,layoutStudioSelection,layoutStudioResult} from './layout-studio.mjs';
import {layoutSlotChoices,editLayoutSpecimen} from './layout-slot-edit.mjs';
const base=id=>JSON.parse(layoutStudioResult(layoutStudioSelection(new URLSearchParams({layout:id}))).files['blueprint.json']);
test('all 24 registered baseline slot documents replay without changing HTML, CSS or tokens',()=>{
 for(const row of layoutChoices()){
  const s=layoutStudioSelection(new URLSearchParams({layout:row.type})),original=layoutStudioResult(s),b=JSON.parse(original.files['blueprint.json']);
  const slots=layoutSlotChoices(row.type);
  assert.ok(slots.length,row.type);
  for(const f of b.fills)assert.ok(slots.find(s=>s.name===f.slot)?.options.some(o=>o.id===f.purpose),row.type+' '+f.purpose);
  const result=editLayoutSpecimen(b);assert.equal(result.ok,true,row.type+': '+result.reason);
  for(const [name,content] of Object.entries(original.files))assert.equal(result.files[name],content,row.type+' '+name);
 }
});
test('new registered example is expanded; explicit content stays explicit; refused edits expose no files',()=>{
 const b=base('layout:two-column'),f=b.fills[0];
 const edited=structuredClone(b);edited.fills[0]={slot:f.slot,purpose:'purpose:card.article'};
 const r=editLayoutSpecimen(edited);assert.equal(r.ok,true,r.reason);
 assert.ok(JSON.parse(r.files['blueprint.json']).fills[0].content);
 assert.ok(r.files['index.html'].includes('data-purpose="card.article"'));
 assert.deepEqual(editLayoutSpecimen(JSON.parse(r.files['blueprint.json'])),r);
 for(const input of [{...b,extra:true},{...b,fills:[]},{...b,fills:[{slot:'missing',purpose:'purpose:card.article'}]},{...b,fills:[{slot:f.slot,purpose:f.purpose,content:{},extra:true}]},{...b,fills:Array(49).fill(f)}]){
  const out=editLayoutSpecimen(input);assert.equal(out.ok,false);assert.equal(out.files,undefined);
 }
});

test('all registered density and light/dark combinations replay the selected layout, reject blocked densities, and retain the exact export',()=>{
 let accepted=0,rejected=0;
 const evidence=[];
 for(const row of layoutChoices()){
  const slots=layoutSlotChoices(row.type);
  const outcomes=[];
  for(const density of ['compact','comfortable','spacious'])for(const mode of ['light','dark']){
   const s=layoutStudioSelection(new URLSearchParams({layout:row.type,density,mode,device:'768'}));
   assert.ok(s,row.type);
   const result=layoutStudioResult(s);
   if(!result.ok){assert.ok(result.reason);rejected++;outcomes.push({density,mode,ok:false,reason:result.reason});continue;}
   accepted++;
   const b=JSON.parse(result.files['blueprint.json']);
   assert.equal(b.layout,row.type);assert.equal(b.mode,mode);assert.equal(b.density,density);
   assert.ok(b.fills.length);assert.ok(result.previewHtml.includes('data-layout="'+row.type.slice(7)+'"'));
   for(const f of b.fills)assert.ok(slots.find(s=>s.name===f.slot)?.options.some(o=>o.id===f.purpose),row.type+' '+f.purpose);
   const edited=editLayoutSpecimen(b);assert.ok(edited.ok,row.type+': '+edited.reason);
   for(const [name,content] of Object.entries(result.files))assert.equal(edited.files[name],content,row.type+' '+name);
   outcomes.push({density,mode,ok:true});
  }
  assert.ok(outcomes.some(o=>o.ok&&o.mode==='light'),row.type);
  assert.ok(outcomes.some(o=>o.ok&&o.mode==='dark'),row.type);
  evidence.push({id:row.type,outcomes});
 }
 assert.equal(accepted+rejected,layoutChoices().length*6);
 assert.ok(accepted>=layoutChoices().length*2);assert.ok(rejected>0);
 console.log('LAYOUT_STUDIO_REPLAY '+JSON.stringify({accepted,rejected,layouts:evidence}));
});
