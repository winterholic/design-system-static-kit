import {test,expect} from '@playwright/test';
test('layout slot editing applies real Core output and failed drafts retain the last preview',async({page})=>{
 await page.goto('/studio/layouts?layout=layout:two-column&device=390');
 const editor=page.getByTestId('layout-slot-editor');
 await expect(editor).toBeVisible();
 const select=editor.getByLabel('primary 재료 1',{exact:true});
 await select.selectOption('purpose:card.article');
 // Ensure a distinct choice if the registered default is already article.
 if(await editor.getByRole('button',{name:'슬롯 조립 적용'}).isDisabled())await select.selectOption('purpose:card.feature');
 await editor.getByRole('button',{name:'슬롯 조립 적용'}).click();
 await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/data-purpose="card\.(article|feature)"/);
 const before=await editor.locator('iframe').getAttribute('srcdoc');
 await expect(editor.getByTestId('layout-edit-export-bundle')).toBeEnabled();
 await editor.getByText('고급: 견본 JSON / 콘텐츠 편집',{exact:true}).click();
 const draft=editor.getByLabel('슬롯 JSON');
 const b=JSON.parse(await draft.inputValue());b.fills=[];
 await draft.fill(JSON.stringify(b));
 await expect(editor.getByTestId('layout-edit-export-bundle')).toBeDisabled();
 await editor.getByRole('button',{name:'슬롯 조립 적용'}).click();
 await expect(editor.getByTestId('layout-edit-error')).toBeVisible();
 await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',before);
 await editor.getByRole('button',{name:'미적용 변경 취소'}).click();
 await expect(editor.getByTestId('layout-edit-export-bundle')).toBeEnabled();
});
