#!/usr/bin/env node
import {chromium, expect} from '@playwright/test';
import {performance} from 'node:perf_hooks';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {parseArgs} from 'node:util';
import {summarizeEntryResources} from './resource-timing.mjs';

const {values} = parseArgs({options:{url:{type:'string'},out:{type:'string'},commit:{type:'string'},runs:{type:'string',default:'3'},extended:{type:'boolean',default:false},stress:{type:'boolean',default:false},redesign:{type:'boolean',default:false}}});
if (!values.url || !values.out || !values.commit) throw Error('Use --url --out --commit [--runs]');
const base=values.url.replace(/\/$/,'');
const runs=Math.max(3,Number(values.runs)||3);
const profile=values.stress?'mobile-cpu4x':'standard';
const median=xs=>{const a=xs.toSorted((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;};
async function counters(){
  const r=await fetch(base+'/api/dev/perf-counters',{cache:'no-store'});
  if(!r.ok)throw Error('Performance counters unavailable: '+r.status);
  const body=await r.json();
  if(!body.enabled)throw Error('Set DSK_PERF_METRICS=1 on the production server');
  return body.counters;
}
// Track actual requests, including lazy images and child frames. Playwright's
// navigation-level networkidle state is not a reliable per-action barrier.
function requestTracker(page){
  const pending=new Map();
  let lastActivity=performance.now();
  page.on('request',request=>{
    pending.set(request,{url:request.url(),type:request.resourceType()});
    lastActivity=performance.now();
  });
  const finish=request=>{pending.delete(request);lastActivity=performance.now();};
  page.on('requestfinished',finish);
  page.on('requestfailed',finish);
  return {
    pending:()=>[...pending.values()],
    async settle(){
      const deadline=performance.now()+15000;
      while(performance.now()<deadline){
        if(!pending.size&&performance.now()-lastActivity>=500)return true;
        await new Promise(resolve=>setTimeout(resolve,50));
      }
      return false;
    },
  };
}
// Chromium counters supplement UI-ready time with actual renderer work.
// Counters are sampled across the same settled interaction interval.
const durationMetrics = ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration'];
const countMetrics = ['LayoutCount','RecalcStyleCount'];
async function rendererMetrics(session){
  const {metrics}=await session.send('Performance.getMetrics');
  return Object.fromEntries(metrics.map(({name,value})=>[name,value]));
}
function rendererDelta(before,after){
  const result={};
  for(const key of [...durationMetrics,...countMetrics]){
    if(Number.isFinite(before[key])&&Number.isFinite(after[key])&&after[key]>=before[key])
      result[key+(durationMetrics.includes(key)?'Ms':'')]=Math.round((after[key]-before[key])*(durationMetrics.includes(key)?1000:1)*100)/100;
  }
  for(const key of ['JSHeapUsedSize','Nodes','Documents'])if(Number.isFinite(after[key]))result[key]=after[key];
  return result;
}
// A fixed-duration, reversible document scroll measures delivered animation
// frame intervals, not display FPS or touch-input latency. Short pages are
// explicitly marked non-scrollable instead of reporting an artificial zero.
async function scrollProbe(page,{cycles=1,legMs=650,full=false}={}){
  return page.evaluate(async({cycles,legMs,full})=>{
    const root=document.scrollingElement;
    if(!root)return {scrollable:false};
    const max=Math.max(0,root.scrollHeight-root.clientHeight);
    if(max<100)return {scrollable:false,rangePx:max};
    const original=root.scrollTop;
    const from=full?0:Math.min(original,max);
    const target=full?max:from<max/2?Math.min(max,from+1600):Math.max(0,from-1600);
    const down=[],up=[];
    let distancePx=0;
    const move=(start,end)=>new Promise(resolve=>{
      let first=null,last=null;
      const frames=end>start?down:up;
      let previous=root.scrollTop;
      function tick(now){
        if(first===null)first=now;
        if(last!==null)frames.push(now-last);
        last=now;
        const progress=Math.min(1,(now-first)/legMs);
        root.scrollTo({top:start+(end-start)*progress,behavior:'instant'});
        distancePx+=Math.abs(root.scrollTop-previous);
        previous=root.scrollTop;
        if(progress<1)requestAnimationFrame(tick);else resolve();
      }
      requestAnimationFrame(tick);
    });
    try{
      if(full)root.scrollTo({top:0,behavior:'instant'});
      for(let i=0;i<cycles;i++){await move(from,target);await move(target,from);}
    }finally{root.scrollTo({top:original,behavior:'instant'});}
    const all=[...down,...up];
    const p95=frames=>{const sorted=frames.toSorted((a,b)=>a-b);return frames.length?Math.round(sorted[Math.ceil(sorted.length*.95)-1]*100)/100:null;};
    const slow=frames=>frames.filter(ms=>ms>33.34).length;
    return {scrollable:true,rangePx:max,distancePx:Math.round(distancePx),cycles,legMs,frameSamples:all.length,
      p95FrameMs:p95(all),slowFrames:slow(all),maxFrameMs:all.length?Math.round(Math.max(...all)*100)/100:null,
      downSamples:down.length,upSamples:up.length,downP95FrameMs:p95(down),upP95FrameMs:p95(up),downSlowFrames:slow(down),upSlowFrames:slow(up)};
  },{cycles,legMs,full});
}
// Entry resource costs are browser observations, not the complete build
// output or isolated React hydration/paint duration. Keep cache hits and
// unavailable timing sizes distinguishable.
async function entryResources(page){return page.evaluate(summarizeEntryResources);}
async function retainedMemory(session){
  // Diagnostic only: forced GC after identical route checkpoints, not peak
  // memory or a leak verdict. CDP reports the attached Chromium renderer.
  await session.send('HeapProfiler.collectGarbage');
  const [heap,dom]=await Promise.all([session.send('Runtime.getHeapUsage'),session.send('Memory.getDOMCounters')]);
  return {heapBytes:heap.usedSize,documents:dom.documents,nodes:dom.nodes,jsEventListeners:dom.jsEventListeners};
}
const scenarios=[
  {id:'explore-compare',path:'/explore/materials',ready:'[data-testid="compare-result"]',act:async(page,step)=>{
    await step('axis-switch',async()=>{
      await page.getByRole('combobox',{name:'비교할 축'}).selectOption('surface');
      await page.getByRole('button',{name:'조건 적용하고 비교'}).click();
      await expect(page.getByTestId('compare-results')).toHaveAttribute('data-axis','surface',{timeout:120000});
      await expect(page.getByTestId('compare-result')).toHaveCount(2);
    });
  }},
  {id:'studio-swap',path:'/studio/assemble?purpose=work-dashboard&step=swap&c_title=Performance%20fixture',ready:'#s-palette',act:async(page,step)=>{
    await step('device-switch',async()=>{
      await page.getByRole('link',{name:'모바일 390',exact:true}).click();
      await expect(page.getByTestId('swap-preview').locator('img')).toHaveAttribute('width','390',{timeout:120000});
      await expect(page).toHaveURL(/device=390/);
    });
    // Exact interaction that exceeded the existing Web 5s assertion.
    // Extended checkpoints support the same context selector; historical mode
    // remains comparable without introducing a new mandatory action.
    if(values.extended)await step('domain-context-erp',async()=>{
      const trigger=page.locator('#s-domain-context');
      await trigger.click();
      const responsePromise=page.waitForResponse(response=>{
        const url=new URL(response.url());
        return url.pathname==='/studio/assemble'&&url.searchParams.get('domainContext')==='erp'&&response.request().headers().rsc==='1';
      });
      const started=performance.now();
      await page.getByRole('option',{name:'ERP 업무 화면',exact:true}).click();
      const response=await responsePromise;
      const firstRscMs=Math.round(performance.now()-started);
      if(!response.ok())throw Error('ERP RSC '+response.status());
      await expect(trigger).toHaveAttribute('data-value','erp',{timeout:120000});
      await expect(page.getByTestId('swap-preview')).toBeVisible();
      return {firstRscMs};
    });
  }},
  {id:'studio-erp',path:'/studio/assemble?purpose=work-dashboard&step=swap&domainContext=erp',ready:'#s-shell',act:async(page,step)=>{
    const trigger=page.locator('#s-shell');
    const target=page.getByRole('listbox').locator('[data-value="sidebar"]');
    await step('shell-open-and-check',async()=>{
      await trigger.click();await target.waitFor({state:'visible'});
      if(await target.getAttribute('data-option-verdict')==='pending')
        await expect(target).toHaveAttribute('data-option-verdict','checked',{timeout:120000});
      else if(await trigger.getAttribute('data-verdict-status')==='pending'||await trigger.getAttribute('data-verdict-status')==='checking')
        await expect(trigger).toHaveAttribute('data-verdict-status','ready',{timeout:120000});
      await expect(target).not.toHaveAttribute('aria-disabled','true');
    });
    await step('shell-select',async()=>{
      await target.click();await expect(trigger).toHaveAttribute('data-value','sidebar',{timeout:120000});
      await expect(page).toHaveURL(/shell=sidebar/);
      await expect(page.getByTestId('swap-preview')).toBeVisible();
    });
  }},
  {id:'purpose-pricing',path:'/components/purpose/card/pricing',ready:'#q-type',act:async(page,step)=>{
    await step('type-open-and-check',async()=>{
      await page.locator('#q-type').click();
      const target=page.getByRole('listbox').locator('[data-value="doc-exp-mixed-serif"]');
      await target.waitFor({state:'visible'});
      await target.evaluate(el=>el.scrollIntoView({block:'center'}));
      if(await target.getAttribute('data-option-verdict')==='pending')
        await expect(target).toHaveAttribute('data-option-verdict','checked',{timeout:120000});
      // A rejected Core choice is a valid verdict, not a timing failure.
    });
    await page.locator('#q-type').press('Escape');
  }},
  {id:'palette-library',path:'/materials/palettes',ready:'[data-testid="palette-list"] > li',act:async(page,step)=>{
    await step('palette-search',async()=>{
      await page.getByRole('searchbox').fill('zinc');
      await expect(page.getByTestId('palette-list').locator('[data-palette="zinc-minimal"]')).toBeVisible({timeout:120000});
      await expect(page).toHaveURL(/q=zinc/);
    });
  }},
];
// The redesigned exhibition is newer than the fixed historical baseline.
// Measure these routes on current explicitly; do not fabricate a before row.
if(values.extended||values.stress)scenarios.push(
  {id:'chart-catalog',path:'/components?category=charts',ready:'[data-testid="components-list"][aria-busy="false"] [data-presentation="chart"]',act:async(page,step)=>{
    const search=page.getByRole('searchbox',{name:'검색'});
    await step('draft-search',async()=>{
      await search.pressSequentially('chart',{delay:20});
      await expect(search).toHaveValue('chart');
      await expect(page.getByTestId('components-list').locator('[data-presentation="chart"]').first()).toBeVisible();
      await search.clear();
    });
    const roundtrip=async()=>{
      const panel=page.getByTestId('components-list');
      const tabs=page.getByRole('tablist',{name:'컴포넌트 카테고리'});
      for(let i=0;i<3;i++){
        await tabs.getByRole('tab',{name:/버튼/}).click();
        await expect(page).toHaveURL(/category=buttons/);
        await expect(panel.locator('[data-presentation="compact"]').first()).toBeVisible();
        await expect(panel).toHaveAttribute('aria-busy','false');
        await tabs.getByRole('tab',{name:/차트/}).click();
        await expect(page).toHaveURL(/category=charts/);
        await expect(panel.locator('[data-presentation="chart"]').first()).toBeVisible();
        await expect(panel).toHaveAttribute('aria-busy','false');
      }
    };
    await step('catalog-roundtrip',roundtrip);
    await step('catalog-roundtrip-warm',roundtrip);
  }},
  {id:'button-specimens',path:'/components/button-control?tab=variants',ready:'[data-testid="specimen-gallery"] [data-specimen]',act:async(page,step)=>{
    const cells=page.getByTestId('specimen-gallery').locator('[data-specimen]');
    await step('first-specimen',async()=>{
      await cells.first().scrollIntoViewIfNeeded();
      await expect(cells.first().locator('iframe')).toBeVisible({timeout:120000});
    });
    await step('visit-last-specimen',async()=>{
      await cells.last().scrollIntoViewIfNeeded();
      await expect(cells.last()).toHaveAttribute('data-preview-mounted','true',{timeout:120000});
      await cells.first().scrollIntoViewIfNeeded();
      await expect(cells.first().locator('iframe')).toBeVisible();
    });
  }},
);
// Compare the actual pre-redesign and redesigned journeys, not equivalent-looking
// screenshots or an arbitrary old Core performance checkpoint.
const redesignScenarios=[
  {id:'exhibition-home',path:'/',ready:'h1',act:async(page,step)=>{
    await step('open-exhibition',async()=>{
      await page.locator('a[href="/explore"]').first().click();
      await expect(page).toHaveURL(/\/explore(?:\?|$)/);
      await expect(page.locator('a[href="/explore/saas-landing"]').first()).toBeVisible();
    });
    await step('detail-and-back',async()=>{
      await page.locator('a[href="/explore/saas-landing"]').first().click();
      await expect(page).toHaveURL(/\/explore\/saas-landing$/);
      await expect(page.getByRole('link',{name:'Studio에서 열기'})).toBeVisible();
      await page.goBack();
      await expect(page.locator('a[href="/explore/saas-landing"]').first()).toBeVisible();
    });
  }},
  {id:'exhibition-gallery',path:'/explore',ready:'a[href="/explore/saas-landing"]',act:async(page,step)=>{
    await step('gallery-detail',async()=>{
      await page.locator('a[href="/explore/saas-landing"]').first().click();
      await expect(page.getByRole('link',{name:'Studio에서 열기'})).toBeVisible();
    });
    await step('gallery-back',async()=>{
      await page.goBack();
      await expect(page.locator('a[href="/explore/saas-landing"]').first()).toBeVisible();
    });
  }},
  {id:'palette-to-preview',path:'/materials/palettes',ready:'[data-testid="palette-list"] > li',act:async(page,step)=>{
    const card=page.getByTestId('palette-list').locator('[data-palette="ocean-cool"]');
    await step('palette-filter',async()=>{
      await page.getByRole('searchbox').fill('ocean-cool');
      await expect(card).toBeVisible();
      await expect(page).toHaveURL(url=>url.searchParams.get('q')==='ocean-cool');
    });
    await step('palette-to-sets',async()=>{
      await card.click();
      await expect(page).toHaveURL(url=>url.searchParams.get('palette')==='ocean-cool');
      await expect(page.getByTestId('set-list').locator('[data-set="standard"]')).toBeVisible();
      // This is the real user-visible browse state. The older page also pays
      // for the automatic assembly; report that, not a hypothetical no-preview path.
      return {previewAlreadyMounted:await page.getByTestId('token-preview').count()>0};
    });
    await step('explicit-set-to-preview',async()=>{
      await page.getByTestId('set-list').locator('[data-set="standard"] a').click();
      await expect(page).toHaveURL(url=>url.searchParams.get('set')==='standard');
      const preview=page.getByTestId('token-preview');
      await expect(preview).toHaveAttribute('data-color-source','core');
      return {request:JSON.parse(await preview.getAttribute('data-core-request'))};
    });
    await step('preview-to-tokens',async()=>{
      await page.getByRole('tab',{name:'전체 색상 토큰'}).click();
      await expect(page.getByTestId('color-token-list')).toBeVisible();
      await expect(page.getByRole('link',{name:'Studio 시작'})).toHaveAttribute('href',/palette=ocean-cool.*set=standard/);
    });
  }},
  {id:'studio-redesign',path:'/studio/assemble?purpose=work-dashboard&step=swap',ready:'[data-testid="swap-preview"] img',act:async(page,step)=>{
    const preview=page.getByTestId('swap-preview');
    const initial=await preview.getAttribute('data-request');
    await step('device-switch',async()=>{
      await page.getByRole('link',{name:'모바일 390',exact:true}).click();
      await expect(preview.locator('img')).toHaveAttribute('width','390');
      await expect.poll(()=>preview.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
      await expect(preview).toHaveAttribute('data-request',initial);
    });
    await step('device-back',async()=>{
      await page.getByRole('link',{name:'데스크톱 1280',exact:true}).click();
      await expect(preview.locator('img')).toHaveAttribute('width','1280');
      await expect.poll(()=>preview.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
      await expect(preview).toHaveAttribute('data-request',initial);
    });
  }},
];
const selectedScenarios=values.redesign
  ? (values.stress?redesignScenarios.filter(s=>s.id!=='exhibition-home'):redesignScenarios)
  : values.stress?scenarios.filter(s=>['chart-catalog','palette-library','purpose-pricing','studio-swap'].includes(s.id)):scenarios;
const viewports=values.stress?[{width:390,height:844}]:[{width:390,height:844},{width:1280,height:800}];
const observations=[];
const browser=await chromium.launch({headless:true});
try{
  for(const viewport of viewports)for(const scenario of selectedScenarios)for(let run=1;run<=runs;run++){
    // Separate browser contexts; server process/cache remains warm across
    // samples. Only the first navigation of the process is server-cold.
    const context=await browser.newContext({viewport});
    await context.addInitScript(()=>performance.setResourceTimingBufferSize(2000));
    const page=await context.newPage();page.setDefaultTimeout(120000);page.setDefaultNavigationTimeout(120000);
    const session=await context.newCDPSession(page);
    await session.send('Performance.enable');
    if(values.stress)await session.send('Emulation.setCPUThrottlingRate',{rate:4});
    const network=requestTracker(page);
    let requests=[];
    page.on('request',r=>requests.push({url:r.url(),type:r.resourceType(),rsc:r.headers().rsc==='1'}));
    const step=async(action,fn)=>{
      const preSettled=await network.settle();
      const pendingBefore=network.pending();
      const before=await counters();requests=[];
      const memoryBefore=action.startsWith('catalog-roundtrip')?await retainedMemory(session):null;
      const beforeRenderer=await rendererMetrics(session);
      const start=performance.now();
      const detail=await fn();
      const readyMs=Math.round(performance.now()-start);
      const postSettled=await network.settle();
      const pendingAfter=network.pending();
      const settled=preSettled&&postSettled;
      const after=await counters();
      const afterRenderer=await rendererMetrics(session);
      const sample={scenario:scenario.id,viewport:viewport.width,run,action,readyMs,settled,preSettled,postSettled,
        ...(!settled?{pendingBefore,pendingAfter}:{}),
        requests:requests.length,rscRequests:requests.filter(r=>r.rsc).length,
        svgRequests:requests.filter(r=>{const url=new URL(r.url);return url.pathname.endsWith('.svg')||url.searchParams.get('part')==='svg';}).length,
        studioPreviewWidths:requests.flatMap(r=>{const url=new URL(r.url);return url.pathname==='/platform/render'&&url.searchParams.get('part')==='svg'?[url.searchParams.get('w')]:[];}),
        optionRequests:requests.filter(r=>/\/(?:option-availability|type-availability)(?:\?|$)/.test(r.url)).length,
        coreCalls:after.total-before.total,
        assembleDesign:after.assembleDesign-before.assembleDesign,
        assembleComponents:after.assembleComponents-before.assembleComponents,
        domNodes:await page.evaluate(()=>document.querySelectorAll('*').length),
        renderer:rendererDelta(beforeRenderer,afterRenderer)};
      if(action==='document-scroll')sample.scroll=detail;
      if(values.redesign && detail && action!=='document-scroll')sample.detail=detail;
      if(action==='domain-context-erp')sample.firstRscMs=detail.firstRscMs;
      if(memoryBefore){
        const memoryAfter=await retainedMemory(session);
        sample.retention={before:memoryBefore,after:memoryAfter,delta:Object.fromEntries(Object.keys(memoryBefore).map(key=>[key,memoryAfter[key]-memoryBefore[key]]))};
      }
      if(action==='entry'){
        const nav=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return n?{ttfb:n.responseStart-n.requestStart,domContentLoaded:n.domContentLoadedEventEnd}:null;});
        sample.navigation=nav;
        sample.resources=await entryResources(page);
      }
      observations.push(sample);console.log(JSON.stringify(sample));
    };
    try{
      await step('entry',async()=>{
        const response=await page.goto(base+scenario.path,{waitUntil:'domcontentloaded'});
        if(!response?.ok())throw Error('Entry HTTP '+response?.status());
        await page.locator(scenario.ready).first().waitFor({state:'visible'});
      });
      if(values.stress){
        // Start from the complete entry page, not a filtered short list.
        await step('document-scroll',async()=>{
          const result=await scrollProbe(page,{cycles:3,legMs:1500,full:true});
          if(!result.scrollable||!result.downSamples||!result.upSamples)throw Error('Stress scroll lacks directional samples');
          return result;
        });
      }else{
        await scenario.act(page,step);
        await step('document-scroll',()=>scrollProbe(page));
      }
    }catch(error){
      observations.push({scenario:scenario.id,viewport:viewport.width,run,error:String(error.message??error)});
      console.error(scenario.id,viewport.width,run,error.message);
    }finally{await context.close();}
  }
}finally{await browser.close();}
const summary=[];
for(const {width:viewport} of viewports)for(const scenario of selectedScenarios){
  const selected=observations.filter(x=>x.scenario===scenario.id&&x.viewport===viewport);
  for(const action of [...new Set(selected.map(x=>x.action).filter(Boolean))]){
    const rows=selected.filter(x=>x.action===action&&x.settled);
    const renderer=Object.fromEntries([...durationMetrics.map(key=>key+'Ms'),...countMetrics,'JSHeapUsedSize','Nodes','Documents']
      .filter(key=>rows.length&&rows.every(row=>Number.isFinite(row.renderer?.[key])))
      .map(key=>[key,median(rows.map(row=>row.renderer[key]))]));
    // Frame intervals are collected during the scroll, not during the later
    // network drain. Preserve these independent measurements even when the
    // request/counter sample is incomplete; the CI still fails on unsettled work.
    const scrollRows=selected.filter(row=>row.action===action&&row.scroll?.scrollable&&row.scroll.frameSamples>0);
    const scroll=action==='document-scroll'?{samples:scrollRows.length,networkSettledSamples:scrollRows.filter(row=>row.settled).length,
      ...(scrollRows.length?Object.fromEntries(['p95FrameMs','slowFrames','maxFrameMs','distancePx','rangePx','downP95FrameMs','upP95FrameMs','downSlowFrames','upSlowFrames','downSamples','upSamples'].filter(key=>scrollRows.every(row=>Number.isFinite(row.scroll[key]))).map(key=>[key,median(scrollRows.map(row=>row.scroll[key]))])):{})}:undefined;
    const aggregate=(objects)=>Object.fromEntries([...new Set(objects.flatMap(obj=>Object.keys(obj??{})))]
      .filter(key=>objects.length&&objects.every(obj=>Number.isFinite(obj?.[key])))
      .map(key=>[key,median(objects.map(obj=>obj[key]))]));
    const resources=action==='entry'?aggregate(rows.map(row=>row.resources)):undefined;
    const navigation=action==='entry'?aggregate(rows.map(row=>row.navigation)):undefined;
    const retention=action.startsWith('catalog-roundtrip')?{before:aggregate(rows.map(row=>row.retention?.before)),after:aggregate(rows.map(row=>row.retention?.after)),delta:aggregate(rows.map(row=>row.retention?.delta))}:undefined;
    summary.push({scenario:scenario.id,viewport,action,samples:rows.length,expected:runs,
      ...(rows.length?Object.fromEntries(['readyMs','requests','rscRequests','optionRequests','svgRequests','coreCalls','assembleDesign','assembleComponents','domNodes'].map(key=>[key,median(rows.map(x=>x[key]))])):{}),
      renderer, ...(scroll?{scroll}:{}), ...(resources?{resources}:{}), ...(navigation?{navigation}:{}), ...(retention?{retention}:{})});
  }
}
const errors=observations.filter(x=>x.error||x.settled===false);
await mkdir(dirname(values.out),{recursive:true});
await writeFile(values.out,JSON.stringify({commit:values.commit,node:process.version,profile,runs,summary,observations,errors},null,2)+'\n');
if(errors.length)process.exitCode=1;
