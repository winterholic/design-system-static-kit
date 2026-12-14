import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REUSE_CASES} from './fixtures/external-reuse-first.mjs';
import {renderReuseCase} from '../scripts/external-materials/render-reuse-first.mjs';
const routes=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url),'utf8')).rows.filter(r=>r.route==='reuse-first');
test('reuse pack covers every reuse-first candidate and real target with two task fixtures',()=>{
 assert.equal(REUSE_CASES.length,5);
 assert.deepEqual(REUSE_CASES.map(c=>'external:'+c.preset).sort(),routes.map(r=>r.key).sort());
 for(const c of REUSE_CASES){assert.deepEqual(routes.find(r=>r.key==='external:'+c.preset).existingIds,[c.target]);assert.equal(new Set(c.tasks.map(t=>t.id)).size,2);}
 assert.throws(()=>renderReuseCase('unknown','onboarding','light'));assert.throws(()=>renderReuseCase('dot-pattern','onboarding','invalid'));
});
for(const c of REUSE_CASES)for(const task of c.tasks)for(const mode of ['light','dark'])test(c.preset+' '+task.id+' '+mode,()=>{
 const r=renderReuseCase(c.preset,task.id,mode);assert.deepEqual(renderReuseCase(c.preset,task.id,mode),r);assert.equal(r.productionPromotion,false);assert.notEqual(r.registered,r.candidate);
 if(c.kind==='page'){assert.ok(r.registered.includes('data-bg="'+c.target.slice(11)+'"'));assert.match(r.registered,/class="kit-deco" aria-hidden="true"/);}
 if(c.kind==='purpose'){assert.match(r.registered,new RegExp('aria-valuenow="'+task.request.value+'"'));assert.match(r.registered,/role="progressbar"/);}
 if(c.kind==='base'){assert.match(r.registered,/data-search="local"/);assert.match(r.registered,/role="searchbox"/);assert.match(r.registered,/aria-disabled="true"/);}
});
