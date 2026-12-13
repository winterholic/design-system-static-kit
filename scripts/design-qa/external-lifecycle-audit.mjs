import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {assembleExternalStudy} from '../../src/service/external-study.mjs';
import {lifecycleMatrix,MOUNT_CYCLES,summarizeLifecycle} from './external-lifecycle-plan.mjs';
import {retentionSummary} from './external-lifecycle-retention.mjs';
const out=resolve(process.argv[2]??'.qa/external-lifecycle');
await mkdir(out,{recursive:true});
const browser=await chromium.launch(),cases=lifecycleMatrix(),rows=[];
const sourceSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const dirty=execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim()!=='';
const environment={sourceSha,dirty,node:process.version,chromium:browser.version()};
function installProbe(){
 const intervals=new Set(),timeouts=new Set(),rafs=new Set();
 const original={interval:window.setInterval.bind(window),timeout:window.setTimeout.bind(window),clearInterval:window.clearInterval.bind(window),clearTimeout:window.clearTimeout.bind(window),raf:window.requestAnimationFrame.bind(window),cancel:window.cancelAnimationFrame.bind(window)};
 window.setInterval=function(cb,delay,...args){const id=original.interval(cb,delay,...args);intervals.add(id);return id;};
 window.setTimeout=function(cb,delay,...args){let id;const wrapped=typeof cb==='function'?function(...a){timeouts.delete(id);return Reflect.apply(cb,this,a);}:cb;id=original.timeout(wrapped,delay,...args);timeouts.add(id);return id;};
 window.clearInterval=function(id){intervals.delete(id);timeouts.delete(id);return original.clearInterval(id);};
 window.clearTimeout=function(id){timeouts.delete(id);intervals.delete(id);return original.clearTimeout(id);};
 window.requestAnimationFrame=function(cb){let id;id=original.raf(t=>{rafs.delete(id);cb(t);});rafs.add(id);return id;};
 window.cancelAnimationFrame=function(id){rafs.delete(id);return original.cancel(id);};
 Object.defineProperty(window,'__extLifecycleProbe',{value:()=>({intervals:intervals.size,timeouts:timeouts.size,rafs:rafs.size,animations:document.getAnimations().filter(a=>a.playState==='running'||a.pending).length})});
}
const state=frame=>frame.evaluate(()=>{if(typeof window.__extLifecycleProbe!=='function')throw Error('Missing lifecycle instrumentation');return window.__extLifecycleProbe();});
const idle=(s,base)=>s.intervals<=base.intervals&&s.timeouts<=base.timeouts&&s.rafs<=base.rafs&&s.animations===0;
const active=(s,base,c)=>c.kind==='interval'?s.intervals>base.intervals:s.animations>0;
async function eventually(fn,accept,ms=2500){
 const end=Date.now()+ms;let last;
 do{last=await fn();if(accept(last))return last;await new Promise(r=>setTimeout(r,25));}while(Date.now()<end);
 throw Error('Observation did not converge: '+JSON.stringify(last));
}
async function mount(page,html){
 await page.evaluate(html=>{const f=document.createElement('iframe');f.id='preview';f.title='Isolated candidate';f.setAttribute('sandbox','allow-scripts');f.style.cssText='width:100%;height:820px;border:0';f.srcdoc=html;document.body.append(f);},html);
 const el=await page.locator('#preview').elementHandle();
 let frame;try{frame=await el.contentFrame();}finally{await el.dispose();}
 if(!frame)throw Error('Missing preview frame');
 await frame.waitForLoadState('load');
 await frame.waitForFunction(()=>typeof window.__extLifecycleProbe==='function'&&document.readyState==='complete',null,{timeout:5000});
 if(await page.evaluate(()=>document.getElementById('preview').contentDocument!==null))throw Error('Sandbox isolation lost');
 return frame;
}
async function activate(frame,c){
 const target=frame.locator(c.trigger);
 if(c.slider)await frame.locator(c.slider).fill('120');
 if(c.toggle){await target.setChecked(false);await target.setChecked(true);}
 else await target.click();
}
async function detach(page,frame){
 await page.locator('#preview').evaluate(e=>e.remove());
 await eventually(()=>Promise.resolve({detached:frame.isDetached(),frames:page.frames().length}),s=>s.detached&&s.frames===1);
}
async function counters(cdp){
 await cdp.send('HeapProfiler.collectGarbage');
 const dom=await cdp.send('Memory.getDOMCounters');
 const heap=await cdp.send('Runtime.getHeapUsage');
 return {...dom,usedSize:heap.usedSize,totalSize:heap.totalSize};
}
const CHECKPOINTS=[0,1,5,20,40];
async function retentionLane(c,html,kind,row){
 const lane={kind,warmup:3,cycles:0,samples:[]};
 const context=await browser.newContext({viewport:{width:1280,height:900},colorScheme:c.mode,reducedMotion:'no-preference',serviceWorkers:'block'});
 try{
  await context.addInitScript(installProbe);
  await context.route('**/*',async route=>{row.requests.push(route.request().url().slice(0,500));await route.abort();});
  const page=await context.newPage();page.on('pageerror',e=>row.runtimeErrors.push(String(e.message??e).slice(0,500)));
  await page.setContent('<!doctype html><html><body></body></html>');
  const cdp=await context.newCDPSession(page);
  try{
   const input=kind==='empty'?'<!doctype html><html><body><button type="button">Control</button></body></html>':html;
   async function cycle(){
    const frame=await mount(page,input);
    if(kind==='active'){const baseline=await state(frame);await activate(frame,c);await eventually(()=>state(frame),s=>active(s,baseline,c));}
    else if(kind==='empty')await frame.getByRole('button',{name:'Control'}).click();
    else await state(frame);
    await detach(page,frame);
   }
   // Warm each lane identically; exclude first-use overhead from its own zero point.
   for(let i=0;i<lane.warmup;i++)await cycle();
   async function snapshot(cycle){
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await cdp.send('HeapProfiler.collectGarbage');
    await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,50)));
    lane.samples.push({cycle,counters:await counters(cdp)});
   }
   await snapshot(0);
   for(let i=1;i<=CHECKPOINTS.at(-1);i++){await cycle();lane.cycles=i;if(CHECKPOINTS.includes(i))await snapshot(i);}
  }finally{await cdp.detach();}
  return lane;
 }finally{await context.close();}
}
try{
 for(const c of cases){
  const row={key:c.key,preset:c.preset,mode:c.mode,status:'broken',cycles:[],requests:[],runtimeErrors:[]};
  let context;
  try{
   const r=assembleExternalStudy({version:1,preset:c.preset,mode:c.mode});if(!r.ok)throw Error(JSON.stringify(r.errors));const html=r.value.standalone;
   context=await browser.newContext({viewport:{width:1280,height:900},colorScheme:c.mode,reducedMotion:'reduce',serviceWorkers:'block'});
   await context.addInitScript(installProbe);
   await context.route('**/*',async route=>{row.requests.push(route.request().url().slice(0,500));await route.abort();});
   const page=await context.newPage();page.on('pageerror',e=>row.runtimeErrors.push(String(e.message??e).slice(0,500)));
   await page.setContent('<!doctype html><html><body></body></html>');
   const cdp=await context.newCDPSession(page);row.countersBefore=await counters(cdp);
   let frame=await mount(page,html),baseline=await state(frame);
   await activate(frame,c);row.reducedState=await state(frame);row.reducedInitiallyIdle=idle(row.reducedState,baseline);
   await page.emulateMedia({reducedMotion:'no-preference'});
   if(c.toggle)await frame.locator(c.trigger).setChecked(false);
   baseline=await state(frame);await activate(frame,c);row.activeState=await eventually(()=>state(frame),s=>active(s,baseline,c));row.normalActivated=true;
   await page.emulateMedia({reducedMotion:'reduce'});
   row.afterReduced=await eventually(()=>state(frame),s=>idle(s,baseline));row.reducedAfterActivationIdle=true;
   if(c.pagehide){
    await page.emulateMedia({reducedMotion:'no-preference'});baseline=await state(frame);await activate(frame,c);await eventually(()=>state(frame),s=>active(s,baseline,c));
    await frame.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})));
    row.afterSyntheticPagehide=await eventually(()=>state(frame),s=>idle(s,baseline));row.pagehideIdle=true;
   }
   await detach(page,frame);
   await page.emulateMedia({reducedMotion:'no-preference'});
   for(let index=1;index<=MOUNT_CYCLES;index++){
    frame=await mount(page,html);baseline=await state(frame);await activate(frame,c);
    const activation=await eventually(()=>state(frame),s=>active(s,baseline,c));
    await detach(page,frame);row.cycles.push({index,activated:true,detached:true,activation});
   }
   row.countersAfter=await counters(cdp);
   row.counterDelta=Object.fromEntries(Object.keys(row.countersBefore).map(k=>[k,row.countersAfter[k]-row.countersBefore[k]]));
   await context.close();context=null;
   row.retentionLanes=[];
   for(const kind of (c.mode==='dark'?['active','inactive','empty']:['empty','inactive','active']))row.retentionLanes.push(await retentionLane(c,html,kind,row));
   row.retention=retentionSummary(row.retentionLanes);if(!row.retention.complete)throw Error(row.retention.errors.join('; '));
   row.status='measured';
  }catch(e){row.reason=String(e.message??e);}
  finally{if(context)await context.close();rows.push(row);console.log(c.key,row.status,row.cycles.length);}
 }
}finally{await browser.close();}
const summary=summarizeLifecycle(cases,rows);
summary.retention={expectedLanes:cases.length*3,completedLanes:rows.reduce((n,r)=>n+(r.retentionLanes??[]).filter(l=>l.cycles===40&&l.samples.length===5).length,0),expectedMeasuredCycles:cases.length*3*40,measuredCycles:rows.reduce((n,r)=>n+(r.retentionLanes??[]).reduce((m,l)=>m+l.cycles,0),0),complete:rows.length===cases.length&&rows.every(r=>r.retention?.complete===true)};
summary.ok=summary.ok&&summary.retention.complete;
await writeFile(resolve(out,'report.json'),JSON.stringify({version:2,scope:'representative active sandbox lifecycle and matched retention trajectories; not general memory-leak proof',environment,summary,rows,review:'pending'},null,2)+'\n');
console.log('EXTERNAL_LIFECYCLE '+JSON.stringify(summary));
if(!summary.ok)process.exitCode=1;
