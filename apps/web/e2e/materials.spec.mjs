// Materials 화면: 값은 Core에서 읽은 것과 같아야 하고(복제 금지), 재료에서 Studio로 이어져야 한다.
import {expect, test} from '@playwright/test';
import * as service from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from '../features/platform/material-library.mjs';
import {optionStates} from './helpers/select.mjs';
const PLATFORM_PALETTES = new Set(listAllMaterials(service.listPlatformMaterials, 'palette').map(item => item.id));

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async text => { window.__copied = text; }}}); });
});

test('상단 메뉴에 Library가 있고 기존 재료와 UI 카탈로그를 연결한다', async ({page}) => {
  await page.goto('/');
  await page.getByRole('navigation', {name: '주요 메뉴'}).getByRole('link', {name: 'Library'}).click();
  await expect(page).toHaveURL(/\/materials$/);
  await expect(page.getByRole('heading', {level: 1})).toContainText('재료');
  for (const [name, path] of [['색 보기', '/materials/color'], ['타이포그래피 보기', '/materials/typography'], ['기초 재료 보기', '/materials/foundations']]) {
    await expect(page.getByRole('link', {name})).toHaveAttribute('href', path);
  }
  await expect(page.getByRole('navigation', {name: '주요 메뉴'}).getByRole('link', {name: 'Library'})).toHaveAttribute('aria-current', 'page');
  const entry=page.getByTestId('library-ui-entry');
  await expect(entry.getByRole('link',{name:'차트 탐색'})).toHaveAttribute('href','/components?category=charts');
  await expect(entry.getByRole('link',{name:'레이아웃 탐색'})).toHaveAttribute('href','/components?category=layouts');
  await entry.getByRole('link',{name:'컴포넌트 탐색'}).click();
  await expect(page).toHaveURL(/\/components$/);
  const subnav=page.getByRole('navigation',{name:'재료 종류'});
  await expect(subnav.getByRole('link',{name:'UI 부품·차트·레이아웃'})).toHaveAttribute('aria-current','page');
  await subnav.getByRole('link',{name:'색상 작업대'}).click();
  await expect(page).toHaveURL(/\/materials\/palettes$/);
});

test('Materials 개요는 계열마다 실제 Core 색 하나를 보여 주고 320px에서 팔레트 링크가 보인다', async ({page}) => {
  const groups = new Map();
  for (const row of listAllMaterials(service.listPlatformMaterials, 'palette')) {
    const group = row.tags.find(tag => tag.startsWith('group:'));
    if (!group || groups.has(group)) continue;
    const detail = service.getPlatformMaterial({id: row.id}).value;
    if (!detail?.seeds.brand || !detail.source?.license || detail.source.license === 'unverified') continue;
    const channels = detail.seeds.brand.slice(1).match(/.{2}/g).map(channel => parseInt(channel, 16));
    groups.set(group, [row.id, `rgb(${channels.join(', ')})`]);
  }
  expect(groups.size).toBe(10);

  await page.setViewportSize({width: 320, height: 900});
  await page.goto('/materials');
  const swatches = page.getByTestId('overview-palette-swatches').locator('[data-palette-id]');
  await expect(swatches).toHaveCount(groups.size);
  const rendered = await swatches.evaluateAll(nodes => nodes.map(node => [node.dataset.paletteId, getComputedStyle(node).backgroundColor]));
  expect(rendered).toEqual([...groups.values()]);
  await expect(page.getByRole('link', {name: '팔레트 비교하기'})).toBeInViewport();
});

