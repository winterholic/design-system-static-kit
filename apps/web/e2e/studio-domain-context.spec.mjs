import {expect, test} from '@playwright/test';
import {assembleDesign, compileBlueprint, DOMAIN_CONTEXTS} from '@winterholic/design-system-static-kit/service';
import {performance} from 'node:perf_hooks';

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

test('non-ERP Studio restores synchronous Core reasons and keeps an allowed choice active', async ({page}) => {
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&shell=centered&width=narrow');
  await page.locator('#s-shell').click();
  const centered = page.locator('[data-select-popup="s-shell"] [data-value="centered"]');
  await expect(centered).toHaveAttribute('aria-disabled', 'true');
  expect(await centered.getAttribute('title')).toContain('shell=centered');
  await page.keyboard.press('Escape');
  await page.locator('#s-width').click();
  const narrow = page.locator('[data-select-popup="s-width"] [data-value="narrow"]');
  await expect(narrow).toHaveAttribute('aria-disabled', 'true');
  expect(await narrow.getAttribute('title')).toContain('width=narrow');

  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&domainContext=finance&shell=sidebar&width=narrow');
  await page.locator('#s-width').click();
  const financeNarrow = page.locator('[data-select-popup="s-width"] [data-value="narrow"]');
  await expect(financeNarrow).toHaveAttribute('aria-disabled', 'true');
  expect(await financeNarrow.getAttribute('title')).toContain('width=narrow');

  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&shell=sidebar&width=full');
  await page.locator('#s-shell').click();
  await expect(page.locator('[data-select-popup="s-shell"] [data-value="sidebar"]')).not.toHaveAttribute('aria-disabled', 'true');

  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&width=narrow');
  await page.locator('#s-state-pattern').click();
  const narrowStatePattern = page.locator('[data-select-popup="s-state-pattern"] [data-value="empty-inline"]');
  await expect(narrowStatePattern).toHaveAttribute('aria-disabled', 'true');
  await expect.poll(() => narrowStatePattern.getAttribute('title')).toContain('width=narrow');

  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&width=wide');
  await page.locator('#s-state-pattern').click();
  await expect(page.locator('[data-select-popup="s-state-pattern"] [data-value="empty-inline"]')).not.toHaveAttribute('aria-disabled', 'true');
});

