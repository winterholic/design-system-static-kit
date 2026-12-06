#!/usr/bin/env node
import {chromium, expect} from '@playwright/test';
import {performance} from 'node:perf_hooks';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {parseArgs} from 'node:util';

const {values} = parseArgs({options:{url:{type:'string'},out:{type:'string'},commit:{type:'string'},runs:{type:'string',default:'3'}}});
if (!values.url || !values.out || !values.commit) throw Error('Use --url --out --commit [--runs]');
const base=values.url.replace(/\/$/,'');
const runs=Math.max(3,Number(values.runs)||3);
const median=xs=>{const a=xs.toSorted((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;};
async function counters(){
  const r=await fetch(base+'/api/dev/perf-counters',{cache:'no-store'});
  if(!r.ok)throw Error('Performance counters unavailable: '+r.status);
  const body=await r.json();
  if(!body.enabled)throw Error('Set DSK_PERF_METRICS=1 on the production server');
  return body.counters;
}
async function settle(page){
  // UI ready is recorded first. Drain request bursts separately for the
  // observed network and Core counters; failure to settle is not a zero.
  try{await page.waitForLoadState('networkidle',{timeout:15000});return true;}
  catch{return false;}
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
const observations=[];
const browser=await chromium.launch({headless:true});
try{
  for(const viewport of [{width:390,height:844},{width:1280,height:800}])for(const scenario of scenarios)for(let run=1;run<=runs;run++){
    // Separate browser contexts; server process/cache remains warm across
    // samples. Only the first navigation of the process is server-cold.
    const context=await browser.newContext({viewport});
    const page=await context.newPage();page.setDefaultTimeout(120000);page.setDefaultNavigationTimeout(120000);
    let requests=[];
    page.on('request',r=>requests.push({url:r.url(),type:r.resourceType(),rsc:r.headers().rsc==='1'}));
    const step=async(action,fn)=>{
      await settle(page);
      const before=await counters();requests=[];
      const start=performance.now();
      await fn();
      const readyMs=Math.round(performance.now()-start);
      const settled=await settle(page);
      const after=await counters();
      const sample={scenario:scenario.id,viewport:viewport.width,run,action,readyMs,settled,
        requests:requests.length,rscRequests:requests.filter(r=>r.rsc).length,
        optionRequests:requests.filter(r=>/\/(?:option-availability|type-availability)(?:\?|$)/.test(r.url)).length,
        coreCalls:after.total-before.total,
        assembleDesign:after.assembleDesign-before.assembleDesign,
        assembleComponents:after.assembleComponents-before.assembleComponents,
        domNodes:await page.evaluate(()=>document.querySelectorAll('*').length)};
      if(action==='entry'){
        const nav=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return n?{ttfb:n.responseStart-n.requestStart,domContentLoaded:n.domContentLoadedEventEnd}:null;});
        sample.navigation=nav;
      }
      observations.push(sample);console.log(JSON.stringify(sample));
    };
    try{
      await step('entry',async()=>{
        const response=await page.goto(base+scenario.path,{waitUntil:'domcontentloaded'});
        if(!response?.ok())throw Error('Entry HTTP '+response?.status());
        await page.locator(scenario.ready).first().waitFor({state:'visible'});
      });
      await scenario.act(page,step);
    }catch(error){
      observations.push({scenario:scenario.id,viewport:viewport.width,run,error:String(error.message??error)});
      console.error(scenario.id,viewport.width,run,error.message);
    }finally{await context.close();}
  }
}finally{await browser.close();}
const summary=[];
for(const viewport of [390,1280])for(const scenario of scenarios){
  const selected=observations.filter(x=>x.scenario===scenario.id&&x.viewport===viewport);
  for(const action of [...new Set(selected.map(x=>x.action).filter(Boolean))]){
    const rows=selected.filter(x=>x.action===action&&x.settled);
    summary.push({scenario:scenario.id,viewport,action,samples:rows.length,expected:runs,
      ...(rows.length?Object.fromEntries(['readyMs','requests','rscRequests','optionRequests','coreCalls','assembleDesign','assembleComponents','domNodes'].map(key=>[key,median(rows.map(x=>x[key]))])):{})});
  }
}
const errors=observations.filter(x=>x.error||x.settled===false);
await mkdir(dirname(values.out),{recursive:true});
await writeFile(values.out,JSON.stringify({commit:values.commit,node:process.version,runs,summary,observations,errors},null,2)+'\n');
if(errors.length)process.exitCode=1;
