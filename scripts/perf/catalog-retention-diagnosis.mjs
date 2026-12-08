import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {summarizeDetachedHeap} from './heap-detachment-summary.mjs';

const [base,out='perf-evidence/catalog-retention']=process.argv.slice(2);
if(!base)throw Error('Pass a production server URL');
await mkdir(out,{recursive:true});
const rounds=96,warmup=3,checkpoints=new Set([0,6,24,48,72,96]);
const browser=await chromium.launch();
const reports=[];
async function heapSummary(session){
  const chunks=[];
  const onChunk=({chunk})=>chunks.push(chunk);
  session.on('HeapProfiler.addHeapSnapshotChunk',onChunk);
  try{
    await session.send('HeapProfiler.collectGarbage');
    await session.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false});
    return summarizeDetachedHeap(JSON.parse(chunks.join('')));
  }finally{session.off('HeapProfiler.addHeapSnapshotChunk',onChunk);}
}
async function metrics(page,session){
  // Count connected nodes separately from CDP's renderer-wide counter.
  // Traverse open shadow roots too; closed shadow and other documents remain
  // outside this count, so do not subtract it as a literal detached count.
  const visible=await page.evaluate(()=>{
    const tags={};let connected=0;
    const walk=root=>{
      const w=document.createTreeWalker(root,NodeFilter.SHOW_ALL);
      let node=root;
      while(node){
        connected++;
        const key=node.nodeName;tags[key]=(tags[key]??0)+1;
        if(node.nodeType===1&&node.shadowRoot)walk(node.shadowRoot);
        node=w.nextNode();
      }
    };
    walk(document);
    return {connected,tags,historyLength:history.length};
  });
  await session.send('HeapProfiler.collectGarbage');
  const [heap,dom]=await Promise.all([session.send('Runtime.getHeapUsage'),session.send('Memory.getDOMCounters')]);
  return {...visible,heapBytes:heap.usedSize,documents:dom.documents,nodes:dom.nodes,jsEventListeners:dom.jsEventListeners};
}
try{
  for(const driver of ['locator','history']){
    const context=await browser.newContext({viewport:{width:390,height:844},baseURL:base});
    const page=await context.newPage(),session=await context.newCDPSession(page);
    const report={driver,rounds,warmup,samples:[],actions:[],heap:{},errors:[]};
    reports.push(report);
    page.on('pageerror',e=>report.errors.push(String(e)));
    const panel=page.getByTestId('components-list');
    const urls={charts:'/components?category=charts',buttons:'/components?category=buttons',search:'/components?category=buttons&q=bubble',page2:'/components?category=charts&page=2'};
    // Both drivers perform identical route transitions and history reversal.
    // Direct history avoids locator click/actionability/focus overhead, but
    // still executes the production Next history integration and React effects.
    async function ready(name){
      const path=urls[name];
      await page.waitForFunction(({path,name})=>{
        const panel=document.querySelector('[data-testid="components-list"]');
        if(location.pathname+location.search!==path||panel?.getAttribute('aria-busy')!=='false')return false;
        const charts=panel.querySelectorAll('[data-presentation="chart"]').length;
        return name==='charts'?charts===24&&panel.dataset.loadedPage==='1':name==='page2'?charts===20&&panel.dataset.loadedPage==='2':name==='search'?charts>0:!!panel.querySelector('[data-presentation="compact"]');
      },{path,name});
    }
    const action=async(name,click,back=false)=>{
      if(driver==='locator'){
        if(back)await page.goBack();else await click();
      }else if(back)await page.evaluate(()=>history.back());
      else await page.evaluate(url=>history.pushState(null,'',url),urls[name]);
      await ready(name);
    };
    const cycle=async detailed=>{
      const step=async(name,click,back=false)=>{
        await action(name,click,back);
        if(detailed)report.actions.push({step:name+(back?'-back':''),...await metrics(page,session)});
      };
      await step('buttons',()=>page.getByRole('tab',{name:/버튼/}).click());
      await step('search',async()=>{await page.getByRole('searchbox',{name:'검색'}).fill('bubble');await page.getByRole('button',{name:'검색',exact:true}).click();});
      await step('charts',()=>page.getByRole('tab',{name:/차트/}).click());
      await step('page2',()=>page.getByRole('button',{name:'다음',exact:true}).click());
      for(const name of ['charts','search','buttons','charts'])await step(name,null,true);
    };
    try{
      await page.goto(urls.charts);await ready('charts');
      for(let i=0;i<warmup;i++)await cycle(false);
      await page.waitForLoadState('networkidle');
      report.samples.push({round:0,...await metrics(page,session)});
      report.heap.start=await heapSummary(session);
      for(let i=1;i<=rounds;i++){
        await cycle(i===1||i===rounds);
        if(checkpoints.has(i)){
          await page.waitForLoadState('networkidle');
          report.samples.push({round:i,...await metrics(page,session)});
        }
      }
      report.heap.end=await heapSummary(session);
      expect(report.errors).toEqual([]);
      expect(report.samples.at(-1).historyLength).toBe(report.samples[0].historyLength);
      await expect(panel.locator('[data-presentation="chart"]')).toHaveCount(24);
      const first=report.samples[0],last=report.samples.at(-1);
      console.log(JSON.stringify({catalogRetention:{driver,samples:report.samples.map(({tags,...s})=>s),detachedStart:report.heap.start.detachedCount,detachedEnd:report.heap.end.detachedCount,detachedNames:report.heap.end.detachedNames,incoming:report.heap.end.incoming,connectedDelta:last.connected-first.connected}}));
    }finally{
      await session.detach();await context.close();
      await writeFile(join(out,driver+'.json'),JSON.stringify(report,null,2)+'\n');
    }
  }
}finally{await browser.close();}
