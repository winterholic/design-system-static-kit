import {test,expect} from '@playwright/test';
import {createHash} from 'node:crypto';

const digest=buffer=>createHash('sha256').update(buffer).digest('hex');
const routePath='/components?category=charts';
const panel=p=>p.getByTestId('components-list');
const images=p=>panel(p).locator('[data-preview="static"] img');
const selector='[data-presentation="chart"] [data-preview="static"]';
const contextOptions={viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true};
async function ready(p){
  await p.goto(routePath);
  await expect(panel(p)).toHaveAttribute('data-loaded-page','1');
  await expect(panel(p)).toHaveAttribute('aria-busy','false');
  await expect(images(p)).toHaveCount(24);
  await p.evaluate(()=>document.fonts.ready);
}
async function scroll(p){
  return p.evaluate(async()=>{
    const root=document.scrollingElement;
    const range=root.scrollHeight-root.clientHeight;
    const intervals=[];
    const leg=(from,to)=>new Promise(resolve=>{
      const frames=[];let first,last;
      const step=now=>{
        first??=now;
        if(last!==undefined)frames.push(now-last);
        last=now;
        const progress=Math.min(1,(now-first)/1500);
        root.scrollTop=from+(to-from)*progress;
        if(progress<1)requestAnimationFrame(step);else resolve(frames);
      };
      requestAnimationFrame(step);
    });
    const summarize=frames=>({samples:frames.length,p95Ms:frames.toSorted((a,b)=>a-b)[Math.ceil(frames.length*.95)-1],slowFrames:frames.filter(x=>x>33.34).length,maxMs:Math.max(...frames)});
    root.scrollTop=0;
    for(let cycle=1;cycle<=3;cycle++){
      const down=summarize(await leg(0,range)),bottom=root.scrollTop;
      const up=summarize(await leg(range,0));
      intervals.push({cycle,down,up,bottom,top:root.scrollTop});
    }
    return {range,endRange:root.scrollHeight-root.clientHeight,intervals};
  });
}
test('WebKit chart SVG versus containment and fixed-geometry raster experiment',async({browser,baseURL},info)=>{
  test.setTimeout(300000);
  if(!baseURL)throw Error('Missing base URL');
  const setup=await browser.newContext({...contextOptions,baseURL});
  const raster=new Map();
  let dimensions=[];
  try{
    const p=await setup.newPage();
    await ready(p);
    dimensions=await images(p).evaluateAll(els=>els.map(el=>({path:new URL(el.src).pathname,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})));
    expect(dimensions.every(x=>x.width>0&&x.height>0&&x.path.startsWith('/chart-catalog-previews/'))).toBe(true);
    // Capture as an external image at the ACTUAL catalog box, at 3x pixel density.
    // No browser dependency is introduced into deployment builds.
    const capture=await setup.newPage();
    await capture.goto('/chart-catalog-previews/manifest.json');
    await capture.setContent('<style>html,body{margin:0;background:transparent}img{display:block;object-fit:contain}</style><img alt="preview">');
    for(const d of dimensions){
      if(raster.has(d.path))throw Error('Duplicate preview path in comparison');
      const img=capture.locator('img');
      await img.evaluate(async(el,d)=>{
        el.style.width=d.width+'px';el.style.height=d.height+'px';el.src=d.path;
        await el.decode();await document.fonts.ready;
      },d);
      const png=await img.screenshot({omitBackground:true,animations:'disabled',scale:'device'});
      raster.set(d.path,png);
    }
    await capture.close();
  }finally{await setup.close();}
  const samples=[],parity=[];
  // Every arm routes the same SVG URLs; route interception disables HTTP
  // caching equally. Raster candidates are supplied in-memory, not deployed.
  const arms=['svg','no-containment','raster'];
  try{
    for(let run=1;run<=2;run++)for(const arm of run===1?arms:[...arms].reverse()){
      const ctx=await browser.newContext({...contextOptions,baseURL});
      try{
        const p=await ctx.newPage(),errors=[];
        p.on('pageerror',error=>errors.push(String(error)));
        await p.route('**/chart-catalog-previews/*.svg',async route=>{
          const path=new URL(route.request().url()).pathname;
          if(arm==='raster'&&raster.has(path))await route.fulfill({status:200,contentType:'image/png',body:raster.get(path)});
          else await route.fulfill({response:await route.fetch()});
        });
        await ready(p);
        // Force the historical SVG/raster arm back to auto; the production
        // mobile SVG now uses visible. Keep the causal comparison intact.
        if(arm!=='no-containment')await p.addStyleTag({content:selector+'{content-visibility:auto!important}'});
        const computed=await p.locator(selector).first().evaluate(el=>getComputedStyle(el).contentVisibility);
        expect(computed).toBe(arm==='no-containment'?'visible':'auto');
        // Keep screenshot capture out of timed loops. Record both first pass
        // and subsequent re-entry; viewport and scroll distance are identical.
        const result=await scroll(p);
        for(const interval of result.intervals){
          expect(Math.abs(interval.bottom-result.range)).toBeLessThanOrEqual(2);
          expect(interval.top).toBeLessThanOrEqual(2);
        }
        expect(Math.abs(result.endRange-result.range)).toBeLessThanOrEqual(2);
        expect(errors).toEqual([]);
        const payload=await p.evaluate(()=>performance.getEntriesByType('resource').filter(x=>new URL(x.name).pathname.startsWith('/chart-catalog-previews/')&&new URL(x.name).pathname.endsWith('.svg')).map(x=>({path:new URL(x.name).pathname,decoded:x.decodedBodySize,transfer:x.transferSize})));
        const sample={run,arm,...result,payload,knownDecodedBytes:payload.filter(x=>x.decoded>0).reduce((sum,x)=>sum+x.decoded,0),knownResources:payload.filter(x=>x.decoded>0).length};
        samples.push(sample);console.log(JSON.stringify({chartWebkitExperiment:sample}));
        // On the first run compare every displayed image after the timing
        // loop. Strict pixel hashes are diagnostic; mismatch blocks adoption
        // of a raster candidate, not this evidence-gathering experiment.
        if(run===1&&arm!=='no-containment'){
          for(let i=0;i<dimensions.length;i++){
            const img=images(p).nth(i);
            await img.scrollIntoViewIfNeeded();
            await expect.poll(()=>img.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
            const screenshot=await img.screenshot({animations:'disabled',scale:'device'});
            if(arm==='svg')parity.push({path:dimensions[i].path,baseline:digest(screenshot)});
            else{
              parity[i].raster=digest(screenshot);
              parity[i].equal=parity[i].baseline===parity[i].raster;
              if(!parity[i].equal&&i<3)await info.attach('raster-difference-'+i+'.png',{body:screenshot,contentType:'image/png'});
            }
          }
        }
      }finally{await ctx.close();}
    }
  }finally{
    const report={dimensions,rasterBytes:[...raster.values()].reduce((sum,b)=>sum+b.length,0),samples,parity,identical:parity.filter(x=>x.equal===true).length};
    await info.attach('chart-webkit-experiment.json',{body:JSON.stringify(report,null,2),contentType:'application/json'});
    console.log(JSON.stringify({chartWebkitParity:{total:parity.length,identical:report.identical,rasterBytes:report.rasterBytes}}));
  }
});
