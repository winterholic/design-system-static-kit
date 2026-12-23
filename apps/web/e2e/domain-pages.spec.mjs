import {test,expect} from '@playwright/test';
import {assembleDesign} from '@winterholic/design-system-static-kit/service';
import {DOMAIN_PAGE_SCENARIOS} from '../features/platform/domain-page-scenarios.mjs';

for(const scenario of DOMAIN_PAGE_SCENARIOS)test('domain page '+scenario.id+' normal and exception review, exact export, and device retention',async({page,request})=>{
 await page.goto('/studio/domain-pages?device=390');
 const result=page.getByTestId('domain-page-result');
 await page.getByRole('link',{name:scenario.label,exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('scenario')===scenario.id&&url.searchParams.get('device')==='390');
 for(const [state,mode,label] of [['normal','light','라이트'],['edge','dark','다크']]){
  if(state==='edge'){
   await page.getByRole('link',{name:'예외',exact:true}).click();
   await expect(page).toHaveURL(url=>url.searchParams.get('case')==='edge');
  }
  await page.getByRole('link',{name:label,exact:true}).click();
  await expect.poll(async()=>{
   const raw=await result.getAttribute('data-request');
   if(!raw)return null;
   const q=JSON.parse(raw);
   return [q.mode,q.content.title];
  }).toEqual([mode,scenario[state].title]);
  await expect(result.locator('img')).toHaveAttribute('width','390');
  const q=JSON.parse(await result.getAttribute('data-request'));
  expect(q.content).toEqual(scenario[state]);
  const built=assembleDesign(q,{include:['standalone']});
  expect(built.ok).toBe(true);
  expect(built.value.candidates[0].quality.ok).toBe(true);
  const url=await page.getByTestId('domain-page-html').getAttribute('href');
  const response=await request.get(url);
  expect(response.ok()).toBe(true);
  expect(await response.text()).toBe(built.value.candidates[0].value.standalone);
 }
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});

test('invalid domain page request does not expose exports',async({page})=>{
 await page.goto('/studio/domain-pages?scenario=invalid');
 await expect(page.getByRole('alert').filter({hasText:'지원하지 않는 견본 요청이거나 Core를 사용할 수 없습니다.'})).toBeVisible();
 await expect(page.getByTestId('domain-page-html')).toHaveCount(0);
});
