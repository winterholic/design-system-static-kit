import test from 'node:test';
import assert from 'node:assert/strict';
import {createBlueprint} from '../src/catalog/index.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {compileQualityStudy,TEMPLATE_QUALITY_REVISION,qualityStudyCSS} from '../scripts/design-qa/template-audit-quality-study.mjs';
import {compareReports} from '../scripts/design-qa/template-audit-compare.mjs';
test('closed quality study replays exact bytes, leaves released compiler and blueprint untouched',()=>{
 const b=createBlueprint('product-listing'),old=compileBlueprint(b,{include:['html']}).value.html,copy=structuredClone(b);
 const a=compileQualityStudy(b,TEMPLATE_QUALITY_REVISION);
 assert.equal(a.ok,true);assert.notEqual(a.value.html,old);assert.match(a.value.html,/data-product=yes/);assert.deepEqual(b,copy);
 assert.equal(compileQualityStudy(copy,TEMPLATE_QUALITY_REVISION).value.html,a.value.html);
 assert.equal(compileBlueprint(b,{include:['html']}).value.html,old);
 assert.throws(()=>compileQualityStudy(b,'custom-css'));
 assert.equal(qualityStudyCSS({pageType:'dashboard'},'<main></main>'),'');
});
test('comparison does not hide new findings or changed refusal status',()=>{
 const row=(status,code)=>({id:'a',mode:'default',status,widths:[{width:1440,scan:{findings:code?[{code,role:'heading',locator:'#a',text:'a',severity:'error'}]:[]}}]});
 const report=r=>({rows:[r],summary:{totals:{}}});
 const d=compareReports(report(row('rendered','SMALL_TEXT')),report(row('rendered','CLIP_TEXT')));
 assert.equal(d.resolved.length,1);assert.equal(d.regressions.length,1);assert.equal(d.promotion,'not-approved');
 assert.equal(compareReports(report(row('rendered')),report(row('refused'))).statusChanges.length,1);
});
