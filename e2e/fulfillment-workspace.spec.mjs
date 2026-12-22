import {test,expect} from '@playwright/test';
import {assembleFulfillment} from '../src/platform/families/fulfillment-adapter.mjs';
import {partialOrder,unshippedOrder} from '../tests/fixtures/fulfillment-fixtures.mjs';
test('partial fulfillment and return records remain independent, filterable and keyboard inspectable',async({page})=>{
 const r=assembleFulfillment(partialOrder,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const items=page.getByRole('region',{name:'품목 진행 현황'}),detail=page.getByRole('region',{name:'배송 및 반품 상세'}),records=detail.getByRole('list',{name:'기록 목록'});
 await expect(records.locator('button')).toHaveCount(6);
 await items.locator('[data-order-item=jacket]').focus();await items.locator('[data-order-item=jacket]').press('Enter');await expect(records.locator('button')).toHaveCount(4);await expect(detail.getByRole('status').filter({hasText:'기록 4 / 6건'})).toBeVisible();await detail.getByRole('button',{name:'품목 필터 해제'}).click();await expect(records.locator('button')).toHaveCount(6);await expect(detail.getByLabel('기록 유형')).toBeFocused();await items.locator('[data-order-item=jacket]').click();
 await detail.getByLabel('기록 유형').selectOption('return');await expect(records.locator('button')).toHaveCount(2);
 await records.locator('[data-record-id=return-a]').click();await expect(detail).toContainText('35,000원');await expect(detail).toContainText('배송 상자 A');
 await records.locator('[data-record-id=return-b]').click();await expect(detail).toContainText('환불 기록 없음');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const empty=assembleFulfillment(unshippedOrder);expect(empty.ok).toBe(true);await page.setContent(empty.value.standalone);await expect(page.getByRole('list',{name:'기록 목록'})).toContainText('해당 배송·반품 기록 없음');
});
