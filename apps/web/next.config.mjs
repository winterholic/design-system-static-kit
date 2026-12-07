import {execSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {resolve} from 'node:path';
import {DOCS_REDIRECTS} from './lib/docs.mjs';

// Core(src/)는 apps/web 밖에 있으므로 추적·번들 루트를 저장소 루트로 둔다.
const repoRoot = resolve(import.meta.dirname, '../..');

export function resolveBuildGitSha(env = process.env) {
  if (env.DSK_NO_GIT === '1') return '';
  const candidates = [
    env.VERCEL_GIT_COMMIT_SHA,
    env.NEXT_PUBLIC_GIT_SHA,
    env.GIT_COMMIT_SHA,
    env.GITHUB_SHA,
  ];
  for (const candidate of candidates) {
    if (candidate !== undefined) {
      const trimmed = candidate.trim();
      if (/^[0-9a-f]{40}$/i.test(trimmed)) {
        return trimmed.toLowerCase();
      }
    }
  }
  try {
    const sha = execSync('git rev-parse HEAD', {cwd: repoRoot, stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8'}).trim();
    if (/^[0-9a-f]{40}$/i.test(sha)) {
      return sha.toLowerCase();
    }
  } catch {}
  return '';
}

function resolveBuildId() {
  const envId = process.env.BUILD_ID || process.env.NEXT_BUILD_ID || process.env.__STATIC_KIT_INTERNAL_BUILD_ID;
  if (envId && envId.trim()) {
    return envId.trim();
  }
  const generated = randomBytes(16).toString('hex');
  process.env.__STATIC_KIT_INTERNAL_BUILD_ID = generated;
  return generated;
}

const buildGitSha = resolveBuildGitSha();
const buildId = resolveBuildId();

// /combos/의 쿼리를 보존해 내부 QA 경로로 한 번만 이동한다.
const legacyCombos = ['/combos', '/combos/', '/combos/index.html'].map(source => ({source, destination: '/dev/qa/combos', permanent: false}));

// 옛 주소(/integrations/*, /docs/getting-started 등)는 308로 새 /docs 구조에 보존한다. 끝 슬래시 변형도 같이 둔다(skipTrailingSlashRedirect).
const legacyDocs = DOCS_REDIRECTS.flatMap(({from, to}) => [from, `${from}/`].map(source => ({source, destination: to, permanent: true})));

/** @type {import('next').NextConfig} */
export default {
  turbopack: {root: repoRoot},
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: {'/materials/**/*': ['./public/palette-library-index.json'], '/explore/materials': ['./public/explore-palette-verdicts.json']},
  poweredByHeader: false,
  experimental: {caseSensitiveRoutes: true},
  // Studio 측정 훅 스위치(features/studio/probe.ts). 항상 '0' 또는 '1' 로 박아 넣어서 운영 빌드의 번들에서 훅 코드가 접혀 사라지게 한다.
  // 측정 빌드만 DSK_STUDIO_PROBE=1 로 만든다.
  // Next build 시점에 결정된 Git SHA와 Build ID를 번들에 고정해 런타임 환경 변수 변경이나 cwd 파일 배치에 영향받지 않게 한다.
  env: {
    DSK_STUDIO_PROBE: process.env.DSK_STUDIO_PROBE === '1' ? '1' : '0',
    STATIC_KIT_BUILD_GIT_SHA: buildGitSha,
    STATIC_KIT_BUILD_ID: buildId,
  },
  async generateBuildId() {
    return buildId;
  },
  // 옛 정적 호스트와 같게 `/examples/x/`(끝 슬래시)를 리다이렉트 없이 200으로 낸다.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [...legacyCombos, ...legacyDocs];
  },
  async rewrites() {
    // 오프라인 갤러리와 디렉터리 URL은 리다이렉트 없이 정적 index.html을 낸다.
    return {
      beforeFiles: [
        {source: '/gallery', destination: '/gallery/index.html'},
        {source: '/gallery/', destination: '/gallery/index.html'},
      ],
      fallback: ['/examples', '/test-lab'].map(base => ({source: `${base}/:path*`, destination: `${base}/:path*/index.html`})),
    };
  },
  async headers() {
    const noindex = [{key: 'X-Robots-Tag', value: 'noindex, nofollow'}];
    // 전 경로 공통. Explore 미리보기·썸네일·Studio 는 같은 출처 iframe(또는 srcDoc)이라 frame-ancestors 'self' 로 충분하다.
    // script-src 를 가진 CSP 는 일부러 두지 않는다: Next 인라인 부트스트랩과 컴파일 결과의 인라인 스크립트가 nonce 없이는 막힌다.
    const secure = [
      {key: 'X-Content-Type-Options', value: 'nosniff'},
      {key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'},
      {key: 'Content-Security-Policy', value: "frame-ancestors 'self'; object-src 'none'"},
      {key: 'X-Frame-Options', value: 'SAMEORIGIN'},
      {key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()'},
    ];
    return [
      {source: '/:path*', headers: secure},
      // 사전 생성 미리보기는 파일 이름이 캐시 키(엔진·카탈로그 버전, 재료, 요청, 모드, 폭의 해시)라서 내용이 바뀌면 주소가 바뀐다. 그래서 영구 캐시가 안전하다(CONTRACTS §5.3).
      {source: '/previews/:key([0-9a-f]{32}).svg', headers: [{key: 'Cache-Control', value: 'public, max-age=31536000, immutable'}]},
      {source: '/chart-catalog-previews/:key([0-9a-f]{64}).svg', headers: [{key: 'Cache-Control', value: 'public, max-age=31536000, immutable'}]},
      {source: '/test-lab/:path*', headers: noindex},
      {source: '/dev/:path*', headers: noindex},
    ];
  },
};
