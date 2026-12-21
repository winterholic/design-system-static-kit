import {test,expect} from '@playwright/test';
// Report the real REST failure before checking dependent UI state.
async function applySuccessfully(page,editor){
 const response=page.waitForResponse(r=>r.url().endsWith('/api/v1/platform/native-study')&&r.request().method()==='POST');
 await editor.getByRole('button',{name:'데이터 적용'}).click();
 const reply=await response;expect(reply.status(),await reply.text()).toBe(200);
 await expect(editor.getByRole('alert')).toHaveCount(0);
}
test('native study catalog selects one preview, edits JSON and refuses invalid content',async({page})=>{await page.goto('/studio/native-study');const catalog=page.getByTestId('native-study-catalog');await expect(catalog.locator('li')).toHaveCount(11);await expect(page.locator('iframe')).toHaveCount(0);await catalog.getByRole('link',{name:/angle-slider/}).click();const editor=page.getByTestId('native-study-editor');await expect(editor).toBeVisible();await editor.getByLabel('견본 JSON').fill('{"value":90}');await applySuccessfully(page,editor);await expect(editor.getByRole('button',{name:'HTML 다운로드'})).toBeEnabled();await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/value="90"/);await editor.locator('iframe').scrollIntoViewIfNeeded();await expect(editor.frameLocator('iframe').getByRole('slider')).toHaveValue('90');await editor.getByLabel('견본 JSON').fill('{"value":360}');await editor.getByRole('button',{name:'데이터 적용'}).click();await expect(editor.getByRole('alert')).toBeVisible();await expect(editor.frameLocator('iframe').getByRole('slider')).toHaveValue('90');await expect(editor.getByRole('button',{name:'HTML 다운로드'})).toBeDisabled();});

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
 await applySuccessfully(page,editor);await expect(download).toBeEnabled();await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/value="135"/);
 await editor.getByText('재생 JSON 불러오기',{exact:true}).click();const replay=editor.getByLabel('재생 JSON 입력');
 await replay.fill(JSON.stringify({version:1,preset:'tilt-card',mode:'light',content:{value:12}}));await editor.getByRole('button',{name:'편집기에 불러오기'}).click();await expect(editor.getByRole('alert')).toBeVisible();await expect(fields.getByLabel('초기 각도 (도)')).toHaveValue('135');
 await replay.fill(JSON.stringify({version:1,preset:'angle-slider',mode:'light',content:{value:270}}));await editor.getByRole('button',{name:'편집기에 불러오기'}).click();await expect(fields.getByLabel('초기 각도 (도)')).toHaveValue('270');await expect(download).toBeDisabled();await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/value="135"/);
 await applySuccessfully(page,editor);await expect(download).toBeEnabled();await expect(editor.locator('iframe')).toHaveAttribute('srcdoc',/value="270"/);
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

