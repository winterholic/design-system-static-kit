// 브라우저 레이아웃 검사(B단계): 공개 페이지 전체를 320·360·390·768·1024·1280·1440·1600px 8개 폭에서 역할 기반으로 잰다.
// 검사기 자체와 픽스처 증명은 루트 e2e/layout-quality.spec.mjs, 규칙 설명은 docs/layout-quality.md.
import {expect, test} from '@playwright/test';
import {checkPage, checkUrls, discoverPaths, loadPrerenderRoutes, assertScanCoverage, buildScanEvidence, formatReport, summarize, DEFAULT_WIDTHS, REQUEST_WIDTHS} from '../../../scripts/layout-quality/run.mjs';
import {EXEMPTIONS} from './layout-quality.exemptions.mjs';

const REQUEST_VIEW = [
  {label: '대표 색상 세트', path: '/materials/color?palette=static-kit&set=wellness-calm&mode=light&tab=sets&page=1'},
  {label: 'Foundations 기본', path: '/materials/foundations'},
  {label: 'Foundations Spacing', path: '/materials/foundations?category=spacing'},
  {label: 'Foundations Motion', path: '/materials/foundations?category=motion'},
];
// 공개 목록 페이지에서 한 단계 아래 링크를 따라가 페이지 집합을 만든다(문서·컴포넌트·Explore 상세 포함). 내부 QA(/dev)·API·정적 산출물 경로는 제외한다.
const SEEDS = ['/', '/explore', '/explore?page=2', '/components', '/docs', '/docs/integrations', '/docs/guide/principles', '/studio', '/materials', '/materials/color', '/materials/typography', '/materials/typography?preset=erp', '/materials/typography?preset=document', '/materials/typography?preset=marketing', '/materials/foundations', '/materials/foundations/radius', '/materials/foundations/density', '/materials/foundations/elevation', '/materials/foundations/icon'];

test('문서 목록에서 기존 레이아웃 문서를 열고 목차로 이동한다', async ({page}) => {
  await page.setViewportSize({width: 320, height: 900});
  await page.goto('/docs');
  await page.getByRole('link', {name: '레이아웃', exact: true}).click();
  await expect(page).toHaveURL(/\/docs\/layout\.html$/);
  await expect(page.getByRole('heading', {level: 1})).toBeVisible();

  const tocLink = page.getByRole('navigation', {name: '목차'}).getByRole('link').first();
  const fragment = await tocLink.getAttribute('href');
  expect(fragment).toMatch(/^#.+/);
  const target = page.locator('[id=' + JSON.stringify(decodeURIComponent(fragment.slice(1))) + ']');
  await tocLink.click();
  await expect.poll(() => decodeURIComponent(new URL(page.url()).hash)).toBe(decodeURIComponent(fragment));
  await expect(target).toBeInViewport();
});

test('공개 페이지 전체가 8개 폭에서 줄바꿈·잘림·넘침·상단 바 정렬 검사를 통과한다(면제는 사유 있는 것만)', async ({page, baseURL, browser}, testInfo) => {
  test.setTimeout(1_800_000);
  const manifest = new URL('../.next/prerender-manifest.json', import.meta.url);
  const manifestPaths = loadPrerenderRoutes(manifest);
  const paths = await discoverPaths(page, baseURL, SEEDS, {manifest});
  expect(paths.length, '검사한 공개 페이지 수').toBeGreaterThan(100);
  expect(paths, '공개 경로 중복').toHaveLength(new Set(paths).size);
  const uniquePaths = new Set(paths);
  expect(SEEDS.filter(path => !uniquePaths.has(path)), '시작 경로 누락').toEqual([]);
  expect(manifestPaths.filter(path => !uniquePaths.has(path)), '공개 빌드 경로 누락').toEqual([]);
  const urls = paths.map(p => new URL(p, baseURL).href);
  // Two isolated browser lanes keep full URL × viewport coverage and deterministic evidence.
  const results = await checkUrls(browser, urls, {widths: DEFAULT_WIDTHS, exemptions: EXEMPTIONS, concurrency: process.env.CI ? 2 : 1});
  assertScanCoverage(urls, results, DEFAULT_WIDTHS);
  const sum = summarize(results, {failOn: 'warn'});
  console.log(`layout-quality: pages=${paths.length} widths=${DEFAULT_WIDTHS} ${JSON.stringify({bySeverity: sum.bySeverity, exempt: sum.exempt, scanned: sum.scanned})}`);
  const evidence = buildScanEvidence({paths, manifestPaths, results, summary: sum});
  await testInfo.attach('layout-quality-summary', {
    contentType: 'application/json',
    body: JSON.stringify(evidence, null, 2),
  });
  const active = results.map(r => ({...r, findings: r.findings.filter(f => !f.exempt && f.severity !== 'info')}));
  expect(formatReport(active), '미면제 발견').toBe('');
  expect(sum.pass).toBe(true);
  // 대상이 없어서 통과한 것이 아니다.
  expect(sum.scanned.text).toBeGreaterThan(10_000);
  expect(sum.scanned.wrap).toBeGreaterThan(1_000);
  expect(sum.scanned.bar).toBeGreaterThan(100);
});

test('요청 §12.5 대표 색상·Foundations의 제목과 짧은 표 항목이 6개 요청 폭에서 줄바꿈되지 않는다', async ({page, baseURL}) => {
  test.setTimeout(120_000);
  for (const width of REQUEST_WIDTHS) {
    await page.setViewportSize({width, height: 900});
    for (const view of REQUEST_VIEW) {
      await page.goto(new URL(view.path, baseURL).href);
      if (view.label === '대표 색상 세트') {
        const titles = page.locator('[class*="previewTop"] h4');
        const sizes = await titles.evaluateAll(nodes => nodes.map(node => Number.parseFloat(getComputedStyle(node).fontSize)));
        expect(sizes.length, `${view.label} @${width}px 미리보기 제목 수`).toBeGreaterThan(0);
        expect(sizes.every(size => size >= 16), `${view.label} @${width}px 제목 크기 ${sizes}`).toBe(true);
        continue;
      }

      const title = page.locator('#foundation-category-title');
      await expect(title, `${view.label} @${width}px 제목`).toHaveCount(1);
      const titleSize = await title.evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize));
      expect(titleSize, `${view.label} @${width}px 제목 크기`).toBeGreaterThanOrEqual(16);

      const labels = await page.locator('[data-category-panel] table th, [data-category-panel] table td').evaluateAll(nodes => nodes
        .map(node => ({node, text: node.textContent.trim()}))
        .filter(({text}) => ['padding-block', '시간·곡선·지연', 'reduced-motion', 'popover-enter', 'modal-enter', 'drawer-enter', 'toast-enter'].includes(text))
        .map(({node, text}) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          const tops = [...new Set([...range.getClientRects()].map(rect => Math.round(rect.top)))];
          return {text, lines: tops.length};
        }));
      expect(labels.length, `${view.label} @${width}px 짧은 표 항목 수`).toBe(view.label === 'Foundations Motion' ? 6 : 2);
      expect(labels.filter(label => label.lines !== 1), `${view.label} @${width}px 줄바꿈된 표 항목`).toEqual([]);
    }
  }
});

