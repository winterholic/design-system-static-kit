import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents,assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {angleSliderParts} from '../src/materials/angle-slider.mjs';
const config={context:'dashboard',density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const content={label:'Rotation',name:'rotation',min:0,max:359,step:1,value:90};
const item=(extra={},id='rotation')=>({purpose:'purpose:form.slider',visual:'family:quiet',id,content:{...content,...extra}});
const assemble=(items,mode='light')=>assembleComponents({...config,mode,items});
test('angle input is explicit, reuses native range and emits conditional CSS/script',()=>{
 const old=assemble([item()]),off=assemble([item({angle:false})]),on=assemble([item({angle:true})]);
 for(const r of [old,off,on])assert.ok(r.ok,JSON.stringify(r.errors));
 assert.equal(off.value.html,old.value.html);assert.equal(off.value.css,old.value.css);assert.equal(off.value.script,old.value.script);
 assert.doesNotMatch(old.value.standalone,/data-kit-angle-slider/);
 assert.match(on.value.html,/data-kit-angle-slider="true"/);
 assert.match(on.value.html,/type="range"/);assert.match(on.value.html,/rotate\(90 50 50\)/);
 assert.match(on.value.script,/data-kit-angle-slider/);assert.match(on.value.css,/data-kit-angle-dial/);
 assert.equal(assemble([item({angle:true})]).value.standalone,on.value.standalone);
 assert.doesNotThrow(()=>new Function(angleSliderParts(on.value.html).script));
});
test('angle contract rejects malformed and out-of-range requests',()=>{
 for(const extra of [{angle:'true'},{angle:true,min:1},{angle:true,max:360},{angle:true,value:90.5},{angle:true,value:'90'},{angle:true,step:2},{angle:true,readOnly:true}]){
  const r=assemble([item(extra)]);assert.equal(r.ok,false,JSON.stringify(extra));
 }
});
test('general assembly retains angle content and compiler replay',()=>{
 for(const mode of ['light','dark']){
  const r=assembleDesign({purpose:'saas-landing',pattern:'marketing-landing',mode,candidates:1,components:[{purpose:'purpose:form.slider',family:'family:quiet',id:'rotation',content:{...content,angle:true},slot:'sections'}]},{include:['blueprint','standalone','manifest']});
  assert.ok(r.ok,JSON.stringify(r.errors));const v=r.value.candidates[0].value;
  assert.ok(v.blueprint.materials.purposes.some(p=>p.id==='purpose:form.slider'&&p.content.angle===true));
  assert.match(v.standalone,/data-kit-angle-slider="true"/);
  const replay=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','css','manifest','files']});
  assert.ok(replay.ok,JSON.stringify(replay.errors));assert.equal(replay.value.html,v.standalone);
  assert.equal(replay.value.files['index.html'],v.standalone);
 }
});
