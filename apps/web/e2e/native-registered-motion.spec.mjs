import {test,expect} from '@playwright/test';
for(const preset of ['transition-panel','tilt-card','text-morph'])test('registered basis opt-in and replay '+preset,async({page})=>{
 await page.goto('/studio/native-study?preset='+preset);const editor=page.getByTestId('native-study-editor'),fields=editor.getByTestId('native-study-fields'),preview=editor.locator('iframe'),download=editor.getByRole('button',{name:'HTML 다운로드'});
 const original=await preview.getAttribute('srcdoc');await fields.getByLabel('조립 기반').selectOption('registered');
 expect(JSON.parse(await editor.getByLabel('견본 JSON').inputValue()).basis).toBe('registered');await expect(download).toBeDisabled();await expect(preview).toHaveAttribute('srcdoc',original);
 const result1=page.waitForResponse(r=>r.url().endsWith('/api/v1/platform/native-study')&&r.request().method()==='POST');await editor.getByRole('button',{name:'데이터 적용'}).click();const reply1=await result1;expect(reply1.status(),await reply1.text()).toBe(200);await expect(download).toBeEnabled();await expect(preview).toHaveAttribute('srcdoc',/data-nrx-extension=/);
 await fields.getByLabel('조립 기반').selectOption('isolated');const result2=page.waitForResponse(r=>r.url().endsWith('/api/v1/platform/native-study')&&r.request().method()==='POST');await editor.getByRole('button',{name:'데이터 적용'}).click();const reply2=await result2;expect(reply2.status(),await reply2.text()).toBe(200);await expect(download).toBeEnabled();await expect(preview).toHaveAttribute('srcdoc',original);
});
