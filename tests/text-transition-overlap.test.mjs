import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TEXT_TRANSITION_TASKS} from './fixtures/text-transition-overlap.mjs';
import {compareTextTransition} from '../scripts/external-materials/text-transition-overlap.mjs';
import {normalizeNativeMotion} from '../src/service/native-motion-study.mjs';
const routing=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url)));
test('closed overlap scope preserves both existing specimens',()=>{assert.deepEqual(routing.rows.filter(r=>r.route==='candidate-overlap').map(r=>r.key).sort(),['external:word-rotate','native:text-morph']);assert.equal(normalizeNativeMotion('text-morph',{labels:['A','B','C']}),null);});
for(const task of TEXT_TRANSITION_TASKS)for(const mode of ['light','dark'])test('text transition pair '+task.id+' '+mode,()=>{
 const q={task:task.id,mode},r=compareTextTransition(q);assert.deepEqual(compareTextTransition(q),r);assert.ok(r.external.html.includes('data-overlap="word-rotate"'));assert.ok(r.native.html.includes('data-overlap="text-morph"'));assert.ok(!r.base.includes('data-overlap='));
 for(const l of task.labels)assert.ok(r.external.html.includes('>'+l+'<'));for(const l of [task.labels[0],task.labels[2]])assert.ok(r.native.html.includes('>'+l+'<'));assert.equal(r.provenance.length,1);assert.ok(r.noticeText.length>100);assert.equal(r.decision.productionPromotion,false);
});
test('reject unknown task or arbitrary content',()=>{for(const q of [{task:'other',mode:'dark'},{task:'workflow',mode:'auto'},{task:'workflow',mode:'dark',html:'x'},null])assert.throws(()=>compareTextTransition(q));});
