import test from 'node:test';
import assert from 'node:assert/strict';
import {listPlatformMaterials, getPlatformMaterial, getPaletteMetadata} from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';
import {projectPaletteLibrary, verifiedPaletteIndex} from './palette-library-index.mjs';

test('build projection retains every live palette and Core saturation in registry order', () => {
  const rows = listAllMaterials(listPlatformMaterials, 'palette');
  const sets = listAllMaterials(listPlatformMaterials, 'subtoken-set');
  const detail = id => getPlatformMaterial({id}).value;
  const result = projectPaletteLibrary(rows, sets, detail, id => getPaletteMetadata({id}));
  assert.equal(result.complete, true);
  assert.ok(rows.length > 200);
  assert.deepEqual(result.palettes.map(p => p.id), rows.map(r => r.id));
  for (const p of result.palettes) {
    assert.deepEqual(p.seeds, detail(p.id).seeds);
    assert.equal(p.saturation, getPaletteMetadata({id:p.id}).value.saturation.class);
  }
});

test('missing Core reads and stale indexes cannot become authoritative', () => {
  const rows = [{id:'palette:a'}], sets = [{id:'subtoken-set:b'}];
  assert.equal(projectPaletteLibrary(rows, sets, () => undefined, () => undefined).complete, false);
  const expected = {engineVersion:'1', catalogVersion:'2', paletteIds:['palette:a'], setIds:['subtoken-set:b']};
  const index = {schemaVersion:'palette-library/1', engineVersion:'1', catalogVersion:'2', setIds:expected.setIds, palettes:rows};
  assert.deepEqual(verifiedPaletteIndex(index, expected), rows);
  assert.equal(verifiedPaletteIndex({...index, catalogVersion:'3'}, expected), null);
  assert.equal(verifiedPaletteIndex({...index, palettes:[]}, expected), null);
  assert.equal(verifiedPaletteIndex({...index, setIds:[]}, expected), null);
});
