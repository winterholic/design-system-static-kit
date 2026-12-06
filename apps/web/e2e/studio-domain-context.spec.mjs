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

test('non-ERP Studio resolves on-demand Core reasons and keeps an allowed choice active', async ({page}) => {
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&shell=centered&width=narrow');
  await page.locator('#s-shell').click();
  await expect(page.locator('#s-shell')).toHaveAttribute('data-verdict-status', 'ready', {timeout: 60_000});
  const centered = page.locator('[data-select-popup="s-shell"] [data-value="centered"]');
  await expect(centered).toHaveAttribute('aria-disabled', 'true');
  expect(await centered.getAttribute('title')).toContain('shell=centered');
  await page.keyboard.press('Escape');
  await page.locator('#s-width').click();
  await expect(page.locator('#s-width')).toHaveAttribute('data-verdict-status', 'ready', {timeout: 60_000});
  const narrow = page.locator('[data-select-popup="s-width"] [data-value="narrow"]');
  await expect(narrow).toHaveAttribute('aria-disabled', 'true');
  expect(await narrow.getAttribute('title')).toContain('width=narrow');

  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&domainContext=finance&shell=sidebar&width=narrow');
  await page.locator('#s-width').click();
  await expect(page.locator('#s-width')).toHaveAttribute('data-verdict-status', 'ready', {timeout: 60_000});
  const financeNarrow = page.locator('[data-select-popup="s-width"] [data-value="narrow"]');
  await expect(financeNarrow).toHaveAttribute('aria-disabled', 'true');
  expect(await financeNarrow.getAttribute('title')).toContain('width=narrow');

  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&shell=sidebar&width=full');
  await page.locator('#s-shell').click();
  await expect(page.locator('#s-shell')).toHaveAttribute('data-verdict-status', 'ready', {timeout: 60_000});
  await expect(page.locator('[data-select-popup="s-shell"] [data-value="sidebar"]')).not.toHaveAttribute('aria-disabled', 'true');

  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&width=narrow');
  await page.locator('#s-state-pattern').click();
  await expect(page.locator('#s-state-pattern')).toHaveAttribute('data-verdict-status', 'ready', {timeout: 60_000});
  const narrowStatePattern = page.locator('[data-select-popup="s-state-pattern"] [data-value="empty-inline"]');
  await expect(narrowStatePattern).toHaveAttribute('aria-disabled', 'true');
  await expect.poll(() => narrowStatePattern.getAttribute('title')).toContain('width=narrow');

  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&width=wide');
  await page.locator('#s-state-pattern').click();
  await expect(page.locator('#s-state-pattern')).toHaveAttribute('data-verdict-status', 'ready', {timeout: 60_000});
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
  expect(new URLSearchParams(firstBody.query).has('device')).toBe(false); // viewport is not a Core request field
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

test('ERP palette checks visible rows first and later rows on keyboard navigation', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&domainContext=erp&device=390');
  let releaseFirst;
  const firstGate = new Promise(resolve => { releaseFirst = resolve; });
  const requests = [];
  await page.route('**/api/studio/option-availability', async route => {
    const body = route.request().postDataJSON();
    if (body.param === 'palette') {
      requests.push(body);
      if (requests.length === 1) await firstGate;
    }
    await route.continue();
  });

  const trigger = page.locator('#s-palette');
  const popup = page.locator('[data-select-popup="s-palette"]');
  const rows = popup.locator('[role="option"][data-value]:not([data-value=""])');
  await trigger.click();
  try {
    await expect(rows).toHaveCount(210);
    await expect.poll(() => requests.length).toBe(1);
    expect(requests[0].values.length).toBeGreaterThan(0);
    expect(requests[0].values.length).toBeLessThanOrEqual(12);
    await expect(rows.first()).toHaveAttribute('aria-disabled', 'true');
    await expect(rows.last()).toHaveAttribute('aria-disabled', 'true');
  } finally {
    releaseFirst();
  }

  await expect(rows.first()).not.toHaveAttribute('aria-disabled', 'true');
  await expect(rows.last()).toHaveAttribute('title', 'Core 조합 판정 대기');
  const middle = rows.nth(100);
  const middleValue = await middle.getAttribute('data-value');
  await middle.evaluate(node => node.scrollIntoView({block: 'center'}));
  await expect.poll(() => requests.some(batch => batch.values.includes(middleValue))).toBe(true);
  await expect(middle).not.toHaveAttribute('aria-disabled', 'true');

  const lastValue = await rows.last().getAttribute('data-value');
  await trigger.press('End');
  await expect.poll(() => requests.some(batch => batch.values.includes(lastValue))).toBe(true);
  await expect(rows.last()).not.toHaveAttribute('aria-disabled', 'true');
  await expect(rows.first()).not.toHaveAttribute('aria-disabled', 'true');
  await expect(rows).toHaveCount(210);
  for (const batch of requests) {
    const query = new URLSearchParams(batch.query);
    expect(query.get('domainContext')).toBe('erp');
    expect(query.has('device')).toBe(false); // viewport is not a Core request field
    expect(batch.values.length).toBeLessThanOrEqual(12);
  }
  await expect(trigger).toBeFocused();
  await trigger.press('Enter');
  await expect.poll(() => new URL(page.url()).searchParams.get('palette')).toBe(lastValue);
});

test('390px ERP palette retries a failed visible verdict after closing and reopening', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.addInitScript(() => {
    const NativeIntersectionObserver = window.IntersectionObserver;
    let paletteOpenings = 0;
    window.addEventListener('click', event => {
      const trigger = event.target instanceof Element ? event.target.closest('#s-palette') : null;
      if (trigger?.getAttribute('aria-expanded') === 'false') paletteOpenings++;
    }, true);
    window.IntersectionObserver = class extends NativeIntersectionObserver {
      constructor(callback, options) {
        super((entries, observer) => {
          const visibleValues = entries
            .filter(entry => entry.isIntersecting && entry.target.isConnected && entry.target.closest('[data-select-popup="s-palette"]'))
            .map(entry => entry.target.getAttribute('data-value'));
          if (paletteOpenings >= 2 && visibleValues.length) {
            window.dispatchEvent(new CustomEvent('erp-palette-reopened-visible', {detail: visibleValues}));
          }
          callback(entries, observer);
        }, options);
      }
    };
  });
  await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&domainContext=erp&device=390');

  let releaseFirstFailure;
  const firstFailureGate = new Promise(resolve => { releaseFirstFailure = resolve; });
  let signalFirstRequest;
  const firstRequestStarted = new Promise(resolve => { signalFirstRequest = resolve; });
  const requests = [];
  await page.route('**/api/studio/option-availability', async route => {
    const body = route.request().postDataJSON();
    if (body.param !== 'palette') {
      await route.continue();
      return;
    }
    requests.push(body);
    if (requests.length === 1) {
      signalFirstRequest();
      await firstFailureGate;
      await route.fulfill({status: 503, contentType: 'application/json', body: JSON.stringify({error: 'controlled ERP verdict failure'})});
      return;
    }
    await route.continue();
  });

  const trigger = page.locator('#s-palette');
  const popup = page.locator('[data-select-popup="s-palette"]');
  const rows = popup.locator('[role="option"][data-value]:not([data-value=""])');
  await trigger.click();
  await firstRequestStarted;
  expect(requests).toHaveLength(1);
  expect(requests[0].values.length).toBeGreaterThan(0);
  expect(requests[0].values.length).toBeLessThanOrEqual(12);
  const firstVisibleValue = requests[0].values[0];
  const firstVisibleRow = popup.locator(`[data-value="${firstVisibleValue}"]`);
  const outsideVisibleRange = rows.nth(200);
  await expect(firstVisibleRow).toHaveAttribute('aria-disabled', 'true');
  await expect(outsideVisibleRange).toHaveAttribute('aria-disabled', 'true');

  await page.keyboard.press('Escape');
  await expect(popup).toBeHidden();
  const reopenedObservation = page.evaluate(() => new Promise(resolve => {
    window.addEventListener('erp-palette-reopened-visible', event => resolve(event.detail), {once: true});
  }));
  await trigger.click();
  await expect(popup).toBeVisible();
  const observedValues = await reopenedObservation;
  expect(observedValues).toContain(firstVisibleValue);
  await expect(firstVisibleRow).toHaveAttribute('aria-disabled', 'true');
  await expect(outsideVisibleRange).toHaveAttribute('aria-disabled', 'true');

  const failedResponsePromise = page.waitForResponse(response =>
    response.url().includes('/api/studio/option-availability') &&
    response.request().postDataJSON().param === 'palette' &&
    response.status() === 503,
  );
  const retryResponsePromise = page.waitForResponse(response => {
    const body = response.request().postDataJSON();
    return response.url().includes('/api/studio/option-availability') &&
      body.param === 'palette' && body.values.includes(firstVisibleValue) && response.status() === 200;
  });
  releaseFirstFailure();
  expect((await failedResponsePromise).status()).toBe(503);
  expect((await retryResponsePromise).status()).toBe(200);
  expect(requests).toHaveLength(2);
  expect(requests[1].values).toContain(firstVisibleValue);
  await expect(firstVisibleRow).not.toHaveAttribute('aria-disabled', 'true');
  await expect(outsideVisibleRange).toHaveAttribute('aria-disabled', 'true');
});

