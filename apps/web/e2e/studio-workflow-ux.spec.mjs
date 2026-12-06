import {expect,test} from '@playwright/test';

test('Studio starts by intent and direct editing retains the established flow',async({page})=>{
  await page.goto('/studio');
  await page.evaluate(()=>localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading',{name:'새 디자인 조립'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'문서와 템플릿 편집'})).toBeVisible();
  await page.getByTestId('start-purposes').getByRole('link',{name:/업무 대시보드/}).click();
  await page.getByRole('link',{name:'재료부터 직접 선택'}).click();
  await expect(page).toHaveURL(/purpose=work-dashboard.*step=swap/);
  await expect(page.getByTestId('swap-preview')).toBeVisible();
  await expect(page.getByRole('group',{name:'색상·타이포그래피'})).toBeVisible();
  await expect(page.getByRole('group',{name:'페이지 구조·컴포넌트'})).toBeVisible();
  await expect(page.getByTestId('swap-controls').locator('#s-palette')).toBeVisible();
  await page.getByRole('link',{name:'문서·템플릿 편집으로'}).click();
  await expect(page.getByTestId('start-purposes')).toBeVisible();
});
test('mobile assembly puts the current preview before the material controls',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap');
  await expect(page.getByTestId('swap-preview')).toBeVisible();
  const geometry=await page.evaluate(()=>{
    const preview=document.getElementById('studio-swap-preview').getBoundingClientRect();
    const controls=document.getElementById('studio-swap-materials').getBoundingClientRect();
    return {preview:preview.top,controls:controls.top,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth};
  });
  expect(geometry.preview).toBeLessThan(geometry.controls);
  expect(geometry.scroll).toBeLessThanOrEqual(geometry.width);
  await page.getByRole('link',{name:'재료 설정으로 이동'}).click();
  await expect(page.getByTestId('swap-controls').locator('#s-palette')).toBeInViewport();
});
