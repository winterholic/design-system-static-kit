import {test,expect} from '@playwright/test';
test('native study catalog selects one preview, edits JSON and refuses invalid content',async({page})=>{await page.goto('/studio/native-study');const catalog=page.getByTestId('native-study-catalog');await expect(catalog.locator('li')).toHaveCount(11);await expect(page.locator('iframe')).toHaveCount(0);await catalog.getByRole('link',{name:/angle-slider/}).click();const editor=page.getByTestId('native-study-editor');await expect(editor).toBeVisible();await editor.getByLabel('견본 JSON').fill('{"value":90}');await editor.getByRole('button',{name:'데이터 적용'}).click();await expect(editor.getByRole('button',{name:'HTML 다운로드'})).toBeEnabled();await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/value="90"/);await editor.locator('iframe').scrollIntoViewIfNeeded();await expect(editor.frameLocator('iframe').getByRole('slider')).toHaveValue('90');await editor.getByLabel('견본 JSON').fill('{"value":360}');await editor.getByRole('button',{name:'데이터 적용'}).click();await expect(editor.getByRole('alert')).toBeVisible();await expect(editor.frameLocator('iframe').getByRole('slider')).toHaveValue('90');await expect(editor.getByRole('button',{name:'HTML 다운로드'})).toBeDisabled();});

test('rate-limited native edit preserves last preview and draft; explicit retry applies real Core result',async({page})=>{
 await page.goto('/studio/native-study?preset=angle-slider');
 const editor=page.getByTestId('native-study-editor'),preview=editor.locator('iframe'),initial=await preview.getAttribute('srcdoc');
 const input=editor.getByLabel('견본 JSON'),apply=editor.getByRole('button',{name:'데이터 적용'}),download=editor.getByRole('button',{name:'HTML 다운로드'});
 await input.fill('{"value":120}');
 await page.route('**/api/v1/platform/native-study',route=>route.fulfill({status:429,headers:{'content-type':'application/json','retry-after':'7'},body:JSON.stringify({ok:false,errors:[{code:'RATE_LIMITED',path:'$',message:'호출 제한'}]})}),{times:1});
 await apply.click();await expect(editor.getByRole('alert')).toContainText('7초 후');await expect(input).toHaveValue('{"value":120}');await expect(preview).toHaveAttribute('srcdoc',initial);await expect(download).toBeDisabled();await expect(apply).toBeEnabled();
 const response=page.waitForResponse(r=>r.url().endsWith('/api/v1/platform/native-study')&&r.request().method()==='POST');await apply.click();expect((await response).status()).toBe(200);await expect(editor.getByRole('alert')).toHaveCount(0);await expect(download).toBeEnabled();await expect(preview).toHaveAttribute('srcdoc',/value="120"/);
});

test('structured native editing stays synchronized with JSON and explicit replay import',async({page})=>{
 await page.goto('/studio/native-study?preset=angle-slider');const editor=page.getByTestId('native-study-editor'),fields=editor.getByTestId('native-study-fields'),raw=editor.getByLabel('견본 JSON'),download=editor.getByRole('button',{name:'HTML 다운로드'});
 await fields.getByLabel('초기 각도 (도)').fill('135');expect(JSON.parse(await raw.inputValue())).toEqual({value:135});await expect(download).toBeDisabled();
 await editor.getByRole('button',{name:'데이터 적용'}).click();await expect(download).toBeEnabled();await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/value="135"/);
 await editor.getByText('재생 JSON 불러오기',{exact:true}).click();const replay=editor.getByLabel('재생 JSON 입력');
 await replay.fill(JSON.stringify({version:1,preset:'tilt-card',mode:'light',content:{value:12}}));await editor.getByRole('button',{name:'편집기에 불러오기'}).click();await expect(editor.getByRole('alert')).toBeVisible();await expect(fields.getByLabel('초기 각도 (도)')).toHaveValue('135');
 await replay.fill(JSON.stringify({version:1,preset:'angle-slider',mode:'light',content:{value:270}}));await editor.getByRole('button',{name:'편집기에 불러오기'}).click();await expect(fields.getByLabel('초기 각도 (도)')).toHaveValue('270');await expect(download).toBeDisabled();await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/value="135"/);
 await editor.getByRole('button',{name:'데이터 적용'}).click();await expect(download).toBeEnabled();await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/value="270"/);
});
test('native cascade fields clear dependent selection and keep disabled choices disabled',async({page})=>{
 await page.goto('/studio/native-study?preset=cascade-select');const editor=page.getByTestId('native-study-editor'),fields=editor.getByTestId('native-study-fields'),raw=editor.getByLabel('견본 JSON');
 await fields.getByLabel('초기 그룹').selectOption('release');await expect(fields.getByLabel('초기 옵션')).toHaveValue('');await expect(fields.getByLabel('초기 옵션').locator('option[value="publish"]')).toHaveJSProperty('disabled',true);
 await fields.getByLabel('초기 옵션').selectOption('preview');expect(JSON.parse(await raw.inputValue()).option).toBe('preview');await fields.getByLabel('초기 그룹').selectOption('archive');await expect(fields.getByLabel('초기 옵션')).toBeDisabled();expect(JSON.parse(await raw.inputValue()).option).toBe('');
});
test('native creative structured fields keep crop and sample stroke data in one draft',async({page})=>{
 await page.goto('/studio/native-study?preset=creative-review');const editor=page.getByTestId('native-study-editor'),fields=editor.getByTestId('native-study-fields');await fields.getByLabel('너비 (px)').fill('160');await fields.getByRole('button',{name:'합성 획 예시 적용'}).click();const q=JSON.parse(await editor.getByLabel('견본 JSON').inputValue());expect(q.crop.width).toBe(160);expect(q.strokes).toHaveLength(2);
 await fields.getByRole('button',{name:'획 비우기'}).click();expect(JSON.parse(await editor.getByLabel('견본 JSON').inputValue()).strokes).toEqual([]);
});
