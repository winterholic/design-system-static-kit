import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXTENSION_TASKS} from '../src/service/external-extension-tasks.mjs';
import {renderExtensionTask} from '../scripts/external-materials/render-extension-task.mjs';
import {assembleExternalStudy} from '../src/service/index.mjs';
import {externalStudyAttribution} from '../src/platform/external-study/attribution.mjs';
const routing=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url)));
test('all 18 external extend routes have exactly two closed distinct tasks',()=>{
 assert.deepEqual(Object.keys(EXTENSION_TASKS).map(p=>'external:'+p).sort(),routing.rows.filter(r=>r.route==='extend'&&r.key.startsWith('external:')).map(r=>r.key).sort());
 for(const tasks of Object.values(EXTENSION_TASKS)){assert.equal(tasks.length,2);assert.notEqual(tasks[0].id,tasks[1].id);assert.notEqual(tasks[0].title,tasks[1].title);}
});
for(const [preset,tasks] of Object.entries(EXTENSION_TASKS))for(const mode of ['light','dark'])test('extension task pair '+preset+' '+mode,()=>{
 const results=tasks.map(task=>{const q={preset,task:task.id,mode},r=renderExtensionTask(q);assert.deepEqual(renderExtensionTask(q),r);assert.equal(r.productionPromotion,false);assert.equal(r.metadata.provenance.length,1);const at=externalStudyAttribution(r.metadata.provenance.map(p=>p.id));assert.equal(r.metadata.noticeText,at.text);assert.ok(r.standalone.includes(at.html));return r;});
 assert.notEqual(results[0].standalone,results[1].standalone);const old=assembleExternalStudy({version:1,preset,mode,content:{basis:'registered'}});assert.equal(old.ok,true,JSON.stringify(old.errors));assert.equal(old.value.externalStudy.registeredBasis.auditTask,undefined);assert.deepEqual(assembleExternalStudy(old.value.envelope),old);
});
test('task audit rejects arbitrary input and public envelope cannot select task',()=>{for(const q of [{preset:'gesture',task:'unknown',mode:'light'},{preset:'toString',task:'x',mode:'light'},{preset:'gesture',task:'drawer',mode:'auto'},{preset:'gesture',task:'drawer',mode:'light',content:{}}])assert.throws(()=>renderExtensionTask(q));assert.equal(assembleExternalStudy({version:1,preset:'gesture',mode:'light',content:{basis:'registered',task:'drawer'}}).ok,false);});
