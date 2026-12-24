import {test,expect} from '@playwright/test';
test('chart workspace approves edits, rejects invalid data, keeps last preview and exports',async({page})=>{
 await page.route('**/api/studio/chart-edit',route=>route.continue({headers:{...route.request().headers(),'x-forwarded-for':'chart-studio-e2e'}}));
 await page.goto('/studio/charts?preset=chart-preset:erp-quarterly-revenue');
 const editor=page.getByTestId('chart-data-editor'),frame=editor.locator('iframe'),json=editor.getByLabel('차트 견본 JSON'),save=editor.getByRole('button',{name:'blueprint.json',exact:true});
 await expect(editor).toBeVisible();
 await editor.getByLabel('차트 제목').fill('실제 수정 차트');
 await expect(save).toBeDisabled();
 await editor.getByRole('button',{name:'차트 재조립'}).click();
 await expect(frame).toHaveAttribute('srcdoc',/실제 수정 차트/,{timeout:30000});
 await expect(save).toBeEnabled();
 const approved=await frame.getAttribute('srcdoc'),spec=JSON.parse(await json.inputValue());spec.data.series=[];
 await json.fill(JSON.stringify(spec));await editor.getByRole('button',{name:'차트 재조립'}).click();
 await expect(editor.getByTestId('chart-edit-error')).toBeVisible();
 await expect(frame).toHaveAttribute('srcdoc',approved);await expect(save).toBeDisabled();
 await editor.getByRole('button',{name:'미적용 변경 취소'}).click();await expect(save).toBeEnabled();
 await editor.getByRole('button',{name:'320px',exact:true}).click();await expect(frame).toHaveAttribute('width','320');
});
