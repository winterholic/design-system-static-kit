/** 레이아웃 검사기 실행기. 열린 페이지(또는 HTML 문자열)를 여러 폭에서 layoutProbe로 재고, 면제를 적용해 요약한다.
 *
 *  라이브러리
 *    checkPage(page, {widths, options, exemptions, label})  이미 연 페이지를 폭마다 잰다.
 *    checkHtml(page, html, opts)                            setContent로 연 HTML(컴파일된 Blueprint 결과 등)을 잰다.
 *    checkUrls(browser, urls, opts)                         여러 URL을 새 페이지로 잰다.
 *    summarize(results), formatReport(results)              통과 판정과 사람이 읽는 표.
 *  CLI
 *    node scripts/layout-quality/run.mjs --base http://127.0.0.1:4310 --paths /,/docs --widths 320,360,390,768,1024,1280,1440,1600 [--crawl] [--exemptions file.mjs] [--json out.json] [--fail-on error|warn]
 *    node scripts/layout-quality/run.mjs --file out/my-page/index.html
 */
import {readFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {layoutProbe, LAYOUT_OPTIONS} from './probe.mjs';

export const REQUEST_WIDTHS = [320, 390, 768, 1024, 1280, 1440];
export const LEGACY_WIDTHS = [360, 768, 1280, 1600];
export const DEFAULT_WIDTHS = [320, 360, 390, 768, 1024, 1280, 1440, 1600];
const SEVERITY_ORDER = {error: 3, warn: 2, info: 1};

/** Next 내부 경로·내부 QA·/render 및 비문서 정적 파일을 배제하는 명시적 필터 */
export const DEFAULT_EXCLUDE_ROUTE = /^\/(api|dev|_next|_global-error|_not-found|examples|gallery|v1|test-lab|src)(\/|$)|\.(json|png|svg|css|js|txt|xml|ico)$|\/render(\/|$)|^\/_/;

export function mergeOptions(overrides = {}) {
  const o = LAYOUT_OPTIONS, t = o.thresholds, x = overrides.thresholds ?? {};
  const thresholds = {...t};
  for (const k of Object.keys(t)) thresholds[k] = typeof t[k] === 'object' && !Array.isArray(t[k]) ? {...t[k], ...(x[k] ?? {})} : (x[k] ?? t[k]);
  return {...o, ...overrides, selectors: {...o.selectors, ...(overrides.selectors ?? {})}, thresholds};
}

/** 면제 {code, page?, locator?, text?, reason}. reason이 없으면 던진다: 사유 없는 면제는 허용하지 않는다. */
export function applyExemptions(findings, exemptions = [], pageLabel = '') {
  for (const e of exemptions) if (!e.reason || !String(e.reason).trim()) throw new Error(`면제에 reason이 없습니다: ${JSON.stringify(e)}`);
  const re = (v, s) => v instanceof RegExp ? v.test(s) : String(s).includes(v);
  return findings.map(f => {
    if (f.exempt) return {...f, exempted: true};
    const hit = exemptions.find(e => e.code === f.code && (!e.page || re(e.page, pageLabel)) && (!e.locator || re(e.locator, f.locator)) && (!e.text || re(e.text, f.text ?? '')) && (!e.width || e.width === f.width));
    return hit ? {...f, exempt: hit.reason, exempted: true} : f;
  });
}

/** 폭을 바꾼 직후에는 ResizeObserver·상태 갱신으로 레이아웃이 한 번 더 움직일 수 있다(예: 크기에 맞춰 줄이는 미리보기 iframe).
 *  요소 위치 서명이 두 번 연속 같을 때까지 기다린다(최대 maxMs). 고정 대기는 느린 서버에서 이전 폭의 배치를 재게 된다. */
export async function settleLayout(page, {maxMs = 4000, stepMs = 60} = {}) {
  await page.evaluate(async ({maxMs, stepMs}) => {
    await document.fonts?.ready;
    const sig = () => { let h = document.documentElement.scrollWidth * 31 + document.documentElement.scrollHeight; let n = 0; for (const el of document.body.querySelectorAll('*')) { const r = el.getBoundingClientRect(); h = (h * 33 + Math.round(r.right * 2) * 7 + Math.round(r.bottom * 2)) | 0; if (++n >= 2500) break; } return h; };
    let prev = sig(), same = 0; const t0 = performance.now();
    while (same < 2 && performance.now() - t0 < maxMs) { await new Promise(r => setTimeout(r, stepMs)); const s = sig(); same = s === prev ? same + 1 : 0; prev = s; }
  }, {maxMs, stepMs});
}

export async function checkPage(page, {widths = DEFAULT_WIDTHS, options, exemptions = [], label = page.url(), height = 900} = {}) {
  const opts = mergeOptions(options), out = [];
  for (const width of widths) {
    await page.setViewportSize({width, height});
    await settleLayout(page);
    const r = await page.evaluate(layoutProbe, opts);
    const findings = applyExemptions(r.findings.map(f => ({...f, width, page: label})), exemptions, label);
    out.push({page: label, width, findings, scanned: r.scanned, roles: r.roles, counts: r.counts});
  }
  return out;
}

export async function checkHtml(page, html, opts = {}) {
  await page.setContent(html, {waitUntil: 'load'});
  return checkPage(page, {label: opts.label ?? 'inline-html', ...opts});
}

export async function checkUrls(browser, urls, {context, concurrency = 1, ...opts} = {}) {
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error('layout scan concurrency must be a positive integer');
  if (context && concurrency !== 1) throw new Error('a supplied browser context requires sequential layout scanning');
  // Independent lanes own their browser contexts. Preserve the original URL order
  // even when navigation or measurement completes out of order.
  const slots = new Array(urls.length);
  let next = 0;
  async function lane() {
    const ctx = context ?? await browser.newContext();
    try {
      const page = await ctx.newPage();
      for (let i = next++; i < urls.length; i = next++) {
        const url = urls[i];
        const res = await page.goto(url, {waitUntil: 'load'});
        if (!res || res.status() >= 400) {
          slots[i] = [{page: url, width: 0, findings: [{code: 'PAGE_LOAD', severity: 'error', page: url, width: 0, locator: 'document', text: '', evidence: {status: res?.status() ?? null}, suggestion: '경로가 열리는지 확인한다.'}], scanned: {}, roles: {}, counts: {}}];
          continue;
        }
        slots[i] = await checkPage(page, {label: url, ...opts});
      }
    } finally { if (!context) await ctx.close(); }
  }
  const outcomes = await Promise.allSettled(Array.from({length: Math.min(concurrency, urls.length)}, lane));
  const failure = outcomes.find(outcome => outcome.status === 'rejected');
  if (failure) throw failure.reason;
  return slots.flat();
}

/** 검사 대상 URL마다 요청한 각 폭의 결과가 정확히 하나 있고, 그 측정이 비어 있지 않은지 확인한다. */
export function assertScanCoverage(urls, results, widths = DEFAULT_WIDTHS) {
  const duplicates = values => values.filter((value, index) => values.indexOf(value) !== index);
  const duplicateUrls = duplicates(urls);
  if (duplicateUrls.length) throw new Error(`검사 URL 중복: ${[...new Set(duplicateUrls)].join(', ')}`);
  const duplicateWidths = duplicates(widths);
  if (duplicateWidths.length) throw new Error(`검사 폭 중복: ${[...new Set(duplicateWidths)].join(', ')}`);

  const key = (page, width) => `${page}\u0000${width}`;
  const expected = new Set(urls.flatMap(page => widths.map(width => key(page, width))));
  const counts = new Map();
  const unexpected = [];
  for (const result of results) {
    const pair = key(result.page, result.width);
    if (!expected.has(pair)) unexpected.push(`${result.page} @${result.width}px`);
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  }

  const missing = [...expected].filter(pair => !counts.has(pair)).map(pair => {
    const [page, width] = pair.split('\u0000');
    return `${page} @${width}px`;
  });
  const repeated = [...counts].filter(([, count]) => count > 1).map(([pair, count]) => {
    const [page, width] = pair.split('\u0000');
    return `${page} @${width}px (${count}회)`;
  });
  if (missing.length || repeated.length || unexpected.length) {
    throw new Error(`URL·폭 조합은 정확히 한 번 검사해야 합니다. 누락: ${missing.join(', ') || '없음'}; 중복: ${repeated.join(', ') || '없음'}; 대상 밖: ${unexpected.join(', ') || '없음'}`);
  }

  const empty = results.filter(({scanned}) => !scanned || !(scanned.text > 0) || !Object.values(scanned).some(value => Number.isFinite(value) && value > 0));
  if (empty.length) throw new Error(`비어 있는 계측: ${empty.map(({page, width}) => `${page} @${width}px`).join(', ')}`);
  return results.length;
}

/** 경로 목록에서 공개 페이지만 남긴다 */
export function filterPublicRoutes(routes, {exclude = DEFAULT_EXCLUDE_ROUTE} = {}) {
  return routes.filter(r => Boolean(r) && !exclude.test(r));
}

export const MANIFEST_BASE_URL = 'http://localhost';

/** prerender manifest 라우트 키가 고정 로컬 기준 URL에 대해 origin과 pathname을 유지하고 query/hash가 없는 유효한 절대 pathname인지 검사한다 */
export function isValidPrerenderRouteKey(key, baseUrl = MANIFEST_BASE_URL) {
  if (typeof key !== 'string' || !key.startsWith('/') || key.startsWith('//') || /\s/.test(key)) {
    return false;
  }
  try {
    const url = new URL(key, baseUrl);
    const baseOrigin = new URL(baseUrl).origin;
    return url.origin === baseOrigin && url.pathname === key && !url.search && !url.hash;
  } catch {
    return false;
  }
}

/** Next prerender-manifest.json(파일 경로, URL, 파싱된 객체)에서 공개 빌드 정적 경로 목록을 읽는다.
 *  manifest 가 주어졌는데 파일 누락·잘못된 JSON·routes 누락/구조 오류·상대 경로/비정상 키·빈 공개 정적 경로이면 원인과 대상을 명시한 오류를 던진다. */
export function loadPrerenderRoutes(manifest, {exclude = DEFAULT_EXCLUDE_ROUTE} = {}) {
  if (manifest === undefined || manifest === null) return [];
  const label = typeof manifest === 'string'
    ? manifest
    : manifest instanceof URL
      ? fileURLToPath(manifest)
      : 'manifest object';

  let raw = manifest;
  if (typeof manifest === 'string' || manifest instanceof URL) {
    const filePath = manifest instanceof URL ? fileURLToPath(manifest) : manifest;
    if (!existsSync(filePath)) {
      throw new Error(`prerender manifest 파일이 존재하지 않습니다: ${filePath}`);
    }
    let content;
    try {
      content = readFileSync(filePath, 'utf8');
    } catch (err) {
      throw new Error(`prerender manifest 파일을 읽을 수 없습니다 (${filePath}): ${err.message}`);
    }
    try {
      raw = JSON.parse(content);
    } catch (err) {
      throw new Error(`prerender manifest JSON 파싱 실패 (${filePath}): ${err.message}`);
    }
  }

  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`prerender manifest 구조가 유효한 객체가 아닙니다: ${label}`);
  }

  if (!('routes' in raw) || typeof raw.routes !== 'object' || raw.routes === null || Array.isArray(raw.routes)) {
    throw new Error(`prerender manifest에 유효한 routes 객체가 없습니다: ${label}`);
  }

  const routesObj = raw.routes;
  const keys = Object.keys(routesObj);
  if (keys.length === 0) {
    throw new Error(`prerender manifest의 routes가 비어 있습니다: ${label}`);
  }

  for (const key of keys) {
    if (!isValidPrerenderRouteKey(key)) {
      throw new Error(`prerender manifest에 상대 경로 또는 비정상 경로 키가 포함되어 있습니다 (${key}): ${label}`);
    }
  }

  const publicRoutes = filterPublicRoutes(keys, {exclude});
  if (publicRoutes.length === 0) {
    throw new Error(`prerender manifest에서 유효한 공개 정적 경로를 찾을 수 없습니다(모두 제외됨): ${label}`);
  }

  return publicRoutes;
}

