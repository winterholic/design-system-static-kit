import {test,expect} from '@playwright/test';
for(const preset of ['cascade-select','inline-edit','angle-slider'])test('registered control basis '+preset,async({page})=>{
 await page.goto('/studio/native-study?preset='+preset);const editor=page.getByTestId('native-study-editor'),fields=editor.getByTestId('native-study-fields'),preview=editor.locator('iframe'),download=editor.getByRole('button',{name:'HTML 다운로드'});const original=await preview.getAttribute('srcdoc');
 await fields.getByLabel('조립 기반').selectOption('registered');await expect(download).toBeDisabled();const response=page.waitForResponse(r=>r.url().endsWith('/api/v1/platform/native-study')&&r.request().method()==='POST');await editor.getByRole('button',{name:'데이터 적용'}).click();const reply=await response;expect(reply.status(),await reply.text()).toBe(200);await expect(download).toBeEnabled();await expect(preview).toHaveAttribute('srcdoc',/data-nrc-extension=/);
 await fields.getByLabel('조립 기반').selectOption('isolated');await editor.getByRole('button',{name:'데이터 적용'}).click();await expect(download).toBeEnabled();await expect(preview).toHaveAttribute('srcdoc',original);
});
