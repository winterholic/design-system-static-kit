import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '@winterholic/design-system-static-kit/service';
test('external catalog filters, edits, validates and replays without list iframes',async({page,request})=>{
 await page.goto('/studio/external-study');const list=page.getByTestId('external-study-catalog');await expect(list.locator('li')).toHaveCount(35);await expect(page.locator('iframe')).toHaveCount(0);
 await page.getByLabel('출처',{exact:true}).selectOption('zag');await page.getByRole('button',{name:'선택 적용'}).click();await expect(list.locator('li')).toHaveCount(4);await expect(page.locator('iframe')).toHaveCount(0);
 await page.goto('/studio/external-study?group=signal&editable=1');await expect(list.locator('li')).toHaveCount(3);await list.getByRole('link',{name:'미리보기 glyph-matrix'}).click();const preview=page.getByTestId('external-study-preview');await expect(preview).toBeVisible();
 await preview.getByLabel('레이블',{exact:true}).fill('편집 검증');await preview.getByLabel('상태',{exact:true}).selectOption('error');await expect(preview.getByRole('button',{name:'HTML 다운로드'})).toBeDisabled();await preview.getByRole('button',{name:'데이터 적용'}).click();
 await expect(preview.getByRole('button',{name:'HTML 다운로드'})).toBeEnabled();await expect(preview.locator('iframe')).toHaveAttribute('srcdoc',/편집 검증/);await preview.locator('iframe').scrollIntoViewIfNeeded();const frame=preview.frameLocator('iframe');await expect(frame.getByText('편집 검증',{exact:true})).toBeVisible();await expect(frame.locator('#ext-signal-result')).toHaveText('error');expect(page.url()).not.toContain(encodeURIComponent('편집 검증'));
 await expect(preview.getByRole('button',{name:'HTML 다운로드'})).toBeEnabled();
 const q={version:1,preset:'glyph-matrix',mode:'light',content:{label:'재생 검증',state:'complete',seed:7}};
 const res=await request.post('/platform/external-study',{data:q});expect(res.ok()).toBe(true);expect(res.headers()['cache-control']).toContain('no-store');const value=await res.json(),core=assembleExternalStudy(q);expect(core.ok).toBe(true);expect(value).toEqual(core);
 await preview.getByText('재생 JSON 불러오기',{exact:true}).click();await preview.getByLabel('동일 재료 및 색 모드의 재생 JSON').fill(JSON.stringify(q));await preview.getByRole('button',{name:'재생 JSON 적용'}).click();await expect(preview.locator('iframe')).toHaveAttribute('srcdoc',/재생 검증/);await expect(preview.getByRole('button',{name:'HTML 다운로드'})).toBeEnabled();await expect(frame.getByText('재생 검증',{exact:true})).toBeVisible();
 expect((await request.post('/platform/external-study',{data:{...q,content:{...q.content,seed:99999}}})).status()).toBe(422);
 expect((await request.post('/platform/external-study',{data:{...q,preset:'gesture'}})).status()).toBe(400);
 expect((await request.post('/platform/external-study',{data:{...q,content:{label:'x'.repeat(33000)}}})).status()).toBe(413);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
