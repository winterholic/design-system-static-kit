import {test, expect} from '@playwright/test';

test('button variants show a bounded real comparison and can open a selected specimen', async ({page}) => {
  await page.goto('/components/button-control?tab=variants');
  const gallery = page.getByTestId('specimen-gallery');
  await expect(gallery).toHaveAttribute('data-geometry','compact');
  await expect(gallery.locator('[data-specimen]').first()).toBeVisible();
  expect(await gallery.locator('[data-specimen]').count()).toBeLessThanOrEqual(4);
  await gallery.locator('[data-specimen]').first().scrollIntoViewIfNeeded();
  await expect(gallery.locator('iframe').first()).toBeVisible();
  await gallery.getByRole('button',{name:'Playground에서 사용'}).first().click();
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
  await gallery.locator('[data-specimen]').first().scrollIntoViewIfNeeded();
  await expect(gallery.locator('iframe').first()).toBeVisible();
});

test('mobile specimen previews mount near the viewport and stay mounted when revisited', async ({page}) => {
  await page.setViewportSize({width:390,height:400});
  await page.goto('/components/button-control?tab=variants');
  const cells=page.getByTestId('specimen-gallery').locator('[data-specimen]');
  const first=cells.first(), last=cells.last();
  expect(await cells.count()).toBeGreaterThan(1);
  await first.scrollIntoViewIfNeeded();
  await expect(first).toHaveAttribute('data-preview-mounted','true');
  await expect(first.locator('iframe')).toBeVisible();
  const before=await first.locator('iframe').getAttribute('src');
  // Only assert a deferred mount when the last card is actually beyond the
  // observer margin; the fixture's variant count can grow or shrink.
  const far=await last.evaluate(el=>el.getBoundingClientRect().top>innerHeight+200);
  if(far)await expect(last).toHaveAttribute('data-preview-mounted','false');
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute('data-preview-mounted','true');
  await expect(first).toHaveAttribute('data-preview-mounted','true');
  await first.scrollIntoViewIfNeeded();
  await expect(first.locator('iframe')).toHaveAttribute('src',before);
});

test('single purpose editor keeps the same iframe when scrolling away and back', async ({page}) => {
  await page.setViewportSize({width:390,height:400});
  await page.goto('/components/purpose/card/pricing');
  const preview=page.getByTestId('main-preview');
  const frame=preview.locator('iframe');
  await preview.scrollIntoViewIfNeeded();
  await expect(frame).toBeVisible();
  const original=await frame.elementHandle();
  if(!original)throw Error('Missing original purpose frame');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await expect.poll(()=>preview.evaluate(el=>el.getBoundingClientRect().top)).toBeGreaterThan(640);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(frame).toHaveCount(1);
  await preview.scrollIntoViewIfNeeded();
  await expect(frame).toBeVisible();
  expect(await frame.evaluate((el,previous)=>el===previous,original)).toBe(true);
  await original.dispose();
});
