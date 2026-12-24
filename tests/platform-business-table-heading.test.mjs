import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
const request={purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,content:{title:'업무 현황',kpis:[{label:'완료',value:'3'},{label:'대기',value:'2'}],table:{title:'검토 대상 표',columns:['이름','상태'],rows:[['A','완료'],['B','대기']]}}};
const assemble=q=>assembleDesign(q,{include:['blueprint','standalone']});
test('business table opt-in heading is visible without adding a bulk toolbar and old requests replay unchanged',()=>{
 const prior=assemble(request);assert.ok(prior.ok,JSON.stringify(prior.errors));
 const q=structuredClone(request);q.content.table.showTitle=true;
 const next=assemble(q);assert.ok(next.ok,JSON.stringify(next.errors));
 const old=prior.value.candidates[0].value,now=next.value.candidates[0].value;
 assert.doesNotMatch(old.standalone,/<h3[^>]*>검토 대상 표<\/h3>/);
 assert.match(now.standalone,/<h3[^>]*>검토 대상 표<\/h3>/);
 assert.match(now.standalone,/class="pf-table pf-table-business" data-toolbar="none"/);
 assert.equal(compileBlueprint(now.blueprint,{include:['html']}).value.html,now.standalone);
 assert.equal(compileBlueprint(old.blueprint,{include:['html']}).value.html,old.standalone);
 q.content.table.showTitle=false;assert.equal(assemble(q).value.candidates[0].value.standalone,old.standalone);
 q.content.table.showTitle='true';assert.equal(assemble(q).ok,false);
});
