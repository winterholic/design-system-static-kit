import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {parseArgs} from 'node:util';
import {performance} from 'node:perf_hooks';
const {values}=parseArgs({options:{url:{type:'string'},out:{type:'string'},commit:{type:'string'}}});
if(!values.url||!values.out||!values.commit)throw Error('Use --url --out --commit');
await mkdir(values.out,{recursive:true});
const selector='ul[aria-labelledby="explore-all"] > li [data-preview="static"]';
const mark='gallery-scroll-start';
const categories=['devtools.timeline','disabled-by-default-devtools.timeline','blink.user_timing','cc','gpu'];
const samples=[];
let reference;
const browser=await chromium.launch();
function spans(events){
  const result=[],stack=new Map();
  for(const e of events){
    const key=e.pid+':'+e.tid;
    if(e.ph==='X'&&Number.isFinite(e.ts)&&e.dur>0)result.push(e);
    else if(e.ph==='B'){
      const thread=stack.get(key)??[];thread.push(e);stack.set(key,thread);
    }else if(e.ph==='E'){
      const thread=stack.get(key),begin=thread?.pop();
      if(begin&&e.ts>begin.ts)result.push({...begin,ph:'X',dur:e.ts-begin.ts});
    }
  }
  return result;
}
function traceReport(trace,scroll){
  const events=trace.traceEvents;
  const start=events.find(e=>e.name===mark&&Number.isFinite(e.ts)&&e.cat?.includes('blink.user_timing'));
  if(!start)throw Error('Missing scroll trace timestamp anchor');
  const names=new Map(events.filter(e=>e.ph==='M'&&e.name==='thread_name').map(e=>[e.pid+':'+e.tid,e.args?.name]));
  const tasks=spans(events).filter(e=>e.ts+e.dur>=start.ts&&e.ts<=start.ts+scroll.duration*1000+100000);
  // Intervals are relative to the browser performance mark; the trace clock
  // has a different origin, so anchor before inspecting overlaps.
  const slow=scroll.legs.flatMap(leg=>leg.frames.filter(f=>f.ms>33.34).map(f=>({...f,direction:leg.direction})));
  const intervals=slow.map(f=>{
    const from=start.ts+f.from*1000,to=start.ts+f.to*1000;
    const overlap=tasks.flatMap(e=>{
      const duration=Math.max(0,Math.min(to,e.ts+e.dur)-Math.max(from,e.ts));
      return duration>=1000?[{name:e.name,category:e.cat,thread:names.get(e.pid+':'+e.tid)??e.pid+':'+e.tid,main:e.pid===start.pid&&e.tid===start.tid,overlapMs:Math.round(duration/100)/10,durationMs:Math.round(e.dur/100)/10}]:[];
    }).sort((a,b)=>b.overlapMs-a.overlapMs);
    return {...f,main:overlap.filter(e=>e.main).slice(0,12),other:overlap.filter(e=>!e.main).slice(0,12)};
  });
  return {events:events.length,anchor:{pid:start.pid,tid:start.tid,thread:names.get(start.pid+':'+start.tid)},intervals};
}
async function finishTrace(cdp){
  const complete=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
  await cdp.send('Tracing.end');
  const event=await complete;
  if(!event.stream)throw Error('Trace stream missing');
  const chunks=[];
  try{
    for(;;){
      const part=await cdp.send('IO.read',{handle:event.stream,size:1048576});
      chunks.push(part.base64Encoded?Buffer.from(part.data,'base64'):Buffer.from(part.data));
      if(part.eof)break;
    }
  }finally{await cdp.send('IO.close',{handle:event.stream});}
  return Buffer.concat(chunks);
}
try{
  for(let run=0;run<3;run++)for(const traced of run%2?[true,false]:[false,true]){
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
    const page=await context.newPage(),cdp=await context.newCDPSession(page);
    const pending=new Set(),requests=[];
    let last=performance.now(),tracing=false;
    page.on('request',req=>{pending.add(req);last=performance.now();if(new URL(req.url()).pathname.endsWith('.svg'))requests.push(req.url());});
    const done=req=>{pending.delete(req);last=performance.now();};
    page.on('requestfinished',done);page.on('requestfailed',done);
    const settle=async()=>{
      const deadline=performance.now()+15000;
      while(performance.now()<deadline){if(!pending.size&&performance.now()-last>=500)return;await new Promise(r=>setTimeout(r,50));}
      throw Error('Network did not settle');
    };
    try{
      await cdp.send('Performance.enable');
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      await page.goto(values.url+'/explore',{waitUntil:'domcontentloaded'});
      const cards=page.locator(selector);
      await cards.first().locator('img').waitFor({state:'visible'});
      if(await cards.count()!==24)throw Error('Expected 24 cards');
      await settle();
      const geometry=await page.evaluate(selector=>({range:document.scrollingElement.scrollHeight-innerHeight,images:[...document.querySelectorAll(selector+' img')].map(i=>i.getAttribute('src')),boxes:[...document.querySelectorAll(selector)].map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height,r.top+scrollY];})}),selector);
      const fingerprint=JSON.stringify(geometry);
      if(reference===undefined)reference=fingerprint;
      if(fingerprint!==reference)throw Error('Gallery geometry/identity changed');
      await new Promise(r=>setTimeout(r,1000));
      await settle();
      const loaded=await cards.locator('img').evaluateAll(images=>images.filter(i=>i.complete&&i.naturalWidth>0).length);
      const initialRequests=requests.length;
      const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
      const before=await metrics();
      if(traced){await cdp.send('Tracing.start',{categories:categories.join(','),transferMode:'ReturnAsStream'});tracing=true;}
      const scroll=await page.evaluate(async({range,mark})=>{
        const root=document.scrollingElement;
        const anchor=performance.mark(mark).startTime,legs=[];
        for(const direction of ['down','up']){
          const from=direction==='down'?0:range,to=direction==='down'?range:0;
          let previous=root.scrollTop,distance=0;
          const frames=[];
          await new Promise(resolve=>{
            let first,last;
            function tick(now){
              if(first===undefined)first=now;
              if(last!==undefined)frames.push({from:last-anchor,to:now-anchor,ms:now-last});
              last=now;
              root.scrollTo({top:from+(to-from)*Math.min(1,(now-first)/1500),behavior:'instant'});
              distance+=Math.abs(root.scrollTop-previous);previous=root.scrollTop;
              if(now-first<1500)requestAnimationFrame(tick);else resolve();
            }
            requestAnimationFrame(tick);
          });
          if(Math.abs(distance-range)>2)throw Error('Wrong scroll distance');
          const sorted=frames.map(f=>f.ms).sort((a,b)=>a-b);
          legs.push({direction,distance,frames,p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1),slow:sorted.filter(x=>x>33.34).length});
        }
        performance.mark('gallery-scroll-end');
        return {duration:performance.now()-anchor,legs};
      },{range:geometry.range,mark});
      let attribution=null;
      if(traced){
        const raw=await finishTrace(cdp);tracing=false;
        await writeFile(values.out+'/trace-'+(run+1)+'.json.gz',gzipSync(raw));
        attribution=traceReport(JSON.parse(raw.toString('utf8')),scroll);
      }
      await settle();
      const after=await metrics();
      const row={run:run+1,traced,loaded,initialRequests,scrollRequests:requests.length-initialRequests,range:geometry.range,taskMs:Math.round((after.TaskDuration-before.TaskDuration)*1000),scroll,attribution};
      samples.push(row);
      console.log(JSON.stringify({...row,scroll:{duration:scroll.duration,legs:scroll.legs.map(({frames,...leg})=>leg)}}));
    }catch(error){samples.push({run:run+1,traced,error:String(error)});console.log(JSON.stringify(samples.at(-1)));}
    finally{if(tracing)await cdp.send('Tracing.end').catch(()=>{});await context.close();}
  }
}finally{await browser.close();}
await writeFile(values.out+'/gallery-trace-report.json',JSON.stringify({commit:values.commit,samples},null,2)+'\n');
if(samples.length!==6||samples.some(s=>s.error))process.exitCode=1;
