import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {slimChartPreview} from './chart-preview-css.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
export function rewriteChartRows(rows, urls) {
  return rows.map(row => row.kind === 'chart-preset' && urls.has(row.previewUrl)
    ? {...row, previewUrl: urls.get(row.previewUrl)}
    : row);
}

/** Derivatives are web exhibition assets only. Never overwrite Core previews or site/. */
export async function writeChartCatalogPreviews(publicDir) {
  const index = JSON.parse(await readFile(join(publicDir,'previews/previews-data.json'),'utf8'));
  const rows = Object.entries(index.items).filter(([,entry]) => entry.kind === 'chart-preset');
  if (!rows.length) throw Error('No chart previews found');
  await mkdir(join(publicDir,'chart-catalog-previews'),{recursive:true});
  const items = [], urls = new Map();
  for (const [key,entry] of rows) {
    if (!/^[a-f0-9]{32}$/.test(key) || entry.path !== '/previews/'+key+'.svg') throw Error('Invalid chart preview entry '+key);
    const original = await readFile(join(publicDir,entry.path.slice(1)),'utf8');
    const result = slimChartPreview(original);
    const candidate = '/chart-catalog-previews/'+digest(result.svg)+'.svg';
    await writeFile(join(publicDir,candidate.slice(1)),result.svg);
    urls.set(entry.path,candidate);
    items.push({key,id:entry.id,original:entry.path,candidate,width:entry.width,height:entry.height,beforeBytes:Buffer.byteLength(original),afterBytes:Buffer.byteLength(result.svg),removed:result.removed});
  }
  const chunks=join(publicDir,'catalog-chunks');
  for (const file of (await readdir(chunks)).filter(name=>name.endsWith('.json'))) {
    const path=join(chunks,file), chunk=JSON.parse(await readFile(path,'utf8'));
    if (!Array.isArray(chunk.materials)) continue;
    const materials=rewriteChartRows(chunk.materials,urls);
    if(materials.some((row,i)=>row!==chunk.materials[i])) await writeFile(path,JSON.stringify({...chunk,materials},null,2)+'\n');
  }
  const searchPath=join(publicDir,'search-index.json');
  const search=JSON.parse(await readFile(searchPath,'utf8'));
  await writeFile(searchPath,JSON.stringify(rewriteChartRows(search,urls),null,2)+'\n');
  const manifest={items,beforeBytes:items.reduce((n,x)=>n+x.beforeBytes,0),afterBytes:items.reduce((n,x)=>n+x.afterBytes,0)};
  await writeFile(join(publicDir,'chart-catalog-previews/manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  return manifest;
}
