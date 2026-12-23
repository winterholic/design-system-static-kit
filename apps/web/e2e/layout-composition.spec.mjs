import {test,expect} from '@playwright/test';
test('slot editing validates exact input and keeps previous preview on refusal',async({page})=>{
 await page.goto('/studio/layout-compose?layout=layout:equal-grid');
 const editor=page.getByTestId('layout-composition-editor');
 await expect(editor).toBeVisible();
 const draft=editor.getByLabel(/견본 JSON/),apply=editor.getByRole('button',{name:'Core 재조립',exact:true}),save=editor.getByRole('button',{name:'index.html',exact:true}),frame=editor.locator('iframe');
 const original=await frame.getAttribute('srcdoc');
 const b=JSON.parse(await draft.inputValue());
 const item=b.fills.find(f=>typeof f.content?.title==='string');item.content.title='실제 슬롯 편집';
 await draft.fill(JSON.stringify(b));await expect(save).toBeDisabled();await apply.click();
 await expect(frame).toHaveAttribute('srcdoc',/실제 슬롯 편집/);await expect(save).toBeEnabled();
 const updated=await frame.getAttribute('srcdoc');expect(updated).not.toBe(original);
 b.fills=[];await draft.fill(JSON.stringify(b));await apply.click();
 await expect(editor.getByTestId('layout-composition-error')).toBeVisible();await expect(frame).toHaveAttribute('srcdoc',updated);await expect(save).toBeDisabled();
 await editor.getByRole('button',{name:'적용 상태로 되돌리기'}).click();await expect(save).toBeEnabled();
});
