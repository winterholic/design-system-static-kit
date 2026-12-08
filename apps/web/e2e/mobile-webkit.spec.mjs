import {test,expect} from '@playwright/test';

// Portable renderer observations, not Chromium CDP or native touch FPS.
// The separate WebKit job runs this file with the iPhone viewport/touch profile.
for(const route of [
  {id:'charts',path:'/components?category=charts',ready:'[data-testid="components-list"][aria-busy="false"] [data-presentation="chart"]'},
  {id:'palette',path:'/materials/palettes',ready:'[data-testid="palette-list"] > li'},
  {id:'purpose',path:'/components/purpose/card/pricing',ready:'#q-type'},
  {id:'studio',path:'/studio/assemble?purpose=work-dashboard&step=swap&device=390',ready:'#s-palette'},
]){
  test('mobile full-page reverse scroll: '+route.id,async({page},info)=>{
    test.setTimeout(120000);
    await page.setViewportSize({width:390,height:844});
    const errors=[];page.on('pageerror',error=>errors.push(String(error)));
    await page.goto(route.path);
    await expect(page.locator(route.ready).first()).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    const stats=await page.evaluate(async()=>{
      const root=document.scrollingElement;
      if(!root)throw Error('No scrolling element');
      const range=root.scrollHeight-root.clientHeight;
      const down=[],up=[],positions=[];
      async function leg(from,to,frames){
        await new Promise(resolve=>{
          let first,last;
          function step(now){
            first??=now;
            if(last!==undefined)frames.push(now-last);
            last=now;
            const progress=Math.min(1,(now-first)/1500);
            root.scrollTop=from+(to-from)*progress;
            if(progress<1)requestAnimationFrame(step);else resolve();
          }
          requestAnimationFrame(step);
        });
        positions.push(root.scrollTop);
      }
      root.scrollTop=0;
      for(let i=0;i<3;i++){await leg(0,range,down);await leg(range,0,up);}
      const summarize=frames=>({samples:frames.length,p95Ms:frames.toSorted((a,b)=>a-b)[Math.ceil(frames.length*.95)-1],slowFrames:frames.filter(x=>x>33.34).length,maxMs:Math.max(...frames)});
      return {range,positions,final:root.scrollTop,endRange:root.scrollHeight-root.clientHeight,down:summarize(down),up:summarize(up),overflow:document.documentElement.scrollWidth-innerWidth};
    });
    await info.attach('directional-scroll.json',{body:JSON.stringify(stats,null,2),contentType:'application/json'});
    console.log(JSON.stringify({engine:info.project.name,scenario:route.id,...stats}));
    expect(stats.range).toBeGreaterThan(100);
    expect(stats.down.samples).toBeGreaterThan(0);
    expect(stats.up.samples).toBeGreaterThan(0);
    for(let i=0;i<stats.positions.length;i++)expect(Math.abs(stats.positions[i]-(i%2?0:stats.range))).toBeLessThanOrEqual(2);
    expect(stats.final).toBeLessThanOrEqual(2);
    expect(stats.overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
    await expect(page.locator(route.ready).first()).toBeVisible();
    if(route.id==='charts'){
      const imgs=page.getByTestId('components-list').locator('[data-preview="static"] img');
      await imgs.first().scrollIntoViewIfNeeded();
      await expect.poll(()=>imgs.first().evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
      await imgs.last().scrollIntoViewIfNeeded();
      await expect.poll(()=>imgs.last().evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
      await imgs.first().scrollIntoViewIfNeeded();
      await expect.poll(()=>imgs.first().evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    }
  });
}
