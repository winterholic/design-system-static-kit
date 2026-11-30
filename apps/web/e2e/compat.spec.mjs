// 기존 URL 호환 시험 (03-interfaces.md 5.2·5.4절). 상태 코드, Location, 바이트 동일성, noindex.
import {execSync} from 'node:child_process';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join, relative, resolve} from 'node:path';
import {expect, test as baseTest} from '@playwright/test';
import {treeHash} from '../scripts/tree-hash.mjs';

// Playwright 러너 외부(예: 단위 검증 및 양성·음성 fixture 대조 실행)에서 함수 import 시 test.describe 미지원 오류 방어
const test = Boolean(process.env.PLAYWRIGHT_TEST) ? baseTest : Object.assign(() => {}, {describe: () => {}});

const root = resolve(import.meta.dirname, '../../..');
const site = join(root, 'site');
const publicDir = resolve(import.meta.dirname, '../public');
const siteFile = p => readFileSync(join(site, p));

function walk(dir) {
  return readdirSync(dir, {withFileTypes: true}).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}
test.describe('컷오버 전 옛 /combos/ → 새 경로 307', () => {
  const cases = [
    ['/combos/', '/dev/qa/combos'],
    ['/combos', '/dev/qa/combos'],
    ['/combos/index.html', '/dev/qa/combos'],
  ];
  for (const [from, to] of cases) {
    test(`${from} → ${to}`, async ({request}) => {
      const res = await request.get(from + '?c=saas-landing&theme=aurora&q=한글%20검색%20%26%20기호%3D1', {maxRedirects: 0});
      expect(res.status()).toBe(307);
      const loc = new URL(res.headers().location, 'http://x');
      expect(loc.pathname).toBe(to);
      expect([...loc.searchParams.entries()]).toEqual([['c', 'saas-landing'], ['theme', 'aurora'], ['q', '한글 검색 & 기호=1']]);
    });
  }

  // 00-baseline.md 6.1절의 파라미터를 전부 실어 보내, 값이 하나도 바뀌지 않는지 본다.
  test('쿼리 파라미터 21개와 값을 그대로 보존한다', async ({request}) => {
    const q = new URLSearchParams([
      ['c', 'saas-landing~hero:split,nav:top'], ['concept', 'work'], ['look', 'calm'], ['theme', 'aurora'], ['tv', 'compact-ops'],
      ['pal', 'ocean'], ['type', 'humanist'], ['mode', 'dark'], ['q', '한글 검색어 & 기호=1'], ['pt', 'landing'], ['t', 'saas-landing'],
      ['sl', 'grid:2,list:table'], ['sort', 'shuffle'], ['seed', '42'], ['same', '1'], ['flagged', '1'], ['tall', '1'], ['exp', '1'],
      ['rec', '1'], ['ps', '48'], ['p', '3'],
    ]);
    expect([...q.keys()]).toHaveLength(21);
    for (const [from] of cases) {
      const res = await request.get(from + '?' + q, {maxRedirects: 0});
      expect(res.status(), from).toBe(307);
      const loc = new URL(res.headers().location, 'http://x');
      expect(loc.pathname, from).toBe('/dev/qa/combos');
      expect([...loc.searchParams.entries()], from).toEqual([...q.entries()]);
    }
  });

  test('리다이렉트를 따라가면 새 화면이 열린다', async ({request}) => {
    const res = await request.get('/combos/?c=saas-landing&theme=aurora', {maxRedirects: 1});
    expect(res.status()).toBe(200);
    expect(res.url()).toContain('/dev/qa/combos?c=saas-landing&theme=aurora');
  });

  test('임시 Explore 호환 경로는 쿼리를 유지하며 열린다', async ({request}) => {
    const res = await request.get('/explore/combos?c=saas-landing&theme=aurora', {maxRedirects: 0});
    expect(res.status()).toBe(307);
    expect(new URL(res.headers().location, 'http://x').pathname).toBe('/dev/qa/combos');
    expect(new URL(res.headers().location, 'http://x').search).toBe('?c=saas-landing&theme=aurora');
    const final = await request.get('/explore/combos?c=saas-landing&theme=aurora', {maxRedirects: 1});
    expect(final.status()).toBe(200);
    expect(final.url()).toContain('/dev/qa/combos?c=saas-landing&theme=aurora');
  });

  test('중복 슬래시는 Next 정규화 후 임시 리다이렉트, 대소문자 변형은 404다', async ({request}) => {
    const doubled = await request.get('/combos//', {maxRedirects: 0});
    expect(doubled.status()).toBe(308);
    expect(doubled.headers().location).toBe('/combos/');
    const canonical = await request.get(doubled.headers().location, {maxRedirects: 0});
    expect(canonical.status()).toBe(307);
    const uppercase = await request.get('/COMBOS/', {maxRedirects: 0});
    expect(uppercase.status()).toBe(404);
  });

  test('render.html 정규·끝 슬래시 URL에서 상대 모듈이 같은 바이트로 열린다', async ({request}) => {
    for (const pagePath of ['/combos/render.html', '/combos/render.html/']) {
      const res = await request.get(`${pagePath}?case=legacy`, {maxRedirects: 0});
      expect(res.status(), pagePath).toBe(200);
      expect(res.headers()['content-type'], pagePath).toContain('text/html');
      const html = await res.text();
      expect(html).toMatch(/<meta name="robots" content="noindex"/);
      const specifier = html.match(/<script type="module" src="([^"]+\.mjs)"/)[1];
      const moduleUrl = new URL(specifier, res.url());
      moduleUrl.searchParams.set('case', 'legacy');
      const module = await request.get(moduleUrl.toString(), {maxRedirects: 0});
      expect(module.status(), `${pagePath} → ${moduleUrl.pathname}`).toBe(200);
      expect(Buffer.compare(await module.body(), siteFile('src/combos/render.mjs')), pagePath).toBe(0);
    }
  });
});

