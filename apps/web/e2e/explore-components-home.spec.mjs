import {expect, test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {optionStates, pick, valueOf} from './helpers/select.mjs';

test('홈과 Explore 필터는 URL에 남고 뒤로 가기·새로고침에서 복원된다', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {level: 1, name: /디자인을 고르고/})).toBeVisible();
  await expect(page.getByRole('link', {name: '디자인 둘러보기'})).toBeVisible();
  await expect(page.getByRole('link', {name: 'Studio에서 만들기'})).toBeVisible();
  await page.goto('/explore');
  const type = page.getByRole('combobox', {name: '페이지 유형'});
  const first = (await optionStates(page, type)).find(o => o.value);
  await pick(page, type, first.value);
  await expect(page).toHaveURL(/type=/);
  const selected = await valueOf(type);
  const design = page.locator('a[href^="/explore/"]:not([href="/explore/combos"]):not([href="/explore/materials"])').first();
  if (await design.count()) {
    // 클라이언트 이동이 끝나기 전에 뒤로 가면 history 의 앞 항목(홈)으로 가 버린다. 상세에 닿은 뒤에 돌아온다.
    await design.click();
    await expect(page).toHaveURL(/\/explore\/(?!combos)[^/?]+$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/explore\?.*type=/);
  }
  await expect(type).toHaveAttribute('data-value', selected);
  await page.reload();
  await expect(page.getByRole('combobox', {name: '페이지 유형'})).toHaveAttribute('data-value', selected);
  await page.getByRole('button', {name: '초기화'}).click();
  await expect(page).toHaveURL(/\/explore$/);
});

test('Explore 상세는 컴파일 바이트와 Blueprint 및 Studio 계약을 제공하고 존재하지 않는 ID는 404', async ({page, request}) => {
  await page.goto('/explore');
  // /explore/materials 는 재료 비교 입구이고 /explore/combos 는 조합 탐색기다. 컴파일된 디자인 사례 카드만 고른다.
  const card = page.locator('a[href^="/explore/"]:not([href="/explore/combos"]):not([href="/explore/materials"])').first();
  const href = await card.getAttribute('href');
  const detail = await request.get(href);
  const html = await request.get(`${href}/render`);
  const blueprint = await request.get(`${href}/blueprint.json`);
  expect(detail.status()).toBe(200);
  expect(html.status()).toBe(200);
  expect(blueprint.status()).toBe(200);
  await page.goto(href);
  await expect(page.getByRole('link', {name: 'Studio에서 열기'})).toHaveAttribute('href', /\/studio\?template=/);
  const studioUrl = new URL(await page.getByRole('link', {name: 'Studio에서 열기'}).getAttribute('href'), 'http://localhost');
  expect(studioUrl.searchParams.get('template')).toBe(href.split('/').at(-1).split('~')[0]);
  await expect(page.getByRole('link', {name: /전체 화면/})).toBeVisible();
  expect((await request.get('/explore/not-a-design')).status()).toBe(404);
});

test('Components는 실제 명세를 보여 주고 잘못된 부품 ID는 404', async ({page, request}) => {
  await page.goto('/components');
  // 부품은 쪽으로 나뉘어 있어 첫 쪽에 없다. 검색으로 찾는다.
  await page.getByRole('searchbox', {name: '검색'}).fill('hero');
  await page.getByRole('button', {name: '검색', exact: true}).click();
  await page.locator('a[href="/components/hero"]').click();
  await expect(page.getByRole('heading', {name: '히어로'})).toBeVisible();
  // 허용 속성 표와 실제 렌더 결과는 Overview, 놓을 수 있는 자리(허용 부모·자식)는 Composition 탭이다.
  await expect(page.getByRole('heading', {name: '허용 속성'})).toBeVisible();
  await expect(page.getByRole('table').getByRole('row').nth(1)).toBeVisible();
  await expect(page.locator('iframe[title$="기본 컴파일 결과"]')).toBeVisible();
  await page.getByRole('tab', {name: 'Composition'}).click();
  await expect(page.getByText('허용 부모')).toBeVisible();
  await expect(page.getByText('허용 자식')).toBeVisible();
  expect((await request.get('/components/not-a-component')).status()).toBe(404);
});

