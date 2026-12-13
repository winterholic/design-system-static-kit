import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditIntake} from '../scripts/external-materials/intake.mjs';
const manifest=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/intake.json',import.meta.url),'utf8'));
test('intake evidence is pinned, distinct and never authorizes imports',()=>{const result=auditIntake(manifest);assert.deepEqual(result.errors,[]);assert.equal(result.ok,true);assert.ok(result.counts.observed>=10);assert.ok(result.counts.observed+result.counts.queued>=100);assert.equal(result.counts.approved,0);});
const cases=[['unapproved source',m=>m.sources[0].approved=true],['restricted license',m=>m.sources.find(s=>s.id==='react-bits').decision='file-review'],['path traversal',m=>m.sources[0].licenseEvidence.path='../LICENSE'],['duplicate source',m=>m.queue.push({...m.queue[0]})],['license mismatch',m=>m.packages[0].license='MIT'],['mutable revision',m=>m.sources[0].commit='main'],['unknown parent',m=>m.packages[0].sourceId='absent'],['queue promoted',m=>m.queue[0].approved=true]];
for(const [name,mutate] of cases)test('rejects '+name,()=>{const input=structuredClone(manifest);mutate(input);assert.equal(auditIntake(input).ok,false);});
