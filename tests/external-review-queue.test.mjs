import test from 'node:test';
import assert from 'node:assert/strict';
import {loadReviewQueue} from '../scripts/external-materials/load-review-queue.mjs';
import {buildReviewQueue} from '../scripts/external-materials/review-queue.mjs';
const input=()=>structuredClone(loadReviewQueue());
test('derive review queue without conflating historical observations, fixtures and promotion',()=>{
 const report=buildReviewQueue(input());assert.equal(report.ok,true,report.errors.join('; '));
 assert.deepEqual(report.summary,{catalogEntries:46,materials:44,compositions:2,external:35,native:9,historicalPerformance:35,twoSyntheticTasks:10,withoutSyntheticTask:24,productionPromoted:0});
 for(const r of report.rows){assert.equal(r.productionPromotion,false);if(r.key.startsWith('native:')&&!r.composition){assert.equal(r.syntheticTaskIds.length,2);assert.equal(r.historicalPerformance,null);assert.ok(r.gaps.includes('performance-observation-missing'));}if(r.key.startsWith('external:'))assert.ok(r.gaps.includes('production-rights-closure'));}
 assert.ok(report.rows.find(r=>r.key==='external:gesture').gaps.includes('production-license-contract-review'));
 assert.deepEqual(buildReviewQueue(input()),report);
});
test('reject broken joins, fake promotion and duplicate task placement',()=>{
 for(const mutate of [
  q=>q.promotion.records.pop(),q=>q.quality.performance.rows.push(q.quality.performance.rows[0]),
  q=>q.quality.performance.rows[0].id='unregistered',q=>q.routing.rows[0].productionPromotion=true,
  q=>q.promotion.records[0].rightsScope='production',q=>q.quality.review='approved',
  q=>q.domains[0].materials.push(q.domains[0].materials[0]),q=>q.boards[0].items[0].preset='fake',
  q=>q.boards.push(q.boards[0])
 ]){const q=input();mutate(q);assert.equal(buildReviewQueue(q).ok,false);}
});
