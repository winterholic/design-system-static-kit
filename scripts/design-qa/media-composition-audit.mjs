import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createBlueprint} from '../../src/catalog/index.mjs';
import {compileQualityStudy} from './template-audit-quality-study.mjs';
import {checkPage} from '../layout-quality/run.mjs';
import {compareReports} from './template-audit-compare.mjs';
import {MEDIA_CASES,MEDIA_WIDTHS,MEDIA_TREATMENTS,RATIO_GALLERY_CSS,RATIO_GALLERY_2_CSS,RATIO_GALLERY_3_CSS,FRAMED_CSS,mediaGeometry,sameMedia} from './media-composition-study.mjs';
const out=resolve(process.argv[2]??'.qa/media-composition');
await mkdir(out,{recursive:true});
const hash=s=>createHash('sha256').update(s).digest('hex');
const modes=['default','light','dark'],rows=[],failures=[];
const gallery='.kit-gallery[data-layout=masonry]';
const groups=gallery+',.kit-bento:has(>.kit-bento-cell>.kit-media)';
const target=gallery+' .kit-art-box>svg.kit-art,.kit-bento-cell>.kit-media>.kit-art-box>svg.kit-art';
const browser=await chromium.launch();
try{
 const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route('**/*',r=>r.abort());
 const page=await ctx.newPage();
 for(const id of MEDIA_CASES)for(const mode of modes){
  const b=createBlueprint(id);if(mode!=='default')b.mode=mode;
  const compiled=compileQualityStudy(b,'quality-study-3');
  if(!compiled.ok){failures.push({id,mode,reason:JSON.stringify(compiled.errors)});continue;}
  const source=compiled.value.html;
  for(const treatment of MEDIA_TREATMENTS){
   const row={id,mode,status:'rendered',treatment,sourceHash:hash(source),widths:[],runtimeErrors:[]};
   const onError=e=>row.runtimeErrors.push(String(e));page.on('pageerror',onError);
   try{
    for(const width of MEDIA_WIDTHS){
     await page.emulateMedia({colorScheme:b.mode==='dark'?'dark':'light'});
     await page.setViewportSize({width,height:1000});await page.setContent(source,{waitUntil:'load'});
     await page.evaluate(()=>document.fonts.ready);
     if(treatment!=='baseline'){
      const css=FRAMED_CSS+(treatment==='ratio-gallery'?'\n'+RATIO_GALLERY_CSS:treatment==='ratio-gallery-2'?'\n'+RATIO_GALLERY_2_CSS:treatment==='ratio-gallery-3'?'\n'+RATIO_GALLERY_3_CSS:'');
      // Insert within the existing stylesheet (the generated page has a strict CSP).
      await page.evaluate(({css,treatment,gallery,target})=>{
       document.querySelector('head>style').textContent+='\n'+css;
       for(const svg of document.querySelectorAll(target)){
        // Gallery ratio-layout tests natural geometry with slice intact. For
        // bento, preserve the complete picture inside its allocated feature cell.
        if(treatment==='framed'||!svg.closest(gallery))svg.setAttribute('preserveAspectRatio','xMidYMid meet');
       }
      },{css,treatment,gallery,target});
     }
     const [scan]=await checkPage(page,{widths:[width],height:1000,label:id+'--'+mode});
     const raw=await page.evaluate(({target})=>[...document.querySelectorAll(target)].map((svg,i)=>{
      const r=svg.getBoundingClientRect(),vb=svg.viewBox.baseVal,figure=svg.closest('figure'),caption=figure?.querySelector('figcaption');
      const g=svg.closest('.kit-gallery')??svg.closest('.kit-bento');
      const fit=svg.getAttribute('preserveAspectRatio')?.includes('meet')?'meet':'slice';
      const c=caption?.getBoundingClientRect();
      return {key:i,label:svg.getAttribute('aria-label'),viewBox:svg.getAttribute('viewBox'),caption:caption?.textContent??null,fit,sourceW:vb.width,sourceH:vb.height,boxW:r.width,boxH:r.height,groupHeight:g?.getBoundingClientRect().height,captionVisible:!caption||Boolean(c?.width&&c?.height),horizontalOverflow:r.left< -1||r.right>innerWidth+1};
     }),{target});
     if(!raw.length)throw Error('No target media');
     const media=raw.map(x=>({...x,...mediaGeometry(x.sourceW,x.sourceH,x.boxW,x.boxH,x.fit)}));
     const prefix=[id,mode,width,treatment].join('--'),shots=[];
     const group=page.locator(groups);
     for(let i=0;i<await group.count();i++){
      const path=prefix+'--group-'+i+'.png';await group.nth(i).screenshot({path:resolve(out,path),animations:'disabled',timeout:20000});shots.push(path);
     }
     // Capture each full figure, not just the top of the page or the SVG.
     const figures=page.locator(target);
     for(let i=0;i<await figures.count();i++){
      const path=prefix+'--media-'+i+'.png';await figures.nth(i).locator('xpath=ancestor::figure[1]').screenshot({path:resolve(out,path),animations:'disabled',timeout:20000});shots.push(path);
     }
     row.widths.push({width,scan,media,shots});
    }
    rows.push(row);
   }catch(e){failures.push({id,mode,treatment,reason:String(e)});}
   finally{page.off('pageerror',onError);}
  }
 }
 await ctx.close();
}finally{await browser.close();}
const summarize=rows=>({rows,summary:{totals:{layoutErrors:rows.flatMap(r=>r.widths.flatMap(w=>w.scan.findings)).filter(f=>!f.exempt&&f.severity==='error').length,runtimeErrors:rows.reduce((n,r)=>n+r.runtimeErrors.length,0)}}});
const baseline=rows.filter(r=>r.treatment==='baseline'),comparisons=[];
for(const treatment of MEDIA_TREATMENTS.slice(1)){
 const candidate=rows.filter(r=>r.treatment===treatment);
 const paired=baseline.length===MEDIA_CASES.length*modes.length&&candidate.length===baseline.length;
 const details=[];
 for(const a of baseline){
  const b=candidate.find(r=>r.id===a.id&&r.mode===a.mode);if(!b)continue;
  for(const w of a.widths){
   const v=b.widths.find(x=>x.width===w.width);if(!v)continue;
   details.push({id:a.id,mode:a.mode,width:w.width,sameContent:sameMedia(w.media,v.media),
    beforeCrop:w.media.map(x=>x.cropPercent),afterCrop:v.media.map(x=>x.cropPercent),
    letterbox:v.media.map(x=>x.letterboxPercent),
    beforeHeight:w.media.map(x=>x.groupHeight),afterHeight:v.media.map(x=>x.groupHeight),
    invisibleCaptions:v.media.filter(x=>!x.captionVisible).length,overflow:v.media.filter(x=>x.horizontalOverflow).length,
    worsenedCrop:v.media.some((x,i)=>x.cropPercent>(w.media[i]?.cropPercent??-100)+1)});
  }
 }
 const diff=paired?compareReports(summarize(baseline),summarize(candidate)):null;
 const eligible=paired&&details.length===baseline.length*MEDIA_WIDTHS.length&&details.every(d=>d.sameContent&&!d.invisibleCaptions&&!d.overflow&&!d.worsenedCrop)&&diff.regressions.length===0&&diff.worsened.length===0&&diff.statusChanges.length===0&&diff.candidate.runtimeErrors===0;
 comparisons.push({treatment,paired,eligible,details,diff,humanReview:'pending'});
}
const complete=!failures.length&&rows.length===MEDIA_CASES.length*modes.length*MEDIA_TREATMENTS.length&&rows.every(r=>r.widths.length===MEDIA_WIDTHS.length&&!r.runtimeErrors.length);
const report={version:1,sourceSha:process.env.GITHUB_SHA??null,complete,failures,rows,comparisons,promotion:'not-approved'};
await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log('MEDIA_COMPOSITION '+JSON.stringify({complete,failures,rows:rows.length,comparisons:comparisons.map(({treatment,eligible,details,diff})=>({treatment,eligible,paired:details.length,regressions:diff?.regressions.length,worsened:diff?.worsened.length,layoutErrors:diff?.candidate.layoutErrors,maxCrop:Math.max(0,...details.flatMap(x=>x.afterCrop)),maxLetterbox:Math.max(0,...details.flatMap(x=>x.letterbox))}))}));
if(!complete)process.exitCode=1;
