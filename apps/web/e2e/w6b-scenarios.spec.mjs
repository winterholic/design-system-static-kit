// W6-b 시나리오 A(팔레트→), B(Card→), C(대시보드 목적→)를 웹에서 끝까지 확인한다. 390폭과 1280폭에서 같은 흐름을 돈다.
// 각 시나리오는 웹이 낸 결과(미리보기·내려받기)가 같은 요청의 Core 서비스 결과와 바이트가 같은지, 사전 구현 재료의 표식이 출력에 있는지 본다.
// 서비스 준비가 빠지면 시나리오가 실패하도록 둔다. 조건부 skip은 두지 않는다.
import {expect, test} from '@playwright/test';
import http from 'node:http';
import {createHash} from 'node:crypto';
import * as service from '@winterholic/design-system-static-kit/service';
import {pick} from './helpers/select.mjs';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {toPreviewSvg} from '../lib/api/preview-svg.mjs';
import {typeRequest} from '../../../scripts/lib/preview-requests.mjs';
import {SCENARIOS} from '../features/platform/type-scenarios.mjs';

const bytes = text => Buffer.from(text, 'utf8');
const uriHashOf = src => createHash('sha256').update(src).digest('hex').slice(0, 16);
const uriHash = uri => createHash('sha256').update(uri).digest('hex').slice(0, 16);
const nodeHttpProbe = (origin, uri, agent, label) => new Promise(resolve => {
  const started = process.hrtime.bigint();
  const target = new URL(uri, origin);
  const req = http.get(target, {agent}, res => {
    let responseBytes = 0;
    res.on('data', chunk => { responseBytes += chunk.length; });
    res.on('end', () => resolve({label, uriHash: uriHash(target.pathname + target.search), reusedSocket: req.reusedSocket, status: res.statusCode, responseBytes, elapsedMs: Math.round(Number(process.hrtime.bigint() - started) / 1e5) / 10, errorCode: null}));
  });
  req.on('error', error => resolve({label, uriHash: uriHash(target.pathname + target.search), reusedSocket: req.reusedSocket, status: null, responseBytes: 0, elapsedMs: Math.round(Number(process.hrtime.bigint() - started) / 1e5) / 10, errorCode: error.code || error.name}));
});
const diagnoseLegacyTransport = async (origin, legacyUri) => {
  const freshAgent = false;
  const keepAlive = new http.Agent({keepAlive: true, maxSockets: 1});
  const observations = [];
  observations.push(await nodeHttpProbe(origin, '/', freshAgent, 'liveness-before-fresh'));
  observations.push(await nodeHttpProbe(origin, legacyUri, freshAgent, 'legacy-fresh-socket'));
  observations.push(await nodeHttpProbe(origin, '/', freshAgent, 'liveness-after-fresh'));
  observations.push(await nodeHttpProbe(origin, '/', keepAlive, 'keepalive-seed'));
  observations.push(await nodeHttpProbe(origin, legacyUri, keepAlive, 'legacy-reused-socket'));
  observations.push(await nodeHttpProbe(origin, '/', keepAlive, 'liveness-after-reused'));
  keepAlive.destroy();
  console.log('[w6b-legacy-transport-diagnostic]', JSON.stringify(observations));
};
// 목록·카드의 미리보기는 iframe 이 아니라 <img> 다. 사전 생성이 없는 요청(사용자가 고른 조합)은 /platform/render?...&part=svg 로 컴파일된 SVG 다.
// srcOf 는 그 요청의 standalone 주소(part·w·h 를 뺀 같은 주소)를 돌려주고, SVG 가 같은 요청의 Core 결과에서 나온 것인지는 expectSameBytes 가 함께 본다.
// 시험 영역(interactive)의 iframe 은 그대로 iframe 주소를 돌려준다.
const svgOf = new Map();
const srcOf = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  // 시험 영역의 iframe 은 화면 근처에 올 때 비동기로 만들어지므로 iframe 과 img 중 먼저 생기는 쪽을 본다.
  const media = locator.locator('iframe, img').first();
  await media.waitFor({state: 'attached'});
  if (await media.evaluate(el => el.tagName) === 'IFRAME') return media.getAttribute('src');
  const img = media;
  const url = new URL(await img.getAttribute('src'), 'http://x');
  expect(url.pathname, '선택 시 컴파일되는 미리보기 주소').toBe('/platform/render');
  expect(url.searchParams.get('part')).toBe('svg');
  const size = {width: Number(url.searchParams.get('w')), height: Number(url.searchParams.get('h'))};
  const svgUrl = url.pathname + url.search;
  for (const key of ['part', 'w', 'h']) url.searchParams.delete(key);
  const standalone = url.pathname + url.search;
  svgOf.set(standalone, {svgUrl, size});
  return standalone;
};
const expectSameBytes = async (request, src, expected, diagnosticLabel = null) => {
  const uriHash = diagnosticLabel ? uriHashOf(src) : null;
  const startedAt = new Date().toISOString();
  const started = process.hrtime.bigint();
  if (diagnosticLabel) console.log('[w6b-origin-boundary]', JSON.stringify({stage: 'api-get-start', diagnosticLabel, at: startedAt, monoNs: started.toString(), uriHash}));
  let res;
  try {
    res = await request.get(src);
  } catch (error) {
    if (diagnosticLabel) console.log('[w6b-origin-boundary]', JSON.stringify({stage: 'api-get-error', diagnosticLabel, at: new Date().toISOString(), monoNs: process.hrtime.bigint().toString(), elapsedMs: Number(process.hrtime.bigint() - started) / 1e6, uriHash, errorCode: error && error.cause && error.cause.code || error && error.code || error && error.name, message: String(error && error.message || error).slice(0, 300)}));
    throw error;
  }
  const responseBody = await res.body();
  if (diagnosticLabel) console.log('[w6b-origin-boundary]', JSON.stringify({stage: 'api-get-response', diagnosticLabel, at: new Date().toISOString(), monoNs: process.hrtime.bigint().toString(), elapsedMs: Number(process.hrtime.bigint() - started) / 1e6, uriHash, status: res.status(), responseBytes: responseBody.length}));
  expect(res.status(), src).toBe(200);
  expect(responseBody, src).toEqual(bytes(expected));
  // 카드에 실제로 쓰인 SVG 도 같은 문서에서 나왔다
  const svg = svgOf.get(src);
  if (svg) {
    const r = await request.get(svg.svgUrl);
    expect(r.status(), svg.svgUrl).toBe(200);
    expect(r.headers()['content-type']).toContain('image/svg+xml');
    expect(await r.text(), svg.svgUrl).toBe(toPreviewSvg(expected, svg.size));
  }
};
const designOf = req => { const r = service.assembleDesign(req, {include: ['html', 'css', 'tokens', 'manifest', 'blueprint', 'script', 'standalone']}); if (!r.ok) throw new Error(r.errors[0].message); return r.value.candidates[0].value; };
const componentsOf = req => { const r = service.assembleComponents(req); if (!r.ok) throw new Error(r.errors[0].message); return r.value; };
const urlState = page => Object.fromEntries(new URL(page.url()).searchParams);
const expectHandoffContent = async (page, fields) => {
  await expect.poll(async () => {
    const href = await page.getByTestId('to-assemble').getAttribute('href');
    if (!href) return null;
    const params = new URL(href, page.url()).searchParams;
    if (params.get('pcv') !== '1') return null;
    return Object.fromEntries(Object.keys(fields).map(field => [field, JSON.parse(params.get(`pc_${field}`))]));
  }).toEqual(fields);
};
const chooseQueryOption = async (page, id, value, param) => {
  await page.locator(`#${id}`).click();
  await page.locator(`[data-select-popup="${id}"] [role="option"][data-value="${value}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${param}=${value}`));
};

