import {test,expect} from '@playwright/test';
import {assembleCivicLearningWorkspace,compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('all civic and learning domains use actual workspace and exact public exports',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'교육·의료·인사·공공 작업 공간',exact:true}).click();
 const preview=page.getByTestId('civic-learning-preview');await expect(preview).toBeVisible();
 for(const [id,label,region] of [['assessment','학습 평가','시험 문항 작업 공간'],['visits','방문 기록·예약','방문 기록 연표'],['applicants','지원자 평가','지원자 기록'],['civic','공공 신청','단계별 신청서']]){
  await page.getByRole('link',{name:label,exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).preset).toBe(id);
  await preview.scrollIntoViewIfNeeded();await expect(preview.frameLocator('iframe').getByRole('region',{name:region,exact:true})).toBeVisible();
  const html=await request.get(await page.getByTestId('civic-learning-html').getAttribute('href')),snap=await request.get(await page.getByTestId('civic-learning-envelope').getAttribute('href')),bp=await request.get(await page.getByTestId('civic-learning-blueprint').getAttribute('href'));
  expect(html.ok()&&snap.ok()&&bp.ok()).toBe(true);const r=assembleCivicLearningWorkspace(await snap.json());expect(r.ok).toBe(true);expect(await html.text()).toBe(r.value.standalone);expect(await bp.json()).toEqual(r.value.baseBlueprint);expect(compileBlueprint(r.value.baseBlueprint).ok).toBe(true);
 }
 await page.getByRole('link',{name:'다크',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).mode).toBe('dark');
 await page.getByRole('link',{name:'모바일 390'}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).device).toBe(390);await expect(preview.locator('iframe')).toHaveCSS('width','390px');
 expect((await request.get('/platform/civic-learning?input=private')).status()).toBe(400);
});
