import {test,expect} from '@playwright/test';
test('external extension links exact registered anchors without claiming promotion',async({page})=>{
 await page.goto('/studio/external-study?preset=border-beam&mode=dark&device=390');
 const anchors=page.getByTestId('registered-extension-anchors');
 await expect(anchors).toContainText('연구용 확장 동작이 정식 조립에 적용되었다는 뜻은 아닙니다');
 await expect(anchors.getByRole('link')).toHaveCount(2);
 const link=anchors.getByRole('link',{name:/surface:glow-glass/});
 await expect(link).toHaveAttribute('href',/surface=glow-glass/);
 await link.click();
 await expect(page).toHaveURL(/\/studio\/assemble\?.*surface=glow-glass/);
});
test('native and comparison views expose only selected registered anchors',async({page})=>{
 await page.goto('/studio/native-study?preset=angle-slider&mode=dark');
 const anchors=page.getByTestId('registered-extension-anchors');
 await expect(anchors.getByRole('link',{name:/purpose:form.slider/})).toHaveAttribute('href',/\/components\/purpose\/form\/slider\?/);
 await page.goto('/studio/study-compare?a=external%3Acode-comparison&b=native%3Asignature-pad');
 await expect(page.getByTestId('study-compare-panel-A').getByTestId('registered-extension-anchors')).toContainText('purpose:table.diff');
 await expect(page.getByTestId('study-compare-panel-B').getByTestId('registered-extension-anchors')).toHaveCount(0);
 await page.goto('/studio/external-study?preset=dot-pattern');
 await expect(page.getByTestId('registered-extension-anchors')).toHaveCount(0);
 await expect(page.getByTestId('registered-reuse-handoff')).toBeVisible();
});