test.describe('색', () => {
  test('레거시 색 URL은 실제 Core 팔레트와 네 탭 작업대를 연다', async ({page}) => {
    await page.goto('/materials/color');
    await expect(page.getByRole('tab', {name: '전체 색상 토큰'})).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('token-preview')).toHaveAttribute('data-color-source', 'core');
    await expect(page.getByTestId('color-token-list').locator('li').first()).toBeVisible();
    const initial = await page.getByTestId('token-preview').evaluate(el => getComputedStyle(el).getPropertyValue('--kit-action').trim());
    await page.goto('/materials/color?palette=acid-green&set=standard&tab=tokens');
    await expect(page.getByTestId('token-preview')).toHaveAttribute('data-color-source', 'core');
    const changed = await page.getByTestId('token-preview').evaluate(el => getComputedStyle(el).getPropertyValue('--kit-action').trim());
    expect(changed).not.toBe(initial);
    await expect(page.getByRole('tablist').getByRole('tab')).toHaveCount(4);
  });

  test('Coolors 팔레트 427개는 Materials 화면 어디에도 나오지 않는다', async ({page, request}) => {
    for (const path of ['/materials', '/materials/color', '/materials/palettes', '/materials/typography', '/materials/foundations', '/materials/foundations/backdrop']) {
      const html = await (await request.get(path)).text();
      expect(html.toLowerCase(), path).not.toContain('coolors');
      // 조립 플랫폼의 자체 팔레트(license: internal)는 Materials 에 나온다. 레거시 카탈로그의 팔레트 id 는 나오지 않는다.
      for (const id of html.match(/palette:[a-z0-9-]+/g) ?? []) expect(PLATFORM_PALETTES.has(id), `${path} ${id}`).toBe(true);
    }
    await page.goto('/materials/color');
    await page.goto('/materials/palettes');
    await expect(page.getByTestId('palette-list').locator(':scope > li')).toHaveCount(24);
    await expect(page.locator('iframe')).toHaveCount(0);
  });

  test('선택한 Core 팔레트와 세트가 Studio 링크에 보존된다', async ({page}) => {
    await page.goto('/studio');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/materials/color?palette=acid-green&set=standard&mode=dark&tab=tokens');
    await expect(page.getByRole('link', {name: 'Studio 시작'})).toHaveAttribute('href', /palette=acid-green.*set=.*mode=dark/);
  });
});

test.describe('타이포그래피', () => {
  test('카탈로그는 41개 시스템을 24개 이하로 나누고 선택한 Specimen에서 27개 Core 역할을 보여 준다', async ({page}) => {
    await page.goto('/materials/typography');
    await expect(page.getByTestId('type-catalog-count')).toContainText('41개 결과');
    await expect(page.getByTestId('type-catalog-grid').locator('> li')).toHaveCount(24);
    await expect(page.locator('iframe')).toHaveCount(0);
    await page.goto('/materials/typography?system=doc-essay');
    await expect(page.getByTestId('type-role-list').locator('> li')).toHaveCount(27);
    await expect(page.getByTestId('type-specimen')).toContainText('日本語');
    await expect(page.getByTestId('type-specimen')).toContainText('₩128,000');
    await expect(page.getByTestId('type-specimen')).toContainText('currencyKRW');
    for (const key of ['button', 'input']) await expect(page.getByTestId('type-specimen').locator(`[data-control=${key}] [data-part="standalone"]`)).toHaveAttribute('download', '');
  });

  test('옛 프리셋 주소는 새 Specimen으로 연결되고 Studio 링크에 플랫폼 타이포 시스템을 보존한다', async ({page}) => {
    await page.goto('/materials/typography?preset=marketing');
    await expect(page).toHaveURL(/system=mkt-launch/);
    await expect(page.getByTestId('type-specimen')).toContainText('제품 출시');
    const studio = page.getByRole('link', {name: '이 시스템으로 Studio 열기'});
    await expect(studio).toHaveAttribute('href', /\/studio\/assemble\?purpose=saas-landing&type=mkt-launch&step=swap/);
    await studio.click();
    await expect(page).toHaveURL(/\/studio\/assemble\?.*type=mkt-launch/);
    await expect(page.getByTestId('selection-summary')).toContainText('제품 출시');
    await expect(page.getByTestId('swap-preview')).toBeVisible();
  });
});

