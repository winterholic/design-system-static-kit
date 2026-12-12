import {test,expect} from '@playwright/test';
import {assembleTimeline,compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('timeline Studio preserves exact HTML and replay snapshot through mode and preset changes',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'시간축 작업 공간',exact:true}).click();
 const preview=page.getByTestId('timeline-preview');await expect(preview).toBeVisible();
 await page.getByRole('link',{name:'영상 멀티트랙',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).preset).toBe('media');
 await page.getByRole('link',{name:'다크',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).mode).toBe('dark');
 await preview.scrollIntoViewIfNeeded();await expect(preview.frameLocator('iframe').getByRole('slider',{name:'재생 위치'})).toBeVisible();
 const html=await request.get(await page.getByTestId('timeline-html').getAttribute('href')),snapshot=await request.get(await page.getByTestId('timeline-envelope').getAttribute('href')),bp=await request.get(await page.getByTestId('timeline-blueprint').getAttribute('href'));
 expect(html.ok()&&snapshot.ok()&&bp.ok()).toBe(true);const replay=assembleTimeline(await snapshot.json());expect(replay.ok).toBe(true);expect(await html.text()).toBe(replay.value.standalone);expect(await bp.json()).toEqual(replay.value.baseBlueprint);expect(compileBlueprint(replay.value.baseBlueprint).ok).toBe(true);
 await page.getByRole('link',{name:'모바일 390'}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).device).toBe(390);await expect(preview.locator('iframe')).toHaveCSS('width','390px');
 expect((await request.get('/platform/timeline?input=private')).status()).toBe(400);
});
