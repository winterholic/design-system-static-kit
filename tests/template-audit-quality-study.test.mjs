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

test('comparison detects worsened crop even when diagnostic identity is unchanged',()=>{
 const report=crop=>({rows:[{id:'product-landing',mode:'default',status:'rendered',widths:[{width:1440,scan:{findings:[{code:'SVG_SLICE_CROP',severity:'warn',role:'media',locator:'#art',text:'',evidence:{cropPercent:crop}}]}}]}],summary:{totals:{}}});
 const r=compareReports(report(44.7),report(83));
 assert.equal(r.regressions.length,0);assert.equal(r.worsened.length,1);assert.equal(r.worsened[0].delta,38.3);
 assert.equal(compareReports(report(44.7),report(45.2)).worsened.length,0);
});
test('quality-study-1 remains replayable and v2 bounds media feature changes',()=>{
 const b=createBlueprint('product-landing'),v1=compileQualityStudy(b,'quality-study-1'),v2=compileQualityStudy(b,'quality-study-2');
 assert.equal(v1.ok,true);assert.equal(v2.ok,true);assert.notEqual(v1.value.html,v2.value.html);
 assert.match(v2.value.html,/:not\(:has\(>\.kit-bento-cell\[data-cell=feature\]>\.kit-media\)\)/);
 assert.equal(compileQualityStudy(b,'quality-study-1').value.html,v1.value.html);
 const error=compileQualityStudy(createBlueprint('forbidden'),TEMPLATE_QUALITY_REVISION);
 assert.equal(error.ok,true);assert.match(error.value.html,/font-size:min\(16px,var\(--kit-t-lead\)\)/);
});

test('v3 repairs intermediate calendar and narrow chat without changing prior study revisions',()=>{
 for(const [id,rule] of [['calendar-view','max-width:840px'],['team-chat','padding-inline:8px']]){
  const b=createBlueprint(id),old=compileQualityStudy(b,'quality-study-2'),fixed=compileQualityStudy(b,'quality-study-3');
  assert.equal(old.ok,true);assert.equal(fixed.ok,true);
  assert.ok(fixed.value.html.includes(rule));assert.ok(!old.value.html.includes(rule));
  assert.equal(compileQualityStudy(JSON.parse(JSON.stringify(b)),'quality-study-3').value.html,fixed.value.html);
  assert.equal(compileQualityStudy(b,'quality-study-2').value.html,old.value.html);
 }
});
