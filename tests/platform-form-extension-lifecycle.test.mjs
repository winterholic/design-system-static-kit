import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents,assembleDesign,compileBlueprint} from '../src/service/index.mjs';
const config={context:'dashboard',density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const items=[
 {purpose:'purpose:form.slider',visual:'family:quiet',id:'rotation',content:{label:'Rotation',name:'rotation',min:0,max:359,step:1,value:90,angle:true}},
 {purpose:'purpose:form.grouped-select',visual:'family:quiet',id:'city',content:{label:'City',value:'su',groupLabel:'Region',options:[{value:'su',label:'Suwon',group:'Gyeonggi'},{value:'se',label:'Seoul',group:'Seoul'}],cascade:true}}
];
for(const mode of ['light','dark'])test('combined extensions are deterministic and opt-in '+mode,()=>{
 const on=assembleComponents({...config,mode,items}),replay=assembleComponents({...config,mode,items:JSON.parse(JSON.stringify(items))});
 const plain=items.map(({content,...item})=>{const {angle,cascade,groupLabel,...base}=content;return {...item,content:base};});
 const off=assembleComponents({...config,mode,items:plain});
 for(const r of [on,replay,off])assert.ok(r.ok,JSON.stringify(r.errors));
 assert.equal(on.value.standalone,replay.value.standalone);
 assert.match(on.value.html,/data-kit-angle-slider="true"/);assert.match(on.value.html,/data-kit-cascade="true"/);
 assert.doesNotMatch(off.value.html,/data-kit-(?:angle-slider|cascade)="true"/);
 assert.doesNotMatch(off.value.script,/cascadeMounted|angleMounted/);
 assert.doesNotThrow(()=>new Function(on.value.script));
 const r=assembleDesign({purpose:'saas-landing',pattern:'marketing-landing',mode,candidates:1,components:items.map(({visual,...item})=>({...item,family:'family:soft',slot:'sections'}))},{include:['blueprint','standalone','manifest']});
 assert.ok(r.ok,JSON.stringify(r.errors));const v=r.value.candidates[0].value;
 assert.match(v.standalone,/data-kit-angle-slider="true"/);assert.match(v.standalone,/data-kit-cascade="true"/);
 const compiled=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','css','manifest','files']});
 assert.ok(compiled.ok,JSON.stringify(compiled.errors));assert.equal(compiled.value.html,v.standalone);
});