for (const width of [390, 1280]) {
  test.describe(`${width}px`, () => {
    test.use({viewport: {width, height: width === 390 ? 844 : 900}});
    test.beforeEach(async ({page}, testInfo) => {
      page.on('requestfailed', request => {
        const url = new URL(request.url());
        console.log('[w6b-browser-request-failed]', JSON.stringify({test: testInfo.title, method: request.method(), path: url.pathname, uriHash: uriHash(url.pathname + url.search), resourceType: request.resourceType(), error: request.failure()?.errorText ?? 'unknown'}));
      });
      page.on('pageerror', error => console.log('[w6b-browser-page-error]', JSON.stringify({test: testInfo.title, error: error.message})));
    });

    test('cold default detail GET records live version and Build ID on a fresh server', async ({page, request}) => {
      const detail = await page.goto('/components/purpose/card/pricing');
      expect(detail?.status()).toBe(200);
      await expect(page.getByTestId('main-preview')).toBeVisible();
      const versionResponse = await request.get('/api/version');
      expect(versionResponse.status()).toBe(200);
      const version = await versionResponse.json();
      const expectedSha = process.env.PRODUCT_SHA;
      const expectedBuildId = readFileSync(join(import.meta.dirname, '../.next/BUILD_ID'), 'utf8').trim();
      expect(version.commitSha).toBe(expectedSha);
      expect(version.gitCommitSha).toBe(expectedSha);
      expect(version.buildId).toBe(expectedBuildId);
      console.log('[w6b-live-build-identity]', JSON.stringify({width, productSha: expectedSha, overlaySha: process.env.GITHUB_SHA, apiVersion: version, buildIdFile: expectedBuildId}));
    });

    test('시나리오 A: 팔레트 → 세트 비교 → 라이트·다크 → 거부 이유 → 추천 → Studio 조립 → 코드', async ({page, request}) => {
      await page.goto('/materials/palettes');
      await page.getByLabel('검색').fill('오션 쿨');
      const paletteCard = page.getByTestId('palette-list').locator('li a[data-palette="ocean-cool"]');
      await expect(paletteCard).toBeVisible();
      await paletteCard.click();
      await expect(page).toHaveURL(/palette=ocean-cool/);
      await expect(page.getByRole('tab', {name: '서브토큰 세트'})).toHaveAttribute('aria-selected', 'true');

      // 같은 페이지·같은 서체로 세트만 바꾼 비교가 나란히 있다
      const grid = page.getByTestId('set-list');
      const sets = await grid.locator('li[data-set]').evaluateAll(n => n.map(x => x.dataset.set));
      expect(sets.length).toBeGreaterThanOrEqual(5);
      await expect(page.getByTestId('token-preview')).toHaveAttribute('data-color-source', 'core');

      // 같은 팔레트·모드에서 호환 세트 두 개를 실제 선택하고 카드 미리보기의 색 토큰을 Core와 대조한다.
      const colorProposal = service.proposeSubtokenSets({palette: 'palette:ocean-cool'});
      expect(colorProposal.ok).toBe(true);
      const paletteCompatibleSets = await grid.locator('li[data-compatible="true"]').evaluateAll(rows => rows.map(row => row.dataset.set));
      const compatibleSets = paletteCompatibleSets.filter(set => ['light', 'dark'].every(mode => service.assembleDesign({
        purpose: 'saas-landing', candidates: 1, palette: 'palette:ocean-cool', subtokenSet: `subtoken-set:${set}`,
        typeSystem: 'type-system:doc-exp-mixed-serif', mode,
      }, {include: ['tokens']}).ok)).slice(0, 2);
      expect(compatibleSets).toHaveLength(2);
      const compareSelectedSet = async (set, mode = 'light') => {
        const card = grid.locator(`li[data-set="${set}"]`);
        if (await card.getByRole('link', {name: '이 세트 미리보기'}).count()) {
          await card.getByRole('link', {name: '이 세트 미리보기'}).click();
        }
        await expect(page).toHaveURL(new RegExp(`set=${set}(?:&|$)`));
        await expect(card).toHaveAttribute('data-selected', 'true');
        const actual = await card.getByTestId('set-color-sample').evaluate(el =>
          Object.fromEntries(Array.from(el.style).map(key => [key, el.style.getPropertyValue(key).trim()])),
        );
        const core = colorProposal.value.candidates.find(candidate => candidate.set === `subtoken-set:${set}`)?.modes[mode].vars;
        expect(core, `${set} Core 호환 결과`).toBeTruthy();
        expect(actual, `${set} ${mode} 화면의 실제 전체 색상 토큰`).toEqual(core);
      };
      await compareSelectedSet(compatibleSets[1]);
      await compareSelectedSet(compatibleSets[0]);
      const lightAction = await page.getByTestId('token-preview').evaluate(el => getComputedStyle(el).getPropertyValue('--kit-action').trim());
      expect(lightAction).not.toBe('');

      // 다크 전환은 주소가 가지고 같은 세트가 다크 요청으로 다시 그려진다
      await page.getByRole('button', {name: '다크'}).click();
      await expect(page).toHaveURL(/mode=dark/);
      await expect(page.getByTestId('token-preview')).toHaveAttribute('data-color-source', 'core');
      await compareSelectedSet(compatibleSets[0], 'dark');
      await compareSelectedSet(compatibleSets[1], 'dark');
      const darkAction = await page.getByTestId('token-preview').evaluate(el => getComputedStyle(el).getPropertyValue('--kit-action').trim());
      expect(darkAction).not.toBe('');
      expect(darkAction).not.toBe(lightAction);

      // 어울리는 서체·스타일 맥락과 조립 근거가 붙는다
      await expect(page.locator('details summary', {hasText: '적합도 근거'}).first()).toBeVisible();
      await expect(page.locator('details summary', {hasText: '조립 대비 근거'})).toBeVisible();

      // Studio 전달까지 유지할 선택 세트를 기록한다.
      const selectedSet = new URL(page.url()).searchParams.get('set');

      // 현재 선택을 유지한 채 토큰 탭으로 이동한다. Studio 링크도 실제 클릭해 같은 상태가 넘어가는지 본다.
      await page.getByRole('tab', {name: '전체 색상 토큰'}).click();
      await expect(page.getByTestId('color-token-list')).toBeVisible();
      const studioStart = page.getByRole('link', {name: 'Studio 시작'});
      await expect(studioStart).toHaveAttribute('href', new RegExp(`palette=ocean-cool.*set=${selectedSet}.*mode=dark`));
      await studioStart.click();
      await expect(page).toHaveURL(/\/studio\/assemble\?/, {timeout: 15_000});
      const handed = urlState(page);
      expect(handed).toMatchObject({purpose: 'saas-landing', palette: 'ocean-cool', set: selectedSet, mode: 'dark', step: 'swap'});
      const preview = page.getByTestId('swap-preview');
      await expect(preview).toBeVisible();
      const handedReq = {purpose: 'saas-landing', candidates: 1, palette: 'palette:ocean-cool', subtokenSet: `subtoken-set:${handed.set}`, typeSystem: `type-system:${handed.type}`, mode: 'dark'};
      await expectSameBytes(request, await srcOf(preview), designOf(handedReq).standalone);

      // 내보내기: 내려받는 코드가 서비스 결과와 같다
      await page.goto(`/studio/assemble?${new URLSearchParams({...handed, step: 'export'})}`);
      const css = await page.getByTestId('downloads').locator('a[data-part="css"]').getAttribute('href');
      const out = designOf(handedReq);
      await expectSameBytes(request, await page.getByTestId('downloads').locator('a[data-part="html"]').getAttribute('href'), out.html);
      await expectSameBytes(request, css, out.css);
      await expectSameBytes(request, await page.getByTestId('downloads').locator('a[data-part="standalone"]').getAttribute('href'), out.standalone);
      const manifestUrl = await page.getByTestId('downloads').locator('a[data-part="manifest"]').getAttribute('href');
      await expectSameBytes(request, manifestUrl, JSON.stringify(out.manifest, null, 2) + '\n');
      const manifest = await request.get(manifestUrl);
      expect(JSON.parse(await manifest.text()).platformContract).toBeTruthy();
      await page.screenshot({path: `test-results/a-${width}.png`, fullPage: true});

      // 맞지 않는 팔레트×세트는 거부 이유와 함께 보인다
      await page.goto('/materials/palettes/graphite-mono');
      const rejected = page.getByTestId('set-list').locator('li[data-set="commerce-vivid"]');
      await expect(rejected.getByRole('list', {name: '거부 사유'})).toContainText(/COLOR_CONTRAST|대비|4\.5/);

      // 내 색 시험: 후보와 거부 이유, 저장하지 않음
      await page.goto('/materials/palettes/custom');
      const rejectedSeeds = ['#0D6E8E', '#8A8F99', '#E8A100', '#2E8B57', '#C0392B', '#3B6FD6'];
      const rejectedCore = service.proposeSubtokenSets({seeds: rejectedSeeds});
      expect(rejectedCore.ok).toBe(true);
      await page.getByLabel(/hex 색상/).fill(rejectedSeeds.join(' '));
      await page.getByRole('button', {name: 'Core에 제안 요청'}).click();
      await expect(page.getByTestId('custom-result')).toBeVisible();
      await expect(page.getByTestId('custom-result')).toContainText(`호환 ${rejectedCore.value.candidates.length}개 · 거부 ${rejectedCore.value.rejected.length}개`);
      await expect(page.getByTestId('custom-result')).toContainText(/사용 불가.*사유|대비|COLOR/);
      expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('0D6E8E');
      const acceptedSeeds = rejectedSeeds.slice(0, 3);
      const acceptedCore = service.proposeSubtokenSets({seeds: acceptedSeeds});
      expect(acceptedCore.ok).toBe(true);
      await page.getByLabel(/hex 색상/).fill(acceptedSeeds.join(' '));
      await page.getByRole('button', {name: 'Core에 제안 요청'}).click();
      await expect(page).toHaveURL(/seeds=/);
      await expect(page.getByTestId('custom-result')).toBeVisible();
      await expect(page.getByTestId('custom-result')).toContainText(`호환 ${acceptedCore.value.candidates.length}개 · 거부 ${acceptedCore.value.rejected.length}개`);
    });

    test('시나리오 B: 컴포넌트(가격 카드) → 시각 패밀리·상태·콘텐츠 → 금지 조합 → 코드 → 페이지 조립', async ({page, request}) => {
      // 공개 목적 패밀리 목록과 화면의 모든 쪽을 대조한다. 가격 카드는 검색으로 바로 찾는다.
      await page.goto('/components');
      const purposes = new Set();
      const publicPurposes = [];
      let cursor;
      do {
        const listed = service.listPlatformMaterials({kind: 'purpose-family', limit: 200, ...(cursor ? {cursor} : {})});
        expect(listed.ok).toBe(true);
        publicPurposes.push(...listed.value.items);
        cursor = listed.value.nextCursor;
      } while (cursor);
      const expectedPurposes = new Set(publicPurposes.map(row => row.id.slice('purpose:'.length)));
      expect(expectedPurposes.size).toBeGreaterThan(0);
      // 목록 카드는 상세 주소(/components/purpose/<묶음>/<이름>)를 가진다. 모든 쪽을 넘기며 목적 패밀리 카드의 주소를 모은다.
      const list = page.getByTestId('components-list');
      for (let n = 1; ; n++) {
        await expect(list).not.toHaveAttribute('aria-busy', 'true');
        for (const href of await list.locator('a[href^="/components/purpose/"]').evaluateAll(els => els.map(el => el.getAttribute('href')))) purposes.add(href.replace('/components/purpose/', '').split('/').join('.'));
        const next = page.getByRole('navigation', {name: '쪽 이동'}).getByRole('button', {name: '다음'});
        if (await next.isDisabled()) break;
        await next.click();
        await expect(page).toHaveURL(new RegExp(`page=${n + 1}`));
      }
      expect([...purposes].sort()).toEqual([...expectedPurposes].sort());
      await page.goto('/components');
      await page.getByRole('searchbox', {name: '검색'}).fill('card.pricing');
      await page.getByRole('button', {name: '검색', exact: true}).click();
      const card = page.getByTestId('components-list').locator('a[href="/components/purpose/card/pricing"]');
      await expect(card).toBeVisible();
      await card.click();
      await expect(page).toHaveURL(/\/components\/purpose\/card\/pricing/);

      // 시각 패밀리 전부 비교: 칸 수는 Core 에 등록된 시각 패밀리 수와 같아야 한다(4종 고정이 아니다). 칸마다 보이는 이름이 있어야 한다.
      const registered = service.listPlatformMaterials({kind: 'family', limit: 200});
      expect(registered.ok).toBe(true);
      const compare = page.getByTestId('visual-compare');
      expect(registered.value.items.length).toBeGreaterThanOrEqual(12);
      expect(await compare.locator('li[data-visual]').count()).toBe(registered.value.items.length);
      for (const row of registered.value.items) await expect(compare.locator(`li[data-visual="${row.id.slice('family:'.length)}"] h3`)).toHaveText(row.label);
      const boldSrc = await srcOf(compare.locator('li[data-visual="bold"]'));
      const boldReq = JSON.parse(Buffer.from(new URL(boldSrc, 'http://x').searchParams.get('r'), 'base64url').toString());
      const bold = componentsOf(boldReq);
      await expectSameBytes(request, boldSrc, bold.standalone);
      expect(bold.html).toContain('data-family="bold"');
      expect(bold.html).toContain('data-purpose="card.pricing"');

      // 개별 값은 유효하지만 이 목적 패밀리에서는 금지인 상태는 미리 비활성이고 이유가 보인다
      const states = page.locator('ul[data-axis="p_state"]');
      const selected = states.getByRole('link', {name: /selected/});
      await expect(selected).toHaveAttribute('aria-disabled', 'true');
      await expect(selected).toHaveAttribute('data-reason', /상호작용 중첩|카드 전체를 선택/);
      // Core가 거부한 조합은 이유를 보여 주고 주소의 세부 선택을 유지한다
      await page.goto('/components/purpose/card/pricing?p_state=selected&visual=bold');
      await expect(page).toHaveURL(/p_state=selected/);
      await expect(page.locator('ul[data-axis="p_state"]').getByRole('link', {name: /selected/})).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('ul[data-axis="p_state"]').getByRole('link', {name: /selected/})).toHaveAttribute('data-reason', /상호작용 중첩|카드 전체를 선택/);
      await expect(page.getByTestId('assemble-pending')).toContainText(/선택한 변형·속성·콘텐츠는 바꾸지 않았습니다/);

      // Pricing 지원 조합: 실제 상세 컨트롤 클릭으로 시각·변형·속성·재료·콘텐츠를 선택한다
      await page.goto('/components');
      await page.getByRole('searchbox', {name: '검색'}).fill('card.pricing');
      await page.getByRole('button', {name: '검색', exact: true}).click();
      await page.getByTestId('components-list').locator('a[href="/components/purpose/card/pricing"]').click();
      await expect(page).toHaveURL(/\/components\/purpose\/card\/pricing/);
      await page.locator('[data-testid="controls"] a[href*="visual=bold"]').first().click();
      await expect(page).toHaveURL(/visual=bold/);
      await page.locator('[data-testid="controls"] a[href*="v_emphasis=featured"]').first().click();
      await expect(page).toHaveURL(/v_emphasis=featured/);
      await page.locator('[data-testid="controls"] a[href*="p_size=large"]').first().click();
      await expect(page).toHaveURL(/p_size=large/);
      await chooseQueryOption(page, 'q-palette', 'acid-green', 'palette');
      await chooseQueryOption(page, 'q-set', 'accent-dominant', 'set');
      await chooseQueryOption(page, 'q-type', 'doc-exp-mixed-serif', 'type');
      await page.locator('[data-testid="controls"] a[href*="mode=dark"]').click();
      await expect(page).toHaveURL(/mode=dark/);

      // 사용자 문구 적용 전 독립 상세 export 는 같은 상세 Core 응답 바이트를 낸다.
      await expect(page.getByTestId('main-preview')).toBeVisible();
      const mainSrc = await srcOf(page.getByTestId('main-preview'));
      const mainReq = JSON.parse(Buffer.from(new URL(mainSrc, 'http://x').searchParams.get('r'), 'base64url').toString());
      const main = componentsOf(mainReq);
      await expectSameBytes(request, mainSrc, main.standalone);
      const dl = page.getByRole('list', {name: '내려받기'});
      await expectSameBytes(request, await dl.getByRole('listitem').filter({hasText: 'CSS'}).locator('a').getAttribute('href'), main.css);
      await expectSameBytes(request, await dl.getByRole('link', {name: 'HTML 조각'}).getAttribute('href'), main.html);
      await expectSameBytes(request, await dl.getByRole('link', {name: '완성 HTML 문서'}).getAttribute('href'), main.standalone);
      await expectSameBytes(request, await dl.getByRole('link', {name: 'manifest(JSON)'}).getAttribute('href'), JSON.stringify(main.manifest, null, 2) + '\n');
      await expect(page.getByTestId('code-html')).toContainText('data-family="bold"');

      // 데스크톱·모바일 미리보기 전환은 주소가 가진다
      await page.getByRole('link', {name: '모바일 390'}).click();
      await expect(page).toHaveURL(/device=390/);
      await expect(page.getByTestId('main-preview').locator('iframe')).toHaveAttribute('title', /390px/);

      for (const [field, value] of [['plan', '엔터프라이즈'], ['price', '₩129,000'], ['period', '월'], ['description', '기업용 보안 및 지원'], ['features', 'SSO | 감사 로그'], ['ctaLabel', '문의하기']]) {
        await page.getByLabel(new RegExp(`^${field}`)).fill(value);
      }
      await page.getByRole('button', {name: '콘텐츠 적용'}).click();
      await expect(page.getByTestId('main-preview')).toBeVisible();
      await expectHandoffContent(page, {plan: '엔터프라이즈', features: ['SSO', '감사 로그']});

      // 이 컴포넌트로 페이지 조립
      await page.getByTestId('to-assemble').click();
      await expect(page).toHaveURL(/\/studio\/assemble\?/);
      const handed = urlState(page);
      expect(handed).toMatchObject({pcid: 'card.pricing', pcvisual: 'bold', pcv_emphasis: 'featured', pcp_size: 'large', pcp_state: 'default', palette: 'acid-green', set: 'accent-dominant', type: 'doc-exp-mixed-serif', mode: 'dark', purpose: 'saas-landing'});
      const preview = page.getByTestId('candidates').locator('li').first();
      const src = await srcOf(preview);
      const req = JSON.parse(Buffer.from(new URL(src, 'http://x').searchParams.get('r'), 'base64url').toString());
      expect(req.components).toHaveLength(3);
      expect(req.components.map(x => x.purpose)).toEqual(Array(3).fill('purpose:card.pricing'));
      expect(req.components[0]).toMatchObject({family: 'family:bold', variant: {emphasis: 'featured'}, props: {size: 'large', state: 'default'}, content: {plan: '엔터프라이즈', features: ['SSO', '감사 로그']}});
      expect(req).toMatchObject({palette: 'palette:acid-green', subtokenSet: 'subtoken-set:accent-dominant', typeSystem: 'type-system:doc-exp-mixed-serif', mode: 'dark'});
      const page1 = service.assembleDesign(req, {include: ['blueprint', 'standalone', 'html', 'css']});
      expect(page1.ok, JSON.stringify(page1.errors)).toBe(true);
      const candidate = page1.value.candidates[0];
      const html = candidate.value.standalone;
      expect(html).toContain('data-family="bold"');
      expect(html).toContain('data-purpose="card.pricing"');
      expect(html).toContain('data-emphasis="featured"');
      expect(html).toContain('엔터프라이즈');
      await expectSameBytes(request, src, html);
      const blueprint = service.compileBlueprint(candidate.value.blueprint, {include: ['html', 'css']});
      expect(blueprint.ok, JSON.stringify(blueprint.errors)).toBe(true);
      expect(blueprint.value.html).toBe(candidate.value.standalone);
      expect(blueprint.value.css).toBe(candidate.value.css);

      await page.getByTestId('candidates').locator('li').first().getByRole('link', {name: '이 후보로 계속'}).click();
      await expect(page).toHaveURL(/step=swap/);
      await expect(page.getByTestId('swap-preview')).toBeVisible();
      await expectSameBytes(request, await srcOf(page.getByTestId('swap-preview')), designOf(req).standalone);
      await page.getByRole('link', {name: '콘텐츠 수정으로'}).click();
      await expect(page).toHaveURL(/step=content/);
      await page.getByRole('link', {name: '내보내기로'}).click();
      await expect(page).toHaveURL(/step=export/);
      const exported = designOf(req);
      await expectSameBytes(request, await page.getByTestId('downloads').locator('a[data-part="html"]').getAttribute('href'), exported.html);
      await expectSameBytes(request, await page.getByTestId('downloads').locator('a[data-part="css"]').getAttribute('href'), exported.css);
      await expectSameBytes(request, await page.getByTestId('downloads').locator('a[data-part="standalone"]').getAttribute('href'), exported.standalone);

      // KPI도 Components 목록에서 실제로 열고 지원 조합을 클릭해 업무 대시보드 슬롯으로 보낸다
      await page.goto('/components');
      await page.getByRole('searchbox', {name: '검색'}).fill('card.kpi');
      await page.getByRole('button', {name: '검색', exact: true}).click();
      await page.getByTestId('components-list').locator('a[href="/components/purpose/card/kpi"]').click();
      await expect(page).toHaveURL(/\/components\/purpose\/card\/kpi/);
      await page.locator('[data-testid="controls"] a[href*="visual=bold"]').first().click();
      await expect(page).toHaveURL(/visual=bold/);
      await page.locator('[data-testid="controls"] a[href*="v_trend=spark"]').first().click();
      await expect(page).toHaveURL(/v_trend=spark/);
      await chooseQueryOption(page, 'q-palette', 'acid-green', 'palette');
      await chooseQueryOption(page, 'q-set', 'analytics', 'set');
      await chooseQueryOption(page, 'q-type', 'doc-finance-report', 'type');
      await page.locator('[data-testid="controls"] a[href*="mode=dark"]').click();
      await expect(page).toHaveURL(/mode=dark/);
      await page.getByLabel(/^label/).fill('활성 사용자');
      await page.getByLabel(/^value/).fill('12,400');
      await page.getByLabel(/^delta/).fill('+8%');
      await page.getByRole('button', {name: '콘텐츠 적용'}).click();
      await expect(page.getByTestId('main-preview')).toBeVisible();
      await expectHandoffContent(page, {label: '활성 사용자', value: '12,400', delta: '+8%'});
      await page.getByTestId('to-assemble').click();
      await expect(page).toHaveURL(/\/studio\/assemble\?/);
      const kpiState = urlState(page);
      expect(kpiState).toMatchObject({purpose: 'work-dashboard', pcid: 'card.kpi', pcvisual: 'bold', pcv_layout: 'stacked', pcv_trend: 'spark', palette: 'acid-green', set: 'analytics', type: 'doc-finance-report', mode: 'dark'});
      const kpiSrc = await srcOf(page.getByTestId('candidates').locator('li').first());
      const kpiReq = JSON.parse(Buffer.from(new URL(kpiSrc, 'http://x').searchParams.get('r'), 'base64url').toString());
      expect(kpiReq.components).toHaveLength(3);
      expect(kpiReq.components.map(x => x.purpose)).toEqual(Array(3).fill('purpose:card.kpi'));
      expect(kpiReq.components[0]).toMatchObject({family: 'family:bold', variant: {layout: 'stacked', trend: 'spark'}, props: {size: 'medium', behavior: 'static', state: 'default'}, content: {label: '활성 사용자', value: '12,400', delta: '+8%'}});
      expect(kpiReq).toMatchObject({palette: 'palette:acid-green', subtokenSet: 'subtoken-set:analytics', typeSystem: 'type-system:doc-finance-report', mode: 'dark'});
      const kpiValue = designOf(kpiReq);
      expect(kpiValue.html).toContain('data-purpose="card.kpi"');
      expect(kpiValue.html).toContain('data-layout="stacked"');
      expect(kpiValue.html).toContain('활성 사용자');
      await expectSameBytes(request, kpiSrc, kpiValue.standalone);
      const kpiBlueprint = service.compileBlueprint(kpiValue.blueprint, {include: ['html', 'css']});
      expect(kpiBlueprint.ok, JSON.stringify(kpiBlueprint.errors)).toBe(true);
      expect(kpiBlueprint.value.html).toBe(kpiValue.standalone);
      await page.getByTestId('candidates').locator('li').first().getByRole('link', {name: '이 후보로 계속'}).click();
      await expect(page).toHaveURL(/step=swap/);
      await expect(page.getByTestId('swap-preview')).toBeVisible();
      await expectSameBytes(request, await srcOf(page.getByTestId('swap-preview')), kpiValue.standalone);
      await page.getByRole('link', {name: '콘텐츠 수정으로'}).click();
      await expect(page).toHaveURL(/step=content/);
      await page.getByRole('link', {name: '내보내기로'}).click();
      await expect(page).toHaveURL(/step=export/);
      await expectSameBytes(request, await page.getByTestId('downloads').locator('a[data-part="standalone"]').getAttribute('href'), kpiValue.standalone);

      // 예전 base-only Studio URL은 purpose component로 승격되지 않는다.
      await page.goto('/studio/assemble?purpose=saas-landing&component=card-surface&cvisual=bold&ctitle=Legacy&step=compare');
      const legacySrc = await srcOf(page.getByTestId('candidates').locator('li').first());
      const legacyReq = JSON.parse(Buffer.from(new URL(legacySrc, 'http://x').searchParams.get('r'), 'base64url').toString());
      expect(legacyReq.components).toHaveLength(3);
      expect(legacyReq.components.every(x => x.base === 'base-component:card-surface' && !x.purpose)).toBe(true);
      const designStarted = process.hrtime.bigint();
      const legacyExpected = designOf(legacyReq).standalone;
      console.log('[w6b-origin-boundary]', JSON.stringify({stage: 'designOf-complete', diagnosticLabel: 'legacy-1280', at: new Date().toISOString(), monoNs: process.hrtime.bigint().toString(), durationMs: Number(process.hrtime.bigint() - designStarted) / 1e6, uriHash: uriHashOf(legacySrc), expectedBytes: Buffer.byteLength(legacyExpected, 'utf8')}));
      try {
        await expectSameBytes(request, legacySrc, legacyExpected, 'legacy-1280');
      } catch (error) {
        await diagnoseLegacyTransport(new URL(page.url()).origin, legacySrc);
        throw error;
      }

      // Core가 거부한 KPI 조합은 상세에서 값을 그대로 보이고 이유를 전달한다
      await page.goto('/components/purpose/card/kpi?visual=soft&v_layout=inline&v_trend=spark&c_label=사용자&c_value=4');
      await expect(page).toHaveURL(/visual=soft.*v_layout=inline.*v_trend=spark/);
      await expect(page.locator('[data-testid="controls"] ul[data-axis="v_trend"] a[href*="v_trend=spark"]')).toHaveAttribute('aria-current', 'true');
      await expect(page.getByTestId('assemble-pending')).toContainText(/P_PURPOSE_COMBO/);
      await expect(page.getByTestId('to-assemble')).toHaveCount(0);

      // 아이콘 버튼은 실제 페이지 슬롯이 받지 않으므로 Core 거절 근거를 보여 준다
      await page.goto('/components/purpose/button/icon');
      await expect(page.getByTestId('assemble-pending')).toContainText(/P_PAGE_SLOT/);
      await expect(page.getByTestId('to-assemble')).toHaveCount(0);
    });

    test('시나리오 C: 대시보드 목적 → 방향 → 후보(이유·막힘) → 재료 교체 → 콘텐츠 → 내보내기, 덮어쓰기 전 영향', async ({page, request}) => {
      await page.goto('/studio');
      await page.evaluate(() => localStorage.clear());
      await page.goto('/studio');
      await page.getByTestId('start-purposes').getByRole('link', {name: /업무 대시보드/}).click();
      await expect(page).toHaveURL(/purpose=work-dashboard.*step=direction|step=direction.*purpose=work-dashboard/);

      // 디자인 방향: 추천 이유와 함께
      const dirs = page.getByTestId('direction-grid').locator('li[data-style]');
      expect(await dirs.count()).toBeGreaterThanOrEqual(3);
      const usable = dirs.filter({has: page.getByRole('link', {name: '이 방향으로 계속'})}).first();
      await expect(usable.locator('ul[class*="reasons"] li').first()).not.toBeEmpty();
      await usable.getByRole('link', {name: '이 방향으로 계속'}).click();
      await expect(page.getByTestId('step-bar').locator('[aria-current="step"]')).toContainText('후보 비교');

      // 후보 비교: 후보 여러 개, 추천 이유, 품질 검사, 막힌 후보
      const cands = page.getByTestId('candidates').locator('li[data-rank]');
      expect(await cands.count()).toBeGreaterThanOrEqual(3);
      await expect(cands.first().locator('ul[class*="reasons"] li').first()).not.toBeEmpty();
      await expect(cands.first()).toContainText('품질 검사 통과');
      await expect(page.getByTestId('blocked')).toBeVisible();
      const second = cands.nth(1);
      const secondSrc = await srcOf(second);
      const secondReq = JSON.parse(Buffer.from(new URL(secondSrc, 'http://x').searchParams.get('r'), 'base64url').toString());
      const set4 = service.assembleDesign({...secondReq}, {include: ['standalone']});
      await expectSameBytes(request, secondSrc, set4.value.candidates[1].value.standalone);
      await second.getByRole('link', {name: '이 후보로 계속'}).click();
      await expect(page).toHaveURL(/step=swap/);

      // 재료 교체: 화면이 실제로 바뀐다(출력 바이트가 달라진다)
      const before = await srcOf(page.getByTestId('swap-preview'));
      const beforeHtml = await (await request.get(before)).text();
      const state = urlState(page);
      const other = state.palette === 'forest-green' ? 'sunrise-warm' : 'forest-green';
      await pick(page, page.locator('#s-palette'), other);
      await expect(page).toHaveURL(new RegExp(`palette=${other}`));
      const after = await srcOf(page.getByTestId('swap-preview'));
      expect(after).not.toBe(before);
      const afterHtml = await (await request.get(after)).text();
      expect(afterHtml).not.toBe(beforeHtml);
      // 맞지 않는 서체는 고르기 전에 비활성이고 이유가 있다
      await page.locator('#s-type').click();
      const disabled = page.getByRole('listbox').locator('[role="option"][aria-disabled="true"]').first();
      await expect(disabled).toBeVisible();
      await page.keyboard.press('Escape');
      // 뒤로 가기는 직전 재료 선택으로 돌아간다
      await page.getByTestId('undo-step').click();
      await expect(page).toHaveURL(new RegExp(`palette=${state.palette}(&|$)`));

      // 콘텐츠 수정
      await page.getByRole('link', {name: '콘텐츠 수정으로'}).click();
      await page.getByLabel('제목').fill('우리 팀 운영 현황');
      await page.getByRole('button', {name: '콘텐츠 적용'}).click();
      await expect(page).toHaveURL(/c_title=/);
      const contentSrc = await srcOf(page.getByTestId('content-preview'));
      const contentReq = JSON.parse(Buffer.from(new URL(contentSrc, 'http://x').searchParams.get('r'), 'base64url').toString());
      expect(contentReq.content.title).toBe('우리 팀 운영 현황');
      const contentOut = designOf(contentReq);
      expect(contentOut.html).toContain('우리 팀 운영 현황');
      await expectSameBytes(request, contentSrc, contentOut.standalone);

      // 사용자 편집을 덮어쓰기 전에 변경 범위를 보여 준다
      await page.getByTestId('step-bar').getByRole('link', {name: /1\. 페이지 유형/}).click();
      await page.getByTestId('purpose-grid').locator('li[data-purpose="editorial-docs"]').getByRole('link').click();
      const panel = page.getByTestId('impact-panel');
      await expect(panel).toBeVisible();
      await expect(panel.getByTestId('impact-kept')).toContainText(/1곳 중 \d곳/);
      await expect(panel.getByTestId('impact-dropped')).toBeVisible();
      await panel.getByRole('link', {name: '취소'}).click();
      expect(urlState(page).purpose).toBe('work-dashboard');

      // 내보내기: 내려받는 코드가 서비스 결과와 같고 검사 결과를 보인다
      await page.goto(`/studio/assemble?${new URLSearchParams({...urlState(page), step: 'export'})}`);
      await expect(page.getByTestId('checks')).toContainText('통과');
      const exportReq = {...contentReq, candidates: 1};
      const exported = designOf(exportReq);
      await expectSameBytes(request, await page.getByTestId('downloads').locator('a[data-part="standalone"]').getAttribute('href'), exported.standalone);
      await expectSameBytes(request, await page.getByTestId('downloads').locator('a[data-part="css"]').getAttribute('href'), exported.css);
      await expect(page.getByTestId('why').locator('li').first()).toBeVisible();
    });
  });
}

