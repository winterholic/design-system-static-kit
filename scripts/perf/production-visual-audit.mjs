import {chromium,webkit,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const base='https://design-system-static-kit.vercel.app',out='perf-evidence/production-visual';
const expected=process.env.EXPECTED_SHA;
if(!/^[0-9a-f]{40}$/.test(expected??''))throw Error('Expected exact deployed SHA');
await mkdir(out,{recursive:true});
const report={expected,checks:[],errors:[]};
async function identity(){
  const res=await fetch(base+'/api/version',{cache:'no-store',signal:AbortSignal.timeout(25000)});
  const v=await res.json();
  if(!res.ok||v.commitSha!==expected||v.gitCommitSha!==expected||!v.buildId)throw Error('Deployment identity mismatch');
  return v;
}
const routes=[
  ['home','/'],['gallery','/explore'],['library','/materials'],['palette','/materials/palettes'],
  ['sets','/materials/color?palette=static-kit&tab=sets&browse=1'],
  ['charts','/components?category=charts'],['typography','/materials/typography'],
  ['studio','/studio/assemble?purpose=work-dashboard&step=swap']
];
const urlOf=request=>'/platform/render?r='+Buffer.from(JSON.stringify(request)).toString('base64url');
const dock=urlOf({purpose:'work-dashboard',domainContext:'mobile-app',candidates:1,content:{title:'오늘의 장소',list:{title:'저장한 장소',items:[{title:'북쪽 산책길',description:'저장한 산책 코스입니다.'},{title:'해안 둘레길',description:'바다를 따라 걷는 코스입니다.'}]}},context:'listing',pattern:'pattern:mobile-navigation',renderRevision:'responsive-1'});
const erp=urlOf({purpose:'work-dashboard',domainContext:'erp',candidates:1,content:{name:'Morrow 운영',title:'운영 현황 Operations',kpis:[{label:'활성 사용자 Active',value:'12,840'},{label:'전환율 Conversion',value:'4.6%'}],table:{title:'최근 주문',columns:['주문','고객','금액'],rows:[['#10421','김서연','₩128,000'],['#10420','Daniel Park','₩54,900']]}}});
async function check(name,fn){
  try{const detail=await fn();report.checks.push({name,passed:true,...detail});}
  catch(error){report.errors.push({name,error:String(error)});console.error(name,String(error));}
}
async function go(page,path){
  const res=await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:90000});
  if(!res?.ok())throw Error('HTTP '+res?.status()+' '+path);
  await page.locator('main').first().waitFor({state:'visible'});
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
}
async function shot(page,name){await page.screenshot({path:out+'/'+name+'.png',animations:'disabled',timeout:30000});}
try{
  report.before=await identity();
  for(const [engine,type,width,height] of [['webkit',webkit,390,844],['chromium',chromium,1280,800]]){
    const browser=await type.launch();
    try{
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:engine==='webkit',isMobile:engine==='webkit'});
      const page=await context.newPage();page.setDefaultTimeout(45000);
      for(const [name,path] of routes)await check(engine+'-'+name,async()=>{
        await go(page,path);
        await shot(page,engine+'-'+name);
        const geometry=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,heading:document.querySelector('h1')?.textContent??null}));
        if(geometry.scroll>geometry.viewport+1||!geometry.heading)throw Error('Invalid page geometry '+JSON.stringify(geometry));
        return {path,geometry};
      });
      await check(engine+'-compare-and-assemble',async()=>{
        await go(page,routes.find(x=>x[0]==='sets')[1]);
        const compare=page.getByTestId('set-comparison');
        const list=page.getByTestId('set-list');
        const ids=await list.locator('[data-compatible="true"]').evaluateAll(els=>els.slice(0,2).map(el=>el.dataset.set));
        expect(ids).toHaveLength(2);
        await compare.locator('summary').click();
        await compare.getByRole('combobox',{name:'비교 세트 A'}).selectOption(ids[0]);
        await compare.getByRole('combobox',{name:'비교 세트 B'}).selectOption(ids[1]);
        const results=page.getByTestId('set-comparison-results');
        await expect(results.locator('[data-compare-set]')).toHaveCount(2);
        await expect(page.getByTestId('token-preview')).toHaveCount(0);
        await results.scrollIntoViewIfNeeded();await shot(page,engine+'-comparison');
        await page.getByRole('button',{name:'다크',exact:true}).click();
        await expect(page).toHaveURL(url=>url.searchParams.get('mode')==='dark'&&url.searchParams.get('compare')===ids.join(','));
        await results.scrollIntoViewIfNeeded();await shot(page,engine+'-comparison-dark');
        await results.locator('[data-compare-set]').first().getByRole('link',{name:'이 조합 조립하기'}).click();
        await expect(page.getByTestId('token-preview')).toHaveAttribute('data-color-source','core');
        await page.getByTestId('token-preview').scrollIntoViewIfNeeded();await shot(page,engine+'-assembled');
        return {ids};
      });
      if(width===390){
        await check('mobile-dock-footer-reachability',async()=>{
          await go(page,dock);
          const geometry=await page.evaluate(async()=>{
            const root=document.scrollingElement;root.scrollTop=root.scrollHeight;
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
            const footer=document.querySelector('.kit-footer'),nav=document.querySelector('.kit-nav');
            if(!footer||!nav)throw Error('Missing dock/footer');
            const rect=el=>{const b=el.getBoundingClientRect();return {top:b.top,bottom:b.bottom,height:b.height};};
            return {footer:rect(footer),nav:rect(nav),scrollTop:root.scrollTop,max:root.scrollHeight-root.clientHeight,position:getComputedStyle(nav).position};
          });
          await shot(page,'webkit-dock-bottom');
          if(geometry.position!=='fixed'||geometry.footer.bottom>geometry.nav.top+1)throw Error('Footer not reachable above dock '+JSON.stringify(geometry));
          return {geometry};
        });
        await check('mobile-erp-table-last-column',async()=>{
          await go(page,erp);
          const geometry=await page.evaluate(async()=>{
            const table=document.querySelector('main table');if(!table)throw Error('Missing table');
            const cells=[...table.querySelectorAll('tr')].map(row=>row.lastElementChild).filter(Boolean);
            const last=cells.at(-1);if(!last)throw Error('Missing final table cell');
            let scroller=table.parentElement;
            while(scroller&&!(scroller.scrollWidth>scroller.clientWidth+1&&['auto','scroll'].includes(getComputedStyle(scroller).overflowX)))scroller=scroller.parentElement;
            if(scroller)scroller.scrollLeft=scroller.scrollWidth;
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
            last.scrollIntoView({block:'nearest',inline:'nearest'});
            const b=last.getBoundingClientRect();
            return {text:last.textContent,cellLeft:b.left,cellRight:b.right,viewport:innerWidth,scrollable:!!scroller,scrollLeft:scroller?.scrollLeft??0,docScroll:document.documentElement.scrollWidth};
          });
          await shot(page,'webkit-erp-last-column');
          if(geometry.cellLeft< -1||geometry.cellRight>geometry.viewport+1||geometry.docScroll>geometry.viewport+1)throw Error('Last table column not reachable '+JSON.stringify(geometry));
          return {geometry};
        });
      }
      await context.close();
    }finally{await browser.close();}
  }
  report.after=await identity();
  if(report.after.buildId!==report.before.buildId)throw Error('Deployment changed during audit');
}catch(error){report.errors.push({name:'audit',error:String(error)});}
finally{
  report.passed=report.errors.length===0;
  await writeFile(out+'/receipt.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
  if(!report.passed)process.exitCode=1;
}
