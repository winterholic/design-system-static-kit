import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {platform,arch,cpus,totalmem} from 'node:os';
import {assembleComponents} from '../../src/service/platform-components.mjs';
import {EXTERNAL_STUDY_PRESETS,assembleExternalStudy} from '../../src/service/external-study.mjs';
import {NATIVE_STUDY_CATALOG,assembleNativeStudy} from '../../src/service/native-study.mjs';
import {performanceTarget,performanceBaseRequest} from './performance-target.mjs';
import {performanceCases,percentile,summarizePerformance,repeatedSchedule,aggregateRepeated} from './external-performance-plan.mjs';

const target=performanceTarget(process.argv[3]??'external',EXTERNAL_STUDY_PRESETS,NATIVE_STUDY_CATALOG);
const out=resolve(process.argv[2]??'.qa/'+target.name+'-performance');
const cases=performanceCases(target.presets),repeats=3,schedule=repeatedSchedule(cases,repeats),samples=[];
await mkdir(out,{recursive:true});
const sourceSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const dirty=execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim()!=='';
const browser=await chromium.launch();
const environment={node:process.version,chromium:browser.version(),platform:platform(),arch:arch(),cpuCount:cpus().length,memoryBytes:totalmem(),sourceSha,dirty};
const base=mode=>assembleComponents(performanceBaseRequest(mode,target));
const round=n=>Math.round(n*1000)/1000;
async function probe(page){
 const values=await page.evaluate(async()=>{
  let fontTimeout;try{await Promise.race([document.fonts.ready,new Promise((_,reject)=>{fontTimeout=setTimeout(()=>reject(Error('Font readiness timeout')),5000);})]);}finally{clearTimeout(fontTimeout);}
  const times=[];
  const observer=typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes?.includes('longtask')?new PerformanceObserver(()=>{}):null;
  observer?.observe({entryTypes:['longtask']});
  try{
   await new Promise((resolve,reject)=>{
    let raf=0,previous=null;
    const timeout=setTimeout(()=>{cancelAnimationFrame(raf);reject(Error('Animation frame sampling timeout'));},5000);
    const next=t=>{if(previous!==null)times.push(t-previous);previous=t;if(times.length>=12){clearTimeout(timeout);resolve();}else raf=requestAnimationFrame(next);};
    raf=requestAnimationFrame(next);
   });
   return {times,domNodes:document.querySelectorAll('*').length,canvasCount:document.querySelectorAll('canvas').length,iframeCount:document.querySelectorAll('iframe').length,overflowPx:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth),activeAnimations:document.getAnimations().filter(a=>a.playState==='running'||a.pending).length};
  }finally{observer?.disconnect();}
 });
 const {times,...rest}=values;
 if(times.length!==12)throw Error('Incomplete frame sample');
 return {...rest,frameSamplesMs:times,frameP95Ms:round(percentile(times,.95))};
}
const buildFor=c=>c.preset===null?base(c.mode):(target.native?assembleNativeStudy:assembleExternalStudy)({version:1,preset:c.preset,mode:c.mode});
try{
 // Warm each distinct mode/preset once, outside timed samples, and warm Chromium with a separate context.
 for(const c of cases.filter(c=>c.width===390&&c.motion==='reduce')){const w=buildFor(c);if(!w.ok)throw Error('Warm-up refused: '+c.key);}
 const warm=await browser.newContext({serviceWorkers:'block'});
 try{await warm.route('**/*',route=>route.abort());const page=await warm.newPage();const r=base('light');if(!r.ok)throw Error('Warm-up baseline refused');await page.setContent(r.value.standalone,{waitUntil:'load',timeout:20000});await probe(page);}finally{await warm.close();}
 for(const c of schedule){
  const row={...c,status:'broken',replay:false,requests:[],runtimeErrors:[]};
  let context;
  try{
   const build=()=>buildFor(c);
   const compileStart=performance.now(),r=build();row.compileMs=round(performance.now()-compileStart);
   if(!r.ok)throw Error('Core refused: '+JSON.stringify(r.errors));
   const replay=build();if(!replay.ok||replay.value.standalone!==r.value.standalone)throw Error('Replay mismatch');
   row.replay=true;const html=r.value.standalone;row.sha256=createHash('sha256').update(html).digest('hex');row.htmlBytes=Buffer.byteLength(html);row.gzipBytes=gzipSync(html).length;row.cssBytes=Buffer.byteLength(r.value.css??'');row.scriptBytes=Buffer.byteLength(r.value.script??'');
   context=await browser.newContext({viewport:{width:c.width,height:844},colorScheme:c.mode,reducedMotion:c.motion,serviceWorkers:'block'});
   await context.route('**/*',async route=>{const url=route.request().url();row.requests.push(url.slice(0,500));await route.abort();});
   const page=await context.newPage();page.on('pageerror',e=>row.runtimeErrors.push(String(e.message??e).slice(0,500)));
   const start=performance.now();await page.setContent(html,{waitUntil:'load',timeout:20000});row.loadMs=round(performance.now()-start);
   Object.assign(row,await probe(page));
   // Collect heap and DOM counters after timed sampling; do not include CDP or GC in load/frame measurements.
   const cdp=await context.newCDPSession(page);
   try{await cdp.send('HeapProfiler.collectGarbage');const heap=await cdp.send('Runtime.getHeapUsage'),dom=await cdp.send('Memory.getDOMCounters');Object.assign(row,{heapUsedBytes:heap.usedSize,heapTotalBytes:heap.totalSize,domDocuments:dom.documents,domNodesCDP:dom.nodes,jsEventListeners:dom.jsEventListeners});}finally{await cdp.detach();}
   row.status='measured';
  }catch(e){row.reason=String(e.message??e);}
  finally{if(context)await context.close();samples.push(row);console.log(c.key,'round',c.round,row.status);}
 }
}finally{await browser.close();}
const repeated=aggregateRepeated(cases,samples,repeats),rows=repeated.rows;
const summary={...summarizePerformance(cases,rows),repeatCoverage:{complete:repeated.complete,errors:repeated.errors,expectedSamples:repeated.expectedSamples,measuredSamples:repeated.measuredSamples},medianPairedDeltas:repeated.paired};
summary.complete=summary.complete&&repeated.complete;
const report={version:2,target:target.name,baselineId:target.baseId,scope:'warm repeated standalone default-state diagnostic; not interaction, leak, device, or aesthetic certification',environment,method:{repeats,warmup:'one per mode/preset and a separate browser context',heap:'CDP post-GC, page target; not peak or retained object proof',order:'matched condition, rotated/reversed by round'},summary,rows,samples,review:'pending'};
await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log((target.native?'NATIVE_PERFORMANCE ':'EXTERNAL_PERFORMANCE ')+JSON.stringify({complete:summary.complete,expected:summary.expected,measured:summary.measured,findings:summary.findings.length,expectedSamples:repeated.expectedSamples,measuredSamples:repeated.measuredSamples}));
if(!summary.complete)process.exitCode=1;