test('390px ERP option verdicts wait for the full current query, explain rejects, and apply allowed shell and width choices', async ({page, request}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&domainContext=erp&device=390');

  let holdNextShell = true;
  let holdFreshShell = false;
  let releaseHeld;
  let signalHeld;
  const held = new Promise(resolve => { signalHeld = resolve; });
  const gate = new Promise(resolve => { releaseHeld = resolve; });
  let releaseFresh;
  let signalFresh;
  const freshHeld = new Promise(resolve => { signalFresh = resolve; });
  const freshGate = new Promise(resolve => { releaseFresh = resolve; });
  let firstBody;
  let freshBody;
  await page.route('**/api/studio/option-availability', async route => {
    const body = route.request().postDataJSON();
    if (holdNextShell && body.param === 'shell') {
      holdNextShell = false;
      firstBody = body;
      signalHeld();
      await gate;
    } else if (holdFreshShell && body.param === 'shell') {
      holdFreshShell = false;
      freshBody = body;
      signalFresh();
      await freshGate;
    }
    await route.continue();
  });

  const shell = page.locator('#s-shell');
  await shell.click();
  await expect(page.locator('[data-select-popup="s-shell"]')).toBeVisible();
  await held;
  expect(firstBody).toMatchObject({param: 'shell'});
  expect(new URLSearchParams(firstBody.query).get('domainContext')).toBe('erp');
  expect(new URLSearchParams(firstBody.query).get('device')).toBe('390');
  expect(firstBody.values).toContain('centered');
  expect(firstBody.values).toContain('sidebar');
  const pendingSidebar = page.locator('[data-select-popup="s-shell"] [data-value="sidebar"]');
  await expect(pendingSidebar).toHaveAttribute('aria-disabled', 'true');
  const firstResponsePromise = page.waitForResponse(response => response.url().includes('/api/studio/option-availability') && response.request().postDataJSON().param === 'shell');
  releaseHeld();
  const firstResponse = await firstResponsePromise;
  expect(firstResponse.status()).toBe(200);

  const shellOptions = page.locator('[data-select-popup="s-shell"]');
  const centered = shellOptions.locator('[data-value="centered"]');
  const sidebar = shellOptions.locator('[data-value="sidebar"]');
  await expect(centered).toHaveAttribute('aria-disabled', 'true');
  expect(await centered.getAttribute('title')).toContain('shell=centered');
  await expect(sidebar).not.toHaveAttribute('aria-disabled', 'true');
  await sidebar.click();
  await expect(page).toHaveURL(/domainContext=erp.*shell=sidebar|shell=sidebar.*domainContext=erp/);
  await expect(page.getByTestId('swap-preview')).toBeVisible();
  expect(JSON.parse(await page.getByTestId('swap-preview').getAttribute('data-request'))).toMatchObject({domainContext: 'erp', shell: 'sidebar'});

  const width = page.locator('#s-width');
  await width.click();
  const widthOptions = page.locator('[data-select-popup="s-width"]');
  const narrow = widthOptions.locator('[data-value="narrow"]');
  await expect(narrow).toHaveAttribute('aria-disabled', 'true');
  await expect.poll(() => narrow.getAttribute('title')).toContain('width=narrow');
  const full = widthOptions.locator('[data-value="full"]');
  await expect(full).not.toHaveAttribute('aria-disabled', 'true');
  await full.click();
  await expect(page).toHaveURL(/width=full/);
  await expect(page.getByTestId('swap-preview')).toBeVisible();
  expect(JSON.parse(await page.getByTestId('swap-preview').getAttribute('data-request'))).toMatchObject({domainContext: 'erp', shell: 'sidebar', width: 'full'});

  holdFreshShell = true;
  await page.locator('#s-shell').click();
  await freshHeld;
  expect(new URLSearchParams(freshBody.query).get('width')).toBe('full');
  const freshlyPending = page.locator('[data-select-popup="s-shell"] [data-value="centered"]');
  await expect(freshlyPending).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('#s-shell-hint')).toHaveText('현재 선택 조합으로 Core가 선택지를 확인하고 있습니다.');
  const freshResponsePromise = page.waitForResponse(response => response.url().includes('/api/studio/option-availability') && response.request().postDataJSON().param === 'shell' && response.request().postDataJSON().query.includes('width=full'));
  releaseFresh();
  expect((await freshResponsePromise).status()).toBe(200);
  await expect(page.locator('[data-select-popup="s-shell"] [data-value="sidebar"]')).not.toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');

  await page.locator('#s-layout').click();
  const structuralLayout = page.locator('[data-select-popup="s-layout"] [data-value="single-column"]');
  await expect(structuralLayout).toHaveAttribute('aria-disabled', 'true');
  expect(await structuralLayout.getAttribute('title')).toContain('페이지 전체 패턴이 아니라');

  const malformed = await request.post('/api/studio/option-availability', {data: '{', headers: {'content-type': 'application/json'}});
  expect(malformed.status()).toBe(400);
  const nullBody = await request.post('/api/studio/option-availability', {data: 'null', headers: {'content-type': 'application/json'}});
  expect(nullBody.status()).toBe(400);
  const arrayBody = await request.post('/api/studio/option-availability', {data: '[]', headers: {'content-type': 'application/json'}});
  expect(arrayBody.status()).toBe(400);
  const validObject = await request.post('/api/studio/option-availability', {
    data: {query: 'purpose=work-dashboard&step=swap&domainContext=erp', param: 'shell', values: ['sidebar']},
  });
  expect(validObject.status()).toBe(200);
  expect((await validObject.json()).results).toEqual([{value: 'sidebar', ok: true}]);
  const malformedValue = await request.post('/api/studio/option-availability', {
    data: {query: 'purpose=work-dashboard&step=swap&domainContext=erp', param: 'width', values: [17]},
  });
  expect(malformedValue.status()).toBe(400);
  const unknownValue = await request.post('/api/studio/option-availability', {
    data: {query: 'purpose=work-dashboard&step=swap&domainContext=erp', param: 'width', values: ['not-a-width']},
  });
  expect(unknownValue.status()).toBe(400);
});

test('ERP palette list opens before the full Core verdict batch completes', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&domainContext=erp&device=390');
  let releaseBatch;
  let signalBatch;
  const enteredBatch = new Promise(resolve => { signalBatch = resolve; });
  const batchGate = new Promise(resolve => { releaseBatch = resolve; });
  let batch;
  await page.route('**/api/studio/option-availability', async route => {
    const body = route.request().postDataJSON();
    if (body.param === 'palette') {
      batch = body;
      signalBatch();
      await batchGate;
    }
    await route.continue();
  });

  const started = performance.now();
  await page.locator('#s-palette').click();
  await enteredBatch;
  await expect(page.locator('[data-select-popup="s-palette"]')).toBeVisible();
  const listVisibleMs = performance.now() - started;
  expect(batch.values.length).toBeGreaterThan(100);
  const paletteOptions = page.locator('[data-select-popup="s-palette"] [role="option"][data-value]');
  await expect(paletteOptions).toHaveCount(batch.values.length);
  await expect(paletteOptions.first()).toHaveAttribute('aria-disabled', 'true');

  const responsePromise = page.waitForResponse(response => response.url().includes('/api/studio/option-availability') && response.request().postDataJSON().param === 'palette');
  const batchStarted = performance.now();
  releaseBatch();
  const response = await responsePromise;
  const batchMs = performance.now() - batchStarted;
  expect(response.status()).toBe(200);
  await expect.poll(() => paletteOptions.evaluateAll(nodes => nodes.every(node => node.getAttribute('title') !== 'Core 조합 판정 대기'))).toBe(true);
  await expect.poll(() => paletteOptions.evaluateAll(nodes => nodes.some(node => node.getAttribute('aria-disabled') !== 'true'))).toBe(true);
  const selectionReadyMs = performance.now() - started;
  console.log(`ERP palette: ${batch.values.length} full-state Core candidates; list visible ${listVisibleMs.toFixed(1)}ms, response batch ${batchMs.toFixed(1)}ms, first choice enabled ${selectionReadyMs.toFixed(1)}ms.`);
});