/** 기존 크롤링된 경로(쿼리 상태 보존)와 정적 빌드 경로를 중복 없이 합친다. */
export function mergeDiscoveredPaths(crawledPaths, staticPaths = []) {
  return [...new Set([...crawledPaths, ...staticPaths])];
}

/** CI JSON 보고서 첨부용 원시 자료(공개 경로 집합, URL×폭 식별자, 판정 요약)를 구성한다 */
export function buildScanEvidence({paths = [], manifestPaths = [], results = [], summary = {}} = {}) {
  return {
    paths: [...paths],
    manifestPaths: [...manifestPaths],
    pairs: results.map(r => `${r.page} @${r.width}px`),
    summary,
  };
}

/** 시작 경로들의 같은 출처 내부 링크를 따라 공개 페이지 목록을 만든다(깊이 1). manifest 가 주어지면 빠진 정적 빌드 경로도 합친다. */
export async function discoverPaths(page, base, seeds = ['/'], {exclude = DEFAULT_EXCLUDE_ROUTE, extra = [], manifest} = {}) {
  const found = new Set(seeds);
  for (const seed of seeds) {
    await page.goto(new URL(seed, base).href, {waitUntil: 'load'});
    // 내려받기 링크(download 속성)는 페이지가 아니라 파일이다. 따라가면 goto 가 "Download is starting" 으로 실패한다.
    const hrefs = await page.$$eval('a[href^="/"]:not([download])', as => as.map(a => a.getAttribute('href').split('#')[0]));
    for (const h of hrefs) if (h && !exclude.test(h)) found.add(h);
  }
  for (const e of extra) found.add(e);
  const crawled = [...found];
  if (manifest !== undefined && manifest !== null) {
    const staticPaths = loadPrerenderRoutes(manifest, {exclude});
    return mergeDiscoveredPaths(crawled, staticPaths);
  }
  return crawled;
}

