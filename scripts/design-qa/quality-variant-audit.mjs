// Independent compatibility sweep; baseline issues are retained, only introduced
// findings/crop damage/invalid evidence are gates. Never claims full Cartesian coverage.
import {chromium} from '@playwright/test';
import {mkdir,writeFile,appendFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {compileBlueprint} from '../../src/service/index.mjs';
import {compileQualityStudy,TEMPLATE_QUALITY_REVISION} from './template-audit-quality-study.mjs';
import {variantCases,VARIANT_WIDTHS} from './quality-variant-cases.mjs';
import {reviewWidths,residualErrors} from './quality-variant-review.mjs';
import {compareReports} from './template-audit-compare.mjs';
import {checkPage} from '../layout-quality/run.mjs';
import {pageMetrics} from './quality-metrics.mjs';
const out=resolve(process.argv[2]??'.qa/quality-variants');
await mkdir(out,{recursive:true});
const selection=variantCases();
await writeFile(resolve(out,'cases.json'),JSON.stringify(selection,null,2)+'\n');
const before=[],after=[],failed=[];
const sha=s=>createHash('sha256').update(s).digest('hex');
const browser=await chromium.launch();
let next=0;
async function lane(){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 await ctx.route('**/*',r=>r.abort());
 const page=await ctx.newPage();
 try{
  for(let i=next++;i<selection.cases.length;i=next++){
   const c=selection.cases[i],b=c.blueprint;
   const pair={};
   for(const [phase,build] of [['before',v=>compileBlueprint(v,{include:['html']})],['after',v=>compileQualityStudy(v,TEMPLATE_QUALITY_REVISION)]]){
    const runtimeErrors=[],onError=e=>runtimeErrors.push(String(e.message??e));
    page.on('pageerror',onError);
    try{
     const r=build(b);
     if(!r.ok)throw Error('Previously validated input refused: '+JSON.stringify(r.errors));
     if(build(JSON.parse(JSON.stringify(b))).value?.html!==r.value.html)throw Error('Non-reproducible output');
     await page.emulateMedia({colorScheme:b.mode==='dark'?'dark':'light'});
     await page.setViewportSize({width:1440,height:1000});
     await page.setContent(r.value.html,{waitUntil:'load',timeout:20000});
     const widths=[];
     for(const width of VARIANT_WIDTHS){
      const [scan]=await checkPage(page,{widths:[width],height:1000,label:c.id});
      const metrics=await page.evaluate(pageMetrics);
      if(!Object.values(scan.scanned??{}).some(n=>n>0))throw Error('Empty scan');
      widths.push({width,scan,metrics});
     }
     const row={id:c.id,mode:b.mode,status:'rendered',templateId:c.templateId,request:c.requested,replaySha256:sha(r.value.html),widths,runtimeErrors};
     pair[phase]=row;(phase==='before'?before:after)[i]=row;
    }catch(e){failed.push({id:c.id,phase,reason:String(e.message??e)});}
    finally{page.off('pageerror',onError);}
   }
   if(pair.before&&pair.after){
    const r=compareReports({rows:[pair.before],summary:{totals:{}}},{rows:[pair.after],summary:{totals:{}}});
    const widths=[...new Set([...reviewWidths(pair.after,r),...(c.templateId==='calendar-view'?[1024]:c.templateId==='team-chat'?[390]:[])])].sort((a,b)=>b-a);
    if(widths.length){
     for(const [phase,build] of [['before',v=>compileBlueprint(v,{include:['html']})],['after',v=>compileQualityStudy(v,TEMPLATE_QUALITY_REVISION)]]){
      const html=build(b).value.html;
      for(const width of widths){
       await page.emulateMedia({colorScheme:b.mode==='dark'?'dark':'light'});
       await page.setViewportSize({width,height:1000});
       await page.setContent(html,{waitUntil:'load',timeout:20000});
       await page.screenshot({path:resolve(out,c.id+'-'+width+'-'+phase+'.png'),animations:'disabled'});
      }
     }
    }
   }
   console.log(c.id,c.templateId,c.requested.theme,pair.before&&pair.after?'measured':'failed');
  }
 }finally{await ctx.close();}
}
try{const lanes=await Promise.allSettled([lane(),lane(),lane()]);for(const l of lanes)if(l.status==='rejected')failed.push({reason:String(l.reason)});}
finally{await browser.close();}
const summary=rows=>({totals:{rendered:rows.length,layoutErrors:rows.flatMap(r=>r.widths.flatMap(w=>w.scan.findings)).filter(f=>!f.exempt&&f.severity==='error').length,runtimeErrors:rows.reduce((n,r)=>n+r.runtimeErrors.length,0)}});
const pairedBefore=before.filter((x,i)=>x&&after[i]),pairedAfter=after.filter((x,i)=>x&&before[i]);
const left={sourceSha:process.env.GITHUB_SHA??null,rows:pairedBefore,summary:summary(pairedBefore)},right={sourceSha:process.env.GITHUB_SHA??null,rows:pairedAfter,summary:summary(pairedAfter)};
const diff=compareReports(left,right);
const complete=selection.uncovered.length===0&&pairedBefore.length===selection.cases.length&&failed.length===0&&selection.coverage.alternateTemplates===selection.coverage.templates&&selection.coverage.actualThemes===selection.coverage.themes&&selection.coverage.changedLayouts===selection.coverage.layoutEligible;
const passed=complete&&!diff.regressions.length&&!diff.worsened.length&&!diff.statusChanges.length&&!left.summary.totals.runtimeErrors&&!right.summary.totals.runtimeErrors&&right.summary.totals.layoutErrors===0;
const residual=residualErrors(pairedAfter);
const result={version:1,residualErrors:residual,sourceSha:right.sourceSha,revision:TEMPLATE_QUALITY_REVISION,coverage:selection.coverage,planned:selection.cases.length,paired:pairedBefore.length,widths:VARIANT_WIDTHS,failed,uncovered:selection.uncovered,complete,passed,comparison:diff};
for(const [name,data] of [['baseline',left],['candidate',right],['comparison',result]])await writeFile(resolve(out,name+'.json'),JSON.stringify(data,null,2)+'\n');
const line='QUALITY_VARIANTS '+JSON.stringify({coverage:result.coverage,planned:result.planned,paired:result.paired,complete,passed,baseline:diff.baseline,candidate:diff.candidate,regressions:diff.regressions.length,worsened:diff.worsened.length,failed:failed.length});
console.log(line);
for(const row of residual)console.log('QUALITY_RESIDUAL '+JSON.stringify(row));
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,'## Quality revision variant compatibility\n\n'+line+'\n\nSee quality-variant-evidence. Existing baseline findings remain visible.\n');
if(!passed)process.exitCode=1;
