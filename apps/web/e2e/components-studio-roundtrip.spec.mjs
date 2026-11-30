import {expect, test} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('Components opens the selected registered material in Studio, preserves work, previews and exports it', async ({page, request}) => {
  const exportRequests = [];
  const previewRequests = [];
  page.on('request', request => { if (new URL(request.url()).pathname.endsWith('/export')) exportRequests.push(request.url()); });
  page.on('request', request => { if (/\/components\/select-control\/render(?:\/|\?|$)/.test(new URL(request.url()).pathname + new URL(request.url()).search)) previewRequests.push(request.url()); });
  const versionResponse = await request.get('/api/version');
  expect(versionResponse.status()).toBe(200);
  const version = await versionResponse.json();
  expect(version).toMatchObject({catalogVersion: '2.4.0', contractVersion: '1.3.0', platformContractVersion: '0.9.0'});
  await page.goto('/components/select-control?tab=playground');

  // 변형 축은 Playground 의 부품 변형 선택이다. mode 는 라이트·다크 축과 이름이 겹쳐 `mode (부품 변형)`으로 보인다.
  for (const [axis, value] of [['mode (부품 변형)', 'multiple'], ['search', 'local'], ['maxMenuHeight', '192']]) {
    await page.getByLabel(axis, {exact: true}).selectOption(value);
    await expect(page.getByLabel(axis, {exact: true})).toHaveValue(value);
  }
  await expect.poll(() => exportRequests.length).toBe(0);
  expect(new Set(previewRequests).size, 'Playground must make at most one Core GET for each exact preview URL').toBe(previewRequests.length);

  const studioLink = page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'});
  await expect(studioLink).toHaveAttribute('href', /maxMenuHeight%3A192/);
  const href = await studioLink.getAttribute('href');
  expect(href).toContain('component=select-control');
  expect(href).toContain('catalogVersion=2.6.0');
  expect(href).toContain('componentAxes=mode%3Amultiple%2Csearch%3Alocal%2Csize%3Amd%2Cshape%3Apill%2Cstate%3Aready%2CmaxMenuHeight%3A192');
  await studioLink.click();

  const preview = page.frameLocator('[data-testid="preview-frame"]');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-mode', 'multiple');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-search', 'local');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-shape', 'pill');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-menu-height', '192');
  await expect(page.getByRole('treeitem').filter({hasText: '선택 상자'})).toBeVisible();
  await page.getByRole('treeitem').filter({hasText: '선택 상자'}).click();
  await expect(page.getByRole('combobox', {name: 'maxMenuHeight'})).toContainText('192');

  await page.locator('[data-field="id"]').fill('region-edited');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('winterholic-static-kit.studio.v1') || '{}').modified)).toBe(true);
  await page.goto(href);
  await expect(page.getByRole('dialog')).toContainText('작업 중인 문서가 있습니다');
  await expect(page.locator('[data-field="id"]')).toHaveValue('region-edited');
  await page.getByRole('button', {name: '이어서 작업'}).click();
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-mode', 'multiple');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-search', 'local');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-shape', 'pill');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-menu-height', '192');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', {name: 'HTML 내보내기'}).click();
  const download = await downloadPromise;
  const html = await readFile(await download.path(), 'utf8');
  expect(html).toContain('data-mode="multiple"');
  expect(html).toContain('data-search="local"');
  expect(html).toContain('data-menu-height="192"');
  expect(html).toContain('data-shape="pill"');
  expect(html).toContain('region-edited');
});

test('Core rejects an explicit family-locked select shape and Playground exposes the reason without a Studio link', async ({page}) => {
  const exportRequests = [];
  page.on('request', request => { if (new URL(request.url()).pathname.endsWith('/export')) exportRequests.push(request.url()); });
  for (const shape of ['pill', 'square']) {
    await page.goto(`/components/select-control?tab=playground&shape=${shape}`);
    await expect(page.getByTestId('core-preview-diagnostic')).toContainText(/shape는 family:soft가 pill로 고정합니다/);
    await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
  }
  expect(exportRequests).toHaveLength(0);
});

test('an older successful preview cannot reopen Studio after the current selection is Core-rejected', async ({page}) => {
  let releaseOldResponse;
  let markOldResponseSeen;
  const oldResponseGate = new Promise(resolve => { releaseOldResponse = resolve; });
  const oldResponseSeen = new Promise(resolve => { markOldResponseSeen = resolve; });
  let heldOldResponse = false;
  let oldResponseStatus;
  let currentRejectedStatus;
  const exportRequests = [];
  page.on('request', request => { if (new URL(request.url()).pathname.endsWith('/export')) exportRequests.push(request.url()); });
  await page.route('**/components/select-control/render**', async route => {
    const response = await route.fetch();
    const url = new URL(route.request().url());
    if (url.searchParams.get('shape') === 'square') currentRejectedStatus = response.status();
    if (!heldOldResponse && url.searchParams.get('shape') === 'soft') {
      oldResponseStatus = response.status();
      heldOldResponse = true;
      markOldResponseSeen();
      await oldResponseGate;
    }
    await route.fulfill({response});
  });

  await page.goto('/components/select-control?tab=playground&visualFamily=family%3Asoft&shape=soft', {waitUntil: 'domcontentloaded'});
  await oldResponseSeen;
  expect(oldResponseStatus, 'the held stale fixture must be an actual successful Core response').toBe(200);
  await page.getByLabel('shape', {exact: true}).selectOption('square');
  await expect(page.getByTestId('core-preview-diagnostic')).toContainText(/shape는 family:soft가 pill로 고정합니다/);
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
  expect(currentRejectedStatus, 'the current square selection must be rejected over HTTP').toBe(404);
  releaseOldResponse();
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
  expect(exportRequests).toHaveLength(0);
});

test('an HTML HTTP error is not accepted as a Core preview or Studio-link authorization', async ({page}) => {
  await page.route('**/components/select-control/render**', route => route.fulfill({status: 500, contentType: 'text/html', body: '<html><body>Internal Server Error</body></html>'}));
  await page.goto('/components/select-control?tab=playground&visualFamily=family%3Asoft&shape=soft', {waitUntil: 'domcontentloaded'});
  await expect(page.getByTestId('core-preview-diagnostic')).toContainText('Internal Server Error');
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
});
