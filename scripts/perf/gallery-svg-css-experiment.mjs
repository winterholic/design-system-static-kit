import {chromium,webkit,expect} from '@playwright/test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {slimGalleryPreview} from '../../apps/web/scripts/gallery-preview-css.mjs';
const [base,out='perf-evidence/gallery-css']=process.argv.slice(2);
if(!base)throw Error('Pass production server URL');
await mkdir(out,{recursive:true});
const manifest=JSON.parse(await readFile('apps/web/public/previews/previews-data.json','utf8'));
// The manifest uses the exhibition identity "explore"; "design" is the
// preview-key target discriminator, not the emitted manifest kind.
const entries=Object.values(manifest.items).filter(row=>row.kind==='explore'||row.ids?.some(id=>id.startsWith('explore:')));
if(!entries.length)throw Error('No design previews');
for(const entry of entries)if(!Number.isFinite(entry.width)||!Number.isFinite(entry.height)||entry.width<=0||entry.height<=0)throw Error('Invalid preview geometry '+entry.path);
const assets=new Map();
for(const entry of [...entries,{path:'/explore/team-chat/responsive/preview.svg',id:'team-chat/responsive',width:1280,height:800}]){
  if(assets.has(entry.path))continue;
  const response=await fetch(base+entry.path);
  if(!response.ok)throw Error('Missing original '+entry.path);
  const original=await response.text(),{svg:candidate,removed}=slimGalleryPreview(original);
  assets.set(entry.path,{...entry,original,candidate,removed});
}
const hash=value=>createHash('sha256').update(value).digest('hex');
const size=[...assets.values()].map(({id,path,original,candidate,removed})=>({id,path,before:Buffer.byteLength(original),after:Buffer.byteLength(candidate),removed}));
await writeFile(out+'/size.json',JSON.stringify(size,null,2)+'\n');
console.log(JSON.stringify({kind:'size',count:size.length,before:size.reduce((n,x)=>n+x.before,0),after:size.reduce((n,x)=>n+x.after,0),removed:size.reduce((n,x)=>n+x.removed,0)}));
const parity=[];
for(const [engine,type] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await type.launch();
  try{
    const page=await browser.newPage({viewport:{width:1400,height:900},deviceScaleFactor:1});
    await page.route('**/__gallery_css_test/*.svg',async route=>{
      const path=new URL(route.request().url()).pathname;
      const [,index,arm]=/\/(\d+)-(original|candidate)\.svg$/.exec(path)??[];
      const item=[...assets.values()][Number(index)];
      if(!item||!arm)return route.abort();
      await route.fulfill({contentType:'image/svg+xml',body:item[arm]});
    });
    // Match the production Thumb's fixed SVG viewport followed by CSS scaling;
    // compare both original image viewport and typical mobile card size.
    await page.goto(base+'/explore',{waitUntil:'domcontentloaded'});
    await page.setContent('<style>body{margin:0;background:#fff}#box{position:relative;overflow:hidden}img{position:absolute;display:block;max-width:none;transform-origin:0 0;inset:0 auto auto 0}</style><div id="box"><img alt="preview"></div>');
    let index=0;
    for(const item of assets.values()){
      for(const width of [350,item.width]){
        const capture=async arm=>{
          await page.locator('#box').evaluate(async(box,{src,width,w,h})=>{
            const img=box.querySelector('img');
            box.style.width=width+'px';box.style.height=width*h/w+'px';
            img.style.width=w+'px';img.style.height=h+'px';img.style.transform='scale('+width/w+')';
            img.src=src;await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error('Undecodable specimen '+src);await document.fonts.ready;
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          },{src:base+'/__gallery_css_test/'+index+'-'+arm+'.svg',width,w:item.width,h:item.height});
          return page.locator('#box').screenshot({animations:'disabled'});
        };
        const a=await capture('original'),b=await capture('candidate'),equal=hash(a)===hash(b);
        parity.push({engine,id:item.id,path:item.path,width,equal});
        if(!equal){await writeFile(out+'/'+engine+'-'+index+'-'+width+'-original.png',a);await writeFile(out+'/'+engine+'-'+index+'-'+width+'-candidate.png',b);}
      }
      index++;
    }
  }finally{await browser.close();}
}
await writeFile(out+'/parity.json',JSON.stringify(parity,null,2)+'\n');
console.log(JSON.stringify({kind:'parity',count:parity.length,mismatches:parity.filter(x=>!x.equal).length}));
if(parity.some(x=>!x.equal))throw Error('Pixel parity failed; no product promotion');