test('Studio opens, restores and exports the dense table detail placement', async ({page, request}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/components/purpose/table/dense?visual=dense-enterprise&device=390&p_sortable=false&p_selectable=true');
  const sortableChoice = page.locator('[data-axis="p_sortable"]');
  const selectableChoice = page.locator('[data-axis="p_selectable"]');
  await expect(sortableChoice.getByRole('link', {name: 'false', exact: true})).toBeVisible();
  await expect(sortableChoice.getByRole('link', {name: 'false', exact: true})).toHaveAttribute('aria-current', 'true');
  await expect(selectableChoice.getByRole('link', {name: 'true', exact: true})).toBeVisible();
  await expect(selectableChoice.getByRole('link', {name: 'true', exact: true})).toHaveAttribute('aria-current', 'true');
  await page.getByTestId('to-assemble').click();
  await expect(page.getByTestId('candidates')).toBeVisible();
  expect(new URL(page.url()).searchParams.get('pcslot')).toBe('detail');
  expect(new URL(page.url()).searchParams.get('pcp_sortable')).toBe('false');
  expect(new URL(page.url()).searchParams.get('pcp_selectable')).toBe('true');
  await page.getByTestId('candidates').getByRole('link', {name: '이 후보로 계속'}).first().click();
  await expect(page.getByTestId('swap-preview')).toBeVisible();
  const originalPalette = new URL(page.url()).searchParams.get('palette');
  expect(originalPalette).toBeTruthy();
  expect(originalPalette).not.toBe('ocean-cool');
  const palette = page.locator('#s-palette');
  await palette.click();
  const oceanPalette = page.locator('[data-select-popup="s-palette"] [data-value="ocean-cool"]');
  await oceanPalette.evaluate(node => node.scrollIntoView({block:'center'}));
  await expect(oceanPalette).toHaveAttribute('data-option-verdict', 'checked', {timeout:60_000});
  await expect(oceanPalette).not.toHaveAttribute('aria-disabled', 'true');
  await oceanPalette.click();
  await expect.poll(() => new URL(page.url()).searchParams.get('palette')).toBe('ocean-cool');
  const swappedParams = new URL(page.url()).searchParams;
  expect(swappedParams.get('pcp_sortable')).toBe('false');
  expect(swappedParams.get('pcp_selectable')).toBe('true');
  await page.reload();
  await expect(page.getByTestId('swap-preview')).toBeVisible();
  const restoredRequest = JSON.parse(await page.getByTestId('swap-preview').getAttribute('data-request'));
  expect(restoredRequest.components[0].props).toEqual({state: 'ready', sortable: false, selectable: true});
  await page.getByRole('link', {name: '콘텐츠 수정으로'}).click();
  const preview = page.getByTestId('content-preview');
  await expect(preview).toBeVisible();
  await page.getByLabel('제목', {exact: true}).fill('배치 검증 대시보드');
  await page.getByRole('button', {name: '콘텐츠 적용'}).click();
  await page.waitForURL(url => url.searchParams.get('c_title') === '배치 검증 대시보드');
  await page.reload();
  await expect(preview).toBeVisible();
  const studioRequest = JSON.parse(await preview.getAttribute('data-request'));
  expect(studioRequest.pattern).toBe('dashboard-grid');
  expect(studioRequest.palette).toBe('palette:ocean-cool');
  expect(studioRequest.content.title).toBe('배치 검증 대시보드');
  expect(studioRequest.components).toHaveLength(1);
  expect(studioRequest.components[0]).toMatchObject({
    id: 'purpose-1', purpose: 'purpose:table.dense', slot: 'detail', family: 'family:dense-enterprise',
    props: {state: 'ready', sortable: false, selectable: true},
  });

  await page.getByRole('link', {name: '내보내기로'}).click();
  const downloads = page.getByTestId('downloads');
  await expect(downloads).toBeVisible();
  expect(new URL(page.url()).searchParams.get('pcslot')).toBe('detail');
  const blueprintResponse = await request.get(await downloads.locator('[data-part=blueprint]').getAttribute('href'));
  const htmlResponse = await request.get(await downloads.locator('[data-part=standalone]').getAttribute('href'));
  expect(blueprintResponse.status()).toBe(200);
  expect(htmlResponse.status()).toBe(200);
  const blueprint = await blueprintResponse.json();
  const table = blueprint.materials.purposes.filter(item => item.id === 'purpose:table.dense');
  expect(table).toHaveLength(1);
  expect(table[0].uid).toBe('purpose-1');
  expect(table[0].props).toEqual({state: 'ready', sortable: false, selectable: true});
  const replay = compileBlueprint(blueprint, {include: ['html']});
  expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
  const html = await htmlResponse.text();
  const tableControls = await page.evaluate(markup => {
    const exportedPage = new DOMParser().parseFromString(markup, 'text/html');
    const tables = exportedPage.querySelectorAll('[data-purpose="table.dense"]');
    return {
      tableCount: tables.length,
      sortButtons: tables[0]?.querySelectorAll('button[data-sort]').length ?? 0,
      rowCheckboxes: tables[0]?.querySelectorAll('input[type="checkbox"][data-select-row]').length ?? 0,
    };
  }, html);
  expect(tableControls.tableCount).toBe(1);
  expect(tableControls.sortButtons).toBe(0);
  expect(tableControls.rowCheckboxes).toBeGreaterThan(0);
  expect(html).toBe(replay.value.html);
});

