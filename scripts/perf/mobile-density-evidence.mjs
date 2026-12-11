import {chromium,webkit} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
const {values}=parseArgs({options:{arm:{type:'string'},sha:{type:'string'},url:{type:'string'},compare:{type:'boolean'}}});
const out='density-evidence';
await mkdir(out,{recursive:true});
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
if(values.compare){
  const [before,after]=await Promise.all(['before','after'].map(arm=>readFile(out+'/'+arm+'.json','utf8').then(JSON.parse)));
  const comparisons=[];const errors=[];
  for(const old of before.samples){
    const next=after.samples.find(row=>row.engine===old.engine&&row.width===old.width&&row.route===old.route);
    if(!next){errors.push('Missing comparison '+JSON.stringify(old));continue;}
    const row={engine:old.engine,width:old.width,route:old.route,firstCardBefore:old.firstCardTop,firstCardAfter:next.firstCardTop,savedPx:old.firstCardTop-next.firstCardTop,navBefore:old.navHeight,navAfter:next.navHeight,minimumTarget:next.minimumTarget,sameInventory:old.inventoryHash===next.inventoryHash,sameLinks:old.navHash===next.navHash};
    comparisons.push(row);
    if(!row.sameInventory||!row.sameLinks||next.minimumTarget<44||next.documentWidth>next.width+1)errors.push(row);
    if(old.width<=390&&row.savedPx<0)errors.push({...row,reason:'mobile first-card position regressed'});
  }
  if(before.samples.length!==after.samples.length||before.samples.length!==12)errors.push('Incomplete sample matrix');
  const receipt={before:before.sha,after:after.sha,comparisons,errors};
  console.log(JSON.stringify(receipt));
  await writeFile(out+'/comparison.json',JSON.stringify(receipt,null,2)+'\n');
  if(errors.length)process.exitCode=1;
}else{
  if(!['before','after'].includes(values.arm)||!values.url||!values.sha)throw Error('Missing arm, url or sha');
  const samples=[];
  const routes=[{id:'sets',path:'/materials/color?palette=static-kit&tab=sets&browse=1',card:'[data-testid="set-list"] > li[data-compatible="true"]'},{id:'charts',path:'/components?category=charts',card:'[data-testid="components-list"][data-loaded-page="1"][aria-busy="false"] [data-presentation="chart"]'}];
  for(const [engine,driver] of [['chromium',chromium],['webkit',webkit]]){
    const browser=await driver.launch({headless:true});
    try{
      for(const width of [320,390,1280]){
        const ctx=await browser.newContext({viewport:{width,height:844},isMobile:engine==='webkit'&&width<600,hasTouch:width<600,deviceScaleFactor:1});
        const page=await ctx.newPage();page.setDefaultTimeout(30000);
        try{
          for(const route of routes){
            const response=await page.goto(values.url+route.path,{waitUntil:'domcontentloaded'});
            if(!response?.ok())throw Error(route.id+' HTTP '+response?.status());
            await page.locator(route.card).first().waitFor({state:'visible'});
            await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));scrollTo(0,0);});
            const geometry=await page.evaluate(({id,card})=>{
              const nav=document.querySelector('[data-testid="library-nav"]');
              const links=[...nav.querySelectorAll('a')];
              const cards=[...document.querySelectorAll(card)];
              const inventory=id==='sets'?cards.map(el=>({id:el.dataset.set,rank:el.dataset.rank,roles:[...el.querySelectorAll('[data-role]')].map(x=>[x.dataset.role,x.dataset.value]),href:el.querySelector('a')?.getAttribute('href')})):cards.map(el=>({label:el.querySelector('h3')?.textContent,href:el.querySelector('a')?.getAttribute('href'),src:el.querySelector('img')?.getAttribute('src')}));
              return {width:innerWidth,documentWidth:document.documentElement.scrollWidth,firstCardTop:Math.round(cards[0].getBoundingClientRect().top+scrollY),navHeight:Math.round(nav.getBoundingClientRect().height),minimumTarget:Math.min(...links.map(el=>el.getBoundingClientRect().height)),nav:links.map(el=>[el.textContent,el.getAttribute('href'),el.getAttribute('aria-current')]),inventory,assembled:document.querySelectorAll('[data-testid="token-preview"]').length};
            },route);
            if(!geometry.inventory.length||geometry.nav.length!==6||geometry.assembled!==0)throw Error('Invalid browse inventory '+JSON.stringify(geometry));
            const {inventory,nav,...metrics}=geometry;
            const sample={engine,route:route.id,...metrics,inventoryCount:inventory.length,inventoryHash:hash(inventory),navHash:hash(nav)};
            samples.push(sample);console.log(JSON.stringify({arm:values.arm,...sample}));
            await page.screenshot({path:out+'/'+[values.arm,engine,width,route.id,'top'].join('-')+'.png',animations:'disabled'});
            const first=page.locator(route.card).first();await first.scrollIntoViewIfNeeded();
            if(route.id==='charts')await first.locator('img').evaluate(el=>el.decode());
            await page.screenshot({path:out+'/'+[values.arm,engine,width,route.id,'card'].join('-')+'.png',animations:'disabled'});
          }
        }finally{await ctx.close();}
      }
    }finally{await browser.close();}
  }
  await writeFile(out+'/'+values.arm+'.json',JSON.stringify({sha:values.sha,samples},null,2)+'\n');
}
