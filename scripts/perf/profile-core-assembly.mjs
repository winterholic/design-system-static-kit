#!/usr/bin/env node
// Independent fresh Node processes separate module import, first assembly,
// warm assembly and sampled CPU hotspots. Never instrument production requests.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {parseArgs} from 'node:util';
import {Session} from 'node:inspector/promises';

const fixtures={
  dashboard:{purpose:'work-dashboard',candidates:1,content:{title:'Studio context'}},
  erp:{purpose:'work-dashboard',domainContext:'erp',candidates:1,content:{title:'Studio context'}},
  landing:{purpose:'saas-landing',candidates:1},
  dark:{purpose:'work-dashboard',mode:'dark',candidates:1},
};
const include=['html','css','tokens','manifest','blueprint','script','standalone'];
const {values:v}=parseArgs({options:{
  root:{type:'string'},out:{type:'string'},worker:{type:'string'},profile:{type:'boolean'},
  before:{type:'string'},after:{type:'string'}
}});
const self=fileURLToPath(import.meta.url);
const hash=result=>createHash('sha256').update(JSON.stringify(result)).digest('hex');
const ms=start=>Math.round((performance.now()-start)*100)/100;
const median=xs=>xs.toSorted((a,b)=>a-b)[Math.floor(xs.length/2)];
const verify=result=>{if(!result.ok)throw Error('Unexpected fixture rejection: '+JSON.stringify(result.errors));return hash(result);};
const topFrames=profile=>{
  const nodes=new Map(profile.nodes.map(n=>[n.id,n.callFrame]));
  const totals=new Map();
  for(let i=0;i<(profile.samples??[]).length;i++){
    const frame=nodes.get(profile.samples[i]);
    if(!frame)continue;
    const key=JSON.stringify([frame.functionName,frame.url,frame.lineNumber]);
    totals.set(key,(totals.get(key)??0)+(profile.timeDeltas?.[i]??0));
  }
  return [...totals].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([key,us])=>{
    const [name,url,line]=JSON.parse(key);
    return {name:name||'(anonymous)',url,line:line+1,selfMs:Math.round(us/10)/100};
  });
};

if(v.worker){
  const fixture=fixtures[v.worker];
  if(!fixture||!v.root)throw Error('Invalid worker arguments');
  const start=performance.now();
  const {assembleDesign}=await import(pathToFileURL(resolve(v.root,'src/service/index.mjs')).href);
  const importMs=ms(start);
  const run=()=>assembleDesign(structuredClone(fixture),{include});
  if(v.profile){
    const session=new Session();
    session.connect();
    try{
      await session.post('Profiler.enable');
      await session.post('Profiler.setSamplingInterval',{interval:1000});
      await session.post('Profiler.start');
      const first=run();
      const {profile}=await session.post('Profiler.stop');
      const digest=verify(first);
      await writeFile(v.out,JSON.stringify(profile));
      console.log(JSON.stringify({digest,hotspots:topFrames(profile)}));
    }finally{session.disconnect();}
  }else{
    const started=performance.now(),first=run(),coldMs=ms(started),digest=verify(first);
    const warmMs=[];
    for(let i=0;i<3;i++){
      const t=performance.now(),r=run();warmMs.push(ms(t));
      if(verify(r)!==digest)throw Error('Cold/warm output drift: '+v.worker);
    }
    console.log(JSON.stringify({importMs,coldMs,warmMs,digest}));
  }
}else if(v.before&&v.after){
  const before=JSON.parse(await readFile(v.before,'utf8')),after=JSON.parse(await readFile(v.after,'utf8'));
  const summary=Object.keys(fixtures).map(id=>{
    const a=before.fixtures[id],b=after.fixtures[id];
    if(!a||!b||a.digest!==b.digest)throw Error('Exact full-envelope output mismatch: '+id);
    return {fixture:id,coldBeforeMs:a.coldMedianMs,coldAfterMs:b.coldMedianMs,warmBeforeMs:a.warmMedianMs,warmAfterMs:b.warmMedianMs,identical:true};
  });
  if(v.out){await mkdir(dirname(resolve(v.out)),{recursive:true});await writeFile(v.out,JSON.stringify(summary,null,2)+'\n');}
  console.log(JSON.stringify(summary));
}else{
  if(!v.root||!v.out)throw Error('Use --root REPO --out report.json or --before FILE --after FILE');
  const root=resolve(v.root),out=resolve(v.out);
  await mkdir(dirname(out),{recursive:true});
  const report={fixtures:{}};
  const worker=(id,extra=[])=>{
    const r=spawnSync(process.execPath,[self,'--worker',id,'--root',root,...extra],{encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024});
    if(r.error||r.status!==0)throw Error('Worker '+id+' failed: '+(r.error??r.stderr??r.status));
    return JSON.parse(r.stdout.trim().split('\n').at(-1));
  };
  for(const id of Object.keys(fixtures)){
    const samples=Array.from({length:3},()=>worker(id));
    const digest=samples[0].digest;
    if(samples.some(s=>s.digest!==digest))throw Error('Fresh process output drift: '+id);
    const profilePath=out.replace(/\.json$/,'')+'-'+id+'.cpuprofile';
    const profile=worker(id,['--profile','--out',profilePath]);
    if(profile.digest!==digest)throw Error('Profiled output drift: '+id);
    report.fixtures[id]={digest,samples,importMedianMs:median(samples.map(s=>s.importMs)),coldMedianMs:median(samples.map(s=>s.coldMs)),warmMedianMs:median(samples.flatMap(s=>s.warmMs)),hotspots:profile.hotspots};
    console.log(JSON.stringify({fixture:id,...report.fixtures[id]}));
    await writeFile(out,JSON.stringify(report,null,2)+'\n');
  }
}
