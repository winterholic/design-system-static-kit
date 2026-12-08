import {test,expect} from '@playwright/test';

const ROUNDS=24, WARMUP=3, BLOCK=6;
const delta=(before,after)=>Object.fromEntries(Object.keys(before).map(key=>[key,after[key]-before[key]]));
async function snapshot(page,session){
  await page.waitForLoadState('networkidle');
  await session.send('HeapProfiler.collectGarbage');
  const [heap,dom]=await Promise.all([session.send('Runtime.getHeapUsage'),session.send('Memory.getDOMCounters')]);
  const historyLength=await page.evaluate(()=>history.length);
  return {heapBytes:heap.usedSize,documents:dom.documents,nodes:dom.nodes,jsEventListeners:dom.jsEventListeners,historyLength};
}
async function soak(page,context,info,cycle,assertCheckpoint){
  const session=await context.newCDPSession(page);
  const checkpoints=[],errors=[];
  const started=Date.now();
  page.on('pageerror',error=>errors.push(String(error)));
  try{
    for(let i=0;i<WARMUP;i++)await cycle();
    await assertCheckpoint();
    checkpoints.push({round:0,...await snapshot(page,session)});
    for(let i=1;i<=ROUNDS;i++){
      await cycle();
      if(i%BLOCK===0){
        await assertCheckpoint();
        checkpoints.push({round:i,...await snapshot(page,session)});
      }
    }
    expect(errors).toEqual([]);
    if(info.title.includes('bounded history'))expect(checkpoints.at(-1).historyLength).toBe(checkpoints[0].historyLength);
  }finally{
    const samples=checkpoints.map(({round,...m})=>({round,metrics:m}));
    const intervals=samples.slice(1).map((s,i)=>({from:samples[i].round,to:s.round,delta:delta(samples[i].metrics,s.metrics)}));
    const total=samples.length>1?delta(samples[0].metrics,samples.at(-1).metrics):null;
    const report={scenario:info.title,rounds:ROUNDS,warmup:WARMUP,elapsedMs:Date.now()-started,samples,intervals,total,errors};
    console.log(JSON.stringify({retentionSoak:report}));
    await info.attach('retention-soak.json',{body:JSON.stringify(report,null,2),contentType:'application/json'});
    await session.detach();
  }
}

for(const fixedHistory of [false,true])test('24 mixed catalog round trips '+(fixedHistory?'with bounded history':'with normal history')+' retain functional state and sample post-GC memory',async({page,context},info)=>{
  test.setTimeout(300000);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/components?category=charts');
  const panel=page.getByTestId('components-list');
  const tabs=page.getByRole('tablist',{name:'컴포넌트 카테고리'});
  const chart=async()=>{
    await expect(page).toHaveURL(/category=charts/);
    await expect(panel).toHaveAttribute('data-loaded-page','1');
    await expect(panel).toHaveAttribute('aria-busy','false');
    await expect(panel.locator('[data-presentation="chart"]')).toHaveCount(24);
    await expect(page.locator('iframe')).toHaveCount(0);
  };
  await chart();
  await soak(page,context,info,async()=>{
    await tabs.getByRole('tab',{name:/버튼/}).click();
    await expect(page).toHaveURL(/category=buttons/);
    await expect(panel).toHaveAttribute('aria-busy','false');
    await expect(panel.locator('[data-presentation="compact"]').first()).toBeVisible();
    await page.getByRole('searchbox',{name:'검색'}).fill('bubble');
    await page.getByRole('button',{name:'검색',exact:true}).click();
    await expect(page).toHaveURL(/q=bubble/);
    await expect(panel).toHaveAttribute('aria-busy','false');
    await expect(panel.locator('[data-presentation="chart"]').first()).toBeVisible();
    await tabs.getByRole('tab',{name:/차트/}).click();
    await chart();
    await page.getByRole('button',{name:'다음',exact:true}).click();
    await expect(panel).toHaveAttribute('data-loaded-page','2');
    await expect(panel.locator('[data-presentation="chart"]')).toHaveCount(20);
    await page.goBack();
    await chart();
    if(fixedHistory){
      // Undo the three other pushes so the next round replaces the same
      // forward entries instead of retaining a growing navigation stack.
      await page.goBack();
      await expect(page).toHaveURL(/q=bubble/);
      await page.goBack();
      await expect(page).toHaveURL(/category=buttons/);
      await expect(page).not.toHaveURL(/q=/);
      await page.goBack();
      await chart();
    }
  },chart);
});

test('24 Studio device round trips retain only one preview and sample post-GC memory',async({page,context},info)=>{
  test.setTimeout(300000);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap');
  const preview=page.getByTestId('swap-preview');
  const checkpoint=async width=>{
    await expect(preview.locator('img')).toHaveCount(1);
    await expect(preview.locator('img')).toHaveAttribute('width',String(width));
    await expect.poll(()=>preview.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    await expect(page.locator('iframe')).toHaveCount(0);
  };
  await checkpoint(1280);
  let unexpectedRsc=0;
  page.on('request',request=>{if(request.headers().rsc==='1'||new URL(request.url()).searchParams.has('_rsc'))unexpectedRsc++;});
  await soak(page,context,info,async()=>{
    await page.getByRole('link',{name:'모바일 390',exact:true}).click();
    await expect(page).toHaveURL(/device=390/);
    await checkpoint(390);
    await page.getByRole('link',{name:'데스크톱 1280',exact:true}).click();
    await expect(page).not.toHaveURL(/device=/);
    await checkpoint(1280);
  },()=>checkpoint(1280));
  expect(unexpectedRsc).toBe(0);
});
