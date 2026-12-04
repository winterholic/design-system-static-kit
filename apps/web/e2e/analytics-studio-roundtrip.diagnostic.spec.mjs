import {expect, test} from '@playwright/test';
import {recommendMaterials} from '@winterholic/design-system-static-kit/service';

const purpose = 'work-dashboard';
const palette = 'palette:static-kit';
const subtokenSet = 'subtoken-set:analytics';
const recommendation = recommendMaterials({
  kind: 'type-system',
  selected: [palette, subtokenSet],
  context: 'dashboard',
  fit: true,
});
const typeSystem = recommendation.ok ? recommendation.value.ranked[0]?.id : undefined;
if (!typeSystem) throw new Error('Core returned no typography recommendation for analytics/work-dashboard');

for (const mode of ['light', 'dark']) {
  test(`analytics hands off Core selections to Studio in ${mode} mode`, async ({page, request}, testInfo) => {
    const versionResponse = await request.get('/api/version');
    expect(versionResponse.ok()).toBe(true);
    const version = await versionResponse.json();
    expect(version.gitCommitSha).toBe(process.env.GITHUB_SHA);
    expect(version.buildId).toBeTruthy();

    await page.goto(`/materials/color?palette=static-kit&set=analytics&mode=${mode}&tab=tokens`);
    const colorPreview = page.getByTestId('token-preview');
    await expect(colorPreview).toHaveAttribute('data-color-source', 'core');
    const colorRequest = JSON.parse(await colorPreview.getAttribute('data-core-request'));
    const selection = {purpose, palette, subtokenSet, typeSystem, mode};
    expect(colorRequest).toMatchObject(selection);

    await page.getByRole('link', {name: 'Studio 시작', exact: true}).click();
    await expect(page).toHaveURL(/\/studio\/assemble\?/);
    await expect(page.getByTestId('selection-summary')).toContainText('업무 대시보드');
    await expect(page.locator('#s-palette')).toHaveAttribute('data-value', 'static-kit');
    await expect(page.locator('#s-set')).toHaveAttribute('data-value', 'analytics');
    await expect(page.locator('#s-type')).toHaveAttribute('data-value', typeSystem.slice('type-system:'.length));
    await expect(page.getByLabel('색 모드').getByRole('link', {name: mode === 'dark' ? '다크' : '라이트'}))
      .toHaveAttribute('aria-current', 'true');

    const studioPreview = page.getByTestId('swap-preview');
    await expect(studioPreview).toBeVisible();
    await expect.poll(() => studioPreview.locator('img').evaluate(img => img.complete && img.naturalWidth > 0))
      .toBe(true);
    const studioRequest = JSON.parse(await studioPreview.getAttribute('data-request'));
    expect(studioRequest).toMatchObject({...selection, candidates: 1});
    const assembled = await request.post('/api/v1/assemble', {
      data: {...studioRequest, include: ['html', 'manifest']},
    });
    expect(assembled.status()).toBe(200);
    const result = await assembled.json();
    expect(result.ok).toBe(true);
    const output = result.value.candidates[0];
    expect(output.selection).toMatchObject({palette, subtokenSet, typeSystem});
    expect(output.value.manifest.mode).toBe(mode);
    expect(output.value.html.length).toBeGreaterThan(100);
    await testInfo.attach('studio-handoff.json', {
      body: JSON.stringify({
        productSha: process.env.PRODUCT_SHA,
        version,
        mode,
        colorRequest,
        studioUrl: page.url(),
        studioRequest,
        assembledSelection: output.selection,
        assembledMode: output.value.manifest.mode,
      }),
      contentType: 'application/json',
    });
  });
}
