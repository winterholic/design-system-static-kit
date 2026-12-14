import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NEW_REVIEW_TASKS} from './fixtures/new-review-task-pages.mjs';
import {renderNewReviewTask} from '../scripts/external-materials/render-new-review-task.mjs';
const route=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url)));
test('every new-review route gets exactly two distinct task fixtures',()=>{assert.deepEqual(NEW_REVIEW_TASKS.map(r=>r.key).sort(),route.rows.filter(r=>r.route==='new-review').map(r=>r.key).sort());for(const r of NEW_REVIEW_TASKS){assert.equal(r.tasks.length,2);assert.equal(new Set(r.tasks.map(t=>t.id)).size,2);assert.equal(new Set(r.tasks.map(t=>t.title)).size,2);}});
for(const row of NEW_REVIEW_TASKS)for(const task of row.tasks)for(const mode of ['light','dark'])test('new review task '+row.key+' '+task.id+' '+mode,()=>{
 const q={key:row.key,task:task.id,mode},r=renderNewReviewTask(q);assert.deepEqual(renderNewReviewTask(q),r);assert.equal(r.productionPromotion,false);assert.ok(r.html.includes('data-new-review="'+row.key+'"'));assert.ok(r.html.indexOf('data-new-review=')<r.html.indexOf('</main>'));assert.ok(!r.registered.includes('data-new-review='));assert.ok(r.candidate.includes(task.title));assert.notEqual(r.registered,r.candidate);
 if(row.source==='external'){assert.equal(r.provenance.length,1);assert.ok(r.noticeText.length>100);assert.ok(r.candidate.includes('Third-party source and licenses'));}else{assert.deepEqual(r.provenance,[]);assert.equal(r.noticeText,'');}
});
test('reject unknown task, preset, mode or arbitrary HTML',()=>{const q={key:'external:aurora-text',task:'product-launch',mode:'light'};for(const bad of [{...q,task:'missing'},{...q,key:'external:gesture'},{...q,mode:'auto'},{...q,html:'<script>x</script>'},null])assert.throws(()=>renderNewReviewTask(bad));});
