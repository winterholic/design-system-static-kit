import {expect,test} from '@playwright/test';

for (const width of [320,390,1280]) {
  test('Home registered material entry and shell at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:900});
    await page.goto('/');
    const inventory=page.getByTestId('home-material-inventory');
    await expect(inventory).toBeVisible();
    await expect(inventory.locator('[data-palette]')).toHaveCount(3);
    await expect(inventory.locator('[data-type]')).toHaveCount(2);
    await expect(inventory.locator('a[data-palette="ocean-cool"]')).toHaveAttribute('href','/materials/color?palette=ocean-cool&tab=sets');
    await expect(inventory.locator('a[data-type="tech-erp"]')).toHaveAttribute('href','/materials/typography?system=tech-erp&view=specimen');
    await expect(inventory.getByRole('link',{name:/차트 프리셋/})).toHaveAttribute('href','/components?category=charts');
    expect(await page.locator('iframe').count()).toBe(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    if(width<720){
      await page.goto('/materials');
      await page.getByRole('button',{name:/메뉴 열기/}).click();
      await expect(page.getByRole('navigation',{name:'주요 메뉴'}).getByRole('link',{name:'Materials'})).toHaveAttribute('aria-current','page');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button',{name:/메뉴 열기/})).toBeFocused();
    }
  });
}