test.describe('정적 산출물은 site/와 바이트가 같다', () => {
  const files = [
    'gallery/index.html', 'v1/catalog.json', 'v1/blueprint.schema.json', 'combos/render.html',
    'examples/saas-landing/index.html', 'examples/saas-landing/tokens.css', 'examples/saas-landing/tokens.json',
    'examples/saas-landing/blueprint.json', 'examples/saas-landing/manifest.json',
    'examples/themes/aurora/index.html', 'test-lab/index.html', 'test-lab/viewer.html', 'src/combos/render.mjs',
    ...readdirSync(join(site, 'docs')).filter(f => f.endsWith('.html')).map(f => `docs/${f}`),
  ];
  for (const f of files) {
    test(`/${f}`, async ({request}) => {
      const res = await request.get('/' + f);
      expect(res.status()).toBe(200);
      expect(Buffer.compare(await res.body(), siteFile(f))).toBe(0);
    });
  }

  test('/v1/*.json 은 JSON 으로 제공된다', async ({request}) => {
    for (const f of ['catalog', 'blueprint.schema']) {
      const res = await request.get(`/v1/${f}.json`);
      expect(res.headers()['content-type']).toContain('application/json');
    }
  });

  test('폴더 주소(/examples/x/)는 리다이렉트 없이 index.html 바이트를 낸다', async ({request}) => {
    for (const p of ['/examples/saas-landing/', '/examples/saas-landing', '/examples/themes/aurora/', '/test-lab/', '/test-lab/cases/c-294/']) {
      const res = await request.get(p, {maxRedirects: 0});
      expect(res.status(), p).toBe(200);
      const file = p.replace(/\/$/, '') + '/index.html';
      const expected = file === '/test-lab/index.html' ? siteFile('test-lab/index.html') : siteFile(file.slice(1));
      expect(Buffer.compare(await res.body(), expected), p).toBe(0);
    }
  });

  test('/gallery 와 /gallery/ 는 리다이렉트 없이 오프라인 갤러리 바이트를 낸다', async ({request}) => {
    for (const p of ['/gallery', '/gallery/']) {
      const res = await request.get(p, {maxRedirects: 0});
      expect(res.status(), p).toBe(200);
      expect(Buffer.compare(await res.body(), siteFile('gallery/index.html')), p).toBe(0);
    }
  });

  test('examples 전체(템플릿 85 + 테마 54)가 200과 같은 바이트로 제공된다', async ({request}) => {
    const targets = walk(join(site, 'examples')).map(f => relative(site, f));
    expect(targets).toHaveLength(695);
    const failures = [];
    for (let i = 0; i < targets.length; i += 24) {
      await Promise.all(targets.slice(i, i + 24).map(async f => {
        const res = await request.get('/' + f);
        if (res.status() !== 200 || Buffer.compare(await res.body(), siteFile(f)) !== 0) failures.push(f);
      }));
    }
    expect(failures).toEqual([]);
  });

  test('없는 예제와 파일은 404', async ({request}) => {
    for (const p of ['/examples/not-a-template/', '/examples/saas-landing/nope.css', '/v1/nope.json', '/test-lab/nope.html']) {
      expect((await request.get(p, {maxRedirects: 0})).status(), p).toBe(404);
    }
  });

  test('잘못 인코딩된 URL, 없는 문서와 동적 ID는 400 또는 404', async ({request}) => {
    for (const p of ['/%E0%A4%A', '/docs/not-a-document', '/explore/not-a-design', '/components/not-a-component']) {
      const res = await request.get(p, {maxRedirects: 0});
      expect([400, 404], p).toContain(res.status());
    }
  });
});

