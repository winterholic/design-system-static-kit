import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXTENSION_GROUPS,extensionTargets,extensionRequests,renderExtensionPair,extensionPlan,extensionSchedule,summarizeExtension} from '../scripts/design-qa/registered-extension-performance.mjs';
const routes=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url)));
const targets=EXTENSION_GROUPS.flatMap(extensionTargets);
test('paired measurement covers all 23 extend routes, no other routes',()=>{
 assert.deepEqual(targets.map(t=>t.key).sort(),routes.rows.filter(r=>r.route==='extend').map(r=>r.key).sort());assert.equal(targets.length,23);
 assert.equal(targets.reduce((n,t)=>n+extensionPlan(t).length,0),368);assert.equal(targets.reduce((n,t)=>n+extensionSchedule(t).length,0),1104);
 assert.throws(()=>extensionTargets('toString'));assert.throws(()=>extensionRequests(targets[0],'auto'));assert.throws(()=>extensionRequests({...targets[0],preset:'unknown'},'light'));assert.equal(summarizeExtension(targets[0],[]).complete,false);
});
for(const target of targets)for(const mode of ['light','dark'])test('registered extension pair '+target.key+' '+mode,()=>{
 const r=renderExtensionPair(target,mode);assert.notEqual(r.original.standalone,r.registered.standalone);assert.deepEqual(renderExtensionPair(target,mode),r);
 assert.equal(r.registered.envelope.content.basis,'registered');if(target.group.startsWith('native-')){const {basis,...normalized}=r.registered.envelope.content;assert.deepEqual(normalized,r.original.envelope.content);}assert.ok(r.original.envelope.content?.basis===undefined);
});
