import {expect, test} from '@playwright/test';
import * as service from '@winterholic/design-system-static-kit/service';

const bytes = text => Buffer.from(text, 'utf8');
const payloadOf = async locator => {
  await locator.scrollIntoViewIfNeeded();
  const media = locator.locator('iframe, img').first();
  await media.waitFor({state: 'attached'});
  const src = await media.getAttribute('src');
  const url = new URL(src, 'http://x');
  const request = JSON.parse(Buffer.from(url.searchParams.get('r'), 'base64url').toString());
  for (const key of ['part', 'w', 'h']) url.searchParams.delete(key);
  return {src: `${url.pathname}${url.search}`, request};
};
const designOf = request => {
  const result = service.assembleDesign(request, {include: ['blueprint', 'standalone', 'html', 'css', 'manifest']});
  expect(result.ok, JSON.stringify(result.errors)).toBe(true);
  return result.value.candidates[0].value;
};
const expectOutput = async (request, href, expected) => {
  const response = await request.get(href);
  expect(response.status(), href).toBe(200);
  expect(await response.body(), href).toEqual(bytes(expected));
};

for (const width of [390, 1280]) {
  test(`${width}px KPI 목적 상세: 직접 URL·새로고침·콘텐츠와 내보내기`, async ({page, request}) => {
    await page.setViewportSize({width, height: 900});
    const url = '/components/purpose/card/kpi?c_label=검증+지표&c_value=%E2%82%A912%2C345&c_delta=%2B9.2%25&c_caption=전주+대비&device=' + width;
    await page.goto(url);
    await expect(page.getByRole('heading', {name: /KPI|지표|성과/}).first()).toBeVisible();
    const first = await payloadOf(page.getByTestId('main-preview'));
    expect(first.request.items[0]).toMatchObject({purpose: 'purpose:card.kpi', content: {label: '검증 지표', value: '₩12,345', delta: '+9.2%', caption: '전주 대비'}});
    const firstOut = service.assembleComponents(first.request);
    expect(firstOut.ok, JSON.stringify(firstOut.errors)).toBe(true);
    expect(firstOut.value.html).toContain('검증 지표');
    await expect(page.frameLocator('[data-testid=main-preview] iframe').locator('body')).toContainText('검증 지표');
    const detailDownloads = page.getByRole('list', {name: '내려받기'});
    const manifestHref = await detailDownloads.getByRole('link', {name: 'manifest(JSON)'}).getAttribute('href');
    const manifestRes = await request.get(manifestHref);
    expect(manifestRes.status()).toBe(200);
    expect(await manifestRes.text()).toContain('purpose:card.kpi');
    expect((await request.get(await detailDownloads.getByRole('link', {name: '완성 HTML 문서'}).getAttribute('href'))).status()).toBe(200);

    await page.reload();
    const afterReload = await payloadOf(page.getByTestId('main-preview'));
    expect(afterReload.request).toEqual(first.request);
    expect(afterReload.request.items[0].content.value).toBe('₩12,345');
  });
}


for (const width of [390, 1280]) {
  test(`${width}px 가격 목적 상세: 직접 URL·새로고침·요청과 내보내기`, async ({page, request}) => {
    await page.setViewportSize({width, height: 900});
    await page.goto(`/components/purpose/card/pricing?c_plan=CI+검증+플랜&c_price=%E2%82%A9123%2C000&c_features=SSO%7C%EA%B0%90%EC%82%AC+%EB%A1%9C%EA%B7%B8&device=${width}`);
    const first = await payloadOf(page.getByTestId('main-preview'));
    expect(first.request.items[0]).toMatchObject({purpose: 'purpose:card.pricing', content: {plan: 'CI 검증 플랜', price: '₩123,000', features: ['SSO', '감사 로그']}});
    const rendered = service.assembleComponents(first.request);
    expect(rendered.ok, JSON.stringify(rendered.errors)).toBe(true);
    expect(rendered.value.html).toContain('CI 검증 플랜');
    await expect(page.frameLocator('[data-testid=main-preview] iframe').locator('body')).toContainText('CI 검증 플랜');
    const downloads = page.getByRole('list', {name: '내려받기'});
    const manifest = await request.get(await downloads.getByRole('link', {name: 'manifest(JSON)'}).getAttribute('href'));
    expect(manifest.status()).toBe(200);
    expect(await manifest.text()).toContain('purpose:card.pricing');
    await expectOutput(request, await downloads.getByRole('link', {name: '완성 HTML 문서'}).getAttribute('href'), rendered.value.standalone);
    await page.reload();
    expect((await payloadOf(page.getByTestId('main-preview'))).request).toEqual(first.request);
  });
}

