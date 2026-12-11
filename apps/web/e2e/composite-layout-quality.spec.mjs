// Actual standalone output, not the scaled SVG thumbnail or web shell.
// Keep full findings and screenshots even when a case fails; never substitute another combination.
import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {assembleDesign,compileBlueprint} from '@winterholic/design-system-static-kit/service';
import {createHash} from 'node:crypto';
import {SCENARIOS} from '../features/platform/type-scenarios.mjs';
import {checkPage,formatReport} from '../../../scripts/layout-quality/run.mjs';
import {spacingProbe,PROBE_OPTIONS} from '../../../scripts/design-qa/spacing-probe.mjs';

const WIDTHS=[320,390,768,1280];
const scenario=(id,domainContext,extra={})=>({id,request:{purpose:SCENARIOS[id].purpose,domainContext,candidates:1,content:SCENARIOS[id].content,...extra}});
const CASES=[
  scenario('saas','saas-landing',{renderRevision:'responsive-1'}),
  scenario('erp','erp'),
  {id:'finance',request:{purpose:'work-dashboard',domainContext:'finance',candidates:1,content:{title:'자산 및 현금 흐름',kpis:[{label:'총 자산',value:'₩128,450,000'},{label:'월간 수익률',value:'2.84%'}],table:{title:'최근 거래',columns:['거래','금액'],rows:[['정기 입금','₩1,250,000'],['결제','₩87,500']]}}}},
  scenario('commerce','commerce'),
  scenario('editorial','docs'),
  scenario('mobile','mobile-app',{context:'listing',pattern:'pattern:mobile-navigation',renderRevision:'responsive-1'}),
  // Existing chat UI is only a proxy; no registered AI-specific domain or full AI workflow.
  {id:'chat-proxy',path:'/explore/team-chat/render',historical:true,coverage:'archived pinned 2.4 conversation output; known width defect measured, not part of current exhibition quality'},
  {id:'chat-responsive',path:'/explore/team-chat/responsive/render',blueprintPath:'/explore/team-chat/responsive/blueprint.json',coverage:'public explicit 2.7 responsive migration of the same conversation content; not the legacy default or an AI domain'},
];
const hash=text=>createHash('sha256').update(text).digest('hex');
const urlOf=request=>'/platform/render?r='+Buffer.from(JSON.stringify(request)).toString('base64url');
const include=['html','css','tokens','manifest','blueprint','script','standalone'];

