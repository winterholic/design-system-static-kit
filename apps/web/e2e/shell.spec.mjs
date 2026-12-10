// 공통 레이아웃·내비게이션·라우트 골격 시험. 390·768·1280px에서 가로 넘침과 메뉴 동작을 본다.
import {expect, test} from '@playwright/test';

const WIDTHS = [390, 768, 1280];
const NAV = ['Exhibition', 'Library', 'Studio', 'Developers'];
const ROUTES = ['/', '/explore', '/explore/saas-landing', '/explore/combos', '/components', '/components/hero', '/studio', '/docs', '/docs/guide/getting-started', '/docs/guide/principles', '/docs/core/blueprint',
  '/docs/integrations', '/docs/integrations/cli', '/docs/integrations/rest-api', '/docs/integrations/mcp', '/dev/qa',
  '/materials', '/materials/color', '/materials/typography', '/materials/foundations', '/materials/foundations/radius', '/dev/ui'];

const overflow = page => page.evaluate(() => ({scroll: document.documentElement.scrollWidth, width: document.documentElement.clientWidth}));

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({viewport: {width, height: 800}});

    test('상단 내비가 가로로 넘치지 않고 모든 항목에 닿을 수 있다', async ({page}) => {
      await page.goto('/');
      const o = await overflow(page);
      expect(o.scroll).toBeLessThanOrEqual(o.width);
      const bar = page.locator('header');
      const box = await bar.boundingBox();
      expect(box.width).toBeLessThanOrEqual(width);
      if (width < 720) {
        await expect(page.getByRole('button', {name: /메뉴/})).toBeVisible();
        await expect(page.getByRole('navigation', {name: '주요 메뉴'})).toBeHidden();
        await page.getByRole('button', {name: /메뉴/}).click();
      } else {
        await expect(page.getByRole('button', {name: /메뉴/})).toBeHidden();
      }
      const nav = page.getByRole('navigation', {name: '주요 메뉴'});
      await expect(nav.getByRole('link')).toHaveText(NAV);
      for (const link of await nav.getByRole('link').all()) {
        const b = await link.boundingBox();
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(width);
        if (width < 720) expect(b.height).toBeGreaterThanOrEqual(44);
      }
      const o2 = await overflow(page);
      expect(o2.scroll).toBeLessThanOrEqual(o2.width);
    });

    test('모든 라우트 골격이 가로 넘침 없이 열린다', async ({page}) => {
      for (const path of ROUTES) {
        const res = await page.goto(path);
        expect(res.status(), path).toBe(200);
        await expect(page.locator('h1').first(), path).toBeVisible();
        const o = await overflow(page);
        expect(o.scroll, `${path} 가로 넘침`).toBeLessThanOrEqual(o.width);
      }
    });
  });
}

test.describe('모바일 메뉴 접근성', () => {
  test.use({viewport: {width: 390, height: 800}});

  test('키보드로 열고 Esc로 닫으면 초점이 버튼으로 돌아온다', async ({page}) => {
    await page.goto('/studio');
    const toggle = page.getByRole('button', {name: /메뉴/});
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const nav = page.getByRole('navigation', {name: '주요 메뉴'});
    await expect(nav.getByRole('link', {name: 'Exhibition'})).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('열린 동안 Tab은 버튼과 메뉴 링크 안에서만 돈다', async ({page}) => {
    await page.goto('/');
    await page.getByRole('button', {name: /메뉴/}).click();
    const names = [];
    for (let i = 0; i < NAV.length + 1; i++) {
      await page.keyboard.press('Tab');
      names.push(await page.evaluate(() => document.activeElement?.textContent?.trim().replace(/^메뉴.*/, '메뉴')));
    }
    expect(new Set(names)).toEqual(new Set([...NAV, '메뉴']));
    // 거꾸로 돌아도 같은 고리 안이다(footer 의 GitHub 링크로 빠지지 않는다).
    for (let i = 0; i < NAV.length + 1; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => document.activeElement?.closest('header') !== null)).toBe(true);
    }
  });

  test('항목을 누르면 이동하고 메뉴가 닫힌다, 바깥을 누르면 닫힌다', async ({page}) => {
    await page.goto('/');
    await page.getByRole('button', {name: /메뉴/}).click();
    await page.getByRole('navigation', {name: '주요 메뉴'}).getByRole('link', {name: 'Developers'}).click();
    await expect(page).toHaveURL(/\/docs$/);
    await expect(page.getByRole('navigation', {name: '주요 메뉴'})).toBeHidden();
    await page.getByRole('button', {name: /메뉴/}).click();
    await page.mouse.click(200, 700);
    await expect(page.getByRole('button', {name: /메뉴/})).toHaveAttribute('aria-expanded', 'false');
  });

  test('열린 채 폭을 넓히면 데스크톱 내비로 바뀌고 aria-expanded가 닫힌다', async ({page}) => {
    await page.goto('/');
    await page.getByRole('button', {name: /메뉴/}).click();
    await page.setViewportSize({width: 1000, height: 800});
    await expect(page.getByRole('button', {name: /메뉴/})).toBeHidden();
    await expect(page.getByRole('navigation', {name: '주요 메뉴'}).getByRole('link')).toHaveCount(NAV.length);
  });
});

