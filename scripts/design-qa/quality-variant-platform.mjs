// Audit actual platform compiler outputs, not patched HTML or migrated legacy colors.
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {assembleDesign,compileBlueprint} from '../../src/service/index.mjs';
import {checkPage} from '../layout-quality/run.mjs';
import {compareReports} from './template-audit-compare.mjs';
const out=resolve(process.argv[2]??'.qa/platform-quality-revision');await mkdir(out,{recursive:true});
const requests=[
 {purpose:'saas-landing',content:{features:[{title:'A',body:'a'},{title:'B',body:'b'}]}},
 {purpose:'work-dashboard'}, {purpose:'editorial-docs'}, {purpose:'commerce'}
];
const widths=[1440,1024,390,320],before=[],after=[],failures=[];
const browser=await chromium.launch();
try{
 const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route('**/*',r=>r.abort());
 const page=await ctx.newPage();
 for(const request of requests)for(const mode of ['light','dark']){
  const id=request.purpose+'-'+mode;
  try{
   const assembled=assembleDesign({...request,mode,candidates:1,renderRevision:'responsive-1'},{include:['blueprint']});
   if(!assembled.ok)throw Error(JSON.stringify(assembled.errors));
   const original=assembled.value.candidates[0].value.blueprint;
   for(const [revision,rows] of [['responsive-1',before],['responsive-2',after]]){
    const b=structuredClone(original);b.materials.renderRevision=revision;
    const r=compileBlueprint(b,{include:['html','css','manifest','files']});
    if(!r.ok)throw Error(JSON.stringify(r.errors));
    if(compileBlueprint(JSON.parse(JSON.stringify(b)),{include:['html']}).value?.html!==r.value.html)throw Error('Replay mismatch');
    if(r.value.files['index.html']!==r.value.html||r.value.files['tokens.css']!==r.value.css||!r.value.html.includes('<style>\n'+r.value.css+'</style>'))throw Error('Artifact mismatch');
    const runtimeErrors=[],onError=e=>runtimeErrors.push(String(e));page.on('pageerror',onError);
    try{
     await page.emulateMedia({colorScheme:mode});await page.setViewportSize({width:1440,height:1000});await page.setContent(r.value.html,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
     const scans=[];
     for(const width of widths){
      const [scan]=await checkPage(page,{widths:[width],height:1000,label:id});
      if(!Object.values(scan.scanned??{}).some(n=>n>0))throw Error('Empty scan');
      scans.push({width,scan});
      await page.screenshot({path:resolve(out,id+'-'+revision+'-'+width+'.png'),animations:'disabled'});
     }
     rows.push({id,mode,status:'rendered',widths:scans,runtimeErrors,blueprint:b});
    }finally{page.off('pageerror',onError);}
   }
  }catch(e){failures.push({id,message:String(e)});}
 }
 await ctx.close();
}finally{await browser.close();}
const summary=rows=>({totals:{rendered:rows.length,layoutErrors:rows.flatMap(r=>r.widths.flatMap(w=>w.scan.findings)).filter(f=>!f.exempt&&f.severity==='error').length,runtimeErrors:rows.reduce((n,r)=>n+r.runtimeErrors.length,0)}});
const paired=before.length===requests.length*2&&after.length===before.length&&!failures.length;
const diff=paired?compareReports({rows:before,summary:summary(before)},{rows:after,summary:summary(after)}):null;
const passed=paired&&!diff.regressions.length&&!diff.worsened.length&&!diff.statusChanges.length&&!diff.baseline.runtimeErrors&&!diff.candidate.runtimeErrors;
await writeFile(resolve(out,'report.json'),JSON.stringify({passed,paired,failures,before,after,diff},null,2)+'\n');
console.log('PLATFORM_QUALITY '+JSON.stringify({passed,paired,failures,baseline:diff?.baseline,candidate:diff?.candidate,regressions:diff?.regressions,worsened:diff?.worsened}));
if(!passed)process.exitCode=1;