for(const entry of CASES){
  test('layout-quality composite audit: '+entry.id,async({page,request},info)=>{
    test.setTimeout(180_000);
    const path=entry.path??urlOf(entry.request);
    const report={id:entry.id,request:entry.request??null,path,coverage:entry.coverage??'platform standalone',engine:null,selection:null,quality:null,widths:[],errors:[]};
    try{
      if(entry.request){
        const result=assembleDesign(entry.request,{include});
        if(!result.ok){report.errors.push({stage:'core',diagnostics:result.errors,blocked:result.blocked});throw Error('Core refused requested case');}
        const candidate=result.value.candidates[0];
        report.selection=candidate.selection;report.quality=candidate.quality;report.fingerprint=candidate.fingerprint;
        const response=await request.get(path);
        expect(response.ok()).toBe(true);
        const served=await response.text();
        report.sha256=hash(served);
        expect(report.sha256).toBe(hash(candidate.value.standalone));
        if(!candidate.quality.ok)report.errors.push({stage:'core-quality',quality:candidate.quality});
      }
      await page.setViewportSize({width:WIDTHS[0],height:900});
      if(entry.blueprintPath){
        const originalResponse=await request.get('/explore/team-chat/blueprint.json');
        expect(originalResponse.ok()).toBe(true);
        const original=await originalResponse.json();
        const migrated=await request.get(entry.blueprintPath);
        expect(migrated.ok()).toBe(true);
        const blueprint=await migrated.json();
        expect(blueprint).toEqual({...original,catalogVersion:'2.7.0',materials:{palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:mobile-app',renderRevision:'responsive-1'}});
        const messages=original.tree.children.find(node=>node.type==='chat').messages;
        report.selection=blueprint.materials;
        const opts={include:['html','css'],html:'full'};
        const compiled=compileBlueprint(blueprint,opts);
        if(!compiled.ok){report.errors.push({stage:'core',diagnostics:compiled.errors});throw Error('Core refused explicit chat migration');}
        const response=await request.post('/api/v1/compile',{data:{blueprint,...opts}});
        const served=await response.json();
        expect(response.ok(),JSON.stringify(served.errors)).toBe(true);
        expect(served.ok).toBe(true);
        expect(served.value.html).toBe(compiled.value.html);
        expect(served.value.css).toBe(compiled.value.css);
        report.sha256=hash(served.value.html);
        const rendered=await request.get(path);
        expect(rendered.ok()).toBe(true);
        expect(await rendered.text()).toBe(served.value.html);
        const navigation=await page.goto(path,{waitUntil:'load'});
        expect(navigation?.ok()).toBe(true);
        expect(await page.locator('.kit-chat-log .kit-bubble').allTextContents()).toEqual(messages.map(m=>m.text));
        expect(await page.locator('.kit-chat-log .kit-chat-meta strong').allTextContents()).toEqual(messages.map(m=>m.name));
        const baseline=compileBlueprint(original,opts);
        expect(baseline.ok).toBe(true);
        expect(baseline.value.css).not.toContain('grid-row:2;grid-column:1/-1;box-sizing:border-box');
      }else{
        const response=await page.goto(path,{waitUntil:'load'});
        expect(response?.ok()).toBe(true);
      }
      for(const width of WIDTHS){
        const [layout]=await checkPage(page,{widths:[width],label:entry.id,height:900});
        const spacing=await page.evaluate(spacingProbe,PROBE_OPTIONS);
        const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
        const geometry=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,headings:document.querySelectorAll('main h1,main h2,main h3').length,controls:[...document.querySelectorAll('button,input,select,textarea,summary,[role=tab]')].filter(el=>el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0).length}));
        const row={width,layout,spacing,geometry,axe:axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))};
        report.widths.push(row);
        if(!layout.scanned.text||!geometry.headings||geometry.scroll>geometry.viewport)report.errors.push({width,stage:'geometry',geometry});
        const issues=layout.findings.filter(f=>!f.exempt&&f.severity==='error');
        if(issues.length)report.errors.push({width,stage:'layout',findings:issues});
        if(spacing.findings.length)report.errors.push({width,stage:'spacing',findings:spacing.findings});
        const serious=row.axe.filter(v=>['serious','critical'].includes(v.impact));
        if(serious.length)report.errors.push({width,stage:'axe',findings:serious});
        if(width===390||width===1280)await info.attach(entry.id+'-'+width+'.png',{body:await page.screenshot({fullPage:true,animations:'disabled'}),contentType:'image/png'});
      }
      // The screenshot alone cannot establish that offscreen content is
      // reachable. Exercise the actual scroll region and the dock at narrow
      // widths, without changing the compiled document or quality thresholds.
      report.visualInteractions=[];
      if(['erp','finance'].includes(entry.id)){
        for(const width of [320,390]){
          await page.setViewportSize({width,height:900});
          const region=page.locator('#table-business-grid .kit-table-scroll');
          await expect(region).toHaveCount(1);
          await region.evaluate(el=>{el.scrollLeft=0;});
          const initial=await region.evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth,tabIndex:el.tabIndex}));
          expect(initial.scroll).toBeGreaterThan(initial.client);
          expect(initial.tabIndex).toBe(0);
          await region.focus();
          await expect(region).toBeFocused();
          await region.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
          const end=await region.evaluate(el=>{
            const last=el.querySelector('thead th:last-child'),box=el.getBoundingClientRect(),cell=last.getBoundingClientRect();
            return {left:el.scrollLeft,max:el.scrollWidth-el.clientWidth,lastCellWidth:cell.width,lastCellFullyVisible:cell.right<=box.right+2&&cell.left>=box.left-2,documentFits:document.documentElement.scrollWidth<=innerWidth};
          });
          // Finance uses a wide amount column. The entire cell need not fit
          // simultaneously; every actual text fragment must be reachable.
          // Verify all headers and values at their own feasible scroll position,
          // including the left-aligned header and right-aligned amount.
          const reachable=await region.evaluate(el=>{
            const fragments=[];
            for(const [index,cell] of [...el.querySelectorAll('th,td')].entries()){
              const walker=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
              for(let node=walker.nextNode();node;node=walker.nextNode()){
                if(!node.textContent.trim())continue;
                const range=document.createRange();range.selectNodeContents(node);
                const count=range.getClientRects().length;
                for(let i=0;i<count;i++){
                  el.scrollLeft=0;
                  const box=el.getBoundingClientRect(),start=box.left+el.clientLeft,rect=range.getClientRects()[i];
                  if(!rect.width||!rect.height)continue;
                  const max=el.scrollWidth-el.clientWidth;
                  const target=Math.max(0,Math.min(max,rect.left-start-(el.clientWidth-rect.width)/2));
                  el.scrollLeft=target;
                  const actual=range.getClientRects()[i];
                  fragments.push({index,text:node.textContent.trim(),width:rect.width,left:el.scrollLeft,reachable:actual.left>=start-2&&actual.right<=start+el.clientWidth+2});
                }
              }
            }
            el.scrollLeft=el.scrollWidth;
            return fragments;
          });
          report.visualInteractions.push({width,kind:'table-end',initial,end,reachable});
          if(width===390||!reachable.every(row=>row.reachable))await info.attach(entry.id+'-table-end-'+width+'.png',{body:await page.screenshot({animations:'disabled'}),contentType:'image/png'});
          expect(end.left).toBeGreaterThan(0);
          expect(Math.abs(end.left-end.max)).toBeLessThanOrEqual(2);
          expect(end.documentFits).toBe(true);
          expect(reachable.length).toBeGreaterThan(0);
          expect(reachable.filter(row=>!row.reachable),JSON.stringify(reachable)).toEqual([]);
          await region.evaluate(el=>{el.scrollLeft=0;});
        }
      }
      if(entry.id==='mobile'){
        for(const width of [320,390]){
          await page.setViewportSize({width,height:900});
          await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
          const result=await page.evaluate(()=>{
            const footer=document.querySelector('.kit-footer'),nav=document.querySelector('[data-shell=dock] .kit-nav');
            const f=footer.getBoundingClientRect(),n=nav.getBoundingClientRect();
            return {footerTop:f.top,footerBottom:f.bottom,navTop:n.top,navBottom:n.bottom,viewport:innerHeight,position:getComputedStyle(nav).position,links:nav.querySelectorAll('a').length,scrollY};
          });
          report.visualInteractions.push({width,kind:'dock-footer-end',...result});
          expect(result.position).toBe('fixed');
          expect(result.links).toBeGreaterThan(0);
          expect(result.footerTop).toBeGreaterThanOrEqual(0);
          expect(result.footerBottom).toBeLessThanOrEqual(result.navTop+2);
          expect(Math.abs(result.navBottom-result.viewport)).toBeLessThanOrEqual(2);
          const nav=page.locator('[data-shell=dock] .kit-nav a').first();
          await nav.focus();
          await expect(nav).toBeFocused();
          if(width===390)await info.attach(entry.id+'-dock-end-390.png',{body:await page.screenshot({animations:'disabled'}),contentType:'image/png'});
          await page.evaluate(()=>window.scrollTo(0,0));
        }
      }
      await page.setViewportSize({width:1280,height:900});
      // Test a genuine focusable control where the compiled document supplies it.
      const control=page.locator('input:not([type=hidden]):not([disabled]),textarea:not([disabled]),select:not([disabled]),button:not([disabled]),summary').filter({visible:true}).first();
      if(await control.count()){
        await control.focus();
        report.interaction={focusable:true,focused:await control.evaluate(el=>document.activeElement===el)};
        if(!report.interaction.focused)report.errors.push({stage:'focus'});
      }else report.interaction={focusable:false,note:'no visible native control; interaction not measured'};
      expect(report.widths.map(row=>row.width)).toEqual(WIDTHS);
      if(entry.historical){
        // The archived URL is a compatibility baseline, never claimed to meet the
        // current quality gate. Measure all four widths with the same checker;
        // fail on any new defect, changed locator, or changed byte contract.
        const original=await (await request.get('/explore/team-chat/blueprint.json')).json();
        const baseline=compileBlueprint(original,{include:['html']});
        expect(baseline.ok).toBe(true);
        expect(await (await request.get(path)).text()).toBe(baseline.value.html);
        const actual=report.errors.flatMap(row=>row.stage==='layout'
          ? row.findings.map(f=>({width:row.width,stage:row.stage,code:f.code,locator:f.locator}))
          : [{width:row.width,stage:row.stage}]);
        const known=[3,5].map(index=>({width:320,stage:'layout',code:'BODY_NARROW_COLUMN',locator:`section.kit-chat > ol.kit-chat-log > li:nth-of-type(${index}) > div > p.kit-bubble:nth-of-type(2)`}));
        report.qualityStatus='historical-known-defect';
        report.knownFindings=known;
        console.log('Historical compatibility baseline (not current quality): '+JSON.stringify(actual));
        expect(actual,JSON.stringify(report.errors).slice(0,12000)).toEqual(known);
      }else{
        report.qualityStatus='current';
        expect(report.errors,JSON.stringify(report.errors).slice(0,12000)).toEqual([]);
      }
    } finally{
      await info.attach(entry.id+'-quality.json',{body:JSON.stringify(report,null,2),contentType:'application/json'});
    }
  });
}
