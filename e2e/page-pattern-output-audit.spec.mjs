import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {PURPOSES,pagePatternsFor} from '../src/platform/page-content.mjs';
import {checkPage} from '../scripts/layout-quality/run.mjs';

const widths=[320,390,768,1280];
const modes=['light','dark'];
const include=['standalone','css','blueprint','manifest'];
const digest=text=>createHash('sha256').update(text).digest('hex');
const routes=Object.entries(PURPOSES).flatMap(([purpose,def])=>def.patterns.map(pattern=>({purpose,pattern})));
for(const pattern of pagePatternsFor('work-dashboard','mobile-app').filter(p=>!PURPOSES['work-dashboard'].patterns.includes(p))){
  routes.push({purpose:'work-dashboard',pattern,domainContext:'mobile-app',...(pattern==='mobile-navigation'?{
    context:'listing',content:{title:'나의 지도',list:{title:'저장한 장소',items:[{title:'북쪽 산책길',description:'저장한 산책 코스입니다.'}]}}
  }:pattern==='mobile-form'?{
    context:'auth',content:{title:'연락처 추가',form:{title:'연락처 등록',fields:[{id:'phone',label:'휴대전화',type:'tel'}],submitLabel:'연락처 저장'}}
  }:{})});
}
const revisions=['released-default','responsive-3'];
const diagnostics=errors=>(errors??[]).map(({code,path,message})=>({code,path,message}));

// Compare the same resolved Blueprint, not independently selected material candidates.
test('registered page patterns are represented exactly once',()=>{
  expect(new Set(routes.map(r=>r.pattern)).size).toBe(routes.length);
  expect(routes.length).toBeGreaterThanOrEqual(11);
});
for(const route of routes)for(const mode of modes)test('page pattern quality '+route.pattern+' '+mode,async({browser},info)=>{
  test.setTimeout(120000);
  const report={schema:1,route,mode,widths,revisions,review:'pending',rows:[]};
  const ctx=await browser.newContext({colorScheme:mode,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.abort());
  try{
    const req={...route,mode,candidates:1};
    const result=assembleDesign(req,{include});
    if(!result.ok){report.assembly={status:'refused',errors:diagnostics(result.errors)};return;}
    const candidate=result.value.candidates[0];
    report.assembly={status:'rendered',pattern:result.value.plan.pattern,quality:candidate.quality};
    expect(result.value.plan.pattern).toBe(route.pattern);
    const original=candidate.value;
    const originalBlueprint=structuredClone(original.blueprint);
    for(const revision of revisions){
      const blueprint=structuredClone(originalBlueprint);
      if(revision==='responsive-3')blueprint.materials.renderRevision=revision;
      const row={revision,status:'pending',scans:[],runtimeErrors:[]};
      report.rows.push(row);
      const compiled=compileBlueprint(blueprint,{include:['html','css','manifest']});
      if(!compiled.ok){row.status='refused';row.errors=diagnostics(compiled.errors);continue;}
      const v=compiled.value;
      row.sha256=digest(v.html);
      row.replay=compileBlueprint(JSON.parse(JSON.stringify(blueprint)),{include:['html','css']}).value?.html===v.html;
      if(revision==='released-default')expect(v.html).toBe(original.standalone);
      const page=await ctx.newPage();
      page.on('pageerror',e=>row.runtimeErrors.push(String(e.message??e)));
      try{
        await page.setContent(v.html,{waitUntil:'load'});
        for(const width of widths){
          const [scan]=await checkPage(page,{widths:[width],height:900,label:route.pattern+'-'+mode+'-'+revision});
          const metrics=await page.evaluate(()=>({
            clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,
            height:document.documentElement.scrollHeight,textLength:document.body.innerText.trim().length,
            headings:[...document.querySelectorAll('h1,h2')].map(e=>e.textContent.trim()).slice(0,12),
            duplicateIds:[...document.querySelectorAll('[id]')].map(e=>e.id).filter((id,i,a)=>a.indexOf(id)!==i)
          }));
          const entry={width,scan,metrics};row.scans.push(entry);
          // Two representative widths per revision; retain full-page proof unless very tall.
          if(width===390||width===1280){
            const name=route.pattern+'-'+mode+'-'+revision+'-'+width+'.png';
            const path=info.outputPath(name),fullPage=metrics.height<=6000;
            await page.screenshot({path,fullPage,animations:'disabled'});entry.capture={name,fullPage};
            await info.attach(name,{path,contentType:'image/png'});
          }
        }
        row.status='rendered';
      }finally{await page.close();}
    }
    expect(original.blueprint).toEqual(originalBlueprint);
  }finally{
    await ctx.close();
    const name=route.pattern+'-'+mode+'-audit.json',path=info.outputPath(name);
    await writeFile(path,JSON.stringify(report,null,2)+'\n','utf8');
    await info.attach(name,{path,contentType:'application/json'});
    // Refusals are retained in the artifact and never treated as successful renders.
    expect(report.assembly?.status,'registered pattern assembly').toBe('rendered');
    expect(report.rows.map(r=>r.status)).toEqual(revisions.map(()=> 'rendered'));
    for(const row of report.rows){
      expect(row.replay,'exact HTML replay').toBe(true);
      expect(row.scans.map(s=>s.width)).toEqual(widths);
      expect(row.runtimeErrors,'runtime errors').toEqual([]);
      for(const {scan,metrics} of row.scans){
        expect(Object.values(scan.scanned??{}).some(n=>n>0),'nonempty layout scan').toBe(true);
        expect(metrics.textLength,'nonempty rendered document').toBeGreaterThan(0);
      }
    }
    // Findings (including root overflow and duplicate ids) remain review signals
    // in the JSON; do not silently waive them or claim a human visual pass.
  }
});
