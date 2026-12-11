import {test,expect} from '@playwright/test';
import {assembleDesign} from '../src/service/index.mjs';
import {compositeCases} from '../tests/fixtures/composite-purpose.mjs';
import {checkPage} from '../scripts/layout-quality/run.mjs';

for(const scenario of compositeCases())for(const width of [390,768,1280])test('composite '+scenario.id+' at '+width,async({page},testInfo)=>{
  const {request,text,modal}=scenario;
  await page.setViewportSize({width,height:800});
  const result=assembleDesign(request,{include:['standalone']});
  expect(result.ok,JSON.stringify(result.errors)).toBe(true);
  await page.setContent(result.value.candidates[0].value.standalone);
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.locator('#kit-footer')).toBeAttached();
  for(const item of request.components)await expect(page.locator('[data-purpose="'+item.purpose.slice(8)+'"]')).toHaveCount(1);
  for(const label of text)await expect(page.getByText(label,{exact:true}).first()).toBeAttached();
  const structure=await page.evaluate(()=>{
    const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);
    const duplicates=ids.filter((id,i)=>ids.indexOf(id)!==i);
    const broken=[...document.querySelectorAll('[aria-controls],[aria-labelledby]')].flatMap(el=>['aria-controls','aria-labelledby'].flatMap(attr=>(el.getAttribute(attr)??'').split(/\s+/).filter(id=>id&&!document.getElementById(id)).map(id=>({attr,id}))));
    return {duplicates,broken,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
  });
  const [layout]=await checkPage(page,{widths:[width],height:800,label:scenario.id});
  expect(layout.scanned.text+layout.scanned.clip+layout.scanned.overflow).toBeGreaterThan(0);
  // Retain all existing checker diagnostics, even when not yet baselined.
  await testInfo.attach('layout-probe.json',{body:JSON.stringify(layout,null,2),contentType:'application/json'});
  console.log(JSON.stringify({compositeLayout:{id:scenario.id,width,counts:layout.counts,errors:layout.findings.filter(f=>f.severity==='error'&&!f.exempt).map(({code,locator,evidence})=>({code,locator,evidence}))}}));
  expect(structure.duplicates).toEqual([]);
  expect(structure.broken).toEqual([]);
  expect(structure.overflow).toBeLessThanOrEqual(1);
  if(scenario.id==='collapsible-settings-tabs-popover'){
    expect(layout.findings.filter(f=>f.code==='SMALL_TEXT'&&f.severity==='error'&&!f.exempt&&/^#block-\d+-title$/.test(f.locator))).toEqual([]);
  }
  if(modal){
    const shell=page.locator('[data-purpose="navigation.drawer"]'),local=page.locator('[data-purpose="overlay.popover"]');
    const trigger=shell.locator('[data-ehi-trigger]'),dialog=shell.getByRole('dialog');
    await trigger.click();await expect(dialog).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.style.overflow)).toBe('hidden');
    await expect(local.getByRole('dialog')).toBeHidden();
    await page.keyboard.press('Escape');await expect(dialog).toBeHidden();await expect(trigger).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.style.overflow)).toBe('');
    const localTrigger=local.locator('[data-ehi-trigger]');
    await localTrigger.click();await expect(local.getByRole('dialog')).toBeVisible();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.style.overflow)).toBe('');
    await page.keyboard.press('Escape');await expect(local.getByRole('dialog')).toBeHidden();
    await expect(localTrigger).toBeFocused();
  }
});
