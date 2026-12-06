import {expect, test} from '@playwright/test';

for (const width of [390, 1280]) {
  test('grouped exhibition retains category navigation and bounded previews at ' + width, async ({page}) => {
    await page.setViewportSize({width, height: 844});
    await page.goto('/components?category=buttons');
    const panel = page.getByTestId('components-list');
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    const tabs = page.getByRole('tablist', {name: '컴포넌트 카테고리'});
    await expect(tabs.getByRole('tab')).toHaveCount(17);
    const buttonTab = tabs.getByRole('tab', {name: /버튼/});
    await expect(buttonTab).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('[data-presentation="compact"]').first()).toBeVisible();
    await buttonTab.focus();
    await buttonTab.press('ArrowDown');
    const inputTab = tabs.getByRole('tab', {name: /입력/});
    await expect(inputTab).toBeFocused();
    await expect(page).toHaveURL(/category=buttons/);
    await inputTab.press('Enter');
    await expect(page).toHaveURL(/category=inputs/);
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    await expect(panel.locator('[data-presentation="control"]').first()).toBeVisible();
    await tabs.getByRole('tab', {name: /차트/}).click();
    await expect(page).toHaveURL(/category=charts/);
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    await expect(panel.locator('[data-presentation="chart"]').first()).toBeVisible();
    expect(await panel.locator('li').count()).toBeLessThanOrEqual(24);
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.goBack();
    await expect(page).toHaveURL(/category=inputs/);
    await expect(inputTab).toHaveAttribute('aria-selected', 'true');
  });
}
