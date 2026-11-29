import {expect, test} from '@playwright/test';

// CI-only focused probe. The dedicated workflow enables tracing and warms the
// server with direct HTML requests before Chromium observes these first views.
for (const width of [390, 1280]) {
  test.describe(`${width}px`, () => {
    test.use({viewport: {width, height: width === 390 ? 844 : 900}});

    test('swap-repair click completes and shows the repaired preview', async ({page}) => {
      await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&set=accent-dominant');
      const repair = page.getByTestId('swap-repair');
      await expect(repair).toBeVisible();
      await repair.click();
      await expect(page).not.toHaveURL(/set=accent-dominant/);
      await expect(page.getByTestId('swap-error')).toHaveCount(0);
      await expect(page.getByTestId('swap-preview')).toBeVisible();
    });

    test('/studio dashboard purpose click opens the direction step', async ({page}) => {
      await page.goto('/studio');
      const dashboard = page.getByTestId('start-purposes').getByRole('link', {name: /업무 대시보드/});
      await expect(dashboard).toBeVisible();
      await dashboard.click();
      await expect(page).toHaveURL(/purpose=work-dashboard.*step=direction|step=direction.*purpose=work-dashboard/);
      await expect(page.getByTestId('direction-grid')).toBeVisible();
    });
  });
}