test.describe('Explore 플랫폼 조립 사례', () => {
  test('네 가지 페이지 유형이 서로 다른 재료로 조립되어 Studio 로 이어진다', async ({page, request}) => {
    await page.goto('/explore');
    const cases = page.getByTestId('platform-cases').locator('li[data-case]');
    expect(await cases.count()).toBeGreaterThanOrEqual(4);
    const purposes = new Set();
    const palettes = new Set();
    for (const li of await cases.all()) {
      const href = await li.getByRole('link').getAttribute('href');
      const q = new URL(href, 'http://x').searchParams;
      purposes.add(q.get('purpose'));
      palettes.add(q.get('palette'));
    }
    expect([...purposes].sort()).toEqual(['commerce', 'editorial-docs', 'saas-landing', 'work-dashboard']);
    expect(palettes.size).toBeGreaterThanOrEqual(5);
    await cases.first().getByRole('link').click();
    await expect(page).toHaveURL(/\/studio\/assemble\?.*step=swap/);
    await expect(page.getByTestId('swap-preview')).toBeVisible();
    const src = await srcOf(page.getByTestId('swap-preview'));
    expect((await request.get(src)).status()).toBe(200);
  });
});

test.describe('Materials: 기타 재료와 타이포 비교', () => {
  test('타이포 시스템 비교는 같은 샘플을 시스템마다 조립하고 맥락이 맞지 않으면 이유를 보인다', async ({page, request}) => {
    await page.goto('/materials/typography?with=doc-essay,work-console&sample=doc');
    const grid = page.getByTestId('type-grid');
    await expect(grid.locator('li[data-system="doc-essay"] img')).toBeVisible();
    // 기본 보기(문서 샘플·라이트·1280)는 빌드 시점에 Core 출력으로 만든 정적 파일이다. 그 파일은 같은 요청의 서비스 결과와 바이트가 같다.
    const box = grid.locator('li[data-system="doc-essay"] [data-preview]');
    await expect(box).toHaveAttribute('data-preview', 'static');
    const staticSrc = await box.locator('img').getAttribute('src');
    const req = typeRequest('type-system:doc-essay');
    expect(req.content.title).toContain('Getting Started');
    const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '../../../site/previews/previews-data.json'), 'utf8'));
    const item = manifest.items[staticSrc.replace(/^\/previews\/|\.svg$/g, '')];
    expect(item.id).toBe('type-system:doc-essay');
    expect(await (await request.get(staticSrc)).text()).toBe(toPreviewSvg(designOf(req).standalone, {width: 1280, height: 800, title: item.title}));
    await expect(grid.locator('li[data-system="work-console"] [role="status"]')).toContainText('Core가 이 조합을 허용하지 않습니다.');
    // 카탈로그에서 두 시스템을 직접 선택하고 같은 에디토리얼 입력으로 Core 출력을 대조한다.
    await page.goto('/materials/typography');
    const choices = page.getByRole('list', {name: '타이포 시스템 선택'});
    const essayChoice = choices.getByRole('link', {name: '+ 에세이'});
    await expect(essayChoice).toBeVisible();
    await essayChoice.click();
    await expect(page).toHaveURL(/with=doc-essay/, {timeout: 15_000});
    const magazineChoice = choices.getByRole('link', {name: '+ 매거진 에디토리얼'});
    await expect(magazineChoice).toBeVisible();
    await magazineChoice.click();
    await expect(page).toHaveURL(/with=doc-essay%2Cdoc-magazine/, {timeout: 15_000});
    await page.getByRole('group', {name: '비교할 콘텐츠'}).getByRole('link', {name: '에디토리얼'}).click();
    await expect(page).toHaveURL(/scenario=editorial/);
    await page.getByRole('group', {name: '비교 화면 폭'}).getByRole('link', {name: '모바일 390'}).click();
    await expect(page).toHaveURL(/with=doc-essay%2Cdoc-magazine.*scenario=editorial.*width=390/);
    const typeCards = page.getByTestId('type-grid').locator('li[data-system]');
    await expect(typeCards).toHaveCount(2);
    for (const id of ['doc-essay', 'doc-magazine']) {
      const selectedCard = page.getByTestId('type-grid').locator(`li[data-system="${id}"]`);
      const req = JSON.parse(await selectedCard.getAttribute('data-request'));
      expect(req).toMatchObject({purpose: SCENARIOS.editorial.purpose, content: SCENARIOS.editorial.content, typeSystem: `type-system:${id}`});
      const src = await srcOf(selectedCard);
      await expectSameBytes(request, src, designOf(req).standalone);
    }

    // 호환되지 않는 운영 콘솔도 실제로 선택해 Core의 불가 이유를 확인한다.
    await choices.getByRole('link', {name: '+ 운영 콘솔'}).click();
    await expect(page).toHaveURL(/with=doc-essay%2Cdoc-magazine%2Cwork-console/);
    const rejectedConsole = page.getByTestId('type-grid').locator('li[data-system="work-console"]');
    await expect(rejectedConsole.getByRole('status')).toContainText('Core가 이 조합을 허용하지 않습니다.');
    await expect(rejectedConsole.getByRole('status')).toContainText(/article 맥락용이 아닙니다/);
    await expect(rejectedConsole.getByRole('status')).toContainText(/dashboard/);

    // 기존 대시보드 샘플의 현재 이름인 ERP 대시보드로 전환한다.
    await page.getByRole('group', {name: '비교할 콘텐츠'}).getByRole('link', {name: 'ERP 대시보드'}).click();
    await expect(page).toHaveURL(/scenario=erp.*width=390/, {timeout: 15_000});
    const erpCard = page.getByTestId('type-grid').locator('li[data-system="work-console"]');
    const erpReq = JSON.parse(await erpCard.getAttribute('data-request'));
    expect(erpReq).toMatchObject({purpose: SCENARIOS.erp.purpose, content: SCENARIOS.erp.content, typeSystem: 'type-system:work-console'});
    const erpPreview = erpCard.locator('img');
    await expect(erpPreview).toBeVisible();
    await expect(erpPreview).toHaveAttribute('alt', /ERP 대시보드/);
    await erpPreview.scrollIntoViewIfNeeded();
    await expect.poll(() => erpPreview.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  });

  test('표면·모션·배경·미디어·상태 패턴 재료는 실제 렌더로 보이고 안 맞는 것은 이유를 보인다', async ({page, request}) => {
    await page.goto('/materials/styles?kind=surface');
    const other = page.getByTestId('other-materials');
    expect(await other.locator('li[data-material]').count()).toBe(5);
    const first = other.locator('li[data-material]:not(:has(.note))').first();
    const src = await srcOf(first);
    const req = JSON.parse(Buffer.from(new URL(src, 'http://x').searchParams.get('r'), 'base64url').toString());
    expect(req.surface).toMatch(/^surface:/);
    const html = designOf(req).standalone;
    await expectSameBytes(request, src, html);
    expect(html).toMatch(/data-surface="/);
    await page.goto('/materials/styles?kind=state-pattern');
    expect(await page.getByTestId('other-materials').locator('li[data-material]').count()).toBe(8);
    await page.goto('/materials/styles?kind=background&purpose=commerce');
    await expect(page.getByTestId('other-materials').getByText(/commerce 맥락용이 아닙니다/).first()).toBeVisible();
  });
});
