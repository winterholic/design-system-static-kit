import {test,expect} from '@playwright/test';
import {assembleCommerce,replayCommerce} from '../src/platform/families/commerce-adapter.mjs';
import {commerceFixture} from '../tests/fixtures/commerce-fixtures.mjs';
test('option matrix and cart: stock, unavailable combination, shipping and local replay',async({page})=>{
 const r=assembleCommerce(commerceFixture);expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const opts=page.getByRole('region',{name:'상품 옵션'}),cart=page.getByRole('region',{name:'로컬 장바구니'}),add=opts.getByRole('button',{name:'장바구니에 담기'});
 await opts.locator('[data-size=m]').click();await expect(add).toBeDisabled();await expect(opts.getByRole('status').first()).toHaveText('품절');
 await opts.locator('[data-color=sand]').click();await opts.locator('[data-size=l]').click();await expect(add).toBeDisabled();await expect(opts.getByRole('status').first()).toHaveText('등록되지 않은 옵션 조합');
 await opts.locator('[data-color=navy]').click();await opts.locator('[data-size=s]').click();await add.focus();await add.press('Enter');await expect(cart.locator('.commerce-totals dd').last()).toHaveText('78,000원');
 await expect(cart.locator('.commerce-totals dd').nth(2)).toHaveText('0원');await expect(cart.locator('.commerce-shipping')).toHaveText('무료 배송 조건 충족');const decrease=cart.locator('[data-cart-action=decrease]');await decrease.click();await expect(cart.locator('[data-cart-action=increase]')).toBeFocused();await expect(cart.locator('.commerce-totals dd').last()).toHaveText('42,000원');
 await cart.locator('summary').click();const json=await cart.getByRole('textbox',{name:'장바구니 초안 JSON'}).inputValue();expect(replayCommerce(JSON.parse(json)).ok).toBe(true);
 await cart.getByRole('button',{name:'장바구니 초기화'}).click();await expect(cart.locator('.commerce-totals dd').last()).toHaveText('42,000원');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
