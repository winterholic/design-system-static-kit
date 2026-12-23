import {test,expect} from '@playwright/test';
test('full page editor preserves the approved page on Core rejection',async({page})=>{
 await page.goto('/studio/page-compose?preset=api-success');
 const editor=page.getByTestId('page-composition-editor');await expect(editor).toBeVisible();
 const json=editor.getByLabel('조립 요청 JSON'),frame=editor.locator('iframe'),apply=editor.getByRole('button',{name:'전체 페이지 재조립'}),save=editor.getByRole('button',{name:'blueprint.json',exact:true});
 const q=JSON.parse(await json.inputValue());q.content.title='복합 페이지 변경 검증';
 await json.fill(JSON.stringify(q));await expect(save).toBeDisabled();await apply.click();
 await expect(frame).toHaveAttribute('srcdoc',/복합 페이지 변경 검증/);await expect(save).toBeEnabled();
 const approved=await frame.getAttribute('srcdoc');q.components[0].slot='unknown-slot';
 await json.fill(JSON.stringify(q));await apply.click();
 await expect(editor.getByTestId('page-composition-error')).toBeVisible();await expect(frame).toHaveAttribute('srcdoc',approved);await expect(save).toBeDisabled();
 await editor.getByRole('button',{name:'미적용 변경 취소'}).click();await expect(save).toBeEnabled();
});