test('cascade structure editing preserves IDs and clears invalid selections until Core Apply',async({page})=>{
 await page.goto('/studio/native-study?preset=cascade-select');const editor=page.getByTestId('native-study-editor'),fields=editor.getByTestId('native-study-fields'),raw=editor.getByLabel('견본 JSON'),preview=editor.locator('iframe'),download=editor.getByRole('button',{name:'HTML 다운로드'});const initial=await preview.getAttribute('srcdoc');
 const read=async()=>JSON.parse(await raw.inputValue());await fields.getByText('그룹 구성 편집',{exact:true}).click();const build=fields.getByTestId('cascade-group-build'),lint=build.getByTestId('cascade-option-lint');
 await build.getByLabel('그룹 이름',{exact:true}).fill('빌드 검토');await lint.getByLabel('옵션 이름',{exact:true}).fill('정적 검사');expect((await read()).groups[0].id).toBe('build');expect((await read()).option).toBe('lint');
 await lint.getByRole('button',{name:'옵션 비활성화'}).click();await expect(fields.getByLabel('초기 옵션',{exact:true})).toHaveValue('');expect((await read()).groups[0].options[0].disabled).toBe(true);await expect(fields.getByLabel('초기 옵션',{exact:true}).locator('option[value="lint"]')).toHaveJSProperty('disabled',true);
 await fields.getByRole('button',{name:'그룹 추가'}).click();const group=fields.getByTestId('cascade-group-group-1');await group.getByLabel('그룹 이름',{exact:true}).fill('검수');await group.getByRole('button',{name:'옵션 추가'}).click();const option=group.getByTestId('cascade-option-option-1');await option.getByLabel('옵션 이름',{exact:true}).fill('승인 대기');
 await fields.getByLabel('초기 그룹',{exact:true}).selectOption('group-1');await fields.getByLabel('초기 옵션',{exact:true}).selectOption('option-1');expect((await read()).option).toBe('option-1');
 await expect(download).toBeDisabled();await expect(preview).toHaveAttribute('srcdoc',initial);await applySuccessfully(page,editor);await expect(download).toBeEnabled();await expect(preview).toHaveAttribute('srcdoc',/승인 대기/);
 await group.getByRole('button',{name:'그룹 제거'}).click();expect((await read()).group).toBe('');expect((await read()).option).toBe('');await expect(download).toBeDisabled();
});
test('cascade structure controls honor Core count bounds without generating requests',async({page})=>{
 await page.goto('/studio/native-study?preset=cascade-select');const editor=page.getByTestId('native-study-editor'),fields=editor.getByTestId('native-study-fields'),raw=editor.getByLabel('견본 JSON');let calls=0;page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/v1/platform/native-study'))calls++;});
 await raw.fill(JSON.stringify({groups:[{id:'only',label:'Only',options:Array.from({length:12},(_,i)=>({id:'o-'+i,label:'Option '+i,disabled:false}))}],group:'only',option:'o-0'}));
 await fields.getByText('그룹 구성 편집',{exact:true}).click();const only=fields.getByTestId('cascade-group-only');await expect(only.getByRole('button',{name:'그룹 제거'})).toBeDisabled();await expect(only.getByRole('button',{name:'옵션 추가'})).toBeDisabled();
 await only.getByTestId('cascade-option-o-0').getByRole('button',{name:'옵션 제거'}).click();expect(JSON.parse(await raw.inputValue()).option).toBe('');await expect(only.getByRole('button',{name:'옵션 추가'})).toBeEnabled();
 const add=fields.getByRole('button',{name:'그룹 추가'});for(let i=0;i<7;i++)await add.click();await expect(add).toBeDisabled();expect(JSON.parse(await raw.inputValue()).groups).toHaveLength(8);expect(calls).toBe(0);await expect(editor.getByRole('button',{name:'HTML 다운로드'})).toBeDisabled();
});

test('registered crop basis roundtrip preserves editor draft and local export',async({page})=>{
 await page.goto('/studio/native-study?preset=image-crop');const editor=page.getByTestId('native-study-editor'),fields=editor.getByTestId('native-study-fields'),preview=editor.locator('iframe'),download=editor.getByRole('button',{name:'HTML 다운로드'}),original=await preview.getAttribute('srcdoc');
 await fields.getByLabel('조립 기반').selectOption('registered');await expect(download).toBeDisabled();await expect(preview).toHaveAttribute('srcdoc',original);expect(JSON.parse(await editor.getByLabel('견본 JSON').inputValue()).basis).toBe('registered');
 await applySuccessfully(page,editor);await expect(download).toBeEnabled();await expect(preview).toHaveAttribute('srcdoc',/data-ncr-registered/);await expect(preview).toHaveAttribute('srcdoc',/data-purpose="media.figure-caption"/);
 await fields.getByLabel('조립 기반').selectOption('isolated');await applySuccessfully(page,editor);await expect(download).toBeEnabled();await expect(preview).toHaveAttribute('srcdoc',original);
});
