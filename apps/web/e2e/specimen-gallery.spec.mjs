import {test, expect} from '@playwright/test';

test('button variants show a bounded real comparison and can open a selected specimen', async ({page}) => {
  await page.goto('/components/button-control?tab=variants');
  const gallery = page.getByTestId('specimen-gallery');
  await expect(gallery).toHaveAttribute('data-geometry','compact');
  await expect(gallery.locator('[data-specimen]').first()).toBeVisible();
  expect(await gallery.locator('[data-specimen]').count()).toBeLessThanOrEqual(4);
  await expect(gallery.locator('iframe').first()).toBeVisible();
  await gallery.locator('[data-specimen]').first().getByRole('button',{name:'Playground에서 사용'}).click();
  await expect(page).toHaveURL(/tab=playground/);
  await expect(page.locator('iframe[title="button-control 컴파일 미리보기"]')).toBeVisible();
  await expect(gallery).toHaveCount(0);
});
test('data table size comparison uses full width and at most two live specimens', async ({page}) => {
  await page.setViewportSize({width:1280,height:900});
  await page.goto('/components/data-table?tab=sizes');
  // Density is a separate registered material axis. If Sizes is not exposed by
  // the legacy metadata, the same wide comparison is accessible via Variants.
  const sizes = page.getByRole('tab',{name:'Sizes',exact:true});
  if (await sizes.count()) await sizes.click();
  else await page.getByRole('tab',{name:'Variants',exact:true}).click();
  const gallery = page.getByTestId('specimen-gallery');
  await expect(gallery).toHaveAttribute('data-geometry','wide');
  expect(await gallery.locator('[data-specimen]').count()).toBeLessThanOrEqual(2);
  await expect(gallery.locator('iframe').first()).toBeVisible();
});