// 계산식은 scripts/tree-hash.mjs(00-baseline.md 4.2절과 같다). 의도한 카탈로그 개정이면 값을 갱신하고 이유를 기록한다.
// examples·themes는 b303f17c1 기준이다. v1은 2.6.0의 profile·colorPalette·typeRoles·controlSize와
// x-extensions의 Select·Table·차트와 신규 컴포넌트 8종의 명세를 포함한다. 신규 명세는 2.6.0 확장에만 둔다.
test.describe('해시 게이트 (서버 없이 파일 비교)', () => {
  const parts = [
    {sub: 'examples', exclude: 'examples/themes/', count: 425, pinned: 'eb438ecf14a38c35'},
    {sub: 'examples/themes', count: 270, pinned: '8b73787be3b4a7ff'},
    {sub: 'v1', count: 2, pinned: 'e64c8d4a761e99b4'},
  ];
  for (const {sub, exclude, count, pinned} of parts) {
    test(`${sub}: site/ 값이 고정 해시와 같고 public/ 복사본이 site/ 와 같다`, () => {
      const a = treeHash(site, sub, exclude), b = treeHash(publicDir, sub, exclude);
      expect(a.count).toBe(count);
      expect(b).toEqual(a);
      expect(a.hash.slice(0, 16), '의도한 카탈로그 개정이면 값을 갱신하고 이유를 기록').toBe(pinned);
    });
  }
});

test.describe('noindex와 공개 메뉴', () => {
  test('/test-lab/** 와 /dev/** 는 X-Robots-Tag noindex', async ({request}) => {
    for (const p of ['/test-lab/', '/test-lab/viewer.html', '/test-lab/cases/c-294/', '/dev/qa', '/dev/ui']) {
      const res = await request.get(p);
      expect(res.headers()['x-robots-tag'], p).toContain('noindex');
    }
  });

  test('공개 화면과 예제에는 noindex 헤더가 없다', async ({request}) => {
    for (const p of ['/', '/explore', '/materials', '/materials/color', '/examples/saas-landing/', '/v1/catalog.json']) {
      expect((await request.get(p)).headers()['x-robots-tag'], p).toBeUndefined();
    }
  });

  test('robots.txt 가 test-lab 과 dev 를 막는다', async ({request}) => {
    const text = await (await request.get('/robots.txt')).text();
    expect(text).toContain('Disallow: /test-lab/');
    expect(text).toContain('Disallow: /dev/');
    expect(text).not.toContain('Disallow: /gallery');
  });

  test('/dev/qa 는 meta robots noindex', async ({request}) => {
    const html = await (await request.get('/dev/qa')).text();
    expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"/);
  });
});

