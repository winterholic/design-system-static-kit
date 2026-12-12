import {expect,test} from '@playwright/test';
import {compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('professional workspace entry, exact live preview and standard export',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'전문 작업 공간 견본'}).click();
 await expect(page.getByRole('heading',{name:'작업 공간 견본'})).toBeVisible();
 await page.getByRole('link',{name:'API 관측 작업대',exact:true}).click();
 await page.getByRole('link',{name:'다크',exact:true}).click();
 const preview=page.getByTestId('workspace-preview');await preview.scrollIntoViewIfNeeded();
 const req=JSON.parse(await preview.getAttribute('data-request'));expect(req.mode).toBe('dark');expect(req.components.map(x=>x.purpose)).toEqual(['purpose:table.inspector','purpose:table.inspector','purpose:table.log-viewer']);
 const frame=preview.frameLocator('iframe');await expect(frame.locator('[data-purpose="table.inspector"]')).toHaveCount(2);await expect(frame.locator('[data-purpose="table.log-viewer"]')).toContainText('응답 시간 초과');
 const downloads=page.getByTestId('workspace-downloads');
 const html=await request.get(await downloads.locator('[data-part=standalone]').getAttribute('href'));expect(html.ok()).toBe(true);
 const blueprint=await request.get(await downloads.locator('[data-part=blueprint]').getAttribute('href'));expect(blueprint.ok()).toBe(true);
 const replay=compileBlueprint(await blueprint.json(),{include:['html']});expect(replay.ok,JSON.stringify(replay.errors)).toBe(true);expect(replay.value.html).toBe(await html.text());
 await page.getByRole('link',{name:'모바일 390'}).click();await expect(preview.locator('iframe')).toHaveAttribute('title','API 관측 작업대 미리보기');expect(JSON.parse(await preview.getAttribute('data-request'))).toEqual(req);
 await page.goto('/studio/workspaces?scenario=missing');await expect(page.getByRole('alert')).toContainText('등록된 작업 공간');await expect(page.getByTestId('workspace-downloads')).toHaveCount(0);
});
