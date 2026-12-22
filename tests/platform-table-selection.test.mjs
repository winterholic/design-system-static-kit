import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents,assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {tableSelectionParts} from '../src/platform/families/data-display.mjs';
const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const content={title:'Services',columns:[{id:'name',label:'Name'},{id:'value',label:'Value'}],rows:[{id:'a',name:'API Alpha',value:4},{id:'b',name:'Worker',value:2},{id:'c',name:'API Gamma',value:9}]};
const item=extra=>({purpose:'purpose:table.filterable',id:'services',visual:'family:quiet',content:{...content,...extra}});
const assemble=(extra={},mode='light')=>assembleComponents({...config,mode,items:[item(extra)]});
for(const mode of ['light','dark'])test('filter selection opt-in preserves legacy and replays '+mode,()=>{
 const old=assemble({},mode),off=assemble({selection:false},mode),on=assemble({selection:true,selected:['b']},mode);
 for(const r of [old,off,on])assert.ok(r.ok,JSON.stringify(r.errors));
 for(const k of ['html','css','script'])assert.equal(off.value[k],old.value[k]);
 assert.equal(tableSelectionParts(old.value.html).script,'');assert.match(on.value.html,/data-kit-table-selection="true"/);assert.equal([...on.value.html.matchAll(/data-select-row=/g)].length,3);
 assert.doesNotThrow(()=>new Function(on.value.script));assert.equal(assemble({selection:true,selected:['b']},mode).value.standalone,on.value.standalone);
 for(const extra of [{selection:'true'},{selection:true,selected:['missing']},{selection:true,selected:['a','a']},{selection:true,rows:[content.rows[0],content.rows[0]]},{selection:true,rows:[{name:'No id',value:1}]}])assert.equal(assemble(extra,mode).ok,false);
 const r=assembleDesign({purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,components:[{purpose:'purpose:table.filterable',family:'family:quiet',id:'services',slot:'insights',content:{...content,selection:true,selected:['b']}}]},{include:['blueprint','standalone','manifest']});
 assert.ok(r.ok,JSON.stringify(r.errors));const v=r.value.candidates[0].value;assert.match(v.standalone,/data-kit-table-selection="true"/);
 const replay=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','files']});assert.ok(replay.ok,JSON.stringify(replay.errors));assert.equal(replay.value.files['index.html'],v.standalone);
});