test('non-ERP Studio checks no unopened candidate lists and enables only exact Core verdicts', async ({page, request}) => {
  const calls = [];
  await page.route('**/api/studio/option-availability', async route => {
    calls.push(route.request().postDataJSON());
    await route.continue();
  });
  await page.goto('/studio/assemble?purpose=saas-landing&step=swap');
  await expect(page.getByTestId('swap-preview')).toBeVisible();
  expect(calls).toHaveLength(0);
  const trigger = page.locator('#s-shell');
  await expect(trigger).toHaveAttribute('data-verdict-status', 'pending');
  await trigger.click();
  await expect(trigger).toHaveAttribute('data-verdict-status', 'ready', {timeout: 60_000});
  expect(calls.length).toBeGreaterThan(0);
  expect(calls.every(body => body.param === 'shell' && body.values.length <= 12)).toBe(true);
  for (const body of calls) expect(new URLSearchParams(body.query).get('purpose')).toBe('saas-landing');
  const response = await request.post('/api/studio/option-availability', {
    data: {query:'purpose=saas-landing&step=swap', param:'shell', values:['centered']},
  });
  expect(response.status()).toBe(200);
  const {results} = await response.json();
  const row = page.locator('[data-select-popup="s-shell"] [data-value="centered"]');
  expect(await row.getAttribute('aria-disabled') === 'true').toBe(!results[0].ok);
});
