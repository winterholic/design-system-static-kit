import {expect,test} from '@playwright/test';

for (const width of [320,390,1280]) {
  test('Home registered material entry and shell at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:900});
    await page.goto('/');
    const inventory=page.getByTestId('home-material-inventory');
    await expect(inventory).toBeVisible();
    await expect(inventory.locator('[data-palette]')).toHaveCount(3);
    await expect(inventory.locator('[data-type]')).toHaveCount(2);
    await expect(inventory.locator('a[data-palette="ocean-cool"]')).toHaveAttribute('href','/materials/color?palette=ocean-cool&tab=sets&browse=1');
    await expect(inventory.locator('a[data-type="tech-erp"]')).toHaveAttribute('href','/materials/typography?system=tech-erp&view=specimen');
    await expect(inventory.getByRole('link',{name:/차트 프리셋/})).toHaveAttribute('href','/components?category=charts');
    expect(await page.locator('iframe').count()).toBe(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    if(width<720){
      await page.goto('/materials');
      await page.getByRole('button',{name:/메뉴 열기/}).click();
      await expect(page.getByRole('navigation',{name:'주요 메뉴'}).getByRole('link',{name:'Library'})).toHaveAttribute('aria-current','page');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button',{name:/메뉴 열기/})).toBeFocused();
    }
  });
}

for(const width of [390,1280]) {
  test('Exhibition-first home keeps exact design identity and type scope at '+width+'px',async({page,request})=>{
    await page.setViewportSize({width,height:844});
    await page.goto('/');
    const gallery=page.getByTestId('home-exhibition');
    await expect(gallery.locator('[data-design]')).toHaveCount(7);
    expect(await gallery.evaluate(el=>!!(el.compareDocumentPosition(document.querySelector('[data-testid="home-material-inventory"]'))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    expect(await gallery.locator('[data-preview="static"] img').count()).toBe(7);
    expect(await gallery.locator('iframe').count()).toBe(0);
    const cards=gallery.locator('[data-design]');
    for(const card of await cards.all()){
      const id=await card.getAttribute('data-design');
      const href=await card.getByRole('link',{name:/Studio 편집/}).getAttribute('href');
      const detail=await request.get('/explore/'+id);
      expect(detail.ok()).toBe(true);
      const html=await detail.text();
      expect(html).toContain('href="'+href.replaceAll('&','&amp;')+'"');
    }
    const type=gallery.getByRole('list',{name:'페이지 유형별 디자인'}).getByRole('link').first();
    const typeHref=await type.getAttribute('href');
    await type.click();
    await expect(page).toHaveURL(url=>url.searchParams.get('type')===new URL(typeHref,'http://localhost').searchParams.get('type')&&url.searchParams.get('view')==='types');
    await page.goBack();
    await expect(gallery).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
