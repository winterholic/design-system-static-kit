// Review-only full catalog audit. Existing compiler and production layout probe, no auto-fix or exemptions.
import {chromium} from '@playwright/test';
import {mkdir,writeFile,appendFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {templateList,createBlueprint} from '../../src/catalog/index.mjs';
import {compileBlueprint} from '../../src/service/index.mjs';
import {checkPage} from '../layout-quality/run.mjs';
import {pageMetrics} from './quality-metrics.mjs';
import {MODES,WIDTHS,summarizeTemplateAudit,reviewHtml} from './template-audit-report.mjs';
import {compileQualityStudy,TEMPLATE_QUALITY_REVISIONS} from './template-audit-quality-study.mjs';
const args=process.argv.slice(2);
const revision=args[2]??'baseline';
const build=revision==='baseline'?b=>compileBlueprint(b,{include:['html','manifest']}):b=>compileQualityStudy(b,revision);
if(![2,3].includes(args.length)||args[0]!=='--out'||!args[1]||!['baseline',...TEMPLATE_QUALITY_REVISIONS].includes(revision))throw Error('Usage: node scripts/design-qa/template-audit.mjs --out <directory>');
const out=resolve(args[1]);
await mkdir(out,{recursive:true});
const catalog=templateList.map(({id,label,pageType})=>({id,label,pageType}));
if(!catalog.length||new Set(catalog.map(t=>t.id)).size!==catalog.length||catalog.some(t=>!/^[a-z0-9-]+$/.test(t.id)))throw Error('Invalid template enumeration');
const slots=catalog.flatMap(t=>MODES.map(mode=>({...t,mode})));
const rows=new Array(slots.length);
const browser=await chromium.launch();
const sha=s=>createHash('sha256').update(s).digest('hex');
let next=0;
async function captureCropEvidence(page,scan,key,width){
 const findings=scan.findings.filter(f=>f.code==='SVG_SLICE_CROP');
 const active=findings.filter(f=>!f.exempt);
 const omitted=Math.max(0,(scan.counts.SVG_SLICE_CROP??0)-findings.length);
 const captures=[];
 for(const [index,f] of active.entries()){
  const item={locator:f.locator,captureLocator:f.captureLocator,evidence:f.evidence};
  try{
   if(typeof f.captureLocator!=='string'||!/^:root(?: > :nth-child\([1-9]\d*\))+$/.test(f.captureLocator))throw Error('Invalid exact crop locator');
   const target=page.locator(f.captureLocator);
   if(await target.count()!==1)throw Error('Crop locator is not unique');
   await target.scrollIntoViewIfNeeded({timeout:5000});
   const size=await target.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return {tag:el.localName,width:r.width,height:r.height,viewBox:el.getAttribute('viewBox'),preserveAspectRatio:el.getAttribute('preserveAspectRatio')};
   });
   if(size.tag!=='svg'||size.width<=0||size.height<=0)throw Error('Crop locator is not a visible SVG');
   const measured=String(f.evidence.renderedSize).split('x').map(Number);
   if(measured.length!==2||measured.some(n=>!Number.isFinite(n))||Math.abs(size.width-measured[0])>1||Math.abs(size.height-measured[1])>1)throw Error('Capture geometry differs from measured geometry');
   const name=key+'--'+width+'--crop-'+(index+1)+'.png';
   await target.screenshot({path:resolve(out,name),animations:'disabled',timeout:15000});
   captures.push({...item,status:'captured',screenshot:name,captureSize:size});
  }catch(e){captures.push({...item,status:'failed',error:String(e.message??e).slice(0,300)});}
 }
 return {reported:active.length,exempt:findings.length-active.length,omitted,captures};
}
async function lane(){
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',colorScheme:'light'});
 await context.route('**/*',route=>route.abort());
 const page=await context.newPage();
 try{
  for(let i=next++;i<slots.length;i=next++){
   const slot=slots[i],key=slot.id+'--'+slot.mode,runtimeErrors=[];
   const error=e=>runtimeErrors.push(String(e.message??e).slice(0,240));
   page.on('pageerror',error);
   try{
    const original=createBlueprint(slot.id),blueprint=slot.mode==='default'?original:{...original,mode:slot.mode};
    const r=build(blueprint);
    if(!r.ok){rows[i]={...slot,status:'refused',diagnostics:r.errors};continue;}
    const replay=build(JSON.parse(JSON.stringify(blueprint)));
    if(!replay.ok||replay.value.html!==r.value.html)throw Error('Non-deterministic Blueprint replay');
    await page.emulateMedia({colorScheme:blueprint.mode==='dark'?'dark':'light'});
    await page.setViewportSize({width:1440,height:1000});
    await page.setContent(r.value.html,{waitUntil:'load',timeout:20000});
    await page.evaluate(()=>document.fonts.ready);
    const widths=[];
    for(const width of WIDTHS){
     await page.evaluate(()=>window.scrollTo(0,0));
     const [scan]=await checkPage(page,{widths:[width],height:1000,label:key,options:{captureCropLocators:true}});
     const metrics=await page.evaluate(pageMetrics);
     const cropEvidence=await captureCropEvidence(page,scan,key,width);
     widths.push({width,scan,metrics,cropEvidence});
     if(width===1440){
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:resolve(out,key+'.png'),fullPage:false,animations:'disabled',timeout:20000});
     }
    }
    rows[i]={...slot,status:'rendered',resolvedMode:blueprint.mode,screenshot:key+'.png',replaySha256:sha(r.value.html),widths,diagnostics:r.warnings,runtimeErrors};
   }catch(e){rows[i]={...slot,status:'broken',diagnostics:[{message:String(e.message??e).slice(0,300)}],runtimeErrors};}
   finally{page.off('pageerror',error);console.log(slot.id,slot.mode,rows[i]?.status??'missing');}
  }
 }finally{await context.close();}
}
let laneErrors=[];
try{
 const outcomes=await Promise.allSettled([lane(),lane(),lane()]);
 laneErrors=outcomes.filter(x=>x.status==='rejected').map(x=>String(x.reason).slice(0,300));
}finally{
 await browser.close();
 const completed=rows.filter(Boolean),summary=summarizeTemplateAudit(catalog,completed);
 const report={version:1,sourceSha:process.env.GITHUB_SHA??null,catalog,rows:completed,summary,laneErrors,scope:{revision,viewportWidths:WIDTHS,desktopCaptureHeight:1000,modeCases:MODES,defaultAutoEmulation:'light',layoutFindings:'review-only',cropEvidence:'exact SVG element screenshots; unreported probe truncation fails completeness',network:'blocked'}};
 await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');
 await writeFile(resolve(out,'index.html'),reviewHtml(report));
 const line='Template output audit ('+revision+'): '+JSON.stringify(summary.totals)+' · evidence complete='+summary.complete;
 console.log(line);for(const issue of [...summary.issues,...laneErrors])console.error(issue);
 if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,'## Existing template audit\n\n'+line+'\n\nSee template-output-audit artifact. Layout findings are review-only; human review pending.\n');
 if(!summary.complete||laneErrors.length)process.exitCode=1;
}
