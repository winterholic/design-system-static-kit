import {test,expect} from '@playwright/test';
import {assembleServiceTopology,compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('topology Studio exposes true observed graph and exact public replay exports',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'서비스 의존 그래프',exact:true}).click();
 const preview=page.getByTestId('topology-preview');await expect(preview).toBeVisible();
 await page.getByRole('link',{name:'다크',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).mode).toBe('dark');
 await preview.scrollIntoViewIfNeeded();await expect(preview.frameLocator('iframe').locator('[data-service-id=stock]')).toBeVisible();
 const html=await request.get(await page.getByTestId('topology-html').getAttribute('href')),snapshot=await request.get(await page.getByTestId('topology-envelope').getAttribute('href')),bp=await request.get(await page.getByTestId('topology-blueprint').getAttribute('href'));
 expect(html.ok()&&snapshot.ok()&&bp.ok()).toBe(true);
 const replay=assembleServiceTopology(await snapshot.json());expect(replay.ok,JSON.stringify(replay.errors)).toBe(true);expect(await html.text()).toBe(replay.value.standalone);expect(await bp.json()).toEqual(replay.value.baseBlueprint);expect(compileBlueprint(replay.value.baseBlueprint).ok).toBe(true);
 await page.getByRole('link',{name:'관측 없음',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).preset).toBe('isolated');await expect(preview.frameLocator('iframe').locator('[data-service-id=alone]')).toBeVisible();
 await page.getByRole('link',{name:'모바일 390'}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).device).toBe(390);await expect(preview.locator('iframe')).toHaveCSS('width','390px');
 expect((await request.get('/platform/topology?preset=bad')).status()).toBe(400);expect((await request.get('/platform/topology?input=private')).status()).toBe(400);
});
