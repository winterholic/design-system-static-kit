import {expect, test} from '@playwright/test';
import {assembleDesign, compileBlueprint, DOMAIN_CONTEXTS} from '@winterholic/design-system-static-kit/service';

const contexts = ['saas-landing', 'erp', 'finance', 'commerce', 'editorial', 'mobile-app'];

for (const id of contexts) {
  const domain = DOMAIN_CONTEXTS[id];
  test(`Studio restores ${id} and exports its actual Blueprint`, async ({page, request}) => {
    const query = new URLSearchParams({purpose: domain.purpose, step: 'swap', c_title: 'Studio context'});
    if (id !== 'erp') query.set('domainContext', id);
    await page.goto(`/studio/assemble?${query}`);
    const select = page.locator('#s-domain-context');
    if (id === 'erp') {
      await select.click();
      await page.getByRole('option', {name: domain.label, exact: true}).click();
    }
    await expect(select).toHaveAttribute('data-value', id);
    await expect(page.getByTestId('selection-summary')).toContainText(domain.label);
    const saved = page.url();
    expect(new URL(saved).searchParams.get('domainContext')).toBe(id);
    await page.goto(saved);
    await expect(select).toHaveAttribute('data-value', id);
    const preview = page.getByTestId('swap-preview');
    await expect(preview).toBeVisible();
    const studioRequest = JSON.parse(await preview.getAttribute('data-request'));
    expect(studioRequest).toMatchObject({purpose: domain.purpose, domainContext: id, content: {title: 'Studio context'}});

    const core = assembleDesign(studioRequest, {include: ['blueprint', 'standalone', 'css']});
    expect(core.ok, JSON.stringify(core.errors)).toBe(true);
    expect(core.value.plan.domainContext).toBe(id);
    expect(core.value.plan.pattern).toBe(domain.patterns[0]);
    const expected = core.value.candidates[0].value;

    await page.getByTestId('step-bar').getByRole('link', {name: /내보내기/}).click();
    const href = await page.getByTestId('downloads').locator('[data-part=blueprint]').getAttribute('href');
    expect(new URL(page.url()).searchParams.get('domainContext')).toBe(id);
    const response = await request.get(href);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-disposition']).toBe('attachment; filename="blueprint.json"');
    expect(response.headers()['cache-control']).toBe('private, no-cache');
    const blueprint = await response.json();
    expect(blueprint).toEqual(expected.blueprint);
    const replay = compileBlueprint(blueprint, {include: ['html', 'css']});
    expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
    expect(replay.value.html).toBe(expected.standalone);
    expect(replay.value.css).toBe(expected.css);
  });
}
