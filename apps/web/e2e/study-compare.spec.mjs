import {test,expect} from '@playwright/test';
test('study comparison renders selected candidates only, with independent sandboxes and responsive layout',async({page})=>{
 await page.goto('/studio/study-compare');await expect(page.getByTestId('study-compare-empty')).toBeVisible();await expect(page.locator('iframe')).toHaveCount(0);
 await expect(page.getByRole('combobox',{name:'재료 A',exact:true})).toBeVisible();await expect(page.getByRole('combobox',{name:'색 모드 B',exact:true})).toBeVisible();await page.getByLabel('재료 A',{exact:true}).selectOption('native:angle-slider');await page.getByLabel('재료 B',{exact:true}).selectOption('external:animated-circular-progress-bar');await page.getByLabel('색 모드 B',{exact:true}).selectOption('dark');await page.getByRole('button',{name:'비교 적용'}).click();
 const a=page.getByTestId('study-compare-panel-A'),b=page.getByTestId('study-compare-panel-B');await expect(a.locator('iframe')).toHaveAttribute('srcdoc',/data-native-control="angle-slider"/);await expect(b.locator('iframe')).toHaveAttribute('srcdoc',/ext-gauge-input/);await expect(page.locator('iframe')).toHaveCount(2);
 for(const panel of [a,b])await expect(panel.locator('iframe')).toHaveAttribute('sandbox','allow-scripts');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await page.getByRole('link',{name:'좌우 교환'}).click();await expect(page.getByTestId('study-compare-panel-A').locator('iframe')).toHaveAttribute('srcdoc',/ext-gauge-input/);
 await page.getByRole('link',{name:'비교 초기화'}).click();await expect(page.locator('iframe')).toHaveCount(0);
});
test('invalid comparison is fail closed and same material can be compared in both modes',async({page})=>{
 await page.goto('/studio/study-compare?a=unknown');await expect(page.getByTestId('study-compare-invalid')).toContainText('잘못된 비교');await expect(page.locator('iframe')).toHaveCount(0);
 await page.goto('/studio/study-compare?a=native:inline-edit&b=native:inline-edit&modeB=dark');await expect(page.locator('iframe')).toHaveCount(2);await expect(page.getByTestId('study-compare-panel-A').locator('iframe')).toHaveAttribute('srcdoc',/data-native-control="inline-edit"/);await expect(page.getByTestId('study-compare-panel-B').locator('iframe')).toHaveAttribute('srcdoc',/data-native-control="inline-edit"/);
});
test('registered and isolated basis of same candidate compare independently, swap and open editor',async({page})=>{
 await page.goto('/studio/study-compare?a=native:angle-slider&b=native:angle-slider&basisB=registered');
 const a=page.getByTestId('study-compare-panel-A'),b=page.getByTestId('study-compare-panel-B');
 await expect(a.locator('iframe')).toHaveAttribute('srcdoc',/data-native-control="angle-slider"/);await expect(b.locator('iframe')).toHaveAttribute('srcdoc',/data-nrc-extension="angle-slider"/);
 await expect(b.getByRole('link',{name:'원본 Studio에서 편집'})).toHaveAttribute('href',/basis=registered/);
 await page.getByRole('link',{name:'좌우 교환'}).click();await expect(a.locator('iframe')).toHaveAttribute('srcdoc',/data-nrc-extension="angle-slider"/);
 await a.getByRole('link',{name:'원본 Studio에서 편집'}).click();await expect(page.getByTestId('native-study-editor').locator('iframe')).toHaveAttribute('srcdoc',/data-nrc-extension="angle-slider"/);await expect(page.getByTestId('native-study-editor').getByLabel('조립 기반')).toHaveValue('registered');
});
test('external registered basis selected through GET form, unsupported pair fails closed',async({page})=>{
 await page.goto('/studio/study-compare');await page.getByLabel('재료 A',{exact:true}).selectOption('external:retro-grid');await page.getByLabel('재료 B',{exact:true}).selectOption('external:retro-grid');await page.getByLabel('조립 기반 B',{exact:true}).selectOption('registered');await page.getByRole('button',{name:'비교 적용'}).click();
 await expect(page.getByTestId('study-compare-panel-B').locator('iframe')).toHaveAttribute('srcdoc',/data-ext-registered="retro-grid"/);await expect(page.getByTestId('study-compare-panel-A').locator('iframe')).not.toHaveAttribute('srcdoc',/data-ext-registered="retro-grid"/);
 await page.goto('/studio/study-compare?a=native:signature-pad&basisA=registered');await expect(page.getByTestId('study-compare-invalid')).toBeVisible();await expect(page.locator('iframe')).toHaveCount(0);
});
