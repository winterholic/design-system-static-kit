import test from 'node:test';
import assert from 'node:assert/strict';
import {listPlatformMaterials, getPlatformMaterial, getPaletteMetadata} from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';
import {projectPaletteLibrary, verifiedPaletteIndex, paletteInventoryPayload} from './palette-library-index.mjs';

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

test('non-inventory color tabs do not load or serialize the full palette index',()=>{
  let calls=0;
  const rows=[{id:'palette:a',kind:'palette',label:'A',tags:['group:blue'],contexts:['any'],tone:'mid',saturation:'balanced',seeds:{brand:'#123456'},source:{origin:'registered',license:'internal'},extra:'not used'}];
  const load=()=>{calls++;return rows;};
  for(const [tab,selected] of [['tokens',true],['custom',true],['sets',false]]){
    assert.deepEqual(paletteInventoryPayload(tab,selected,210,load),{palettes:[],paletteCount:210});
  }
  assert.equal(calls,0);
  for(const [tab,selected] of [['library',false],['sets',true]]){
    const result=paletteInventoryPayload(tab,selected,210,load);
    assert.equal(result.paletteCount,210);
    assert.deepEqual(result.palettes,[{id:'palette:a',kind:'palette',label:'A',tags:['group:blue'],contexts:['any'],tone:'mid',saturation:'balanced',seeds:{brand:'#123456'}}]);
    assert.ok(JSON.stringify(result.palettes).length<JSON.stringify(rows).length);
  }
  assert.equal(calls,2);
});
