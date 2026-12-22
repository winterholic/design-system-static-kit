import {test,expect} from '@playwright/test';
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
test('audit selection uses registered specimen IDs',()=>{
 const ids=new Set(WORKSPACE_SPECIMENS.map(p=>p.id));
 for(const id of [...captures,...readable])expect(ids.has(id),id).toBe(true);
 for(const group of groups)expect(WORKSPACE_SPECIMENS.some(p=>p.group===group&&captures.has(p.id)),group).toBe(true);
});
for(const group of groups)for(const mode of ['light','dark'])test('workspace output audit '+group+' '+mode,async({page},info)=>{
 test.setTimeout(180000);
 const report={schema:1,group,mode,review:'pending',rows:[]};
 const specimens=WORKSPACE_SPECIMENS.filter(p=>p.group===group);
 const errors=[];const onError=e=>errors.push(String(e.message??e));page.on('pageerror',onError);
 try{
  for(const p of specimens)for(const version of readable.has(p.id)?[1,2]:[1]){
   const r=assembleWorkspaceSpecimen({version,id:p.id,mode});
   if(!r.ok){report.rows.push({id:p.id,version,render:'refused',errors:r.errors});continue;}
   for(const viewport of sizes){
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
      const scrolls=[...document.querySelectorAll('main *,[role=region]')].filter(e=>shown(e)&&e.scrollWidth>e.clientWidth+1&&['auto','scroll'].includes(getComputedStyle(e).overflowX));
      return {clientWidth:root.clientWidth,scrollWidth:root.scrollWidth,documentHeight:root.scrollHeight,bodyTextLength:document.body.innerText.trim().length,visibleControls:controls.length,shortControlCount:short.length,shortControlExamples:short.slice(0,12),localHorizontalScrollCount:scrolls.length,localScrollExamples:scrolls.slice(0,8).map(e=>({...identify(e),clientWidth:e.clientWidth,scrollWidth:e.scrollWidth}))};
     });
     Object.assign(row,{render:'rendered',metrics,rootOverflow:metrics.scrollWidth>metrics.clientWidth+1});
     if(captures.has(p.id)){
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
  await info.attach('workspace-output-'+group+'-'+mode+'.json',{body:JSON.stringify(report,null,2),contentType:'application/json'});
 }
 const expected=specimens.reduce((sum,p)=>sum+sizes.length*(readable.has(p.id)?2:1),0);
 expect(report.rows.length,'audit matrix completeness').toBe(expected);
 expect(report.rows.filter(r=>r.render!=='rendered').map(r=>({id:r.id,version:r.version,error:r.error??r.errors})),'assembly/render failures').toEqual([]);
 expect(report.rows.filter(r=>!r.metrics?.bodyTextLength).map(r=>r.id),'blank documents').toEqual([]);
 // rootOverflow, shortControlCount and runtimeErrors are reported, not hidden
 // or promoted to passing visual/accessibility scores. Review and triage first.
});
