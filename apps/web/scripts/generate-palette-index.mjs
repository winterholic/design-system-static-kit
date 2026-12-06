import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {listPlatformMaterials, getPlatformMaterial, getPaletteMetadata} from '@winterholic/design-system-static-kit/service';
import {ENGINE_VERSION, CATALOG_VERSION} from '../lib/api/preview-keys.mjs';
import {listAllMaterials} from '../features/platform/material-library.mjs';
import {projectPaletteLibrary} from '../features/platform/palette-library-index.mjs';

export async function writePaletteIndex(out) {
  const rows = listAllMaterials(listPlatformMaterials, 'palette');
  const sets = listAllMaterials(listPlatformMaterials, 'subtoken-set');
  const {complete, palettes} = projectPaletteLibrary(rows, sets, id => {
    const result = getPlatformMaterial({id});
    return result.ok ? result.value : undefined;
  }, id => getPaletteMetadata({id}));
  if (!complete) throw new Error('Cannot generate complete palette library from Core');
  const index = {schemaVersion:'palette-library/1', engineVersion:ENGINE_VERSION, catalogVersion:CATALOG_VERSION, setIds:sets.map(row => row.id), palettes};
  await writeFile(join(out, 'palette-library-index.json'), JSON.stringify(index) + '\n');
  console.log(`Generated palette library: ${palettes.length} palettes`);
}
