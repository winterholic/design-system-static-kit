#!/usr/bin/env node
// Experimental arms only: no product CSS, cache, generated SVG or request changes.
import {chromium,expect} from '@playwright/test';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {performance} from 'node:perf_hooks';
const {values}=parseArgs({options:{url:{type:'string'},out:{type:'string'},commit:{type:'string'}}});
if(!values.url||!values.out||!values.commit)throw Error('Use --url --out --commit');
const selector='ul[aria-labelledby="explore-all"] > li [data-preview="static"]';
const arms=['native','zoom'];
const zoomCss=selector+' img { zoom:tan(atan2(100cqw, var(--w))); transform:none!important; }';
const observations=[];
const browser=await chromium.launch();
let reference;
try {
  for(let run=0;run<3;run++)for(let index=0;index<arms.length;index++){
    const arm=arms[(index+run)%arms.length];
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
    const page=await context.newPage();
    const cdp=await context.newCDPSession(page);
    try {
      await cdp.send('Performance.enable');
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      const requests=[];
      const pending=new Set();
      let lastActivity=performance.now();
      page.on('request',r=>{
        pending.add(r);lastActivity=performance.now();
        if(new URL(r.url()).pathname.endsWith('.svg'))requests.push(r.url());
      });
      const finish=r=>{pending.delete(r);lastActivity=performance.now();};
      page.on('requestfinished',finish);page.on('requestfailed',finish);
      const settle=async()=>{
        const deadline=performance.now()+15000;
        while(performance.now()<deadline){
          if(!pending.size&&performance.now()-lastActivity>=500)return;
          await new Promise(resolve=>setTimeout(resolve,50));
        }
        throw Error('Network did not settle: '+pending.size+' pending');
      };
      const start=performance.now();
      await page.goto(values.url+'/explore',{waitUntil:'domcontentloaded'});
      const cards=page.locator(selector);
      await expect(cards.first()).toBeVisible();
      await expect(cards.first().locator('img')).toHaveJSProperty('complete',true);
      const count=await cards.count();
      if(count!==24)throw Error('Expected 24 static gallery cards, got '+count);
      if(arm==='zoom'){
        if(!await page.evaluate(()=>CSS.supports('zoom','tan(atan2(100cqw,1280px))')))throw Error('CSS zoom expression unsupported');
        await page.addStyleTag({content:zoomCss});
        const zoom=await cards.first().locator('img').evaluate(img=>Number(getComputedStyle(img).zoom));
        if(!(zoom>0&&zoom<1))throw Error('Invalid computed zoom '+zoom);
      }
      // Let entry work settle without forcing off-screen image decode in lazy arms.
      await settle();
      const entryMs=Math.round(performance.now()-start);
      const geometry=await page.evaluate(selector=>({
        range:document.scrollingElement.scrollHeight-innerHeight,
        images:[...document.querySelectorAll(selector+' img')].map(i=>({src:i.getAttribute('src'),w:i.getAttribute('width'),h:i.getAttribute('height')})),
        boxes:[...document.querySelectorAll(selector)].map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height,r.top+scrollY];})
      }),selector);
      const fingerprint=JSON.stringify(geometry);
      if(reference===undefined)reference=fingerprint;
      if(fingerprint!==reference)throw Error('Gallery geometry or image identities changed between arms');
      const loadedBefore=await page.locator(selector+' img').evaluateAll(images=>images.filter(i=>i.complete&&i.naturalWidth>0).length);
      const entryShot=createHash('sha256').update(await page.screenshot({animations:'disabled'})).digest('hex');
      const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
      await settle();
      const entryRequests=requests.length;
      // No extra eager work, no staged warming. Equal post-entry quiet time.
      await new Promise(resolve=>setTimeout(resolve,1000));
      const loadedAtScroll=await page.locator(selector+' img').evaluateAll(images=>images.filter(i=>i.complete&&i.naturalWidth>0).length);
      const before=await metrics();
      const scroll=await page.evaluate(async range=>{
        const root=document.scrollingElement;
        const legs=[];
        for(let cycle=0;cycle<3;cycle++)for(const direction of ['down','up']){
          const from=direction==='down'?0:range,to=direction==='down'?range:0;
          const frames=[];
          let distance=0,previous=root.scrollTop;
          await new Promise(resolve=>{
            let first,last;
            function tick(now){
              if(first===undefined)first=now;
              if(last!==undefined)frames.push(now-last);
              last=now;
              const progress=Math.min(1,(now-first)/1500);
              root.scrollTo({top:from+(to-from)*progress,behavior:'instant'});
              distance+=Math.abs(root.scrollTop-previous);previous=root.scrollTop;
              if(progress<1)requestAnimationFrame(tick);else resolve();
            }
            requestAnimationFrame(tick);
          });
          const sorted=[...frames].sort((a,b)=>a-b);
          if(!frames.length||Math.abs(distance-range)>2)throw Error('Invalid scroll distance');
          legs.push({cycle,direction,distance,samples:frames.length,slow:frames.filter(x=>x>33.34).length,p95:sorted[Math.ceil(sorted.length*.95)-1],max:Math.max(...frames)});
        }
        return legs;
      },geometry.range);
      await settle();
      const after=await metrics();
      const scrollRequests=requests.length-entryRequests;
      // Verify all specimens can actually decode, without including this work in scroll timing.
      await page.locator(selector+' img').evaluateAll(async images=>{
        for(const image of images)image.loading='eager';
        await Promise.all(images.map(i=>i.decode()));
        if(images.some(i=>!i.naturalWidth))throw Error('Broken preview');
      });
      const exitShot=createHash('sha256').update(await page.screenshot({animations:'disabled'})).digest('hex');
      const row={run:run+1,arm,entryMs,entryRequests,loadedBefore,loadedAtScroll,scrollRequests,range:geometry.range,scroll,taskMs:Math.round((after.TaskDuration-before.TaskDuration)*1000),entryShot,exitShot};
      observations.push(row);console.log(JSON.stringify(row));
    }catch(error){observations.push({run:run+1,arm,error:String(error.message??error)});}
    finally{await context.close();}
  }
}finally{await browser.close();}
await mkdir(values.out,{recursive:true});
await writeFile(values.out+'/gallery-scale-scroll.json',JSON.stringify({commit:values.commit,observations},null,2)+'\n');
if(observations.length!==arms.length*3||observations.some(row=>row.error))process.exitCode=1;
