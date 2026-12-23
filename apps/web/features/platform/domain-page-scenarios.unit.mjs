import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign} from '@winterholic/design-system-static-kit/service';
import {DOMAIN_PAGE_SCENARIOS,domainPageSelection,domainPageRequest,domainPageHref} from './domain-page-scenarios.mjs';
for(const scenario of DOMAIN_PAGE_SCENARIOS)for(const state of ['normal','edge'])for(const mode of ['light','dark'])test(scenario.id+' '+state+' '+mode+' assembles and replays exactly',()=>{
 const selection=domainPageSelection(new URLSearchParams({scenario:scenario.id,case:state,mode}));
 const q=domainPageRequest(selection),opts={include:['standalone','blueprint','manifest']};
 const result=assembleDesign(q,opts);
 assert.equal(result.ok,true,JSON.stringify(result.errors));
 assert.equal(result.value.candidates[0].quality.ok,true);
 const output=result.value.candidates[0].value;
 assert.ok(output.standalone.includes(q.content.title));
 assert.ok(output.blueprint);
 assert.deepEqual(assembleDesign(q,opts),result);
 assert.deepEqual(domainPageRequest(domainPageSelection(new URL(domainPageHref({...selection,device:390}),'https://local.test').searchParams)),q);
});
test('domain page query rejects unknown, duplicated or invalid selections',()=>{
 for(const raw of ['scenario=unknown','case=bad','mode=dark&mode=light','device=999','extra=1'])assert.equal(domainPageSelection(new URLSearchParams(raw)),null);
 const selection=domainPageSelection(new URLSearchParams('scenario=crm'));
 const q=domainPageRequest(selection);q.content.table.columns=[];
 assert.equal(assembleDesign(q).ok,false);
 assert.equal(domainPageRequest(selection).content.table.columns.length,4);
});
