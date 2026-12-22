import {test,expect} from '@playwright/test';
import {assembleMarketDepth} from '../src/platform/families/market-depth-adapter.mjs';
import {marketFixture,unavailableMarket,oneSidedMarket} from '../tests/fixtures/market-depth-fixtures.mjs';
test('order book shows real snapshot depth, recorded trades and local limit arithmetic only',async({page})=>{
 const r=assembleMarketDepth(marketFixture,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const book=page.getByRole('region',{name:'호가창'}),order=page.getByRole('region',{name:'지정가 금액 계산 견본'});
 await expect(book.locator('[data-book-side=bid]')).toHaveCount(3);await expect(book.locator('[data-book-side=ask]')).toHaveCount(3);await expect(book.locator('[data-book-price="49900"]')).toContainText('640');await expect(book).toContainText('지연 기록');
 const pick=book.getByRole('button',{name:'매도 호가 50,200원 선택'});await pick.focus();await pick.press('Enter');await expect(order.getByLabel('지정 가격 (원)')).toBeFocused();
 await order.getByLabel('수량 (주)').fill('3');await expect(order.locator('[data-market-estimate]')).toContainText('150,600원');
 await order.getByLabel('지정 가격 (원)').fill('50201');await expect(order.locator('[data-market-estimate]')).toContainText('가격 단위');
 await expect(page.locator('[data-trade-id=trade-c]')).toContainText('미수집');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const one=assembleMarketDepth(oneSidedMarket);expect(one.ok).toBe(true);await page.setContent(one.value.standalone);await expect(book).toContainText('호가 차이 기록 없음');
 const empty=assembleMarketDepth(unavailableMarket);expect(empty.ok).toBe(true);await page.setContent(empty.value.standalone);await expect(book).toContainText('호가 기록 없음');await expect(order.getByLabel('수량 (주)')).toBeDisabled();
});

test('market hierarchy distinguishes best levels and calculation states in both themes',async({page})=>{
 for(const mode of ['light','dark']){
  const r=assembleMarketDepth(marketFixture,{mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:390,height:844});await page.setContent(r.value.standalone);
  const book=page.getByRole('region',{name:'호가창'}),order=page.getByRole('region',{name:'지정가 금액 계산 견본'}),estimate=order.locator('[data-market-estimate]');
  await expect(book.locator('[data-best-level=true]')).toHaveCount(2);await expect(book.locator('[data-book-price="50200"]')).toHaveAttribute('data-best-level','true');await expect(book.locator('[data-book-price="50100"]')).toHaveAttribute('data-best-level','true');
  await expect(estimate).toHaveAttribute('data-estimate-state','ready');await order.getByLabel('지정 가격 (원)').fill('50201');await expect(estimate).toHaveAttribute('data-estimate-state','invalid');await expect(estimate).toContainText('가격 단위');
  expect(await book.locator('thead th').first().evaluate(e=>getComputedStyle(e).position)).toBe('sticky');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
 const r=assembleMarketDepth(unavailableMarket);expect(r.ok).toBe(true);await page.setContent(r.value.standalone);await expect(page.locator('[data-market-estimate]')).toHaveAttribute('data-estimate-state','unavailable');await expect(page.locator('[data-best-level=true]')).toHaveCount(0);
});
