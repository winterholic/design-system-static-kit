import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {platform,arch,cpus,totalmem} from 'node:os';
import {assembleComponents} from '../../src/service/platform-components.mjs';
import {EXTERNAL_STUDY_PRESETS,assembleExternalStudy} from '../../src/service/external-study.mjs';
import {performanceCases,percentile,summarizePerformance} from './external-performance-plan.mjs';

const out=resolve(process.argv[2]??'.qa/external-performance');
const cases=performanceCases(EXTERNAL_STUDY_PRESETS),rows=[];
await mkdir(out,{recursive:true});
const sourceSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const dirty=execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim()!=='';
const browser=await chromium.launch();
const environment={node:process.version,chromium:browser.version(),platform:platform(),arch:arch(),cpuCount:cpus().length,memoryBytes:totalmem(),sourceSha,dirty};
const base=mode=>assembleComponents({context:'dashboard',mode,density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:[{purpose:'purpose:card.kpi',visual:'family:quiet',id:'external-study-card',content:{label:'Review progress',value:'82%',caption:'Completed checks'}}]});
const round=n=>Math.round(n*1000)/1000;
async function probe(page){
 const values=await page.evaluate(async()=>{
  await Promise.race([document.fonts.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Font readiness timeout')),5000))]);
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
   return {times,domNodes:document.querySelectorAll('*').length,canvasCount:document.querySelectorAll('canvas').length,iframeCount:document.querySelectorAll('iframe').length,overflowPx:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth),activeAnimations:document.getAnimations().filter(a=>a.playState==='running'||a.pending).length,heapBytes:typeof performance.memory?.usedJSHeapSize==='number'?performance.memory.usedJSHeapSize:null};
  }finally{observer?.disconnect();}
 });
 const {times,...rest}=values;
 if(times.length!==12)throw Error('Incomplete frame sample');
 return {...rest,frameSamplesMs:times,frameP95Ms:round(percentile(times,.95))};
}
try{
 for(const c of cases){
  const row={...c,status:'broken',replay:false,requests:[],runtimeErrors:[]};
  let context;
  try{
   const build=()=>c.preset===null?base(c.mode):assembleExternalStudy({version:1,preset:c.preset,mode:c.mode});
   const compileStart=performance.now(),r=build();row.compileMs=round(performance.now()-compileStart);
   if(!r.ok)throw Error('Core refused: '+JSON.stringify(r.errors));
   const replay=build();if(!replay.ok||replay.value.standalone!==r.value.standalone)throw Error('Replay mismatch');
   row.replay=true;const html=r.value.standalone;row.sha256=createHash('sha256').update(html).digest('hex');row.htmlBytes=Buffer.byteLength(html);row.gzipBytes=gzipSync(html).length;row.cssBytes=Buffer.byteLength(r.value.css??'');row.scriptBytes=Buffer.byteLength(r.value.script??'');
   context=await browser.newContext({viewport:{width:c.width,height:844},colorScheme:c.mode,reducedMotion:c.motion,serviceWorkers:'block'});
   await context.route('**/*',async route=>{const url=route.request().url();row.requests.push(url.slice(0,500));await route.abort();});
   const page=await context.newPage();page.on('pageerror',e=>row.runtimeErrors.push(String(e.message??e).slice(0,500)));
   const start=performance.now();await page.setContent(html,{waitUntil:'load',timeout:20000});row.loadMs=round(performance.now()-start);
   Object.assign(row,await probe(page));row.status='measured';
  }catch(e){row.reason=String(e.message??e);}
  finally{if(context)await context.close();rows.push(row);console.log(c.key,row.status);}
 }
}finally{await browser.close();}
const summary=summarizePerformance(cases,rows);
const report={version:1,scope:'standalone default-state diagnostic; not interaction, device, or aesthetic certification',environment,summary,rows,review:'pending'};
await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log('EXTERNAL_PERFORMANCE '+JSON.stringify({complete:summary.complete,expected:summary.expected,measured:summary.measured,findings:summary.findings.length}));
if(!summary.complete)process.exitCode=1;
