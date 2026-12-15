import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {platform,arch,cpus,totalmem} from 'node:os';
import {extensionTargets,renderExtensionPair,extensionSchedule,summarizeExtension} from './registered-extension-performance.mjs';
import {percentile} from './external-performance-plan.mjs';
const group=process.argv[3],targets=extensionTargets(group),out=resolve(process.argv[2]??'.qa/registered-extension-performance/'+group);
await mkdir(out,{recursive:true});
const sourceSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty=execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim()!=='';
const round=n=>Math.round(n*1000)/1000,browser=await chromium.launch(),reports=[];
const environment={node:process.version,chromium:browser.version(),platform:platform(),arch:arch(),cpuCount:cpus().length,memoryBytes:totalmem(),sourceSha,dirty};
async function probe(page){
 const metrics=await page.evaluate(async()=>{
  let timeout;try{await Promise.race([document.fonts.ready,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Font readiness timeout')),5000);})]);}finally{clearTimeout(timeout);}
  const times=[];await new Promise((resolve,reject)=>{let raf=0,previous=null;const timeout=setTimeout(()=>{cancelAnimationFrame(raf);reject(Error('Frame sampling timeout'));},5000);const next=t=>{if(previous!==null)times.push(t-previous);previous=t;if(times.length===12){clearTimeout(timeout);resolve();}else raf=requestAnimationFrame(next);};raf=requestAnimationFrame(next);});
  return {times,domNodes:document.querySelectorAll('*').length,canvasCount:document.querySelectorAll('canvas').length,iframeCount:document.querySelectorAll('iframe').length,overflowPx:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth),activeAnimations:document.getAnimations().filter(a=>a.playState==='running'||a.pending).length};
 });
 const {times,...rest}=metrics;return {...rest,frameSamplesMs:times,frameP95Ms:round(percentile(times,.95))};
}
try{
 for(const target of targets){
  const samples=[],basis={};
  for(const mode of ['light','dark']){const warm=renderExtensionPair(target,mode);basis[mode]=warm.basis;}
  for(const c of extensionSchedule(target)){
   const row={...c,status:'broken',replay:false,requests:[],runtimeErrors:[]};let context;
   try{
    // Both builds include their own envelope replay; same path and work per side.
    // The reported compile time is pair-generation overhead, not a per-side comparison.
    const start=performance.now(),pair=renderExtensionPair(target,c.mode);row.compileMs=round(performance.now()-start);
    const v=c.preset===null?pair.original:pair.registered,html=v.standalone;
    row.replay=true;row.sha256=createHash('sha256').update(html).digest('hex');row.htmlBytes=Buffer.byteLength(html);row.gzipBytes=gzipSync(html).length;row.cssBytes=Buffer.byteLength(v.css??'');row.scriptBytes=Buffer.byteLength(v.script??'');
    context=await browser.newContext({viewport:{width:c.width,height:844},colorScheme:c.mode,reducedMotion:c.motion,serviceWorkers:'block'});
    await context.route('**/*',route=>{row.requests.push(route.request().url().slice(0,500));return route.abort();});
    const page=await context.newPage();page.on('pageerror',e=>row.runtimeErrors.push(String(e.message??e).slice(0,500)));
    const load=performance.now();await page.setContent(html,{waitUntil:'load',timeout:20000});row.loadMs=round(performance.now()-load);Object.assign(row,await probe(page));
    const cdp=await context.newCDPSession(page);try{await cdp.send('HeapProfiler.collectGarbage');const heap=await cdp.send('Runtime.getHeapUsage'),dom=await cdp.send('Memory.getDOMCounters');Object.assign(row,{heapUsedBytes:heap.usedSize,heapTotalBytes:heap.totalSize,domDocuments:dom.documents,domNodesCDP:dom.nodes,jsEventListeners:dom.jsEventListeners});}finally{await cdp.detach();}
    row.status='measured';
   }catch(e){row.reason=String(e.message??e);}
   finally{if(context)await context.close();samples.push(row);}
  }
  const summary=summarizeExtension(target,samples);
  // Pair build timing is deliberately not interpreted as a per-side performance delta.
  for(const d of summary.deltas)delete d.delta.compileMs;
  for(const d of summary.medianPairedDeltas){delete d.medianPairedDelta.compileMs;for(const r of d.rounds)delete r.delta.compileMs;}
  const report={version:1,target,environment,basis,scope:'registered extension versus its own original isolated specimen; default-state only',method:{repeats:3,compileMs:'both builds and replay, not per-side',heap:'post-GC page target, not retained or peak heap'},summary,samples,productionPromotion:false,review:'pending'};
  await writeFile(resolve(out,target.preset+'.json'),JSON.stringify(report,null,2)+'\n');reports.push({key:target.key,complete:summary.complete,findings:summary.findings.length,expected:summary.repeatCoverage.expectedSamples,measured:summary.repeatCoverage.measuredSamples});
  console.log('REGISTERED_EXTENSION_PAIR '+JSON.stringify(reports.at(-1)));
 }
}finally{await browser.close();}
const summary={group,environment,complete:reports.length===targets.length&&reports.every(r=>r.complete),reports,productionPromotion:false};
await writeFile(resolve(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');if(!summary.complete)process.exitCode=1;
