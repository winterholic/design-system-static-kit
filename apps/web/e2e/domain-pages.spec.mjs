import {test,expect} from '@playwright/test';
import {assembleDesign} from '@winterholic/design-system-static-kit/service';
import {DOMAIN_PAGE_SCENARIOS} from '../features/platform/domain-page-scenarios.mjs';
test('domain page normal and exception review, exact export, and device retention',async({page,request})=>{
 await page.goto('/studio/domain-pages?device=390');
 const result=page.getByTestId('domain-page-result');
 for(const scenario of DOMAIN_PAGE_SCENARIOS){
  await page.getByRole('link',{name:scenario.label,exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('scenario')===scenario.id&&url.searchParams.get('device')==='390');
  await page.getByRole('link',{name:'예외',exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('case')==='edge');
  await page.getByRole('link',{name:'다크',exact:true}).click();
  await expect.poll(async()=>JSON.parse(await result.getAttribute('data-request')).mode).toBe('dark');
  await expect(result.locator('img')).toHaveAttribute('width','390');
  const q=JSON.parse(await result.getAttribute('data-request'));
  expect(q.content.title).toBe(scenario.edge.title);
  const built=assembleDesign(q,{include:['standalone']});expect(built.ok).toBe(true);
  const url=await page.getByTestId('domain-page-html').getAttribute('href');
  const response=await request.get(url);expect(response.ok()).toBe(true);expect(await response.text()).toBe(built.value.candidates[0].value.standalone);
  await page.setViewportSize({width:390,height:844});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
 await page.goto('/studio/domain-pages?scenario=invalid');
 await expect(page.getByRole('alert').filter({hasText:'지원하지 않는 견본 요청이거나 Core를 사용할 수 없습니다.'})).toBeVisible();
 await expect(page.getByTestId('domain-page-html')).toHaveCount(0);
});
