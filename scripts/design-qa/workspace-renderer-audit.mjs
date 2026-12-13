import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {WORKSPACE_SPECIMENS,WORKSPACE_BOARDS,WORKSPACE_DOMAINS,assembleWorkspaceSpecimen,assembleWorkspaceBoard,compileBlueprint} from '../../src/service/index.mjs';
import {checkPage} from '../layout-quality/run.mjs';
import {auditCases,summarize} from './workspace-renderer-plan.mjs';
const revision=process.argv[3]??'baseline';
if(!['baseline','workspace-2'].includes(revision))throw Error('Unknown closed workspace revision');
const version=revision==='workspace-2'?2:1;
const out=resolve(process.argv[2]??'.qa/workspace-output');
await mkdir(out,{recursive:true});
const cases=auditCases(WORKSPACE_SPECIMENS,WORKSPACE_BOARDS),rows=[];
const sha=s=>createHash('sha256').update(s).digest('hex');
const browser=await chromium.launch();
let next=0;
function domProbe(){
 const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden],[inert]')};
 const label=e=>e.getAttribute('aria-label')||[...(e.getAttribute('aria-labelledby')??'').split(/\s+/)].map(id=>document.getElementById(id)?.textContent??'').join(' ').trim()||[...(e.labels??[])].map(l=>l.textContent).join(' ').trim()||e.textContent?.trim()||e.getAttribute('title')||e.getAttribute('alt')||'';
 const controls=[...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[tabindex]')].filter(e=>vis(e)&&!e.matches('[disabled],[aria-disabled=true]'));
 return {contentLength:document.body.innerText.trim().length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,height:document.documentElement.scrollHeight,controls:controls.length,unnamedControls:controls.filter(e=>!label(e)).length,headings:[...document.querySelectorAll('h1,h2,h3')].filter(vis).map(e=>({level:e.tagName,text:e.innerText.slice(0,120)})),duplicateIds:[...new Set([...document.querySelectorAll('[id]')].map(e=>e.id).filter((id,i,a)=>a.indexOf(id)!==i))]};
}
async function lane(){
 const context=await browser.newContext({reducedMotion:'reduce'});
 await context.route('**/*',r=>r.abort());
 const page=await context.newPage();
 try{for(let i=next++;i<cases.length;i=next++){
  const c=cases[i],row={key:c.key,id:c.id,kind:c.kind,status:'broken',replay:false,widths:[],runtimeErrors:[]};
  const onError=e=>row.runtimeErrors.push(String(e.message??e));page.on('pageerror',onError);
  try{
   const build=c.kind==='board'?assembleWorkspaceBoard:assembleWorkspaceSpecimen;
   const request={...c.request,version};
   const r=build(request);
   if(!r.ok)throw Error(JSON.stringify(r.errors));
   const value=r.value,replay=build(JSON.parse(JSON.stringify(request)));
   if(!replay.ok||replay.value.standalone!==value.standalone||JSON.stringify(replay.value)!==JSON.stringify(value))throw Error('Replay mismatch');
   if(c.kind==='specimen'&&!compileBlueprint(value.baseBlueprint).ok)throw Error('Base blueprint refused');
   row.replay=true;row.sha256=sha(value.standalone);row.htmlBytes=Buffer.byteLength(value.standalone);
   for(const width of c.widths){
    await page.emulateMedia({colorScheme:c.request.mode});
    await page.setViewportSize({width,height:1000});await page.setContent(value.standalone,{waitUntil:'load',timeout:20000});
    await page.evaluate(()=>document.fonts.ready);
    // Observe the emitted runtime, never patch the page under test.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const transforms=await Promise.all(page.frames().map(frame=>frame.evaluate(()=>({indexed:document.querySelectorAll('.timeline-interval[data-study-index]').length,ledgerNotes:document.querySelectorAll('.ledger-study-note').length,seatStates:[...document.querySelectorAll('.spatial-point')].map(e=>e.querySelector('span')?.textContent)}))));
    const [scan]=await checkPage(page,{widths:[width],height:1000,label:c.key});
    const dom=await page.evaluate(domProbe);
    let board;
    if(c.kind==='board'){
     const frames=page.locator('iframe');
     const facts=await frames.evaluateAll(fs=>fs.map(f=>({sandbox:f.getAttribute('sandbox'),title:f.title,source:!!f.srcdoc,isolated:f.contentDocument===null})));
     const children=page.frames().filter(f=>f!==page.mainFrame());
     const contents=await Promise.all(children.map(f=>f.evaluate(domProbe)));
     board={facts,contents,valid:facts.length===c.request.items.length&&contents.length===facts.length&&facts.every(f=>f.sandbox==='allow-scripts'&&f.title&&f.source&&f.isolated)&&contents.every(f=>f.contentLength>0)};
    }
    // Keyboard smoke records focus reachability; no arbitrary activation or claim
    // of semantic task success. Full per-domain interaction tests remain separate.
    const focus=[];
    for(let j=0;j<8;j++){
     await page.keyboard.press('Tab');
     focus.push(await page.evaluate(()=>{const e=document.activeElement;return {tag:e?.tagName??null,role:e?.getAttribute('role')??null,label:(e?.getAttribute('aria-label')??e?.textContent??'').trim().slice(0,80)}}));
    }
    await page.evaluate(()=>window.scrollTo(0,0));
    const screenshot=c.key+'--'+width+'.png';
    await page.screenshot({path:resolve(out,screenshot),animations:'disabled',timeout:20000});
    const details=[];
    if(c.kind==='specimen'&&(c.id.startsWith('timeline:')||c.id==='trade:ledger')){
     const target=page.locator(c.id.startsWith('timeline:')?'.timeline-view':'.ledger-view');
     for(let j=0;j<await target.count();j++){
      const file=c.key+'--'+width+'--detail-'+j+'.png';
      await target.nth(j).screenshot({path:resolve(out,file),animations:'disabled',timeout:20000});
      details.push(file);
     }
    }
    row.widths.push({width,scan,dom,focus,board,screenshot,transforms,details});
   }
   row.status='rendered';
  }catch(e){row.reason=String(e.message??e);}
  finally{page.off('pageerror',onError);rows[i]=row;console.log(c.key,row.status);}
 }}finally{await context.close();}
}
try{await Promise.all([lane(),lane(),lane()]);}finally{await browser.close();}
const summary=summarize(cases,rows.filter(Boolean));
const domains=WORKSPACE_DOMAINS.map(d=>({id:d.id,relation:d.relation,specimens:d.specimens,measured:d.specimens.filter(id=>rows.filter(r=>r.id===id&&r.kind==='specimen'&&r.status==='rendered'&&r.replay&&!r.runtimeErrors.length).length===2),legacyPath:d.legacyPath}));
await writeFile(resolve(out,'report.json'),JSON.stringify({version:1,sourceSha:process.env.GITHUB_SHA??null,summary,domains,rows,revision,review:'pending',scope:'synthetic specimen and isolated board output, not domain task completion'},null,2)+'\n');
const escape=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
await writeFile(resolve(out,'index.html'),'<!doctype html><html lang="ko"><meta charset="utf-8"><title>Workspace output evidence</title><style>body{font:16px system-ui;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}img{width:100%;height:auto;border:1px solid #999}h2{font-size:16px}p{overflow-wrap:anywhere}</style><h1>Workspace output evidence</h1><p>'+escape(JSON.stringify(summary))+'</p><main>'+rows.flatMap(r=>r.widths.map(w=>'<section><h2>'+escape(r.key)+' · '+w.width+'px</h2><a href="'+w.screenshot+'"><img loading="lazy" src="'+w.screenshot+'" alt="'+escape(r.key)+'"></a><p>overflow '+w.dom.overflow+' · controls '+w.dom.controls+' · diagnostics '+w.scan.findings.length+'</p></section>')).join('')+'</main></html>');
console.log('WORKSPACE_OUTPUT '+JSON.stringify(summary));
if(!summary.complete||summary.boardBoundaryFailures)process.exitCode=1;
