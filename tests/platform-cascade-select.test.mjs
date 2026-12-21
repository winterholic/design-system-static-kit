import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents,assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {cascadeSelectParts} from '../src/materials/cascade-select.mjs';
const config={context:'dashboard',density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const options=[{value:'su',label:'Suwon',group:'Gyeonggi'},{value:'se',label:'Seoul',group:'Seoul'},{value:'old',label:'Archived',group:'Gyeonggi',disabled:true},{value:'bu',label:'Busan',group:'Busan',disabled:true}];
const content={label:'City',options,value:'su'};
const item=extra=>({purpose:'purpose:form.grouped-select',visual:'family:quiet',id:'city',content:{...content,...extra}});
const assemble=(extra,mode='light')=>assembleComponents({...config,mode,items:[item(extra)]});
test('opt-in cascade reuses two registered selects without changing ordinary output',()=>{
 const legacy=assemble({}),off=assemble({cascade:false}),on=assemble({cascade:true,groupLabel:'Region'});
 for(const r of [legacy,off,on])assert.ok(r.ok,JSON.stringify(r.errors));
 for(const k of ['html','css','script'])assert.equal(off.value[k],legacy.value[k]);
 assert.equal(cascadeSelectParts(legacy.value.html).script,'');
 assert.match(on.value.html,/data-kit-cascade="true"/);
 assert.equal([...on.value.html.matchAll(/role="combobox"/g)].length,2);
 assert.match(on.value.html,/Region/);assert.match(on.value.html,/value="Gyeonggi"/);
 assert.match(on.value.script,/cascadeMounted/);
 assert.doesNotThrow(()=>new Function(cascadeSelectParts(on.value.html).script));
 assert.equal(assemble({cascade:true,groupLabel:'Region'}).value.standalone,on.value.standalone);
});
test('cascade rejects malformed state, inconsistent initial values and ambiguous options',()=>{
 for(const extra of [
  {cascade:'true'},{cascade:false,groupLabel:'Region'},{cascade:true,groupValue:'Unknown'},
  {cascade:true,groupValue:'Seoul'},{cascade:true,value:'old'},
  {cascade:true,readOnly:true},{cascade:true,options:[...options,{...options[0]}]},
  {cascade:true,options:options.filter(x=>x.group==='Gyeonggi')},
  {cascade:true,options:[...options,{value:'extra',label:'Extra',group:'Other',disabled:'no'}]}
 ])assert.equal(assemble(extra).ok,false,JSON.stringify(extra));
});
test('general page compiler retains explicit cascade content and replay',()=>{
 for(const mode of ['light','dark']){
  const request={purpose:'saas-landing',pattern:'marketing-landing',mode,candidates:1,components:[{purpose:'purpose:form.grouped-select',family:'family:quiet',id:'city',slot:'sections',content:{...content,cascade:true,groupLabel:'Region'}}]};
  const r=assembleDesign(request,{include:['blueprint','standalone','manifest']});
  assert.ok(r.ok,JSON.stringify(r.errors));const v=r.value.candidates[0].value;
  assert.ok(v.blueprint.materials.purposes.some(p=>p.id==='purpose:form.grouped-select'&&p.content.cascade===true));
  assert.match(v.standalone,/data-kit-cascade="true"/);
  const replay=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','css','manifest','files']});
  assert.ok(replay.ok,JSON.stringify(replay.errors));assert.equal(replay.value.html,v.standalone);
  assert.equal(replay.value.files['index.html'],v.standalone);
 }
});
