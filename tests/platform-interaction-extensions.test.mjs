import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents,assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {interactionExtensionParts} from '../src/materials/interaction-extensions.mjs';
const config={density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard'};
const cases=[
 {id:'form.settings',flag:'inlineEdit',marker:'data-kit-inline-edit',context:'dashboard',purpose:'work-dashboard',pattern:'dashboard-grid',slot:'insights',content:{title:'Profile',sections:[{title:'Profile',fields:[{type:'input',label:'Name',value:'Alice',required:true}]}]}},
 {id:'navigation.tabs',flag:'transition',marker:'data-kit-panel-transition',context:'dashboard',purpose:'work-dashboard',pattern:'admin-settings',slot:'panels',content:{title:'Review',tabs:[{id:'one',label:'One',content:'First panel'},{id:'two',label:'Two',content:'Second panel'}]}},
 {id:'card.feature',flag:'tilt',marker:'data-kit-tilt',context:'landing',purpose:'saas-landing',pattern:'marketing-landing',slot:'sections',content:{icon:'shield',title:'Secure workspace',body:'Local review'}}
];
const item=(c,extra={})=>({purpose:'purpose:'+c.id,visual:'family:quiet',id:'example',content:{...c.content,...extra}});
const assemble=(c,extra={},mode='light')=>assembleComponents({...config,context:c.context,typeSystem:c.context==='landing'?'type-system:mkt-launch':'type-system:tech-erp',mode,items:[item(c,extra)]});
for(const c of cases)test(c.id+' opt-in preserves ordinary output and compiles real page',()=>{
 const old=assemble(c),off=assemble(c,{[c.flag]:false}),on=assemble(c,{[c.flag]:true});
 for(const r of [old,off,on])assert.ok(r.ok,JSON.stringify(r.errors));
 for(const key of ['html','css','script'])assert.equal(off.value[key],old.value[key]);
 assert.equal(interactionExtensionParts(old.value.html).script,'');assert.ok(on.value.html.includes(c.marker+'="true"'));
 assert.doesNotThrow(()=>new Function(interactionExtensionParts(on.value.html).script));
 assert.equal(assemble(c,{[c.flag]:true}).value.standalone,on.value.standalone);
 assert.equal(assemble(c,{[c.flag]:'true'}).ok,false);
 for(const mode of ['light','dark']){
  const r=assembleDesign({purpose:c.purpose,pattern:c.pattern,mode,candidates:1,components:[{purpose:'purpose:'+c.id,family:c.context==='landing'?'family:soft':'family:quiet',id:'example',slot:c.slot,content:{...c.content,[c.flag]:true}}]},{include:['blueprint','standalone','manifest']});
  assert.ok(r.ok,JSON.stringify(r.errors));const v=r.value.candidates[0].value;
  assert.ok(v.standalone.includes(c.marker+'="true"'));
  const replay=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','files']});
  assert.ok(replay.ok,JSON.stringify(replay.errors));assert.equal(replay.value.files['index.html'],v.standalone);
 }
});
test('inline edit refuses server action, multiple fields, invalid initial values and nontext inputs',()=>{
 const c=cases[0],section=c.content.sections[0],field=section.fields[0];
 for(const extra of [{action:'https://example.com/save'},{sections:[section,section]},{sections:[{...section,fields:[field,field]}]},{sections:[{...section,fields:[{...field,value:''}]}]},{sections:[{...section,fields:[{...field,kind:'password'}]}]}])
 assert.equal(assemble(c,{inlineEdit:true,...extra}).ok,false);
});
test('tilt refuses a link or inert card',()=>{
 const c=cases[2];
 for(const props of [{behavior:'link'},{state:'loading'},{state:'disabled'}]){
 const r=assembleComponents({...config,context:'landing',typeSystem:'type-system:mkt-launch',items:[{...item(c,{tilt:true}),props}]});assert.equal(r.ok,false);
 }
});
