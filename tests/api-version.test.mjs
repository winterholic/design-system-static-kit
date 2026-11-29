// /api/version 엔드포인트 계약 시험 (Static Kit §13.1, TASK-TRG-04)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {CONTRACT_VERSION, PLATFORM_CONTRACT_VERSION, validateBlueprint} from '../src/service/index.mjs';
import {assertVersionResponse, resolveExpectedGitSha} from '../apps/web/e2e/compat.spec.mjs';

const webRoot = resolve(import.meta.dirname, '../apps/web');
const routePath = resolve(webRoot, 'app/api/version/route.ts');
const buildIdPath = resolve(webRoot, '.next/BUILD_ID');

test('표준 E2E 기대 SHA는 GITHUB_SHA가 아니라 실제 checkout HEAD다', () => {
  const previous = process.env.GITHUB_SHA;
  process.env.GITHUB_SHA = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  try {
    const checkoutSha = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: webRoot, encoding: 'utf8'}).trim();
    assert.equal(resolveExpectedGitSha(webRoot), checkoutSha);
  } finally {
    if (previous === undefined) delete process.env.GITHUB_SHA;
    else process.env.GITHUB_SHA = previous;
  }
});

test('E2E GET 계약은 다른 SHA, null SHA, 누락·빈·다른 BUILD_ID를 거부한다', () => {
  const dir = mkdtempSync(resolve(tmpdir(), 'api-version-e2e-'));
  const buildIdFile = resolve(dir, 'BUILD_ID');
  const expectedSha = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
  const response = {
    catalogVersion: '2.4.0',
    platformContractVersion: '0.9.0',
    contractVersion: '1.3.0',
    engineVersion: '0.9.0/1.3.0',
    compilerVersion: '0.9.0/1.3.0',
    buildId: 'fixture-build-id',
    commitSha: expectedSha,
    gitCommitSha: expectedSha,
  };
  try {
    writeFileSync(buildIdFile, 'fixture-build-id\n');
    assert.doesNotThrow(() => assertVersionResponse(response, {buildIdFile, expectedSha}));

    for (const shaPair of [
      ['cccccccccccccccccccccccccccccccccccccccc', 'cccccccccccccccccccccccccccccccccccccccc'],
      [null, null],
    ]) {
      assert.throws(() => assertVersionResponse({...response, commitSha: shaPair[0], gitCommitSha: shaPair[1]}, {buildIdFile, expectedSha}));
    }

    rmSync(buildIdFile);
    assert.throws(() => assertVersionResponse(response, {buildIdFile, expectedSha}));
    writeFileSync(buildIdFile, '\n');
    assert.throws(() => assertVersionResponse(response, {buildIdFile, expectedSha}));
    writeFileSync(buildIdFile, 'different-build-id\n');
    assert.throws(() => assertVersionResponse(response, {buildIdFile, expectedSha}));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

// Next.js 런타임 호출 환경 재현 (빌드 시점에 번들에 인라인되는 환경 변수 상수를 테스트 환경에 주입)
if (!process.env.STATIC_KIT_BUILD_ID && existsSync(buildIdPath)) {
  process.env.STATIC_KIT_BUILD_ID = readFileSync(buildIdPath, 'utf8').trim();
}

test('/api/version 핸들러 모듈이 존재하고 필요한 메서드를 export 한다', async () => {
  assert.ok(existsSync(routePath), 'apps/web/app/api/version/route.ts 파일이 존재해야 한다');
  const mod = await import(routePath);
  assert.equal(typeof mod.GET, 'function', 'GET 핸들러가 export 되어야 한다');
  assert.equal(typeof mod.HEAD, 'function', 'HEAD 핸들러가 export 되어야 한다');
  assert.equal(typeof mod.POST, 'function', 'POST 핸들러가 export 되어야 한다 (405)');
  assert.equal(typeof mod.PUT, 'function', 'PUT 핸들러가 export 되어야 한다 (405)');
  assert.equal(typeof mod.DELETE, 'function', 'DELETE 핸들러가 export 되어야 한다 (405)');
});

test('GET /api/version 응답 규격과 공식 계약 버전 일치 검증', async () => {
  const mod = await import(routePath);
  const res = await mod.GET();
  assert.equal(res.status, 200, 'GET /api/version은 HTTP 200이어야 한다');
  assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(res.headers.get('cache-control'), 'no-store');

  const data = await res.json();

  // 공식 계약 버전 재사용 검증
  const expectedCatalogVersion = validateBlueprint({}).catalogVersion;
  assert.equal(data.catalogVersion, expectedCatalogVersion, 'catalogVersion은 서비스 계약 버전(2.4.0)이어야 한다');
  assert.equal(data.contractVersion, CONTRACT_VERSION, 'contractVersion은 서비스 계약 버전(1.3.0)이어야 한다');
  assert.equal(data.platformContractVersion, PLATFORM_CONTRACT_VERSION, 'platformContractVersion은 플랫폼 계약 버전(0.8.0)이어야 한다');
  assert.equal(data.engineVersion, `${PLATFORM_CONTRACT_VERSION}/${CONTRACT_VERSION}`, 'engineVersion은 플랫폼/서비스 조합(0.8.0/1.3.0)이어야 한다');
  assert.equal(data.compilerVersion, `${PLATFORM_CONTRACT_VERSION}/${CONTRACT_VERSION}`, 'compilerVersion은 engineVersion과 동일해야 한다');

  // SHA 필드 검증: 40자리 hex 또는 null (임의 값 불가)
  if (data.commitSha !== null) {
    assert.match(data.commitSha, /^[0-9a-f]{40}$/i, 'commitSha는 40자리 hex여야 한다');
  }
  assert.equal(data.gitCommitSha, data.commitSha, 'gitCommitSha와 commitSha는 동일해야 한다');

  // Build ID 검증: .next/BUILD_ID가 존재하면 정확히 일치해야 한다
  if (existsSync(buildIdPath)) {
    const expectedBuildId = readFileSync(buildIdPath, 'utf8').trim();
    assert.equal(data.buildId, expectedBuildId, 'buildId는 실제 .next/BUILD_ID와 일치해야 한다');
  }

  // 비밀 및 환경 전체 유출 방지 검증: 허용된 키 외에 다른 키가 노출되지 않아야 한다
  const allowedKeys = new Set([
    'gitCommitSha',
    'commitSha',
    'catalogVersion',
    'platformContractVersion',
    'contractVersion',
    'engineVersion',
    'compilerVersion',
    'buildId',
  ]);
  for (const key of Object.keys(data)) {
    assert.ok(allowedKeys.has(key), `허용되지 않은 키 노출: ${key}`);
  }
});

test('의도적 무-SHA Node 실행은 두 SHA 필드를 null로 반환한다', async () => {
  const mod = await import(routePath);
  const previous = process.env.STATIC_KIT_BUILD_GIT_SHA;
  delete process.env.STATIC_KIT_BUILD_GIT_SHA;
  try {
    const data = await (await mod.GET()).json();
    assert.equal(data.commitSha, null);
    assert.equal(data.gitCommitSha, null);
  } finally {
    if (previous === undefined) delete process.env.STATIC_KIT_BUILD_GIT_SHA;
    else process.env.STATIC_KIT_BUILD_GIT_SHA = previous;
  }
});

test('HEAD /api/version 응답 헤더 검증', async () => {
  const mod = await import(routePath);
  const res = await mod.HEAD();
  assert.equal(res.status, 200, 'HEAD /api/version은 HTTP 200이어야 한다');
  assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
});

test('지원하지 않는 메서드는 405 Method Not Allowed와 Allow 헤더를 반환한다', async () => {
  const mod = await import(routePath);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const res = await mod[method]();
    assert.equal(res.status, 405, `${method}는 405여야 한다`);
    assert.equal(res.headers.get('allow'), 'GET, HEAD');
  }
});

test('resolveBuildGitSha: 상위 후보가 잘못되었거나 빈 문자열일 때 건너뛰고 유효한 하위 후보 또는 git HEAD를 사용한다', async () => {
  const nextConfigMod = await import('../apps/web/next.config.mjs');
  assert.equal(typeof nextConfigMod.resolveBuildGitSha, 'function', 'resolveBuildGitSha 함수가 export 되어야 한다');

  const validSha1 = '1111111111111111111111111111111111111111';
  const validSha2 = '2222222222222222222222222222222222222222';

  // 1. 상위(VERCEL)가 빈 문자열이고 하위(GIT_COMMIT_SHA)가 유효할 때
  const res1 = nextConfigMod.resolveBuildGitSha({
    VERCEL_GIT_COMMIT_SHA: '',
    GIT_COMMIT_SHA: validSha1,
  });
  assert.equal(res1, validSha1, '상위가 빈 문자열일 때 건너뛰고 유효한 하위 후보를 채택해야 한다');

  // 2. 상위가 잘못된 문자열(길이 불일치, 비-hex)이고 하위가 유효할 때
  const res2 = nextConfigMod.resolveBuildGitSha({
    VERCEL_GIT_COMMIT_SHA: 'invalid_sha_not_40_hex',
    NEXT_PUBLIC_GIT_SHA: 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz',
    GITHUB_SHA: validSha2,
  });
  assert.equal(res2, validSha2, '상위가 잘못된 형식일 때 건너뛰고 유효한 하위 후보를 채택해야 한다');

  // 3. 의도적 Git 차단(DSK_NO_GIT=1)일 때는 유효한 후보가 있어도 빈 문자열을 반환한다
  const res3 = nextConfigMod.resolveBuildGitSha({
    DSK_NO_GIT: '1',
    GIT_COMMIT_SHA: validSha1,
  });
  assert.equal(res3, '', 'DSK_NO_GIT=1일 때는 빈 문자열이어야 한다');

  // 4. 모든 소스가 잘못되었거나 없을 때 git HEAD도 차단된 경우 빈 문자열을 반환한다
  const res4 = nextConfigMod.resolveBuildGitSha({
    VERCEL_GIT_COMMIT_SHA: 'bad',
    GIT_COMMIT_SHA: '',
    DSK_NO_GIT: '1',
  });
  assert.equal(res4, '', '확인 불가능한 경우 빈 문자열이어야 한다');
});

test('컴파일된 route module이 존재하는 경우, 빈 cwd 환경에서도 실제 Build ID와 Git SHA가 유지된다', async (t) => {
  const compiledRoutePath = resolve(webRoot, '.next/server/app/api/version/route.js');
  if (!existsSync(compiledRoutePath)) {
    t.skip('.next 프로덕션 빌드 산출물이 존재하지 않음');
    return;
  }
  const {createRequire} = await import('node:module');
  const {mkdtempSync, rmSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const req = createRequire(import.meta.url);

  const origCwd = process.cwd();
  const emptyDir = mkdtempSync(resolve(tmpdir(), 'empty-cwd-'));
  try {
    process.chdir(emptyDir);
    const mod = req(compiledRoutePath);
    const res = await mod.routeModule.userland.GET();
    assert.equal(res.status, 200);
    const data = await res.json();

    if (existsSync(buildIdPath)) {
      const expectedBuildId = readFileSync(buildIdPath, 'utf8').trim();
      assert.ok(data.buildId, '빈 cwd에서도 buildId가 null이 아니어야 한다');
      assert.equal(data.buildId, expectedBuildId, '빈 cwd에서도 buildId는 실제 .next/BUILD_ID와 일치해야 한다');
    }

    if (data.commitSha !== null) {
      assert.match(data.commitSha, /^[0-9a-f]{40}$/i);
    }
  } finally {
    process.chdir(origCwd);
    try {
      rmSync(emptyDir, {recursive: true, force: true});
    } catch {}
  }
});

test('컴파일된 route module은 런타임 환경 변수 조작에 대해 SHA가 불변이다', async (t) => {
  const compiledRoutePath = resolve(webRoot, '.next/server/app/api/version/route.js');
  if (!existsSync(compiledRoutePath)) {
    t.skip('.next 프로덕션 빌드 산출물이 존재하지 않음');
    return;
  }
  const {createRequire} = await import('node:module');
  const req = createRequire(import.meta.url);
  const mod = req(compiledRoutePath);

  const prevEnv = process.env.GIT_COMMIT_SHA;
  try {
    process.env.GIT_COMMIT_SHA = '9999999999999999999999999999999999999999';
    const res = await mod.routeModule.userland.GET();
    const data = await res.json();
    if (data.commitSha !== null) {
      assert.notEqual(data.commitSha, '9999999999999999999999999999999999999999', '런타임 환경 변수로 SHA가 오염되지 않아야 한다');
    }
  } finally {
    if (prevEnv === undefined) {
      delete process.env.GIT_COMMIT_SHA;
    } else {
      process.env.GIT_COMMIT_SHA = prevEnv;
    }
  }
});
