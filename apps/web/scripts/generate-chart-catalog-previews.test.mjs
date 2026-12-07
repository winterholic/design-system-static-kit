import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {writeChartCatalogPreviews,rewriteChartRows} from './generate-chart-catalog-previews.mjs';
test('only chart rows with exact original URLs are rewritten',()=>{
  const a={kind:'chart-preset',previewUrl:'/original',id:'chart'};
  const b={kind:'component',previewUrl:'/original'};
  const c={kind:'chart-preset',previewUrl:'/other'};
  const rows=rewriteChartRows([a,b,c],new Map([['/original','/derived']]));
  assert.deepEqual(rows[0],{...a,previewUrl:'/derived'});
  assert.equal(rows[1],b);assert.equal(rows[2],c);
});
test('web derivative is content-addressed and source bytes remain intact',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'chart-catalog-'));
  try{
    await mkdir(join(dir,'previews'));await mkdir(join(dir,'catalog-chunks'));
    const key='a'.repeat(32),original='/previews/'+key+'.svg';
    const svg='<svg><foreignObject x="0"><style><![CDATA[.absent{color:red}.kit-chart{color:blue}]]></style><figure class="kit-chart"/></foreignObject></svg>';
    const row={id:'chart-preset:test',kind:'chart-preset',previewUrl:original};
    await writeFile(join(dir,original.slice(1)),svg);
    await writeFile(join(dir,'previews/previews-data.json'),JSON.stringify({items:{[key]:{kind:'chart-preset',id:row.id,path:original,width:100,height:100}}}));
    await writeFile(join(dir,'catalog-chunks/charts-1.json'),JSON.stringify({materials:[row],page:1}));
    await writeFile(join(dir,'search-index.json'),JSON.stringify([row]));
    const manifest=await writeChartCatalogPreviews(dir),item=manifest.items[0];
    const derived=await readFile(join(dir,item.candidate.slice(1)),'utf8');
    assert.equal(item.candidate,'/chart-catalog-previews/'+createHash('sha256').update(derived).digest('hex')+'.svg');
    assert.equal(await readFile(join(dir,original.slice(1)),'utf8'),svg);
    assert.ok(derived.length<svg.length);
    assert.equal(JSON.parse(await readFile(join(dir,'catalog-chunks/charts-1.json'),'utf8')).materials[0].previewUrl,item.candidate);
    assert.equal(JSON.parse(await readFile(join(dir,'search-index.json'),'utf8'))[0].previewUrl,item.candidate);
    assert.deepEqual(await writeChartCatalogPreviews(dir),manifest);
  }finally{await rm(dir,{recursive:true,force:true});}
});