test('Components는 2.6.0 재료 계약과 실제 변형 렌더를 제공한다', async ({page, request}) => {
  await page.goto('/components?q=select-control');
  await expect(page.getByRole('link', {name: /선택 상자/})).toHaveAttribute('href', '/components/select-control');
  await page.goto('/components?q=data-table');
  await expect(page.getByRole('link', {name: /데이터 표/})).toHaveAttribute('href', '/components/data-table');

  await page.goto('/components/select-control');
  await expect(page.getByRole('heading', {name: '선택 상자'})).toBeVisible();
  await expect(page.getByText(/카탈로그 2\.6\.0/)).toBeVisible();
  await expect(page.getByRole('heading', {name: '재료 계약'})).toBeVisible();
  await expect(page.getByText('multiple + async')).toBeVisible();
  await expect(page.locator('iframe[title$="기본 컴파일 결과"]')).toHaveAttribute('src', /\/components\/select-control\/render/);
  await page.getByRole('tab', {name: 'Tokens'}).click();
  await expect(page.getByText('--kit-action', {exact: true})).toBeVisible();
  // 재료 변형 축 mode(single·multiple)와 좁은 뷰포트는 Playground 에서 고른다. 라이트·다크 mode 축과 이름이 겹쳐도 따로 있어야 한다.
  await page.getByRole('tab', {name: 'Playground'}).click();
  await expect(page.getByLabel('mode (부품 변형)')).toBeVisible();
  await expect(page.getByLabel('mode (부품 변형)').locator('option')).toHaveText(['single', 'multiple']);
  await expect(page.getByLabel('라이트·다크').locator('option')).toHaveText(['light', 'dark']);
  await page.getByLabel('mode (부품 변형)').selectOption('multiple');
  await expect(page).toHaveURL(/variant\.mode=multiple/);
  const previewResponsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/components/select-control/render' && url.searchParams.get('variant.mode') === 'multiple' && url.searchParams.get('viewport') === '390';
  });
  await page.getByLabel('뷰포트').selectOption('390');
  await expect(page).toHaveURL(/tab=playground/);
  await expect(page).toHaveURL(/viewport=390/);
  const previewResponse = await previewResponsePromise;
  expect(previewResponse.status()).toBe(200);
  const previewHtml = await previewResponse.text();
  expect(previewHtml).toContain('data-mode="multiple"');
  const preview = page.locator('iframe[title="select-control 컴파일 미리보기"]');
  await expect(preview).toHaveCSS('width', '390px');
  await expect(page.frameLocator('iframe[title="select-control 컴파일 미리보기"]').locator('.kit-select[data-mode="multiple"]')).toBeVisible();

  const multi = await request.get('/components/select-control/render/mode~multiple');
  expect(multi.status()).toBe(200);
  expect(await multi.text()).toContain('data-mode="multiple"');
  const invalid = await request.get('/components/select-control/render/mode~multiple/search~async');
  expect(invalid.status()).toBe(404);
  expect(await invalid.text()).toContain('multiple + async');
  expect((await request.get('/components/select-control/render/mode~%25')).status()).toBe(404);
  expect((await request.get('/components/select-control/render/mode~single/mode~multiple')).status()).toBe(404);

  await page.goto('/components/data-table');
  await expect(page.getByRole('heading', {name: '데이터 표'})).toBeVisible();
  await expect(page.getByText('pagination')).toBeVisible();
  await page.getByRole('tab', {name: 'Tokens'}).click();
  await expect(page.getByText('--kit-sp-item', {exact: true})).toBeVisible();
  const compact = await request.get('/components/data-table/render/density~compact');
  expect(compact.status()).toBe(200);
  expect(await compact.text()).toContain('data-density="compact"');
  expect((await request.get('/components/data-table/render/state~loading')).status()).toBe(200);
});

test('웹 번들의 2.6.0 부품 미리보기에서 선택과 정렬 런타임이 실행된다', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/components/select-control?tab=playground');
  const select = page.frameLocator('iframe[title="select-control 컴파일 미리보기"]');
  const region = select.getByRole('combobox', {name: '지역'});
  await region.press('Enter');
  await expect(region).toHaveAttribute('aria-expanded', 'true');
  await select.getByRole('option', {name: '일본'}).click();
  await expect(region).toHaveText('일본');
  await region.press('Enter');
  await region.press('Home');
  await region.press('Enter');
  await expect(region).toHaveText('한국');
  await expect(select.locator('.kit-select input[type="hidden"]')).toHaveValue('kr');

  await page.goto('/components/select-control/render/search~local');
  await page.getByRole('combobox', {name: '지역'}).click();
  const search = page.getByRole('searchbox', {name: '지역 검색'});
  await search.fill('일본');
  await expect(page.getByRole('option', {name: '한국'})).toBeHidden();
  await search.fill('');
  await expect(page.getByRole('option', {name: '한국'})).toBeVisible();

  await page.goto('/components/data-table/render/sortable~true');
  const sort = page.locator('[data-sort="status"]');
  const status = page.locator('th').filter({has: sort});
  await expect(page.locator('[aria-sort]')).toHaveCount(0);
  await sort.press('Enter');
  await expect(status).toHaveAttribute('aria-sort', 'ascending');
  await sort.press('Space');
  await expect(status).toHaveAttribute('aria-sort', 'descending');
  await page.locator('[data-sort]').first().press('Enter');
  await expect(status).not.toHaveAttribute('aria-sort', /./);
  await expect(page.locator('th[aria-sort="ascending"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('내부 조합 탐색기는 유지되고 /combos 는 쿼리를 보존하는 307로 이동한다', async ({page, request}) => {
  const query = 'c=saas-landing&theme=aurora&q=%ED%95%9C%EA%B8%80&exp=1&ps=24&p=2';
  const redirect = await request.get(`/combos/?${query}`, {maxRedirects: 0});
  expect(redirect.status()).toBe(307);
  expect(redirect.headers().location).toBe(`/dev/qa/combos?${query}`);
  const response = await page.goto('/dev/qa/combos');
  expect(response.status()).toBe(200);
  await expect(page.getByRole('heading', {name: /전체 조합/})).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.getByLabel('조합 검색')).toBeVisible();
  await expect(page.getByLabel('페이지 유형')).toBeVisible();
  await expect(page.getByLabel('쪽 크기')).toBeVisible();
});

