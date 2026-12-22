import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents,assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {interactionExtensionParts} from '../src/materials/interaction-extensions.mjs';
const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const tasks=[{id:'a',title:'Alpha',assignee:'One',due:'Today',done:false},{id:'b',title:'Beta',assignee:'Two',due:'Tomorrow',done:true},{id:'c',title:'Gamma',assignee:'Three',due:'Friday',done:false}];
const content={title:'Tasks',tasks};
const item=(extra={})=>({purpose:'purpose:work.task-list',id:'tasks',visual:'family:quiet',content:{...content,...extra}});
const assemble=(extra={},mode='light')=>assembleComponents({...config,mode,items:[item(extra)]});
for(const mode of ['light','dark'])test('registered task editing is explicit and deterministic '+mode,()=>{
 const old=assemble({},mode),off=assemble({reorder:false,rangeSelection:false},mode),on=assemble({reorder:true,rangeSelection:true},mode);
 for(const r of [old,off,on])assert.ok(r.ok,JSON.stringify(r.errors));
 for(const k of ['html','css','script'])assert.equal(old.value[k],off.value[k]);
 assert.equal(interactionExtensionParts(old.value.html).script,'');
 assert.match(on.value.html,/data-kit-task-edit="true"/);assert.equal([...on.value.html.matchAll(/data-task-move=/g)].length,6);
 assert.doesNotThrow(()=>new Function(on.value.script));assert.equal(on.value.standalone,assemble({reorder:true,rangeSelection:true},mode).value.standalone);
 const range=assemble({rangeSelection:true},mode);assert.ok(range.ok);assert.doesNotMatch(range.value.html,/data-task-move=/);
 const move=assemble({reorder:true},mode);assert.ok(move.ok);assert.match(move.value.html,/data-task-range="false"/);
 // Required task arrays follow the registered family contract, even with extensions enabled.
 for(const flags of [{},{reorder:true},{rangeSelection:true},{reorder:true,rangeSelection:true}]){const empty=assemble({tasks:[],...flags},mode);assert.equal(empty.ok,false);assert.ok(empty.errors.some(e=>e.code==='P_PURPOSE_CONTENT'),JSON.stringify(empty.errors));}
 for(const extra of [{reorder:'true'},{rangeSelection:1},{reorder:true,tasks:[tasks[0],tasks[0]]}])assert.equal(assemble(extra,mode).ok,false);
 const r=assembleDesign({purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,components:[{purpose:'purpose:work.task-list',family:'family:quiet',id:'tasks',slot:'insights',content:{...content,reorder:true,rangeSelection:true}}]},{include:['blueprint','standalone','manifest']});
 assert.ok(r.ok,JSON.stringify(r.errors));const v=r.value.candidates[0].value;assert.match(v.standalone,/data-kit-task-edit="true"/);
 const replay=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','files']});assert.ok(replay.ok,JSON.stringify(replay.errors));assert.equal(replay.value.files['index.html'],v.standalone);
});
