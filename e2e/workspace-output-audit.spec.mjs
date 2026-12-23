import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {WORKSPACE_SPECIMENS,assembleWorkspaceSpecimen} from '../src/service/index.mjs';

// Audit the default canonical standalone, not the isolated visual-style scene.
// Keep measurements as review signals; intentional clipping and compact controls
// need a human/contextual judgement, not a blanket accessibility failure.
const captures=new Set([
 'agent-runs:approval','agent-runs:failed','topology:order','topology:isolated',
 'timeline:project','timeline:reservation','timeline:media','spatial:seat','spatial:facility','spatial:empty',
 'trade:product','trade:partial-order','trade:market','trade:ledger','trade:market-missing',
 'civic-learning:assessment','civic-learning:assessment-expired','civic-learning:visits','civic-learning:visits-restricted','civic-learning:applicants','civic-learning:civic-correction',
 'expression:layers','expression:matrix','expression:waveform-empty','expression:portfolio'
]);
const readable=new Set(['timeline:project','spatial:seat','trade:ledger','expression:matrix']);
const groups=[...new Set(WORKSPACE_SPECIMENS.map(p=>p.group))];
const sizes=[{width:1280,height:900},{width:390,height:844}];
// Preserve the released v1 bytes. Compare all v2 mobile cases without doubling
// the desktop matrix or the existing screenshot budget.
const cases=p=>[...sizes.map(viewport=>({version:1,viewport})),...(readable.has(p.id)?sizes:[sizes[1]]).map(viewport=>({version:2,viewport}))];
test('audit selection uses registered specimen IDs',()=>{
 const ids=new Set(WORKSPACE_SPECIMENS.map(p=>p.id));
 for(const id of [...captures,...readable])expect(ids.has(id),id).toBe(true);
 for(const group of groups)expect(WORKSPACE_SPECIMENS.some(p=>p.group===group&&captures.has(p.id)),group).toBe(true);
});
for(const group of groups)for(const mode of ['light','dark'])test('workspace output audit '+group+' '+mode,async({page},info)=>{
 test.setTimeout(180000);
 const report={schema:2,group,mode,review:'pending',rows:[]};
 const specimens=WORKSPACE_SPECIMENS.filter(p=>p.group===group);
 const errors=[];const onError=e=>errors.push(String(e.message??e));page.on('pageerror',onError);
 try{
  for(const p of specimens){
   const compiled=new Map();
   for(const {version,viewport} of cases(p)){
    if(!compiled.has(version))compiled.set(version,assembleWorkspaceSpecimen({version,id:p.id,mode}));
    const r=compiled.get(version);
    if(!r.ok){report.rows.push({id:p.id,version,viewport,render:'refused',errors:r.errors});continue;}
    errors.length=0;
    const row={id:p.id,version,viewport,render:'pending'};report.rows.push(row);
    try{
     await page.setViewportSize(viewport);await page.setContent(r.value.standalone);
     await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
     const metrics=await page.evaluate(()=>{
      const root=document.documentElement;
      const shown=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return b.width>0&&b.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]');};
      const identify=e=>({tag:e.tagName.toLowerCase(),id:e.id||null,role:e.getAttribute('role'),label:(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,100)});
      const controls=[...document.querySelectorAll('button,select,input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]),[role=button]')].filter(e=>shown(e)&&!e.disabled);
      const short=controls.filter(e=>e.getBoundingClientRect().height<43.5).map(e=>({...identify(e),height:Math.round(e.getBoundingClientRect().height*10)/10}));
      const grids=[...document.querySelectorAll('.kit-grid,.kit-lay-slot[data-flow=grid]')].filter(e=>shown(e)&&[...e.children].filter(shown).length>1).map(e=>{const children=[...e.children].filter(shown).map(c=>c.getBoundingClientRect());return {width:Math.round(e.getBoundingClientRect().width),narrowestChild:Math.round(Math.min(...children.map(b=>b.width))),sideBySide:children.some((a,i)=>children.slice(i+1).some(b=>Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1&&(a.right<=b.left+1||b.right<=a.left+1))),children:children.length};});
      const scrolls=[...document.querySelectorAll('main *,[role=region]')].filter(e=>shown(e)&&e.scrollWidth>e.clientWidth+1&&['auto','scroll'].includes(getComputedStyle(e).overflowX));
      return {clientWidth:root.clientWidth,scrollWidth:root.scrollWidth,documentHeight:root.scrollHeight,bodyTextLength:document.body.innerText.trim().length,visibleControls:controls.length,gridCount:grids.length,sideBySideGridCount:grids.filter(g=>g.sideBySide).length,narrowSideBySideGridCount:grids.filter(g=>g.sideBySide&&g.narrowestChild<180).length,gridExamples:grids.slice(0,12),shortControlCount:short.length,shortControlExamples:short.slice(0,12),localHorizontalScrollCount:scrolls.length,localScrollExamples:scrolls.slice(0,8).map(e=>({...identify(e),clientWidth:e.clientWidth,scrollWidth:e.scrollWidth}))};
     });
     Object.assign(row,{render:'rendered',metrics,rootOverflow:metrics.scrollWidth>metrics.clientWidth+1});
     if(captures.has(p.id)&&(version===1||readable.has(p.id))){
      const name=p.id.replace(':','-')+'-v'+version+'-'+mode+'-'+viewport.width+'.png';
      const path=info.outputPath(name);const fullPage=metrics.documentHeight<=6000;
      await page.screenshot({path,fullPage,animations:'disabled'});row.capture={name,fullPage};
      await info.attach(name,{path,contentType:'image/png'});
     }
     row.runtimeErrors=[...errors];
    }catch(e){row.render='error';row.error=String(e.message??e);row.runtimeErrors=[...errors];}
   }
  }
 }finally{
  page.off('pageerror',onError);
  // Body-only Playwright attachments were absent from the uploaded test-results ZIP.
  // Write an explicit file in outputPath before attaching it.
  report.mobileComparison=specimens.map(p=>{
   const a=report.rows.find(r=>r.id===p.id&&r.version===1&&r.viewport?.width===390);
   const b=report.rows.find(r=>r.id===p.id&&r.version===2&&r.viewport?.width===390);
   if(!a?.metrics||!b?.metrics)return {id:p.id,status:'unavailable'};
   return {id:p.id,status:'measured',v1:{rootOverflow:a.rootOverflow,narrowSideBySide:a.metrics.narrowSideBySideGridCount,documentHeight:a.metrics.documentHeight,runtimeErrors:a.runtimeErrors.length},v2:{rootOverflow:b.rootOverflow,narrowSideBySide:b.metrics.narrowSideBySideGridCount,documentHeight:b.metrics.documentHeight,runtimeErrors:b.runtimeErrors.length}};
  });
  const name='workspace-output-'+group+'-'+mode+'.json';
  const path=info.outputPath(name);
  await writeFile(path,JSON.stringify(report,null,2)+'\n','utf8');
  await info.attach(name,{path,contentType:'application/json'});
 }
 const expected=specimens.reduce((sum,p)=>sum+cases(p).length,0);
 expect(report.rows.length,'audit matrix completeness').toBe(expected);
 expect(report.rows.filter(r=>r.render!=='rendered').map(r=>({id:r.id,version:r.version,error:r.error??r.errors})),'assembly/render failures').toEqual([]);
 expect(report.rows.filter(r=>!r.metrics?.bodyTextLength).map(r=>r.id),'blank documents').toEqual([]);
 expect(report.mobileComparison.filter(r=>r.status!=='measured').map(r=>r.id),'mobile comparisons missing').toEqual([]);
 // rootOverflow, shortControlCount and runtimeErrors are reported, not hidden
 // or promoted to passing visual/accessibility scores. Review and triage first.
});
