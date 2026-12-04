import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SUBTOKEN_SETS, SUBTOKEN_SET_MAPPINGS} from '../src/platform/data/subtoken-sets.mjs';

test('every requested subtoken set maps to a real registered material and reciprocal coverage evidence', () => {
  const manifest = JSON.parse(readFileSync(new URL('../docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json', import.meta.url), 'utf8'));
  const request = readFileSync(new URL('../docs/dev/catalog-platform-upgrade/REQUEST.md', import.meta.url), 'utf8');
  const section = request.split('## 4.4 ')[1].split('## 4.5 ')[0];
  const names = section.split('\n').filter(line => line.startsWith('|')).slice(2).map(line => line.split('|')[1].trim());
  assert.equal(new Set(SUBTOKEN_SET_MAPPINGS.map(m => m.id)).size, SUBTOKEN_SET_MAPPINGS.length);
  assert.deepEqual(SUBTOKEN_SET_MAPPINGS.map(m => m.name).sort(), names.sort());
  assert.deepEqual(SUBTOKEN_SET_MAPPINGS.map(m => m.id).sort(), SUBTOKEN_SETS.map(m => m.id).sort());
  const requirements = manifest.requirements.filter(q => q.section === '§4.4');
  assert.equal(requirements.length, names.length);
  for (const {name, id} of SUBTOKEN_SET_MAPPINGS) {
    const req = requirements.find(q => q.name === name);
    assert.equal(req?.coverage, 'direct', name);
    assert.deepEqual(req.materialIds, [id], name);
    const material = manifest.materials.find(m => m.id === id);
    assert.equal(material?.kind, 'subtoken-set', name);
    assert.equal(req.status, material.status, name);
    assert.ok(material.requirementIds.includes(req.id), name);
  }
});
