import test from 'node:test';
import assert from 'node:assert/strict';
import {loadReviewQueue} from '../scripts/external-materials/load-review-queue.mjs';
import {joinVerifiedEvidence} from '../scripts/external-materials/verified-evidence-join.mjs';
test('exact-head historical evidence is joined once per scope, never promoted',()=>{
 const q=loadReviewQueue(),r=joinVerifiedEvidence(q);
 assert.deepEqual(r.summary,{materials:44,verifiedTaskMaterials:44,registeredExtensionMeasured:23,registeredExtensionSamples:1104,nativeStandaloneWorkflowMaterials:9,rightsAuditMaterials:35,productionPromoted:0});
 assert.equal(r.rows.filter(x=>x.productionPromotion).length,0);
 assert.equal(r.rows.find(x=>x.key==='external:word-rotate').taskEvidence[0].kind,'overlap-comparison');
 assert.equal(r.rows.find(x=>x.key==='native:angle-slider').performanceEvidence.length,2);
 assert.equal(r.rows.find(x=>x.key==='external:gesture').taskEvidence[0].kind,'external-extension-tasks');
 assert.ok(r.rows.every(x=>x.taskEvidence.some(e=>e.taskIds.length>=2)));
 assert.equal(r.rows.find(x=>x.key==='external:gesture').taskEvidence[0].reference.web,50831253015);
 assert.deepEqual(joinVerifiedEvidence(q),r);
});
test('fail closed on missing/duplicate/mis-scoped evidence and unmerged assumptions',()=>{
 for(const mutate of [q=>q.verified.observations.pop(),q=>q.externalExtensions.pop(),q=>q.externalExtensions[0].taskIds.push('third'),q=>q.externalExtensions[0].taskIds=['same','same'],q=>delete q.verified.observations.find(r=>r.id==='external-extension-tasks').web,q=>q.verified.productionPromotion=true,q=>q.verified.observations[0].merge='main',q=>q.reuse[0].taskIds=['same','same'],q=>q.newReview.pop(),q=>q.extensionObservation.sourceSha='0'.repeat(40),q=>q.extensionObservation.groups[0].rows[0].measured=47,q=>q.extensionObservation.groups[0].rows.push(q.extensionObservation.groups[0].rows[0]),q=>q.extensionObservation.groups[0].rows[0].key='external:word-rotate',q=>q.boards[0].items.push(q.boards[0].items[0])]){
  const q=structuredClone(loadReviewQueue());mutate(q);assert.throws(()=>joinVerifiedEvidence(q),/VERIFIED_EVIDENCE/);
 }
});
