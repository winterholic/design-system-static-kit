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

test('layout viewport changes preserve approved output and imports are guarded',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/studio/layouts?layout=layout:two-column&device=390');
 const editor=page.getByTestId('layout-slot-editor'),frame=editor.locator('iframe');
 await editor.getByText('고급: 견본 JSON / 콘텐츠 편집',{exact:true}).click();
 const draft=editor.getByLabel('슬롯 JSON'),initial=JSON.parse(await draft.inputValue()),save=editor.getByTestId('layout-edit-export-bundle');
 await draft.fill(JSON.stringify(initial));await expect(save).toBeEnabled();
 const select=editor.getByLabel('primary 재료 1',{exact:true});
 await select.selectOption('purpose:card.article');
 if(await editor.getByRole('button',{name:'슬롯 조립 적용'}).isDisabled())await select.selectOption('purpose:card.feature');
 await editor.getByRole('button',{name:'슬롯 조립 적용'}).click();
 await expect(frame).toHaveAttribute('srcdoc',/data-purpose="card\.(article|feature)"/);
 const approved=await frame.getAttribute('srcdoc'),approvedDraft=await draft.inputValue();
 for(const width of [768,1280,320,390]){
  await editor.getByRole('button',{name:width+'px',exact:true}).click();
  await expect(frame).toHaveAttribute('width',String(width));
  await expect(frame).toHaveAttribute('srcdoc',approved);
  await expect(draft).toHaveValue(approvedDraft);
  await expect(save).toBeEnabled();
 }
 const file=editor.getByLabel('견본 JSON 가져오기');
 await file.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 await expect(editor.getByTestId('layout-import-error')).toBeVisible();
 await expect(draft).toHaveValue(approvedDraft);
 await file.setInputFiles({name:'original.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(initial))});
 await expect(editor.getByTestId('layout-import-error')).toHaveCount(0);
 await expect(draft).toHaveValue(JSON.stringify(initial));
 await expect(save).toBeDisabled();
 await editor.getByRole('button',{name:'미적용 변경 취소'}).click();
 await expect(save).toBeEnabled();
});
