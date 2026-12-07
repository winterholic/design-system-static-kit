import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {slimChartPreview} from './chart-preview-css.mjs';

const publicDir=resolve(process.argv[2]??'apps/web/public');
const directory=join(publicDir,'chart-preview-candidates');
const index=JSON.parse(await readFile(join(publicDir,'previews/previews-data.json'),'utf8'));
const rows=Object.entries(index.items).filter(([,entry])=>entry.kind==='chart-preset');
if(!rows.length)throw Error('No chart previews found');
await mkdir(directory,{recursive:true});
const items=[];
for(const [key,entry] of rows){
  if(!/^[a-f0-9]{32}$/.test(key)||entry.path!=='/previews/'+key+'.svg')throw Error('Invalid preview entry '+key);
  const original=await readFile(join(publicDir,entry.path.slice(1)),'utf8');
  const result=slimChartPreview(original);
  const candidate='/chart-preview-candidates/'+key+'.svg';
  await writeFile(join(publicDir,candidate.slice(1)),result.svg);
  items.push({key,id:entry.id,original:entry.path,candidate,width:entry.width,height:entry.height,beforeBytes:Buffer.byteLength(original),afterBytes:Buffer.byteLength(result.svg),removed:result.removed});
}
if(!items.some(item=>item.removed>0))throw Error('No chart CSS reductions');
const manifest={items,beforeBytes:items.reduce((n,x)=>n+x.beforeBytes,0),afterBytes:items.reduce((n,x)=>n+x.afterBytes,0)};
await writeFile(join(directory,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({count:items.length,beforeBytes:manifest.beforeBytes,afterBytes:manifest.afterBytes}));
