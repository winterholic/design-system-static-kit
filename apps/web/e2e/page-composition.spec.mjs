import {test,expect} from '@playwright/test';
test('full page editor preserves the approved page on Core rejection',async({page})=>{
 // Isolate this browser's API budget from the shared CI suite without changing production limits.
 await page.route('**/api/v1/assemble',route=>route.continue({headers:{...route.request().headers(),'x-forwarded-for':'page-composition-e2e'}}));
 await page.goto('/studio/page-compose?preset=api-success');
 const editor=page.getByTestId('page-composition-editor');await expect(editor).toBeVisible();
 const json=editor.getByLabel('조립 요청 JSON'),frame=editor.locator('iframe'),apply=editor.getByRole('button',{name:'전체 페이지 재조립'}),save=editor.getByRole('button',{name:'blueprint.json',exact:true});
 const q=JSON.parse(await json.inputValue());q.content.title='복합 페이지 변경 검증';
 await json.fill(JSON.stringify(q));await expect(save).toBeDisabled();await expect(apply).toBeEnabled();
 const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/v1/assemble')&&r.request().method()==='POST',{timeout:30000}),apply.click()]);
 const payload=await response.json();expect(response.ok(),JSON.stringify(payload.errors)).toBe(true);expect(payload.ok).toBe(true);
 expect(payload.value.candidates[0].value.standalone).toContain(q.content.title);
 await expect(frame).toHaveAttribute('srcdoc',/복합 페이지 변경 검증/,{timeout:30000});await expect(save).toBeEnabled();
 const approved=await frame.getAttribute('srcdoc');q.components[0].slot='unknown-slot';
 await json.fill(JSON.stringify(q));
 const [rejected]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/v1/assemble')&&r.request().method()==='POST',{timeout:30000}),apply.click()]);
 expect((await rejected.json()).ok).toBe(false);
 await expect(editor.getByTestId('page-composition-error')).toBeVisible();await expect(frame).toHaveAttribute('srcdoc',approved);await expect(save).toBeDisabled();
 await editor.getByRole('button',{name:'미적용 변경 취소'}).click();await expect(save).toBeEnabled();
});

test('page workbench edits structured fields, searches materials, imports drafts and keeps one preview',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/studio/page-compose?preset=api-success');
 const editor=page.getByTestId('page-composition-editor'),json=editor.getByLabel('조립 요청 JSON');
 const before=JSON.parse(await json.inputValue()),save=editor.getByRole('button',{name:'blueprint.json',exact:true});
 await json.fill(JSON.stringify(before));await expect(save).toBeEnabled();
 await editor.getByLabel('페이지 제목').fill('직접 수정한 제목');
 expect(JSON.parse(await json.inputValue()).content.title).toBe('직접 수정한 제목');
 await expect(save).toBeDisabled();
 await editor.getByRole('searchbox',{name:'재료 검색'}).fill('no-such-material-zzzz');
 await expect(editor.getByRole('button',{name:'재료 추가'})).toBeDisabled();
 await editor.getByRole('searchbox',{name:'재료 검색'}).clear();
 await editor.getByRole('button',{name:'재료 1 아래로'}).click();
 expect(JSON.parse(await json.inputValue()).components[0].id).toBe(before.components[1].id);
 const input=editor.getByLabel('요청 JSON 가져오기');
 await input.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 await expect(editor.getByTestId('page-composition-import-error')).toBeVisible();
 expect(JSON.parse(await json.inputValue()).content.title).toBe('직접 수정한 제목');
 await input.setInputFiles({name:'request.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(before))});
 await expect(save).toBeEnabled();
 await expect(editor.getByTestId('page-composition-import-error')).toHaveCount(0);
 await editor.getByRole('button',{name:'태블릿 768'}).click();
 await expect(editor.locator('iframe')).toHaveCount(1);
 await expect(editor.locator('iframe')).toHaveAttribute('width','768');
 await editor.getByRole('button',{name:'소형 모바일 320'}).click();
 await expect(editor.locator('iframe')).toHaveAttribute('width','320');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});
