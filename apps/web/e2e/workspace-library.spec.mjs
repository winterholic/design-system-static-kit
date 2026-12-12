import {test,expect} from '@playwright/test';
import {assembleWorkspaceBoard,assembleWorkspaceSpecimen} from '@winterholic/design-system-static-kit/service';
test('library search, preview, board selection, replay and truthful domain gaps',async({page,request})=>{
 await page.goto('/studio/library');await expect(page.getByTestId('workspace-library-list').locator('li')).toHaveCount(45);
 await page.getByLabel('도메인',{exact:true}).selectOption('D30');await page.getByRole('button',{name:'검색 적용'}).click();
 await expect(page.getByTestId('workspace-library-list').locator('li')).toHaveCount(3);
 await page.getByTestId('workspace-library-list').locator('li').first().getByRole('link',{name:'미리보기'}).click();
 const preview=page.getByTestId('workspace-library-preview');await preview.scrollIntoViewIfNeeded();await expect(preview.frameLocator('iframe').locator('body')).toBeVisible();
 const e=await request.get(await preview.getByRole('link',{name:'재생 JSON'}).getAttribute('href'));const h=await request.get(await preview.getByRole('link',{name:'HTML',exact:true}).getAttribute('href'));const r=assembleWorkspaceSpecimen(await e.json());expect(r.ok).toBe(true);expect(await h.text()).toBe(r.value.standalone);
 await page.getByRole('link',{name:'연구 결과 검토',exact:true}).click();await expect(page.getByTestId('workspace-board-items').locator('li')).toHaveCount(3);
 const b=await request.get(await page.getByRole('link',{name:'보드 재생 JSON'}).getAttribute('href'));const html=await request.get(await page.getByRole('link',{name:'보드 HTML',exact:true}).getAttribute('href'));const built=assembleWorkspaceBoard(await b.json());expect(built.ok).toBe(true);expect(await html.text()).toBe(built.value.standalone);
 await page.goto('/studio/library?domain=D10');await expect(page.getByTestId('workspace-library-list').locator('li')).toHaveCount(0);
 expect((await request.get('/platform/workspace-board?item=unknown&item=timeline:project')).status()).toBe(400);
});