test('QA는 여러 보기의 동일 조합 표시를 보존하고 기록의 보기로 재개방·복사·내보낸다', async ({page}) => {
  const id = 'saas-landing~faq:split';
  const records = [
    {c:id,theme:'aurora',mode:'dark',note:'기존 메모 A',at:'2026-11-20T12:00:00.000Z'},
    {c:id,theme:'console',mode:'light',note:'기존 메모 B',at:'2026-11-20T13:00:00.000Z'},
  ];
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copied=text;}}});
  });
  await page.goto('/dev/qa/combos');
  await page.evaluate(records => localStorage.setItem('winterholic-static-kit.combo-flags.v1',JSON.stringify(records)),records);
  await page.reload();
  await expect(page.getByLabel(`${id} 메모`).nth(0)).toHaveValue('기존 메모 A');
  await expect(page.getByLabel(`${id} 메모`).nth(1)).toHaveValue('기존 메모 B');
  await page.getByLabel('모드').selectOption('light');
  // 이 조합은 진단 등급이 A가 아니라 실험 구성으로 분류돼 기본 목록에서 숨는다.
  // 상태가 URL 갱신 뒤에 반영되므로 check() 대신 클릭하고 반영을 기다린다.
  await page.getByLabel('실험 구성 포함').click();
  await expect(page.getByLabel('실험 구성 포함')).toBeChecked();
  await page.getByLabel('조합 검색').fill(id);
  await page.getByRole('button',{name:`${id} 이상함 표시`,exact:true}).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('winterholic-static-kit.combo-flags.v1')));
  expect(saved).toHaveLength(3);
  expect(saved.slice(0,2)).toEqual(records);
  await page.getByRole('button',{name:'삭제'}).nth(1).click();
  const afterDelete = await page.evaluate(() => JSON.parse(localStorage.getItem('winterholic-static-kit.combo-flags.v1')));
  expect(afterDelete).toEqual([records[0],saved[2]]);
  await page.getByRole('button',{name:'기록 링크 복사'}).first().click();
  await expect.poll(()=>page.evaluate(()=>window.__copied)).toContain('theme=aurora');
  await expect.poll(()=>page.evaluate(()=>window.__copied)).toContain('mode=dark');
  await page.getByRole('button',{name:'텍스트 복사'}).click();
  await expect.poll(()=>page.evaluate(()=>window.__copied)).toContain('기존 메모 A');
  const downloadEvent=page.waitForEvent('download');
  await page.getByRole('button',{name:'.txt 내보내기'}).click();
  const download=await downloadEvent, path=await download.path();
  expect(download.suggestedFilename()).toBe('odd-combos.txt');
  expect(await readFile(path,'utf8')).toContain('2026-11-20T12:00:00.000Z');
  await page.getByRole('button',{name:'기록 보기'}).first().click();
  await expect(page).toHaveURL(/theme=aurora/);
  await expect(page).toHaveURL(/mode=dark/);
  await expect(page.getByRole('button',{name:'공유 주소 복사'})).toBeVisible();
  await expect(page.getByText(/진단 등급 [ABC]|진단 기록 없음/)).toBeVisible();
  await expect(page.locator('main')).toHaveCount(1);
});

test('공유 URL의 닫기와 Escape는 필터와 쪽을 유지하고 목록에서 연 상세의 뒤로 가기는 복원한다', async ({page}) => {
  const direct = '/dev/qa/combos?q=saas&ps=24&p=2&exp=1&c=saas-landing&theme=aurora&mode=dark';
  // 닫기 처리기는 하이드레이션 뒤에 붙으므로 닫힐 때까지 입력을 되풀이한다. 이미 눌러 뷰어가 사라졌는데 주소 갱신만 늦은 재시도에서는 누르지 않고 주소만 다시 본다.
  await page.goto(direct);
  await expect(async () => {
    const close = page.getByRole('button',{name:'닫기'});
    if (await close.count()) await close.click({timeout:1000});
    await expect(page).not.toHaveURL(/(?:\?|&)c=/,{timeout:1000});
  }).toPass();
  await expect(page).toHaveURL(/q=saas.*ps=24.*p=2.*exp=1/);
  await page.goto(direct);
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(page).not.toHaveURL(/(?:\?|&)c=/,{timeout:1000});
  }).toPass();
  await expect(page).toHaveURL(/q=saas.*ps=24.*p=2.*exp=1/);
  await expect(page).not.toHaveURL(/(?:\?|&)c=/);
  const listUrl='/dev/qa/combos?q=saas&ps=24&p=2';
  await page.goto(listUrl);
  await page.locator('ul[class*="grid"] button[class*="card"]').first().click();
  await expect(page).toHaveURL(/(?:\?|&)c=/);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(listUrl.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'));
});
