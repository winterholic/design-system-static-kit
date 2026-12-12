import {test,expect} from '@playwright/test';
import {assembleAgentRun,compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('AI workspace interactive preview and download share the exact public service result',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'AI 실행 작업 공간',exact:true}).click();
 await expect(page.getByRole('heading',{name:'AI 실행 작업 공간',exact:true})).toBeVisible();
 const preview=page.getByTestId('agent-preview');
 await page.getByRole('link',{name:'분기 실행 실패',exact:true}).click();
 await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).preset).toBe('branching');
 await page.getByRole('link',{name:'다크',exact:true}).click();
 await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).mode).toBe('dark');
 await preview.scrollIntoViewIfNeeded();const frame=preview.frameLocator('iframe');await expect(frame.locator('[data-node-id=check]')).toBeVisible();
 const html=await request.get(await page.getByTestId('agent-html').getAttribute('href')),envelope=await request.get(await page.getByTestId('agent-envelope').getAttribute('href')),base=await request.get(await page.getByTestId('agent-blueprint').getAttribute('href'));
 expect(html.ok()&&envelope.ok()&&base.ok()).toBe(true);
 const replay=assembleAgentRun(await envelope.json());expect(replay.ok,JSON.stringify(replay.errors)).toBe(true);expect(await html.text()).toBe(replay.value.standalone);expect(await base.json()).toEqual(replay.value.baseBlueprint);expect(compileBlueprint(replay.value.baseBlueprint).ok).toBe(true);
 await page.getByRole('link',{name:'모바일 390'}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).device).toBe(390);await expect(preview.locator('iframe')).toHaveCSS('width','390px');
 await page.goto('/studio/agent-runs?preset=bad');await expect(page.getByTestId('agent-invalid')).toBeVisible();await expect(page.getByTestId('agent-exports')).toHaveCount(0);
 expect((await request.get('/platform/agent-run?preset=approval&mode=light&part=bad')).status()).toBe(400);
 expect((await request.get('/platform/agent-run?preset=approval&mode=light&input=private')).status()).toBe(400);
});
