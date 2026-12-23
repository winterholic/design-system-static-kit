#!/usr/bin/env node
// Compare actual Core outputs on the same machine, using independent module
// graphs for baseline and candidate. No browser or server startup in timing.
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {cpus,platform,arch} from 'node:os';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';
const {values}=parseArgs({options:{baseline:{type:'string'},candidate:{type:'string',default:'.'},out:{type:'string',default:'tmp/core-comparison.json'},runs:{type:'string',default:'7'},'baseline-sha':{type:'string',default:'unknown'},'candidate-sha':{type:'string',default:'unknown'}}});
if(!values.baseline)throw Error('--baseline <checkout> required');
const runs=Number(values.runs);if(!Number.isInteger(runs)||runs<3||runs>30)throw Error('runs must be 3–30');
const load=async root=>(await import(pathToFileURL(resolve(root,'src/service/index.mjs')).href));
const libs={baseline:await load(values.baseline),candidate:await load(values.candidate)};
const include=['html','css','tokens','manifest','blueprint','script','standalone'];
const kpis=Array.from({length:4},(_,i)=>({label:'지표 '+(i+1),value:String(10+i)}));
const table={title:'작업',columns:['작업','담당'],rows:[['a','b'],['c','d']]};
const features=[{title:'A',body:'a'},{title:'B',body:'b'}];
const scenarios=[
 {id:'dashboard-1',purpose:'work-dashboard',candidates:1,content:{title:'운영 현황',kpis,table}},
 {id:'dashboard-4-dark',purpose:'work-dashboard',candidates:4,mode:'dark',content:{title:'운영 현황',kpis,table}},
 {id:'landing-4',purpose:'saas-landing',candidates:4,content:{features}},
 {id:'docs-3',purpose:'editorial-docs',candidates:3,content:{title:'글',sections:[{title:'하나',body:'본문'}]}},
 {id:'commerce-3-dark',purpose:'commerce',candidates:3,mode:'dark',content:{products:[{title:'가',price:'1원'},{title:'나',price:'2원'}]}}
];
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const stats=samples=>{const s=[...samples].sort((a,b)=>a-b);return {medianMs:s[Math.floor(s.length/2)],p95Ms:s[Math.ceil(s.length*.95)-1],minMs:s[0],samplesMs:samples};};
const data=[];
for(const {id,...request} of scenarios){
 const samples={baseline:[],candidate:[]},hashes={},counts={};
 for(let i=-1;i<runs;i++){
  // Alternating order reduces systematic warm-up/thermal bias; the first
  // paired iteration is reported separately, not folded into warm medians.
  for(const side of i%2===0?['candidate','baseline']:['baseline','candidate']){
   const start=performance.now();
   const result=libs[side].assembleDesign(request,{include});
   const elapsed=performance.now()-start;
   assert.equal(result.ok,true,id+' '+side+' '+JSON.stringify(result.errors));
   const sha=digest(result);assert.equal(hashes[side]??sha,sha,id+' '+side+' nondeterministic output');hashes[side]=sha;
   counts[side]=result.value.candidates.length;
   samples[side].push(elapsed);
  }
  assert.equal(hashes.baseline,hashes.candidate,id+' exact result mismatch');
 }
 const firstMs={baseline:samples.baseline.shift(),candidate:samples.candidate.shift()};
 const baseline=stats(samples.baseline),candidate=stats(samples.candidate);
 data.push({id,request,hash:hashes.baseline,candidates:counts.baseline,firstMs,baseline,candidate,medianChangePercent:(candidate.medianMs/baseline.medianMs-1)*100});
 console.log(id,JSON.stringify({baselineMs:baseline.medianMs,candidateMs:candidate.medianMs,changePercent:data.at(-1).medianChangePercent,exact:true}));
}
const report={baselineSha:values['baseline-sha'],candidateSha:values['candidate-sha'],node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model,runs,method:'Paired alternating same-process independent module graphs; warm repeated exact requests; first paired measurement separate, not a cold-process benchmark. Full output hash outside timed interval.',data};
await mkdir(dirname(resolve(values.out)),{recursive:true});
await writeFile(values.out,JSON.stringify(report,null,2)+'\n');
