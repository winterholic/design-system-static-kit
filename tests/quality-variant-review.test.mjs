import test from 'node:test';
import assert from 'node:assert/strict';
import {residualErrors,reviewWidths} from '../scripts/design-qa/quality-variant-review.mjs';
const row={id:'case-001',templateId:'example',mode:'dark',request:{theme:'example'},runtimeErrors:[],widths:[1440,1024,390].map(width=>({width,scan:{findings:width===390?[{code:'OVERFLOW',severity:'error',evidence:{px:3}},{code:'EXEMPT',severity:'error',exempt:true}]:[{code:'CROP',severity:'warning'}]}}))};
const diff={regressions:[],worsened:[],statusChanges:[]};
test('existing errors remain reviewable at the exact viewport even with zero regressions',()=>{
 assert.deepEqual(reviewWidths(row,diff),[390]);
 const [f]=residualErrors([row]);assert.equal(residualErrors([row]).length,1);assert.equal(f.code,'OVERFLOW');assert.equal(f.mode,'dark');assert.equal(f.screenshots.before,'case-001-390-before.png');assert.deepEqual(f.evidence,{px:3});
});
test('regressions and worsening are included, deduplicated and restricted to measured widths',()=>{
 assert.deepEqual(reviewWidths(row,{...diff,regressions:[{width:1024},{width:390},{width:320}],worsened:[{width:1440}]}),[1440,1024,390]);
 assert.deepEqual(reviewWidths({...row,runtimeErrors:['failure']},diff),[1440,1024,390]);
});
