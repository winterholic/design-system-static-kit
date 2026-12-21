import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getPlatformMaterial} from '@winterholic/design-system-static-kit/service';
import {registeredExtensionAnchors,REGISTERED_EXTENSION_KEYS} from './registered-extension-anchors.mjs';
import {readState,requestOf} from './assemble-state.ts';
const routing=JSON.parse(readFileSync(new URL('../../../../docs/dev/external-materials/candidate-routing.json',import.meta.url),'utf8'));
test('all and only the 23 extension routes retain their exact live registered anchors',()=>{
 const rows=routing.rows.filter(r=>r.route==='extend');
 assert.equal(rows.length,23);
 assert.deepEqual([...REGISTERED_EXTENSION_KEYS].sort(),rows.map(r=>r.key).sort());
 for(const row of routing.rows)for(const mode of ['light','dark'])for(const device of [390,1280]){
  const links=registeredExtensionAnchors(row.key,mode,device);
  assert.deepEqual(links.map(x=>x.target),row.route==='extend'?row.existingIds:[],row.key);
  for(const link of links){
   const material=getPlatformMaterial({id:link.target});
   assert.ok(material.ok,link.target+' '+JSON.stringify(material.errors));
   const url=new URL(link.href,'https://example.test');
   assert.equal(url.origin,'https://example.test');
   assert.equal(url.searchParams.get('mode'),mode);assert.equal(url.searchParams.get('device'),String(device));
   if(link.kind==='purpose'){
    assert.equal(url.pathname,'/components/purpose/'+link.target.slice(8).replace('.','/'));
    assert.equal(url.searchParams.get('tab'),'playground');
   }else{
    assert.equal(url.pathname,'/studio/assemble');
    const state=readState(url.searchParams),request=requestOf(state);
    assert.equal(request[link.kind],link.target);
    assert.equal(request.mode,mode);assert.equal(state.device,device);
   }
  }
 }
});
test('unknown candidates and invalid modes or viewports do not produce handoffs',()=>{
 for(const key of ['__proto__','constructor','native:signature-pad','external:dot-pattern','unknown'])assert.deepEqual(registeredExtensionAnchors(key,'light'),[]);
 assert.deepEqual(registeredExtensionAnchors('external:border-beam','auto'),[]);
 assert.deepEqual(registeredExtensionAnchors('external:border-beam','light',500),[]);
});