export function summarize(results, {failOn = 'error'} = {}) {
  const active = results.flatMap(r => r.findings).filter(f => !f.exempt);
  const exempt = results.flatMap(r => r.findings).filter(f => f.exempt);
  const by = (list, key) => list.reduce((m, f) => (m[f[key]] = (m[f[key]] ?? 0) + 1, m), {});
  const bySeverity = by(active, 'severity'), scanned = {};
  for (const r of results) for (const [k, v] of Object.entries(r.scanned)) scanned[k] = (scanned[k] ?? 0) + v;
  const threshold = SEVERITY_ORDER[failOn] ?? 3;
  const failing = active.filter(f => SEVERITY_ORDER[f.severity] >= threshold);
  return {pass: failing.length === 0, failing: failing.length, bySeverity, byCode: by(active, 'code'), exempt: exempt.length, exemptByCode: by(exempt, 'code'), checked: results.length, scanned};
}

/** 같은 (page, code, locator, text) 발견을 폭별로 묶는다. */
export function groupFindings(results) {
  const map = new Map();
  for (const r of results) for (const f of r.findings) {
    const key = [f.page, f.code, f.locator, f.text].join('\u0000');
    const g = map.get(key) ?? {...f, widths: [], evidenceByWidth: {}};
    g.widths.push(f.width); g.evidenceByWidth[f.width] = f.evidence;
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity] || a.page.localeCompare(b.page) || a.code.localeCompare(b.code));
}