test.describe('홈 제목·리드·전시 영역', () => {
  test('수정 전에 잡히던 폭 상한 문제가 8개 폭 모두에서 없다', async ({page}) => {
    await page.goto('/');
    const results = await checkPage(page, {widths: DEFAULT_WIDTHS, label: '/', exemptions: EXEMPTIONS});
    const bad = results.flatMap(r => r.findings).filter(f => !f.exempt && /^(HEADING|LEAD|DESC|SHORT_TEXT|BODY|LABEL|CONTROL|BAR|CLIP|OVERFLOW)/.test(f.code));
    expect(formatReport([{findings: bad}])).toBe('');
    for (const r of results) {
      expect(r.roles.heading, `${r.width}px heading 역할을 훑음`).toBeGreaterThan(0);
      expect(r.roles.lead, `${r.width}px lead`).toBeGreaterThanOrEqual(1);
      expect(r.scanned.text, `${r.width}px 전시 화면 텍스트`).toBeGreaterThanOrEqual(20);
    }
  });

  test('1280px에서 제목·리드·전시 목록이 사용 가능한 폭을 쓴다(줄이 폭 상한 때문에 접히지 않는다)', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await page.goto('/');
    const box = async sel => page.locator(sel).first().evaluate(el => { const r = el.getBoundingClientRect(), p = el.parentElement.getBoundingClientRect(); return r.width / p.width; });
    expect(await box('h1.page-title')).toBeGreaterThan(0.95);
    expect(await box('p.page-lead')).toBeGreaterThan(0.95);
    const gallery = page.getByTestId('home-exhibition');
    const cards = gallery.locator('[data-design]');
    await expect(cards).toHaveCount(7);
    expect(await cards.first().locator('..').evaluate(el => el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width)).toBeGreaterThan(0.9);
  });
});

// Regression from Web #420: the same narrow recommendation copy appeared on
// hundreds of typography URLs and a 13rem inspector squeezed full sentences.
test('layout-quality regression: recommendation notice and inspection reasons remain readable',async({page})=>{
  test.setTimeout(120_000);
  for(const [path,widths] of [
    ['/materials/typography?system=doc-essay&view=specimen',[320,390]],
    ['/studio/assemble?purpose=saas-landing&type=mkt-launch&step=swap',[1024,1280,1600]],
    ['/studio/assemble?purpose=work-dashboard&type=tech-erp&step=swap',[1280]],
  ]){
    await page.goto(path);
    const results=await checkPage(page,{widths,label:path,exemptions:EXEMPTIONS});
    const relevant=results.flatMap(r=>r.findings).filter(f=>!f.exempt&&['BODY_NARROW_COLUMN','BODY_ORPHAN'].includes(f.code)&&/relatedPanel|studio-swap-inspector|s-family-hint/.test(f.locator));
    expect(formatReport([{findings:relevant}])).toBe('');
  }
});
