import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {auditControlInventory} from '../scripts/external-materials/control-motion-inventory.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const inventory=read('docs/dev/external-materials/control-motion-inventory.json'),intake=read('docs/dev/external-materials/intake.json'),coverage=read('docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json');
test('pinned control and motion inventory references actual native requirement IDs',()=>{const r=auditControlInventory(inventory,intake,coverage);assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(Object.values(r.counts).reduce((a,b)=>a+b,0),inventory.groups.reduce((a,g)=>a+g.items.length,0));});
for(const [name,mutate] of [['pin drift',m=>m.groups[0].commit='0'.repeat(40)],['duplicate',m=>m.groups[0].items.push(m.groups[0].items[0])],['approval',m=>m.groups[0].items[0].approved=true],['unknown decision',m=>m.groups[0].items[0].decision='approved'],['invalid blob',m=>m.groups[0].items[0].blob='bad'],['unknown native ID',m=>{let x=m.groups.flatMap(g=>g.items).find(x=>x.decision==='reuse-review');x.existingIds=['purpose:unknown'];}]]){
 test('inventory rejects '+name,()=>{const m=structuredClone(inventory);mutate(m);assert.equal(auditControlInventory(m,intake,coverage).ok,false);});
}
