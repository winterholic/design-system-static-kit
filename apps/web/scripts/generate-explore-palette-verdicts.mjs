import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {register} from 'node:module';
import {assembleDesign,listPlatformMaterials} from '@winterholic/design-system-static-kit/service';
import {CATALOG_VERSION,ENGINE_VERSION,EXPLORE_COMPARE_PREVIEW_SIZE,previewKeyOf} from '../lib/api/preview-keys.mjs';
import {listAllMaterials} from '../features/platform/material-library.mjs';
import {DEFAULT_COMPARE_PURPOSE,EXPLORE_PALETTE_SCHEMA,compactCompareVerdict} from '../features/explore/compare-palette-verdicts.mjs';

export async function writeExplorePaletteVerdicts(out) {
  register('../features/studio/node-ts-loader.mjs',import.meta.url);
  const {readState,requestOf,withMaterialChoice}=await import('../features/platform/assemble-state.ts');
  const state=readState(new URLSearchParams({purpose:DEFAULT_COMPARE_PURPOSE}));
  const palettes=listAllMaterials(listPlatformMaterials,'palette');
  if(!palettes.length)throw Error('Cannot generate Explore palette evidence: empty registry');
  const verdicts={};
  for(const palette of palettes){
    const request=requestOf(withMaterialChoice(state,'palette',palette.id));
    if(!request)throw Error('Missing default Explore request: '+palette.id);
    const key=previewKeyOf({kind:'assemble',request,width:EXPLORE_COMPARE_PREVIEW_SIZE.width});
    const result=compactCompareVerdict(assembleDesign(request,{include:[]}));
    if(!result)throw Error('Non-reusable default Explore verdict: '+palette.id);
    verdicts[key]=result;
  }
  if(Object.keys(verdicts).length!==palettes.length)throw Error('Duplicate Explore palette evidence keys');
  await writeFile(join(out,'explore-palette-verdicts.json'),JSON.stringify({schemaVersion:EXPLORE_PALETTE_SCHEMA,engineVersion:ENGINE_VERSION,catalogVersion:CATALOG_VERSION,verdicts})+'\n');
  console.log('Generated Explore palette compatibility evidence: '+palettes.length+' exact requests');
}