test('없는 경로는 not-found 화면과 404', async ({request}) => {
  const res = await request.get('/this/does/not/exist');
  expect(res.status()).toBe(404);
  expect(await res.text()).toContain('이 주소에는 페이지가 없습니다');
});

// 표준 빌드의 기대 SHA는 환경 변수가 아니라 실제 checkout HEAD에서 독립적으로 결정한다.
export function resolveExpectedGitSha(cwd = root) {
  try {
    const headSha = execSync('git rev-parse HEAD', {cwd, stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8'}).trim();
    if (/^[0-9a-f]{40}$/i.test(headSha)) {
      return headSha.toLowerCase();
    }
  } catch {}
  return null;
}

// GET /api/version 단언 검사 함수: 필수 BUILD_ID 및 정확한 Commit SHA 대조
export function assertVersionResponse(data, {buildIdFile, expectedSha}) {
  expect(data.catalogVersion).toBe('2.4.0');
  expect(data.platformContractVersion).toBe('0.9.0');
  expect(data.contractVersion).toBe('1.3.0');
  expect(data.engineVersion).toBe('0.9.0/1.3.0');
  expect(data.compilerVersion).toBe('0.9.0/1.3.0');

  // BUILD_ID 검증: 실제 .next/BUILD_ID 파일을 필수 입력으로 읽어 정확한 값에 대조 (파일 누락 시 실패)
  expect(existsSync(buildIdFile)).toBe(true);
  const expectedId = readFileSync(buildIdFile, 'utf8').trim();
  expect(typeof expectedId).toBe('string');
  expect(expectedId.length).toBeGreaterThan(0);
  expect(data.buildId).toBe(expectedId);

  // Git Commit SHA 검증: Web CI 및 표준 운영 빌드에서 실제 checkout의 전체 SHA와 정확히 일치 (다른 SHA 또는 null 시 실패)
  expect(typeof expectedSha).toBe('string');
  expect(expectedSha).toMatch(/^[0-9a-f]{40}$/i);
  expect(data.commitSha).toBe(expectedSha);
  expect(data.gitCommitSha).toBe(expectedSha);

  // 허용 키 화이트리스트 검증 (비밀 및 환경 전체 누출 방지)
  const allowedKeys = new Set([
    'gitCommitSha', 'commitSha', 'catalogVersion', 'platformContractVersion',
    'contractVersion', 'engineVersion', 'compilerVersion', 'buildId'
  ]);
  for (const key of Object.keys(data)) {
    expect(allowedKeys.has(key)).toBe(true);
  }
}

test.describe('/api/version 배포 식별 및 계약 E2E 검증', () => {
  test('GET /api/version 응답 규격, 계약 버전, 실제 BUILD_ID 일치', async ({request}) => {
    const res = await request.get('/api/version');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toBe('application/json; charset=utf-8');
    expect(res.headers()['cache-control']).toBe('no-store');

    const data = await res.json();
    const buildIdFile = resolve(import.meta.dirname, '../.next/BUILD_ID');
    const expectedSha = resolveExpectedGitSha(root);

    assertVersionResponse(data, {buildIdFile, expectedSha});
  });

  test('HEAD /api/version 헤더 검증', async ({request}) => {
    const res = await request.head('/api/version');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toBe('application/json; charset=utf-8');
    expect(res.headers()['cache-control']).toBe('no-store');
  });

  test('지원하지 않는 메서드는 405 Method Not Allowed', async ({request}) => {
    for (const method of ['post', 'put', 'delete', 'patch']) {
      const res = await request[method]('/api/version');
      expect(res.status()).toBe(405);
      expect(res.headers()['allow']).toBe('GET, HEAD');
    }
  });
});