const browser=await chromium.launch();
const observations=[];
try{
  for(let run=1;run<=3;run++)for(const arm of run%2?['original','candidate']:['candidate','original']){
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
    try{
      const page=await context.newPage(),cdp=await context.newCDPSession(page);
      await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      // Both arms intercept and fulfill identical URLs from local memory: no
      // real network/HTTP cache improvement can be inferred from this test.
      await page.route('**/*.svg',async route=>{
        const item=assets.get(new URL(route.request().url()).pathname);
        return item?route.fulfill({contentType:'image/svg+xml',body:item[arm]}):route.continue();
      });
      const pending=new Set(),requests=[];let activity=performance.now();
      page.on('request',r=>{pending.add(r);activity=performance.now();if(assets.has(new URL(r.url()).pathname))requests.push(r.url());});
      const finish=r=>{pending.delete(r);activity=performance.now();};page.on('requestfinished',finish);page.on('requestfailed',finish);
      const settle=async()=>{const deadline=performance.now()+15000;while(performance.now()<deadline){if(!pending.size&&performance.now()-activity>=500)return;await new Promise(resolve=>setTimeout(resolve,50));}throw Error('Unsettled network');};
      const started=performance.now();await page.goto(base+'/explore',{waitUntil:'domcontentloaded'});
      const images=page.locator('ul[aria-labelledby="explore-all"] [data-preview="static"] img');
      await expect(images).toHaveCount(24);await images.first().evaluate(el=>el.decode());
      await settle();const entryMs=Math.round(performance.now()-started),entryRequests=requests.length;
      const urls=await images.evaluateAll(els=>els.map(el=>new URL(el.src).pathname));
      if(urls.some(path=>!assets.has(path)))throw Error('Uncontrolled gallery image');
      const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
      const before=await metrics();
      const scroll=await page.evaluate(async()=>{
        const root=document.scrollingElement,range=root.scrollHeight-root.clientHeight;
        const legs=[];
        for(let i=0;i<3;i++)for(const direction of ['down','up']){
          const from=direction==='down'?0:range,to=direction==='down'?range:0,frames=[];
          let distance=0,previous=root.scrollTop;
          await new Promise(resolve=>{let first,last;function tick(now){first??=now;if(last!==undefined)frames.push(now-last);last=now;const progress=Math.min(1,(now-first)/1500);root.scrollTo({top:from+(to-from)*progress,behavior:'instant'});distance+=Math.abs(root.scrollTop-previous);previous=root.scrollTop;if(progress<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
          if(!frames.length||Math.abs(distance-range)>2)throw Error('Invalid scroll distance');
          const sorted=frames.toSorted((a,b)=>a-b);
          legs.push({cycle:i,direction,p95:sorted[Math.ceil(sorted.length*.95)-1],slow:frames.filter(x=>x>33.34).length,max:Math.max(...frames),distance});
        }
        return {range,legs};
      });
      await settle();const after=await metrics(),scrollRequests=requests.length-entryRequests;
      await images.evaluateAll(async els=>{for(const el of els)el.loading='eager';await Promise.all(els.map(el=>el.decode()));if(els.some(el=>!el.naturalWidth))throw Error('Broken gallery preview');});
      const row={run,arm,entryMs,entryRequests,scrollRequests,urls,scroll,taskMs:Math.round((after.TaskDuration-before.TaskDuration)*1000)};
      observations.push(row);console.log(JSON.stringify(row));
    }finally{await context.close();}
  }
}finally{await browser.close();}
await writeFile(out+'/scroll.json',JSON.stringify(observations,null,2)+'\n');
if(observations.length!==6||observations.some(x=>x.scroll.range!==observations[0].scroll.range||JSON.stringify(x.urls)!==JSON.stringify(observations[0].urls)))throw Error('Incomparable gallery geometry or sources');
