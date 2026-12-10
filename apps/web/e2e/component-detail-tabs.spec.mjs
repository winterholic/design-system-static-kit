import {test, expect} from '@playwright/test';

const counters = async request => (await (await request.get('/api/dev/perf-counters')).json()).counters;

test('상세는 활성 탭만 만들고 탭 전환으로 페이지 컴파일을 반복하지 않는다', async ({page, request}) => {
  await request.post('/api/dev/perf-counters');
  await page.goto('/components/button-control?tab=tokens');
  await expect(page.getByRole('tab', {name: 'Tokens'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel').getByText('--kit-action', {exact: true})).toBeVisible();
  await expect(page.locator('iframe[title$="기본 컴파일 결과"]')).toHaveCount(0);
  await expect(page.getByText('Blueprint · blueprint.json')).toHaveCount(0);

  const before = await counters(request);
  await page.getByRole('tab', {name: 'Composition'}).click();
  await expect(page.getByRole('tab', {name: 'Composition'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('허용 부모')).toBeVisible();
  const after = await counters(request);
  expect(after.total).toBe(before.total);

  await page.goBack();
  await expect(page.getByRole('tab', {name: 'Tokens'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Blueprint · blueprint.json')).toHaveCount(0);
});

test('탭과 Playground 선택이 URL에 남고 브라우저 뒤로 가기로 복원된다', async ({page}) => {
  await page.goto('/components/button-control');
  await page.getByRole('tab', {name: 'Playground'}).click();
  await page.getByLabel('크기').selectOption('large');
  await expect(page).toHaveURL(/tab=playground/);
  await expect(page).toHaveURL(/size=large/);
  await page.goBack();
  await expect(page.getByLabel('크기')).toHaveValue('medium');
});

test('Playground 기본 선택은 컴파일된 미리보기 하나를 만들고 변형 축 이름과 예시 콘텐츠가 충돌하지 않는다', async ({page}) => {
  // button-control 의 재료 변형 축 이름이 content 라서, 같은 이름의 자유 텍스트 선택이 Core 변형 검증에 걸렸었다.
  await page.goto('/components/button-control?tab=playground');
  await expect(page.locator('iframe[title="button-control 컴파일 미리보기"]')).toHaveCount(1);
  await expect(page.getByText('렌더되지 않았습니다')).toHaveCount(0);
  await page.getByLabel('예시 콘텐츠').fill('결제하기');
  await page.getByLabel('예시 콘텐츠').blur();
  await expect(page).toHaveURL(/exampleText=/);
  const frame = page.frameLocator('iframe[title="button-control 컴파일 미리보기"]');
  await expect(frame.getByText('결제하기')).toBeVisible();
});

test('탭은 방향키로 포커스를 옮기고 Enter 로 열며 aria-controls 가 실제 패널을 가리킨다', async ({page}) => {
  await page.goto('/components/button-control');
  const overview = page.getByRole('tab', {name: 'Overview'});
  await expect(overview).toHaveAttribute('tabindex', '0');
  await expect(page.getByRole('tab', {name: 'Variants'})).toHaveAttribute('tabindex', '-1');
  await expect(overview).toHaveAttribute('aria-controls', 'panel-overview');
  await expect(page.locator('#panel-overview[role="tabpanel"]')).toHaveCount(1);
  await overview.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', {name: 'Variants'})).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', {name: 'Composition'})).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(overview).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tab', {name: 'Variants'})).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/tab=variants/);
  await expect(page.getByRole('tabpanel')).toHaveCount(1);
});

test('시각 패밀리 선택은 실제 출력을 바꾸고 Code 는 같은 선택의 내보내기와 같다', async ({page, request}) => {
  const query = family => `palette=palette%3Astatic-kit&subtokenSet=subtoken-set%3Astandard&typeSystem=type-system%3Amkt-launch&density=comfortable&mode=light&viewport=1280&visualFamily=family%3A${family}`;
  const soft = await (await request.get(`/components/button-control/render?${query('soft')}`)).text();
  const bold = await (await request.get(`/components/button-control/render?${query('bold')}`)).text();
  expect(bold).not.toBe(soft);

  await page.goto('/components/button-control?tab=code&visualFamily=family%3Abold');
  await expect(page.getByText('Blueprint · blueprint.json')).toBeVisible();
  const selection = {palette: 'palette:static-kit', subtokenSet: 'subtoken-set:standard', visualFamily: 'family:bold', typeSystem: 'type-system:mkt-launch', density: 'comfortable', mode: 'light'};
  await expect(page.getByLabel('컴파일 Blueprint JSON').first()).toContainText('family:bold');
  const files = (await (await request.get(`/components/button-control/export?selection=${encodeURIComponent(JSON.stringify({...selection, size: 'medium', appearance: 'solid', state: 'default', viewport: '1280'}))}`)).json()).files;
  expect(JSON.parse(files['blueprint.json']).family).toBe('family:bold');
});

test('차트·레이아웃 재료는 종류별 탭만 보이고 기본 미리보기와 Code HTML 이 같다', async ({page, request}) => {
  const samples = [
    {id: 'chart-preset:erp-quarterly-revenue', hidden: ['States', 'Sizes', 'Composition'], shown: ['Overview', 'Playground', 'Tokens', 'Code', 'Accessibility']},
    {id: 'chart-preset:marketing-channel-share', hidden: ['States', 'Sizes', 'Composition', 'Playground'], shown: ['Overview', 'Tokens', 'Code', 'Accessibility']},
    {id: 'layout:bento', hidden: ['Variants', 'States', 'Sizes', 'Tokens', 'Accessibility'], shown: ['Overview', 'Playground', 'Code', 'Composition']},
    {id: 'component:stack', hidden: ['Variants', 'States', 'Sizes', 'Playground', 'Tokens', 'Accessibility', 'Composition'], shown: ['Overview', 'Code']},
    {id: 'component:responsive-grid', hidden: ['Variants', 'States', 'Sizes', 'Playground', 'Tokens', 'Accessibility'], shown: ['Overview', 'Code', 'Composition']},
    {id: 'layout-primitive:stack', hidden: ['Variants', 'States', 'Sizes', 'Playground', 'Tokens', 'Accessibility', 'Composition'], shown: ['Overview', 'Code']},
  ];
  for (const sample of samples) {
    const route = `/components/${sample.id}`;
    expect((await request.get(route)).status()).toBe(200);
    await page.goto(route);
    for (const tab of sample.shown) await expect(page.getByRole('tab', {name: tab})).toHaveCount(1);
    for (const tab of sample.hidden) await expect(page.getByRole('tab', {name: tab})).toHaveCount(0);
    const preview = await (await request.get(`${route}/render`)).text();
    const code = (await (await request.get(`${route}/export?selection=%7B%7D`)).json()).files['index.html'];
    expect(preview).toBe(code);
  }
});

test('재료 변형이 있는 모든 부품의 기본 Playground 선택은 컴파일된 미리보기를 만든다', async ({page}) => {
  // 시각 패밀리가 고정하는 속성(appearance·shape)을 기본값이 덮어쓰거나 예제 id 가 빠지면 기본 선택부터 거부됐다(button-control 만 통과).
  for (const id of ['button-control', 'select-control', 'input-control', 'card-surface', 'navigation-menu', 'modal-dialog', 'tabs-control', 'tooltip', 'feedback-message', 'data-table']) {
    await page.goto(`/components/${id}?tab=playground`);
    await expect(page.locator(`iframe[title="${id} 컴파일 미리보기"]`), id).toHaveCount(1);
    await expect(page.getByText('렌더되지 않았습니다'), id).toHaveCount(0);
  }
});

test('부품 변형 축 이름이 Playground 축과 겹쳐도 따로 선택되고 Studio 링크가 변형 선택을 싣는다', async ({page}) => {
  await page.goto('/components/data-table?tab=playground');
  await expect(page.getByLabel('밀도').locator('option')).toHaveText(['compact', 'comfortable', 'spacious']);
  await page.getByLabel('density (부품 변형)').selectOption('compact');
  await expect(page).toHaveURL(/variant\.density=compact/);
  await expect(page.getByLabel('밀도')).toHaveValue('comfortable');
  await expect(page.getByRole('link', {name: '선택한 부품을 Studio에서 열기'})).toHaveAttribute('href', /componentAxes=density%3Acompact/);
  const frame = page.frameLocator('iframe[title="data-table 컴파일 미리보기"]');
  await expect(frame.getByRole('table')).toBeVisible();
});

test('Playground 데이터 표는 320px 문서 안에서 전체 내용을 표시한다', async ({page}, testInfo) => {
  await page.setViewportSize({width: 320, height: 900});
  await page.goto('/components/data-table?tab=playground');
  const frame = page.frameLocator('iframe[title="data-table 컴파일 미리보기"]');
  await expect(frame.getByRole('table')).toBeVisible();

  const geometry = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const controls = [...document.querySelectorAll('#panel-playground select')].map(select => {
      const rect = select.getBoundingClientRect();
      return {label: select.getAttribute('aria-label'), x: rect.x, right: rect.right, width: rect.width};
    });
    return {
      document: {clientWidth: width, scrollWidth: document.documentElement.scrollWidth},
      controls,
      controlsBeyondViewport: controls.filter(control => control.x < 0 || control.right > width),
    };
  });
  const iframeGeometry = await frame.locator('html').evaluate(element => {
    const scroll = element.querySelector('.kit-table-scroll');
    const table = scroll?.querySelector('table');
    return {
      viewportWidth: window.innerWidth,
      document: {clientWidth: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth},
      scrollRegion: scroll ? {clientWidth: scroll.clientWidth, scrollWidth: scroll.scrollWidth, overflowX: getComputedStyle(scroll).overflowX} : null,
      table: table ? {clientWidth: table.clientWidth, scrollWidth: table.scrollWidth, columns: [...table.querySelectorAll('thead th')].map(cell => cell.textContent)} : null,
    };
  });
  await testInfo.attach('data-table-playground-320-geometry.json', {body: JSON.stringify({outer: geometry, iframe: iframeGeometry}, null, 2), contentType: 'application/json'});
  expect(geometry.document).toEqual({clientWidth: 320, scrollWidth: 320});
  expect(geometry.controlsBeyondViewport).toEqual([]);

  expect(iframeGeometry.document.scrollWidth).toBeLessThanOrEqual(iframeGeometry.document.clientWidth);
  expect(iframeGeometry.scrollRegion?.overflowX).toBe('auto');
  expect(iframeGeometry.table?.scrollWidth).toBeLessThanOrEqual(iframeGeometry.scrollRegion?.scrollWidth);
  await expect(frame.getByRole('columnheader')).toHaveText(['프로젝트', '상태']);
  await expect(frame.getByRole('cell')).toHaveText(['재료 플랫폼', '진행', '차트 확장', '완료']);
});

test('Playground와 표 iframe은 390px 및 1280px 문서를 넘치지 않는다', async ({page}, testInfo) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({width, height: 900});
    await page.goto('/components/data-table?tab=playground');
    await expect(page.frameLocator('iframe[title="data-table 컴파일 미리보기"]').getByRole('table')).toBeVisible();
    const geometry = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    const iframeGeometry = await page.frameLocator('iframe[title="data-table 컴파일 미리보기"]').locator('html').evaluate(element => ({
      viewportWidth: window.innerWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    await testInfo.attach(`data-table-playground-${width}-geometry.json`, {body: JSON.stringify({outer: geometry, iframe: iframeGeometry}, null, 2), contentType: 'application/json'});
    expect(geometry.scrollWidth, `document width at ${width}px`).toBeLessThanOrEqual(geometry.clientWidth);
    expect(iframeGeometry.scrollWidth, `iframe width at ${width}px`).toBeLessThanOrEqual(iframeGeometry.clientWidth);
  }
});

test('360px 에서도 9개 탭이 모두 화면 안에 보인다', async ({page}) => {
  await page.setViewportSize({width: 360, height: 800});
  await page.goto('/components/button-control');
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveCount(9);
  const rights = await tabs.evaluateAll(buttons => buttons.map(button => Math.round(button.getBoundingClientRect().right)));
  for (const right of rights) expect(right).toBeLessThanOrEqual(360);
});

test('390px 에서 Code 탭의 긴 코드 블록은 문서를 넘치지 않고 블록 안에서 스크롤된다', async ({page}) => {
  await page.setViewportSize({width: 390, height: 800});
  for (const id of ['button-control', 'chart-preset:erp-quarterly-revenue', 'layout:bento']) {
    await page.goto(`/components/${id}?tab=code`);
    await expect(page.getByText('Blueprint · blueprint.json')).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, id).toBeLessThanOrEqual(0);
    const pre = page.locator('pre[aria-label]').first();
    expect(await pre.evaluate(el => el.scrollWidth > el.clientWidth), id).toBe(true);
  }
});

test('레이아웃 Playground 는 받지 않는 밀도를 고르기 전에 비활성화하고 받는 값은 출력을 바꾼다', async ({page, request}) => {
  await page.goto('/components/layout:bento?tab=playground');
  const compact = page.getByLabel('밀도').locator('option[value="compact"]');
  await expect(compact).toHaveJSProperty('disabled', true);
  await expect(compact).toHaveAttribute('title', /layout:bento는 compact 밀도를 받지 않습니다\(허용: comfortable·spacious\)/);
  const query = density => `density=${density}&mode=light`;
  const baseResponse = await request.get(`/components/layout:bento/render?${query('comfortable')}`);
  expect(baseResponse.status()).toBe(200);
  const base = await baseResponse.text();
  const spaciousResponse = await request.get(`/components/layout:bento/render?${query('spacious')}`);
  expect(spaciousResponse.status()).toBe(200);
  const spacious = await spaciousResponse.text();
  expect(spacious).not.toBe(base);
  expect(spacious).toContain('data-density="spacious"');
  const rejected = await request.get(`/components/layout:bento/render?${query('compact')}`);
  expect(rejected.status()).toBe(404);
  expect(await rejected.text()).toContain('compact 밀도를 받지 않습니다');
  const previewResponsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/components/layout:bento/render' && url.searchParams.get('density') === 'spacious';
  });
  await page.getByLabel('밀도').selectOption('spacious');
  const previewResponse = await previewResponsePromise;
  expect(previewResponse.status()).toBe(200);
  expect(await previewResponse.text()).toContain('data-density="spacious"');
  const preview = page.frameLocator('iframe[title="layout:bento 컴파일 미리보기"]');
  await expect(preview.locator('.kit-lay[data-density="spacious"]')).toBeVisible();
});

for (const width of [390,1280]) {
  test(`Library detail navigation preserves component selection at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height:844});
    const hits=[];
    page.on('request',request=>{const path=new URL(request.url()).pathname;if(path==='/search-index.json'||path.startsWith('/catalog-chunks/'))hits.push(path);});
    await page.goto('/components/button-control?tab=tokens');
    const nav=page.getByTestId('library-nav');
    await expect(nav.getByRole('link',{name:'UI 부품·차트·레이아웃'})).toHaveAttribute('aria-current','page');
    expect(hits).toEqual([]);
    await nav.getByRole('link',{name:'기초 재료'}).click();
    await expect(page).toHaveURL(/\/materials\/foundations$/);
    await page.goto('/materials/foundations/radius');
    await expect(nav.getByRole('link',{name:'기초 재료'})).toHaveAttribute('aria-current','page');
    await nav.getByRole('link',{name:'색상 작업대'}).click();
    await expect(page).toHaveURL(/\/materials\/palettes$/);
    await page.goBack();
    await expect(nav.getByRole('link',{name:'기초 재료'})).toHaveAttribute('aria-current','page');
    await page.goBack();
    await page.goBack();
    await expect(page).toHaveURL(/\/components\/button-control\?tab=tokens/);
    await expect(page.getByRole('tab',{name:'Tokens'})).toHaveAttribute('aria-selected','true');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
