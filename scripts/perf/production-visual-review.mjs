import {chromium,webkit} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';

const base='https://design-system-static-kit.vercel.app';
const expected=process.env.EXPECTED_SHA;
if(!/^[0-9a-f]{40}$/.test(expected??''))throw Error('Exact EXPECTED_SHA is required');
const out='perf-evidence/visual-review';
await mkdir(out,{recursive:true});
const receipt={base,expected,startedAt:new Date().toISOString(),captures:[],errors:[]};
async function identity(){
  const response=await fetch(base+'/api/version',{signal:AbortSignal.timeout(20000),headers:{'cache-control':'no-cache'}});
  if(!response.ok)throw Error('Version HTTP '+response.status);
  const version=await response.json();
  if(version.gitCommitSha!==expected||version.commitSha!==expected||!version.buildId)throw Error('Production identity mismatch: '+JSON.stringify(version));
  return version;
}
const routes=[
  ['home','/','main h1'],
  ['exhibition','/explore','ul[aria-labelledby="explore-all"] > li'],
  ['charts','/components?category=charts','[data-testid="components-list"][data-loaded-page="1"][aria-busy="false"] [data-presentation="chart"] img'],
  ['typography','/materials/typography','[data-testid="type-catalog-grid"]'],
  ['palette','/materials/color?palette=static-kit&tab=sets&browse=1','[data-testid="set-list"]'],
  ['studio','/studio/assemble?purpose=work-dashboard&step=swap&device=390','[data-testid="studio-workspace"]'],
];
async function settled(page){
  await page.evaluate(async()=>{
    const deadline=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    await Promise.race([document.fonts.ready,deadline(2500)]);
    const images=[...document.images].filter(i=>{const r=i.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<innerHeight;});
    await Promise.race([Promise.allSettled(images.map(i=>i.decode())),deadline(4000)]);
  });
}
async function capture(page,profile,name,target){
  if(target)await target.scrollIntoViewIfNeeded();
  else await page.evaluate(()=>scrollTo(0,0));
  await settled(page);
  const geometry=await page.evaluate(()=>({viewport:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,documentHeight:document.documentElement.scrollHeight,scrollY,visibleImages:[...document.images].filter(i=>{const r=i.getBoundingClientRect();return r.width&&r.height&&r.top<innerHeight&&r.bottom>0;}).map(i=>({loaded:i.complete&&i.naturalWidth>0,alt:i.alt}))}));
  const file=profile+'-'+name+'.png';
  await page.screenshot({path:out+'/'+file,animations:'disabled',timeout:30000});
  receipt.captures.push({profile,name,file,url:page.url(),geometry});
  if(geometry.documentWidth>geometry.viewport+1)receipt.errors.push({profile,name,reason:'horizontal document overflow',geometry});
}
try{
  receipt.before=await identity();
  for(const profile of [{id:'mobile-webkit',engine:webkit,width:390,height:844,mobile:true},{id:'desktop-chromium',engine:chromium,width:1280,height:900,mobile:false}]){
    const browser=await profile.engine.launch({headless:true});
    try{
      const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},isMobile:profile.mobile,hasTouch:profile.mobile,deviceScaleFactor:1});
      const page=await context.newPage();
      page.setDefaultTimeout(30000);
      for(const [name,path,selector] of routes){
        try{
          const response=await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:45000});
          if(!response?.ok())throw Error('HTTP '+response?.status());
          await page.locator(selector).first().waitFor({state:'visible'});
          await capture(page,profile.id,name);
          if(name==='charts'){
            // Catalog rows are hydrated after the static heading. Wait for the
            // actual chunk and test decoded first-row images, not empty arrays.
            const images=page.getByTestId('components-list').locator('[data-presentation="chart"] [data-preview="static"] img');
            if(await images.count()<2)throw Error('Missing chart previews');
            for(let index=0;index<2;index++){
              const image=images.nth(index);
              await image.scrollIntoViewIfNeeded();
              const state=await image.evaluate(async el=>{
                await el.decode();
                const bounds=el.getBoundingClientRect();
                return {src:el.currentSrc,naturalWidth:el.naturalWidth,naturalHeight:el.naturalHeight,width:bounds.width,height:bounds.height,contentVisibility:getComputedStyle(el.parentElement).contentVisibility};
              });
              if(!state.naturalWidth||!state.naturalHeight||!state.width||!state.height)throw Error('Chart preview has no decoded geometry');
              receipt.captures.push({profile:profile.id,name:'chart-decoded-'+index,state});
              await capture(page,profile.id,'chart-card-'+index,image);
              await image.screenshot({path:out+'/'+profile.id+'-chart-image-'+index+'.png',animations:'disabled',timeout:30000});
            }
          }
          if(name==='palette'){
            const list=page.getByTestId('set-list');
            const ids=await list.locator(':scope > li[data-compatible="true"]').evaluateAll(rows=>rows.slice(0,2).map(row=>row.dataset.set));
            if(ids.length!==2||ids.some(id=>!id))throw Error('Missing compatible comparison candidates');
            const comparison=page.getByTestId('set-comparison');
            await comparison.locator('summary').click();
            await comparison.getByRole('combobox',{name:'비교 세트 A'}).selectOption(ids[0]);
            await comparison.getByRole('combobox',{name:'비교 세트 B'}).selectOption(ids[1]);
            const results=page.getByTestId('set-comparison-results');
            await results.locator('[data-compare-set]').nth(1).waitFor({state:'visible'});
            await capture(page,profile.id,'palette-compare-first',results.locator('[data-compare-set]').first());
            if(profile.mobile)await capture(page,profile.id,'palette-compare-second',results.locator('[data-compare-set]').nth(1));
          }
          if(name==='studio'){
            const preview=page.getByTestId('swap-preview');
            await capture(page,profile.id,'studio-preview',preview.locator('img'));
            await capture(page,profile.id,'studio-controls',page.getByTestId('swap-controls').locator('#s-palette'));
          }
        }catch(error){receipt.errors.push({profile:profile.id,name,reason:String(error)});}
      }
      await context.close();
    }finally{await browser.close();}
  }
  receipt.after=await identity();
  if(receipt.after.buildId!==receipt.before.buildId)throw Error('Production changed during capture');
}catch(error){receipt.errors.push({reason:String(error)});}
finally{
  receipt.finishedAt=new Date().toISOString();
  receipt.passed=receipt.errors.length===0;
  await writeFile(out+'/manifest.json',JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify({passed:receipt.passed,expected,captures:receipt.captures.length,errors:receipt.errors}));
  if(!receipt.passed)process.exitCode=1;
}