test.describe('기초 재료', () => {
  test('축 목록에서 상세로 가고 상세의 값마다 Studio 링크나 쓸 수 없는 이유가 있다', async ({page}) => {
    await page.goto('/materials/foundations?category=radius');
    await expect(page.locator('[data-category-panel]')).toHaveAttribute('data-category-panel', 'radius');
    await page.getByRole('navigation', {name: '기초 재료 축 상세'}).getByRole('link', {name: '모서리'}).click();
    await expect(page).toHaveURL(/foundations\/radius$/);
    await expect(page.locator('li[data-value]')).toHaveCount(5);
    await page.goto('/materials/foundations/shell');
    const unavailable = page.getByTestId('axis-unavailable');
    expect(await unavailable.count()).toBeGreaterThan(0);
    await expect(unavailable.first()).toContainText(/PAGE_SHELL|NAV_COUNT/);
    await page.goto('/materials/foundations/nope');
    expect((await page.request.get('/materials/foundations/nope')).status()).toBe(404);
  });

  test('Studio에서 사용하기: 모서리 값이 문서에 적용되고 디자인 탭에 직접 고른 값으로 보인다', async ({page}) => {
    await page.goto('/studio');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/materials/foundations/radius');
    await page.getByRole('link', {name: /Studio에서 사용하기 \(모서리 round\)/}).click();
    await expect(page.locator('[data-phase="ready"]')).toBeVisible();
    await expect(page.getByTestId('op-error')).toHaveCount(0);
    await page.getByRole('tab', {name: '디자인'}).click();
    await expect(page.locator('#d-axis-radius')).toHaveAttribute('data-value', 'round');
    await expect(page.getByLabel(/모서리.*직접 고름/)).toBeVisible();
    // 같은 값이 Studio 선택 가능성 판정과 일치한다: Materials가 막은 값은 Studio에서도 비활성이다.
    await page.goto('/materials/foundations/shell');
    const blocked = await page.locator('li[data-value]').evaluateAll(rows => rows.filter(r => r.querySelector('[data-testid="axis-unavailable"]')).map(r => r.dataset.value));
    await page.goto('/studio');
    await page.getByRole('tab', {name: '디자인'}).click();
    const studio = await optionStates(page, page.locator('#d-axis-shell'));
    for (const value of blocked) expect(studio.find(o => o.value === value).disabled, value).toBe(true);
  });

  test('아이콘 격자는 Core의 아이콘 수와 같다', async ({page}) => {
    const core = new Set();
    for (let cursor; ;) {
      const listed = service.listCatalog({kind: 'icons', fields: ['id'], limit: 200, ...(cursor ? {cursor} : {})});
      expect(listed.ok).toBe(true);
      for (const item of listed.value.items) core.add(item.id);
      if (!listed.value.nextCursor) break;
      cursor = listed.value.nextCursor;
    }
    expect(core.size).toBe(87);
    await page.goto('/materials/foundations');
    await expect(page.locator('[data-category-panel]')).toHaveAttribute('data-category-panel', 'spacing');
    await expect(page.locator('[data-category-panel] svg')).toHaveCount(0);
    await page.goto('/materials/foundations?category=icon');
    const shown = await page.locator('[data-category-panel] [class*="iconCell"] span').allInnerTexts();
    expect(new Set(shown).size, '화면의 서로 다른 아이콘 수').toBe(core.size);
    expect([...new Set(shown)].sort()).toEqual([...core].sort());
    const categories = await page.locator('[data-category-panel] ul[class*="exhibitGrid"] > li > h3').allInnerTexts();
    expect(categories.slice(1)).toEqual(['navigation', 'action', 'editing', 'status', 'communication', 'files', 'media', 'commerce', 'finance', 'analytics', 'developer', 'user', 'settings', 'calendar', 'security', 'accessibility']);
    await expect(page.locator('[data-category-panel] [class*="iconCell"] svg').first()).toBeVisible();
  });
});
