import {test,expect} from '@playwright/test';
import {assembleTradeWorkspace,compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('all trade domains use actual workspace and exact public exports',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'상거래·금융 작업 공간',exact:true}).click();
 const preview=page.getByTestId('trade-preview');await expect(preview).toBeVisible();
 for(const [id,label,region] of [['product','상품 옵션·장바구니','상품 옵션'],['partial-order','부분 배송·반품','품목 진행 현황'],['market','호가·체결','호가창'],['ledger','회계 원장·대사','전표 원장']]){
  await page.getByRole('link',{name:label,exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).preset).toBe(id);
  await preview.scrollIntoViewIfNeeded();await expect(preview.frameLocator('iframe').getByRole('region',{name:region,exact:true})).toBeVisible();
  const html=await request.get(await page.getByTestId('trade-html').getAttribute('href')),snap=await request.get(await page.getByTestId('trade-envelope').getAttribute('href')),bp=await request.get(await page.getByTestId('trade-blueprint').getAttribute('href'));
  expect(html.ok()&&snap.ok()&&bp.ok()).toBe(true);const r=assembleTradeWorkspace(await snap.json());expect(r.ok).toBe(true);expect(await html.text()).toBe(r.value.standalone);expect(await bp.json()).toEqual(r.value.baseBlueprint);expect(compileBlueprint(r.value.baseBlueprint).ok).toBe(true);
 }
 await page.getByRole('link',{name:'다크',exact:true}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).mode).toBe('dark');
 await page.getByRole('link',{name:'모바일 390'}).click();await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection')).device).toBe(390);await expect(preview.locator('iframe')).toHaveCSS('width','390px');
 expect((await request.get('/platform/trade?input=private')).status()).toBe(400);
});