test('기사 목적 상세 → Studio: request·화면·Blueprint·내보내기 콘텐츠 보존', async ({page, request}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/components/purpose/card/article?c_eyebrow=검증+기사&c_title=목적+콘텐츠+보존&c_excerpt=전달+경로의+요청+본문&c_author=CI+검증자&c_date=2026-11-30&c_readTime=3분&c_mediaIcon=book&c_href=%23article');
  const detail = await payloadOf(page.getByTestId('main-preview'));
  expect(detail.request.items[0]).toMatchObject({purpose: 'purpose:card.article', content: {eyebrow: '검증 기사', title: '목적 콘텐츠 보존', excerpt: '전달 경로의 요청 본문', author: 'CI 검증자'}});
  await page.getByTestId('to-assemble').click();
  await expect(page).toHaveURL(/\/studio\/assemble\?/);
  const handoff = new URL(page.url());
  expect(handoff.searchParams.get('pcid')).toBe('card.article');
  expect(handoff.searchParams.get('pcv')).toBe('1');
  await page.reload();
  await expect(page.getByTestId('selection-summary')).toContainText('기사 카드');
  await expect(page.getByTestId('purpose-content-issues')).toHaveCount(0);

  const candidatePreview = page.getByTestId('candidates').locator('li').first();
  const candidate = await payloadOf(candidatePreview);
  expect(candidate.request.components).toHaveLength(3);
  expect(candidate.request.components[0].content).toMatchObject({eyebrow: '검증 기사', title: '목적 콘텐츠 보존', excerpt: '전달 경로의 요청 본문', author: 'CI 검증자'});
  const expected = designOf(candidate.request);
  expect(JSON.stringify(expected.blueprint)).toContain('목적 콘텐츠 보존');
  expect(expected.standalone).toContain('목적 콘텐츠 보존');
  await expectOutput(request, candidate.src, expected.standalone);

  handoff.searchParams.set('step', 'export');
  await page.goto(handoff.pathname + handoff.search);
  const exports = page.getByTestId('downloads');
  await expectOutput(request, await exports.locator('a[data-part="standalone"]').getAttribute('href'), expected.standalone);
  await expectOutput(request, await exports.locator('a[data-part="html"]').getAttribute('href'), expected.html);
  await expectOutput(request, await exports.locator('a[data-part="css"]').getAttribute('href'), expected.css);
});


test('base-only 목적 재료 URL은 비어 있는 콘텐츠 JSON 없이 복원된다', async ({page}) => {
  await page.goto('/studio/assemble?purpose=work-dashboard&pcid=card.kpi&step=compare');
  const query = new URL(page.url()).searchParams;
  expect(query.get('purpose')).toBe('work-dashboard');
  expect(query.get('pcid')).toBe('card.kpi');
  expect([...query.keys()].some(key => key.startsWith('pc_') || key === 'pcv')).toBe(false);
  await expect(page.getByTestId('purpose-content-issues')).toHaveCount(0);
  await expect(page.getByTestId('selection-summary')).toContainText('목적 재료');
});

test('구조화 콘텐츠 잘못된 JSON: Studio 경고를 보이고 조립을 막는다', async ({page}) => {
  await page.goto('/studio/assemble?purpose=work-dashboard&pcid=table.inspector&pcv=1&pc_items=%7Bbroken&step=compare');
  await expect(page.getByTestId('purpose-content-issues')).toContainText('구조화 값이 올바른 JSON이 아니어서 전달하지 않았습니다');
  await expect(page.getByTestId('candidates')).toHaveCount(0);
});
