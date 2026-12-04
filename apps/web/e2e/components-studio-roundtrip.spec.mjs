import {expect, test} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('Components opens the selected registered material in Studio, preserves work, previews and exports it', async ({page}) => {
  await page.goto('/components/select-control?tab=playground');

  // 변형 축은 Playground 의 부품 변형 선택이다. mode 는 라이트·다크 축과 이름이 겹쳐 `mode (부품 변형)`으로 보인다.
  for (const [axis, value] of [['mode (부품 변형)', 'multiple'], ['search', 'local'], ['maxMenuHeight', '192']]) {
    await page.getByLabel(axis, {exact: true}).selectOption(value);
    await expect(page.getByLabel(axis, {exact: true})).toHaveValue(value);
  }
  await page.getByRole('tab', {name: 'Tokens'}).click();
  await page.getByRole('tab', {name: 'Playground'}).click();
  for (const [axis, value] of [['mode (부품 변형)', 'multiple'], ['search', 'local'], ['maxMenuHeight', '192']]) {
    await expect(page.getByLabel(axis, {exact: true})).toHaveValue(value);
  }

  const studioLink = page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'});
  await expect(studioLink).toHaveAttribute('href', /maxMenuHeight%3A192/);
  const href = await studioLink.getAttribute('href');
  expect(href).toContain('component=select-control');
  expect(href).toContain('componentAxes=mode%3Amultiple%2Csearch%3Alocal%2Csize%3Amd%2Cshape%3Asoft%2Cstate%3Aready%2CmaxMenuHeight%3A192');
  await studioLink.click();

  const preview = page.frameLocator('[data-testid="preview-frame"]');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-mode', 'multiple');
  await expect(preview.locator('.kit-select')).toHaveAttribute('data-search', 'local');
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

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', {name: 'HTML 내보내기'}).click();
  const download = await downloadPromise;
  const html = await readFile(await download.path(), 'utf8');
  expect(html).toContain('data-mode="multiple"');
  expect(html).toContain('data-search="local"');
  expect(html).toContain('data-menu-height="192"');
  expect(html).toContain('region-edited');
});

test('빈 Core HTML 응답은 Studio를 잠그고 실제 컴파일 응답으로 복구한다', async ({page}) => {
  await page.route('**/components/select-control/render**', route => route.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: ' \n\t '}));
  await page.goto('/components/select-control?tab=playground');
  await expect(page.getByTestId('core-preview-diagnostic')).toContainText('컴파일 HTML 문서가 아닙니다');
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
  await page.unroute('**/components/select-control/render**');
  await page.reload();
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toBeVisible();
});

test('Core 네트워크 실패는 Studio를 잠그고 요청 복구 후 선택 링크를 다시 연다', async ({page}) => {
  await page.route('**/components/select-control/render**', route => route.abort('failed'));
  await page.goto('/components/select-control?tab=playground');
  await expect(page.getByTestId('core-preview-diagnostic')).toBeVisible();
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
  await page.unroute('**/components/select-control/render**');
  await page.reload();
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toBeVisible();
});

test('이전 선택의 늦은 성공 응답은 현재 Core 거부 선택을 Studio에 열지 않는다', async ({page}) => {
  let releaseOldResponse;
  let markOldResponseSeen;
  const oldResponseGate = new Promise(resolve => { releaseOldResponse = resolve; });
  const oldResponseSeen = new Promise(resolve => { markOldResponseSeen = resolve; });
  let heldOldResponse = false;
  let oldResponseStatus;
  let currentRejectedStatus;
  await page.route('**/components/select-control/render**', async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('shape') === 'square') {
      const response = await route.fetch();
      currentRejectedStatus = response.status();
      await route.fulfill({response});
      return;
    }
    if (!heldOldResponse && url.searchParams.get('shape') === 'soft') {
      const response = await route.fetch();
      oldResponseStatus = response.status();
      heldOldResponse = true;
      markOldResponseSeen();
      await oldResponseGate;
      await route.fulfill({response});
      return;
    }
    await route.continue();
  });
  await page.goto('/components/select-control?tab=playground&visualFamily=family%3Asoft&shape=soft', {waitUntil: 'domcontentloaded'});
  await oldResponseSeen;
  expect(oldResponseStatus).toBe(200);
  await page.getByLabel('shape', {exact: true}).selectOption('square');
  await expect(page.getByTestId('core-preview-diagnostic')).toContainText('shape는 family:soft가 pill로 고정합니다');
  expect(currentRejectedStatus).toBe(404);
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
  releaseOldResponse();
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
});

test('Core의 허용 선택은 열고 금지된 실제 선택은 Studio를 열지 않는다', async ({page}) => {
  await page.goto('/components/select-control?tab=playground');
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toBeVisible();
  await page.goto('/components/select-control?tab=playground&visualFamily=family%3Asoft&shape=square');
  await expect(page.getByTestId('core-preview-diagnostic')).toContainText(/shape는 family:soft가 pill로 고정합니다/);
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
});

test('다른 컴포넌트로 redirect된 성공 HTML은 현재 선택의 응답으로 승인하지 않는다', async ({page}) => {
  await page.route('**/components/select-control/render**', route => route.fulfill({status: 302, headers: {location: '/components/button/render'}}));
  await page.goto('/components/select-control?tab=playground');
  await expect(page.getByTestId('core-preview-diagnostic')).toContainText('응답 URL이 현재 선택 요청과 다릅니다');
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
});

test('동일 경로의 일반 200 HTML 에러 문서는 Studio를 승인하지 않는다', async ({page}) => {
  await page.route('**/components/select-control/render**', route => route.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><html><head><title>Not Found</title></head><body>Not Found</body></html>'}));
  await page.goto('/components/select-control?tab=playground');
  await expect(page.getByTestId('core-preview-diagnostic')).toContainText('컴파일 HTML 문서가 아닙니다');
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveCount(0);
});
