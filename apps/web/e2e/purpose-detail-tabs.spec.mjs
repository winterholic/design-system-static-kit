import {expect, test} from '@playwright/test';

test('purpose detail mounts only selected tab and preserves the exact query', async ({page}) => {
  await page.goto('/components/purpose/card/pricing?visual=bold&p_size=large');
  await expect(page.getByRole('tab', {name:'Playground', exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.getByTestId('main-preview')).toBeVisible();
  await expect(page.getByTestId('visual-compare')).toHaveCount(0);
  await expect(page.getByTestId('code-html')).toHaveCount(0);
  await page.getByRole('tab', {name:'Variants', exact:true}).click();
  await expect(page.getByTestId('visual-compare')).toBeVisible();
  await expect(page.getByTestId('controls')).toHaveCount(0);
  await expect(page.getByTestId('main-preview')).toHaveCount(0);
  await page.getByRole('tab', {name:'Code', exact:true}).click();
  await expect(page.getByRole('list', {name:'내려받기'})).toBeVisible();
  await expect(page.getByTestId('code-html')).toContainText('data-family="bold"');
  await expect(page.getByTestId('visual-compare')).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get('p_size')).toBe('large');
  await page.goBack();
  await expect(page.getByRole('tab', {name:'Variants', exact:true})).toHaveAttribute('aria-selected','true');
  await page.getByRole('tab', {name:'Playground', exact:true}).click();
  await expect(page.getByTestId('main-preview')).toBeVisible();
  await expect(page.getByTestId('visual-compare')).toHaveCount(0);
});

test('purpose details link to exact material kind without changing the saved selection',async({page})=>{
  await page.goto('/components/purpose/card/pricing?visual=bold&p_size=large&tab=overview');
  await expect(page.getByTestId('library-nav')).toBeVisible();
  const link=page.getByTestId('library-kind-return');
  await expect(link).toHaveAttribute('href','/components?kind=purpose-family');
  await link.click();
  await expect(page.getByLabel('재료 종류 필터')).toHaveValue('purpose-family');
  await expect(page.getByTestId('components-list')).toHaveAttribute('aria-busy','false');
  await page.goBack();
  await expect(page.getByRole('tab',{name:'Overview',exact:true})).toHaveAttribute('aria-selected','true');
  const query=new URL(page.url()).searchParams;
  expect(query.get('visual')).toBe('bold');
  expect(query.get('p_size')).toBe('large');
});
