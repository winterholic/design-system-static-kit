import test from 'node:test';import assert from 'node:assert/strict';
import {performanceCases,percentile,summarizePerformance} from '../scripts/design-qa/external-performance-plan.mjs';
import {EXTERNAL_STUDY_PRESETS} from '../src/service/external-study.mjs';
const cases=performanceCases(EXTERNAL_STUDY_PRESETS);
const row=c=>({key:c.key,status:'measured',replay:true,requests:[],runtimeErrors:[],domNodes:100,canvasCount:0,iframeCount:0,overflowPx:0,activeAnimations:0,frameP95Ms:16,loadMs:3,htmlBytes:100,gzipBytes:50,compileMs:2});
const rows=()=>cases.map(row);
test('exact matrix covers two modes, two widths, two motion preferences and matched baselines',()=>{
 assert.equal(cases.length,(EXTERNAL_STUDY_PRESETS.length+1)*8);assert.equal(new Set(cases.map(c=>c.key)).size,cases.length);
 const r=summarizePerformance(cases,rows());assert.equal(r.complete,true);assert.equal(r.baselineCases,8);assert.equal(r.deltas.length,EXTERNAL_STUDY_PRESETS.length*8);assert.equal(r.productionPromotion,false);
 assert.throws(()=>performanceCases(['x','x']));assert.throws(()=>performanceCases(['../x']));
});
test('incomplete, duplicated, failed or invalid observations do not pass completeness',()=>{
 for(const mutate of [a=>a.pop(),a=>a.push(a[0]),a=>a[0].status='broken',a=>a[0].replay=false,a=>a[0].frameP95Ms=null,a=>a[0].htmlBytes=-1]){const a=rows();mutate(a);assert.equal(summarizePerformance(cases,a).complete,false);}
});
test('runtime, overflow and reduced-motion evidence is reported, not silently promoted',()=>{
 const a=rows();a[0].requests=['https://example.invalid/'];a[0].overflowPx=2;a[0].activeAnimations=1;
 const r=summarizePerformance(cases,a);assert.equal(r.complete,true);assert.deepEqual(r.findings.map(f=>f.kind),['runtime-boundary','horizontal-overflow','reduced-motion-active-animation']);assert.equal(r.productionPromotion,false);
});
test('nearest-rank percentile rejects incomplete numeric data',()=>{
 assert.equal(percentile([3,1,2,4],.95),4);assert.equal(percentile([3,1,2,4],.5),2);assert.equal(percentile([],0.95),null);assert.equal(percentile([1,NaN],.95),null);
});
