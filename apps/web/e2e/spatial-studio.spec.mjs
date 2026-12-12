import {test,expect} from '@playwright/test';
import {assembleSpatial,compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('spatial Studio exact replay export, facility filtering and mobile preview',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'공간형 작업 공간',exact:true}).click();
 const preview=page.getByTestId('spatial-preview');await expect(preview).toBeVisible();
 await page.getByRole('link',{name:'시설 상태 관제',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).preset).toBe('facility');
 await page.getByRole('link',{name:'다크',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).mode).toBe('dark');
 await preview.scrollIntoViewIfNeeded();await expect(preview.frameLocator('iframe').getByRole('combobox',{name:'설비 상태 필터'})).toBeVisible();
 const html=await request.get(await page.getByTestId('spatial-html').getAttribute('href')),snapshot=await request.get(await page.getByTestId('spatial-envelope').getAttribute('href')),bp=await request.get(await page.getByTestId('spatial-blueprint').getAttribute('href'));
 expect(html.ok()&&snapshot.ok()&&bp.ok()).toBe(true);const replay=assembleSpatial(await snapshot.json());expect(replay.ok).toBe(true);expect(await html.text()).toBe(replay.value.standalone);expect(await bp.json()).toEqual(replay.value.baseBlueprint);expect(compileBlueprint(replay.value.baseBlueprint).ok).toBe(true);
 await page.getByRole('link',{name:'모바일 390'}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).device).toBe(390);await expect(preview.locator('iframe')).toHaveCSS('width','390px');
 expect((await request.get('/platform/spatial?input=private')).status()).toBe(400);
});
