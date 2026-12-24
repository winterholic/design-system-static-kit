import {test,expect} from '@playwright/test';
import {assembleDesign} from '@winterholic/design-system-static-kit/service';
import {DOMAIN_PAGE_SCENARIOS,domainPageRequest} from '../features/platform/domain-page-scenarios.mjs';

const widths=[320,390,768,1280];
const renderUrl=q=>'/platform/render?'+new URLSearchParams({r:Buffer.from(JSON.stringify(q),'utf8').toString('base64url'),part:'standalone'});
const settle=page=>page.evaluate(async()=>{
 await document.fonts.ready;
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
});

for(const scenario of DOMAIN_PAGE_SCENARIOS)for(const mode of ['light','dark']){
 test('actual domain output geometry, content and replay: '+scenario.id+' '+mode,async({page,request},info)=>{
  const observations=[];
  await page.emulateMedia({colorScheme:mode,reducedMotion:'reduce'});
  try{
   for(const state of ['normal','edge']){
    const q=domainPageRequest({scenario,state,mode,device:1280});
    const started=performance.now();
    const built=assembleDesign(q,{include:['standalone','blueprint','manifest']});
    const assembleMs=performance.now()-started;
    expect(built.ok,JSON.stringify(built.errors)).toBe(true);
    const candidate=built.value.candidates[0],html=candidate.value.standalone;
    expect(candidate.quality.ok).toBe(true);
    const fetchStarted=performance.now(),response=await request.get(renderUrl(q));
    expect(response.ok()).toBe(true);
    const rendered=await response.text(),httpMs=performance.now()-fetchStarted;
    expect(rendered).toBe(html);
    const expected=[q.content.title,...(q.content.kpis??[]).flatMap(k=>[k.label,k.value]),
     ...(q.content.table?[q.content.table.title,...q.content.table.columns,...q.content.table.rows.flat()]:[]),
     ...(q.content.sections??[]).flatMap(s=>[s.title,s.body]),
     ...(q.content.articles??[]).flatMap(a=>[a.title,a.excerpt])];
    await page.setViewportSize({width:1280,height:900});
    await page.setContent(rendered);await settle(page);
    for(const width of widths){
     await page.setViewportSize({width,height:900});await settle(page);
     const m=await page.evaluate(()=>{
      const heading=document.querySelector('h1'),rect=heading?.getBoundingClientRect();
      const text=document.body.innerText;
      return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,
       theme:document.documentElement.getAttribute('data-theme'),
       title:heading?.innerText??null,titleBox:rect?{left:rect.left,right:rect.right,width:rect.width,height:rect.height}:null,
       text,overflowRegions:[...document.querySelectorAll('main *')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(el).overflowX)).map(el=>({tag:el.tagName,client:el.clientWidth,scroll:el.scrollWidth})).slice(0,20)};
     });
     const {text,...geometry}=m;
     const missing=expected.filter(value=>!text.includes(value));
     observations.push({state,width,assembleMs:Math.round(assembleMs),httpMs:Math.round(httpMs),htmlBytes:Buffer.byteLength(html),fingerprint:candidate.fingerprint,...geometry,missing});
     const ctx=scenario.id+' '+state+' '+mode+' '+width;
     expect(m.theme,ctx).toBe(mode);
     expect(m.title,ctx).toBe(q.content.title);
     expect(m.titleBox?.width??0,ctx).toBeGreaterThan(0);
     expect(m.titleBox?.height??0,ctx).toBeGreaterThan(0);
     expect(m.titleBox?.left??-2,ctx).toBeGreaterThanOrEqual(-1);
     expect(m.titleBox?.right??width+2,ctx).toBeLessThanOrEqual(width+1);
     expect(m.scrollWidth,ctx+' document overflow').toBeLessThanOrEqual(width+1);
     expect(m.bodyWidth,ctx+' body overflow').toBeLessThanOrEqual(width+1);
     expect(missing,ctx+' content lost').toEqual([]);
     if(state==='edge'&&(width===390||width===1280))await info.attach(scenario.id+'-'+mode+'-'+width,{body:await page.screenshot({animations:'disabled'}),contentType:'image/png'});
    }
   }
  }finally{
   await info.attach('domain-output-measurements',{body:JSON.stringify({scenario:scenario.id,mode,observations},null,2),contentType:'application/json'});
  }
 });
}