const evText = e => Object.entries(e ?? {}).filter(([, v]) => typeof v !== 'object').map(([k, v]) => `${k}=${v}`).join(' ');
export function formatReport(results, {maxEvidence = 1} = {}) {
  const lines = [], groups = groupFindings(results);
  for (const g of groups) {
    const tag = g.exempt ? `EXEMPT(${g.exempt})` : g.severity.toUpperCase();
    lines.push(`${tag} ${g.code} [${g.role}] ${g.page} @${g.widths.join('/')}px`);
    lines.push(`  at   ${g.locator}${g.text ? `  “${g.text}”` : ''}`);
    for (const w of g.widths.slice(0, maxEvidence)) lines.push(`  evid @${w}px ${evText(g.evidenceByWidth[w])}`);
    if (g.suggestion) lines.push(`  fix  ${g.suggestion}`);
  }
  return lines.join('\n');
}

// ---------- CLI ----------
async function main() {
  const {chromium} = await import('@playwright/test');
  const {writeFile} = await import('node:fs/promises');
  const {pathToFileURL} = await import('node:url');
  const {resolve} = await import('node:path');
  const args = process.argv.slice(2), get = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const widths = (get('--widths') ?? DEFAULT_WIDTHS.join(',')).split(',').map(Number);
  const urls = [];
  if (get('--base')) {
    let paths = (get('--paths') ?? '/').split(',');
    if (args.includes('--crawl')) {
      const b0 = await chromium.launch(), p0 = await b0.newPage();
      try { paths = await discoverPaths(p0, get('--base'), paths); } finally { await b0.close(); }
      // 크롤은 목록 페이지가 거는 링크의 한 단계 아래까지: 상세 페이지의 링크는 따라가지 않는다.
    }
    for (const p of paths) urls.push(new URL(p, get('--base')).href);
  }
  if (get('--file')) urls.push(pathToFileURL(resolve(get('--file'))).href);
  if (!urls.length) { console.error('사용법: --base <url> --paths /,/docs  또는  --file <html>'); process.exit(2); }
  const browser = await chromium.launch();
  try {
    // --exemptions <module.mjs>: EXEMPTIONS 배열을 내보내는 모듈(사유 필수).
    const exemptions = get('--exemptions') ? (await import(pathToFileURL(resolve(get('--exemptions'))).href)).EXEMPTIONS : [];
    const results = await checkUrls(browser, urls, {widths, exemptions});
    const sum = summarize(results, {failOn: get('--fail-on') ?? 'error'});
    console.log(formatReport(results));
    console.log(JSON.stringify(sum));
    if (get('--json')) {
      const evidence = buildScanEvidence({paths: urls, results, summary: sum});
      await writeFile(get('--json'), JSON.stringify({...evidence, results}, null, 2));
    }
    process.exitCode = sum.pass ? 0 : 1;
  } finally { await browser.close(); }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
