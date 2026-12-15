import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>JSON.parse(readFileSync(new URL('../docs/dev/external-materials/'+n+'.json',import.meta.url)));
test('historical exact extension performance observation covers every extend route without promotion',()=>{
 const ev=read('registered-extension-observation'),rows=ev.groups.flatMap(g=>g.rows),route=read('candidate-routing');
 assert.equal(ev.productionPromotion,false);assert.equal(ev.review,'pending');assert.match(ev.sourceSha,/^[a-f0-9]{40}$/);assert.match(ev.mergeSha,/^[a-f0-9]{40}$/);assert.equal(new Set(ev.groups.map(g=>g.artifact)).size,5);
 assert.deepEqual(rows.map(r=>r.key).sort(),route.rows.filter(r=>r.route==='extend').map(r=>r.key).sort());assert.equal(rows.reduce((n,r)=>n+r.measured,0),1104);
 for(const r of rows){assert.equal(r.complete,true);assert.equal(r.measured,r.expected);assert.equal(r.expected,48);assert.equal(r.findings,0);}
});
