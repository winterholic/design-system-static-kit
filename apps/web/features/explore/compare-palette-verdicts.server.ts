import 'server-only';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {CATALOG_VERSION,ENGINE_VERSION,EXPLORE_COMPARE_PREVIEW_SIZE,previewKeyOf} from '@/lib/api/preview-keys.mjs';
import {verifiedCompareVerdicts} from './compare-palette-verdicts.mjs';
import type {AssembleRequest} from '../platform/types';

type Verdict={ok:true}|{ok:false;reason:string};
let cached:Map<string,Verdict>|null|undefined;
function load(){
  if(cached!==undefined)return cached;
  for(const root of [process.cwd(),join(process.cwd(),'apps/web')]){
    try{
      const index=JSON.parse(readFileSync(join(root,'public/explore-palette-verdicts.json'),'utf8'));
      const verified=verifiedCompareVerdicts(index,{engineVersion:ENGINE_VERSION,catalogVersion:CATALOG_VERSION});
      if(verified)return cached=verified as Map<string,Verdict>;
    }catch{/* deployment without prebuilt evidence: live Core fallback */}
  }
  return cached=null;
}
export function prebuiltComparePaletteProbe(request:AssembleRequest):Verdict|null{
  const index=load();
  return index?.get(previewKeyOf({kind:'assemble',request,width:EXPLORE_COMPARE_PREVIEW_SIZE.width}))??null;
}
