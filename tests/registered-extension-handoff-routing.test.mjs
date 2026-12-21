import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registeredExtensionAnchors,REGISTERED_EXTENSION_KEYS} from '../apps/web/features/platform/registered-extension-anchors.mjs';

const routing=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url),'utf8'));
test('research UI handoffs match all and only audited extension routes',()=>{
 const rows=routing.rows.filter(r=>r.route==='extend');
 assert.equal(rows.length,23);
 assert.deepEqual([...REGISTERED_EXTENSION_KEYS].sort(),rows.map(r=>r.key).sort());
 for(const row of routing.rows)for(const mode of ['light','dark'])for(const device of [390,1280]){
  const links=registeredExtensionAnchors(row.key,mode,device);
  assert.deepEqual(links.map(x=>x.target),row.route==='extend'?row.existingIds:[],row.key);
 }
});
