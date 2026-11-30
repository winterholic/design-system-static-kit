import {expect, test} from '@playwright/test';

for (const viewport of [{width: 1440, height: 720}, {width: 320, height: 900}]) {
  test(`본문 건너뛰기 뒤 첫 본문 링크가 sticky 헤더 아래에서 보인다 (${viewport.width}x${viewport.height})`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.goto('/components/page-header');

    const skip = page.getByRole('link', {name: '본문으로 건너뛰기'});
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await expect(page.locator('main')).toBeFocused();
    await page.keyboard.press('Tab');

    const firstMainLink = page.locator('main a[href]').first();
    await expect(firstMainLink).toBeFocused();
    const geometry = await page.evaluate(() => {
      const header = document.querySelector('header');
      const focused = document.activeElement;
      const headerBox = header.getBoundingClientRect();
      const focusedBox = focused.getBoundingClientRect();
      return {
        hash: location.hash,
        focusedText: focused.textContent?.trim(),
        header: {x: headerBox.x, y: headerBox.y, width: headerBox.width, height: headerBox.height, bottom: headerBox.bottom},
        focused: {x: focusedBox.x, y: focusedBox.y, width: focusedBox.width, height: focusedBox.height, bottom: focusedBox.bottom},
      };
    });
    await test.info().attach(`skip-focus-${viewport.width}x${viewport.height}.json`, {
      body: Buffer.from(JSON.stringify(geometry, null, 2)),
      contentType: 'application/json',
    });
    await test.info().attach(`skip-focus-${viewport.width}x${viewport.height}.png`, {
      body: await page.screenshot(),
      contentType: 'image/png',
    });

    expect(geometry.focused.y, 'focused link should begin below the sticky header').toBeGreaterThanOrEqual(geometry.header.bottom);
    expect(geometry.focused.bottom, 'focused link should remain inside the viewport').toBeLessThanOrEqual(viewport.height);
  });
}

test('본문 건너뛰기를 쓰지 않는 표준 목차 앵커는 기존 위치와 URL을 유지한다', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 720});
  await page.goto('/docs/guide/getting-started');
  const tocLink = page.locator('nav a[href^="#"]').first();
  await expect(tocLink).toBeVisible();
  const href = await tocLink.getAttribute('href');
  await tocLink.click();
  await expect(page).toHaveURL(new RegExp(`${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
  await expect(page.locator(href)).toBeInViewport();
});
