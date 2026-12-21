import {test,expect} from '@playwright/test';
for(const [preset,target] of [['dot-pattern','background:brand-tint-dots'],['grid-pattern','background:blueprint-grid-lines'],['noise-texture','background:noise-grain']])test('reuse handoff opens real general assembly '+preset,async({page})=>{
 await page.goto('/studio/external-study?preset='+preset+'&mode=dark&device=390');const handoff=page.getByTestId('registered-reuse-handoff');await expect(handoff).toContainText(target);
 await handoff.getByRole('link',{name:'일반 조립에서 사용'}).click();const preview=page.getByTestId('export-preview');await expect(preview).toBeVisible();const q=JSON.parse(await preview.getAttribute('data-request'));expect(q.background).toBe(target);expect(q.mode).toBe('dark');await expect(page.locator('a[data-part="standalone"]')).toBeVisible();
});
test('reuse component destinations and no false recommendation',async({page})=>{
 await page.goto('/studio/external-study?preset=animated-circular-progress-bar&mode=dark');await page.getByTestId('registered-reuse-handoff').getByRole('link',{name:'컴포넌트 편집에서 사용'}).click();await expect(page).toHaveURL(/\/components\/purpose\/feedback\/circular-progress\?/);await expect(page.locator('main')).toBeVisible();
 await page.goto('/studio/external-study?preset=typeahead-listbox');await page.getByTestId('registered-reuse-handoff').getByRole('link',{name:'기반 컴포넌트 찾기'}).click();await expect(page).toHaveURL(/\/components\?kind=base-component&q=select-control/);
 await page.goto('/studio/external-study?preset=gesture');await expect(page.getByTestId('registered-reuse-handoff')).toHaveCount(0);
});