test.describe('데스크톱 내비와 푸터', () => {
  test('현재 위치가 aria-current로 표시된다', async ({page}) => {
    await page.goto('/explore/saas-landing');
    const nav = page.getByRole('navigation', {name: '주요 메뉴'});
    await expect(nav.getByRole('link', {name: 'Exhibition'})).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', {name: 'Studio'})).not.toHaveAttribute('aria-current', 'page');
  });

  test('내부 설계서·진단·test-lab 링크가 상단 내비에 없다', async ({page}) => {
    await page.goto('/');
    const hrefs = await page.locator('header a').evaluateAll(a => a.map(x => x.getAttribute('href')));
    expect(hrefs.sort()).toEqual(['/', '/docs', '/explore', '/materials', '/studio']);
  });

  test('푸터에 GitHub 링크가 있다', async ({page}) => {
    await page.goto('/');
    const link = page.locator('footer').getByRole('link', {name: 'GitHub'});
    await expect(link).toHaveAttribute('href', 'https://github.com/winterholic/design-system-static-kit');
  });

  test('로고는 홈으로 간다', async ({page}) => {
    await page.goto('/studio');
    await page.getByRole('link', {name: 'Static Kit'}).first().click();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe('/#catalog 호환', () => {
  test('/#catalog 로 열면 /explore 로 replace 되고 history 에 남지 않는다', async ({page}) => {
    await page.goto('/studio');
    await page.goto('/#catalog');
    await expect(page).toHaveURL(/\/explore$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/studio$/);
  });

  test('해시가 없거나 다르면 홈에 머문다', async ({page}) => {
    await page.goto('/#other');
    await expect(page).toHaveURL(/\/#other$/);
    await expect(page.locator('h1')).toContainText('디자인을 고르고');
  });
});

test('홈의 미리보기는 사전 생성된 컴파일 결과(정적 SVG 이미지)를 불러온다', async ({page, request}) => {
  await page.goto('/');
  // 목록·카드의 미리보기는 iframe 이 아니라 빌드 시점에 Core 출력으로 만든 정적 파일이다(CONTRACTS §5.1).
  expect(await page.locator('iframe').count()).toBe(0);
  // 홈에는 같은 템플릿의 미리보기가 둘 이상 있으므로 첫 번째만 본다.
  const img = page.locator('img[alt*="saas-landing"]').first();
  await expect(img).toHaveAttribute('src', /^\/previews\/[0-9a-f]{32}\.svg$/);
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate(el => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  // 그림의 원본은 컴파일된 문서다(색 모드가 선언된 html 요소를 담는다).
  const svg = await (await request.get(await img.getAttribute('src'))).text();
  expect(svg).toMatch(/<html[^>]* data-theme="(light|dark|auto)"/);
});

test('건너뛰기 링크는 포커스하면 보이고 Enter로 main을 포커스한다', async ({page}) => {
  await page.goto('/');
  const skip = page.getByRole('link', {name: '본문으로 건너뛰기'});
  await expect(skip).not.toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  await expect(page.locator('main')).toBeFocused();
});

for (const path of ['/materials/palettes','/components?category=charts','/components/hero']) {
  test(`Library owns both material and component routes: ${path}`, async ({page})=>{
    await page.setViewportSize({width:1280,height:900});
    await page.goto(path);
    const nav=page.getByRole('navigation',{name:'주요 메뉴'});
    await expect(nav.getByRole('link',{name:'Library'})).toHaveAttribute('aria-current','page');
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  });
}
