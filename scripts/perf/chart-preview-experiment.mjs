import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [base,out='perf-evidence/chart-experiment']=process.argv.slice(2);
if(!base)throw Error('Pass production server URL');
await mkdir(out,{recursive:true});
const response=await fetch(base+'/chart-catalog-previews/manifest.json');
if(!response.ok)throw Error('Candidate manifest unavailable');
const manifest=await response.json();
const paths=new Map(manifest.items.flatMap(item=>[[item.original,item],[item.candidate,item]]));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const browser=await chromium.launch({headless:true});
const parity=[],samples=[];
try{
  // Test as an external img, not as a standalone SVG document.
  const page=await browser.newPage({viewport:{width:900,height:600},deviceScaleFactor:1});
  await page.goto(base+'/chart-catalog-previews/manifest.json');
  await page.setContent('<style>body{margin:0;background:#fff}img{display:block;object-fit:contain}</style><img alt="preview">');
  for(const item of manifest.items)for(const geometry of [{width:item.width,height:item.height},{width:280,height:180}]){
    const img=page.locator('img');
    const capture=async path=>{
      await img.evaluate(async(el,{src,geometry})=>{
        Object.assign(el.style,{width:geometry.width+'px',height:geometry.height+'px'});
        el.src=src;
        await el.decode();
        await document.fonts.ready;
      },{src:base+path,geometry});
      return img.screenshot({animations:'disabled'});
    };
    const before=await capture(item.original),after=await capture(item.candidate);
    const equal=digest(before)===digest(after);
    parity.push({id:item.id,key:item.key,...geometry,equal});
    if(!equal){
      const prefix=join(out,item.key+'-'+geometry.width);
      await writeFile(prefix+'-original.png',before);
      await writeFile(prefix+'-candidate.png',after);
    }
  }
  await page.close();
  await writeFile(join(out,'parity.json'),JSON.stringify({manifest,parity},null,2)+'\n');
  if(parity.some(row=>!row.equal))throw Error('Candidate pixel parity failed; do not enable in production');

  // Same production build, same static chunk and layout, only preview URLs vary.
  // Routing disables the HTTP cache in BOTH arms; this is a controlled comparison,
  // not an absolute production-cache or real-device measurement.
  for(let run=1;run<=3;run++)for(const arm of run%2?['original','candidate']:['candidate','original']){
    const context=await browser.newContext({viewport:{width:390,height:844}});
    try{
      const p=await context.newPage();
      await p.route('**/catalog-chunks/charts-1.json',async route=>{
        const upstream=await route.fetch();
        const chunk=await upstream.json();
        for(const material of chunk.materials){
          if(material.kind!=='chart-preset')continue;
          const item=paths.get(material.previewUrl);
          if(!item)throw Error('Missing chart derivative '+material.id);
          material.previewUrl=arm==='candidate'?item.candidate:item.original;
        }
        await route.fulfill({response:upstream,json:chunk});
      });
      const session=await context.newCDPSession(p);
      await session.send('Performance.enable');
      await session.send('Emulation.setCPUThrottlingRate',{rate:4});
      await p.goto(base+'/components?category=charts');
      const panel=p.getByTestId('components-list');
      await expect(panel).toHaveAttribute('data-loaded-page','1');
      await expect(panel).toHaveAttribute('aria-busy','false');
      const images=await panel.locator('img').evaluateAll(els=>els.map(el=>new URL(el.src).pathname));
      if(!images.length||images.some(path=>!path.startsWith(arm==='candidate'?'/chart-catalog-previews/':'/previews/')))throw Error('Incorrect experiment image arm '+arm);
      await p.waitForLoadState('networkidle');
      const metrics=async()=>Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
      const intervals=[];
      for(let cycle=1;cycle<=3;cycle++){
        const before=await metrics();
        const scroll=await p.evaluate(async()=>{
          const root=document.scrollingElement;
          const max=root.scrollHeight-root.clientHeight;
          if(max<100)throw Error('Page is not scrollable');
          const move=(from,to)=>new Promise(resolve=>{
            const frames=[];let first,last;
            const tick=now=>{
              first??=now;
              if(last!==undefined)frames.push(now-last);
              last=now;
              const progress=Math.min(1,(now-first)/1500);
              root.scrollTo({top:from+(to-from)*progress,behavior:'instant'});
              if(progress<1)requestAnimationFrame(tick);else resolve(frames);
            };
            requestAnimationFrame(tick);
          });
          const down=await move(0,max),up=await move(max,0);
          const p95=frames=>frames.toSorted((a,b)=>a-b)[Math.ceil(frames.length*.95)-1];
          return {rangePx:max,downP95Ms:p95(down),upP95Ms:p95(up),downSlow:down.filter(x=>x>33.34).length,upSlow:up.filter(x=>x>33.34).length};
        });
        await p.waitForLoadState('networkidle');
        const after=await metrics();
        const renderer=Object.fromEntries(['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration'].map(key=>[key+'Ms',Math.round((after[key]-before[key])*1000*100)/100]));
        intervals.push({cycle,...scroll,...renderer});
      }
      const resource=await p.evaluate(()=>performance.getEntriesByType('resource').filter(x=>new URL(x.name).pathname.endsWith('.svg')).map(x=>({name:new URL(x.name).pathname,decoded:x.decodedBodySize,transfer:x.transferSize})));
      await session.send('HeapProfiler.collectGarbage');
      const heap=await session.send('Runtime.getHeapUsage');
      const sample={run,arm,imageCount:images.length,intervals,svgDecodedBytes:resource.reduce((n,x)=>n+x.decoded,0),heapBytes:heap.usedSize};
      samples.push(sample);console.log(JSON.stringify(sample));
    }finally{await context.close();}
  }
}finally{
  await browser.close();
  await writeFile(join(out,'measurements.json'),JSON.stringify({samples},null,2)+'\n');
}
