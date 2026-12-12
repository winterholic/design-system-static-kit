import {test,expect} from '@playwright/test';
import {assembleExpressionWorkspace,compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('all creative and research domains use actual workspace and exact exports',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'창작·전문 시각화 작업 공간',exact:true}).click();
 const preview=page.getByTestId('expression-preview');await expect(preview).toBeVisible();
 for(const [id,label,region] of [['waveform','오디오 파형','표현 작업 공간'],['layers','레이어 편집','표현 작업 공간'],['inventory','게임 인벤토리','표현 작업 공간'],['portfolio','작품 전시','표현 작업 공간'],['interval','측정 범위 비교','표현 작업 공간'],['boxplot','분포 요약','표현 작업 공간'],['matrix','관측 행렬','표현 작업 공간']]){
  await page.getByRole('link',{name:label,exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).preset).toBe(id);
  await preview.scrollIntoViewIfNeeded();await expect(preview.frameLocator('iframe').getByRole('region',{name:region,exact:true})).toBeVisible();
  const html=await request.get(await page.getByTestId('expression-html').getAttribute('href')),snap=await request.get(await page.getByTestId('expression-envelope').getAttribute('href')),bp=await request.get(await page.getByTestId('expression-blueprint').getAttribute('href'));
  expect(html.ok()&&snap.ok()&&bp.ok()).toBe(true);const r=assembleExpressionWorkspace(await snap.json());expect(r.ok).toBe(true);expect(await html.text()).toBe(r.value.standalone);expect(await bp.json()).toEqual(r.value.baseBlueprint);expect(compileBlueprint(r.value.baseBlueprint).ok).toBe(true);
 }
 await page.getByRole('link',{name:'다크',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).mode).toBe('dark');
 await page.getByRole('link',{name:'모바일 390'}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).device).toBe(390);await expect(preview.locator('iframe')).toHaveCSS('width','390px');
 expect((await request.get('/platform/expression?input=private')).status()).toBe(400);
});
