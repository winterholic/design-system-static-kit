import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {join, relative, sep} from 'node:path';

const app = process.env.NEXT_ORIGIN ?? 'http://127.0.0.1:3000';
const originLog = process.env.STATIC_ORIGIN_LOG;
const output = process.env.QA_RESULT_JSON ?? 'qa-static-results.json';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const observations = [];

async function get(base, pathname) {
  const response = await fetch(new URL(pathname, base), {redirect: 'manual'});
  const body = Buffer.from(await response.arrayBuffer());
  return {status: response.status, headers: Object.fromEntries(response.headers), bytes: body.length, sha256: digest(body), body};
}
async function record(name, pathname, expectedStatus, {noindex = false, compareWithOrigin = true} = {}) {
  const actual = await get(app, pathname);
  if (actual.status !== expectedStatus) throw new Error(`${name}: ${pathname} expected ${expectedStatus}, got ${actual.status}`);
  if (noindex && !/noindex/i.test(actual.headers['x-robots-tag'] ?? '')) throw new Error(`${name}: ${pathname} missing X-Robots-Tag noindex`);
  let origin;
  if (compareWithOrigin) {
    origin = await get(process.env.QA_STATIC_ORIGIN, pathname);
    if (actual.status !== origin.status || actual.sha256 !== origin.sha256) throw new Error(`${name}: Next proxy differs from static origin for ${pathname}`);
    if (noindex && !/noindex/i.test(origin.headers['x-robots-tag'] ?? '')) throw new Error(`${name}: static origin ${pathname} missing X-Robots-Tag noindex`);
  }
  observations.push({name, url: pathname, status: actual.status, bytes: actual.bytes, sha256: actual.sha256, noindex: actual.headers['x-robots-tag'] ?? null, origin: origin && {status: origin.status, bytes: origin.bytes, sha256: origin.sha256, noindex: origin.headers['x-robots-tag'] ?? null}});
  return actual;
}
async function firstFile(dir, extensions) {
  async function scan(current) {
    const entries = await readdir(current, {withFileTypes: true});
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) { const result = await scan(path); if (result) return result; }
      else if (extensions.includes(path.slice(path.lastIndexOf('.')))) return path;
    }
  }
  return scan(dir);
}

try {
  const version = await get(app, '/api/version');
  if (version.status !== 200) throw new Error(`/api/version expected 200, got ${version.status}`);
  const versionBody = JSON.parse(version.body.toString('utf8'));
  if (versionBody.commitSha !== process.env.QA_PRODUCT_SHA) throw new Error(`/api/version commitSha ${versionBody.commitSha} differs from product SHA ${process.env.QA_PRODUCT_SHA}`);
  observations.push({name: 'product SHA identity', url: '/api/version', status: version.status, bytes: version.bytes, sha256: version.sha256, commitSha: versionBody.commitSha});
  await record('test-lab slashless root', '/test-lab', 200, {noindex: true});
  await record('test-lab trailing root', '/test-lab/', 200, {noindex: true});
  await record('c-815 slashless', '/test-lab/cases/c-815', 200, {noindex: true});
  await record('c-815 trailing', '/test-lab/cases/c-815/', 200, {noindex: true});
  await record('direct index file', '/test-lab/cases/c-815/index.html', 200, {noindex: true});
  await record('direct module', '/src/combos/render.mjs', 200);
  const rendererA = await record('renderer slashless', '/combos/render.html', 200);
  const rendererB = await record('renderer trailing', '/combos/render.html/', 200);
  if (rendererA.sha256 !== rendererB.sha256 || rendererA.bytes !== rendererB.bytes) throw new Error('renderer slash variants differ');
  const relativeModule = await record('renderer trailing relative module alias', '/combos/src/combos/render.mjs', 200);
  const directModule = await get(app, '/src/combos/render.mjs');
  if (relativeModule.sha256 !== directModule.sha256) throw new Error('renderer relative module alias differs from direct /src module');
  await record('query and upstream path', '/test-lab/cases/c-815?qa_probe=1&keep=two', 200, {noindex: true});
  await record('missing path', '/test-lab/no-such-qa-path-20261130', 404, {noindex: true});

  for (const [label, dir, extensions] of [
    ['font', join(process.cwd(), 'apps/web/public/fonts'), ['.woff', '.woff2']],
    ['v1', join(process.cwd(), 'apps/web/public/v1'), ['.json', '.html']],
    ['preview', join(process.cwd(), 'apps/web/public/previews'), ['.svg']],
  ]) {
    const file = await firstFile(dir, extensions);
    if (!file) throw new Error(`no representative ${label} file found under ${dir}`);
    const pathname = `/${relative(join(process.cwd(), 'apps/web/public'), file).split(sep).join('/')}`;
    const local = await readFile(file);
    const response = await get(app, pathname);
    if (response.status !== 200 || response.sha256 !== digest(local) || response.bytes !== local.length) throw new Error(`${label} main-origin response bytes differ from ${pathname}`);
    observations.push({name: `${label} main-origin byte parity`, url: pathname, status: response.status, bytes: response.bytes, sha256: response.sha256, localBytes: local.length, localSha256: digest(local), staticOriginCompared: false});
  }

  const raw = await readFile(originLog, 'utf8');
  const upstreamEvents = raw.split('\n').filter(Boolean).map(line => JSON.parse(line));
  const upstreamRequests = upstreamEvents.filter(event => event.method);
  for (const [path, query, resolvedPath] of [
    ['/test-lab/cases/c-815', '?qa_probe=1&keep=two', '/test-lab/cases/c-815/index.html'],
    ['/combos/render.html/', '', '/combos/render.html'],
    ['/combos/src/combos/render.mjs', '', '/src/combos/render.mjs'],
  ]) {
    if (!upstreamRequests.some(row => row.path === path && row.query === query && row.resolvedPath === resolvedPath)) throw new Error(`static origin did not log expected upstream path/query ${path}${query}`);
  }
  const miss = observations.find(row => row.name === 'missing path');
  if (miss?.status !== 404 || miss.noindex !== 'noindex, nofollow' || miss.origin?.status !== 404 || miss.origin.noindex !== 'noindex, nofollow') throw new Error('miss-path 404/noindex contract differs between Next and static origin');
  const result = {status: 'passed', productSha: process.env.QA_PRODUCT_SHA, workflowSha: process.env.GITHUB_SHA, node: process.version, overlaySha256: process.env.QA_OVERLAY_SHA256, observations, staticOriginLogEventCount: upstreamEvents.length, staticOriginHttpRequestCount: upstreamRequests.length, upstreamRequests};
  await (await import('node:fs/promises')).writeFile(output, `${JSON.stringify(result, null, 2)}\n`);
  console.log(`QA_RESULT_JSON ${output}`);
  console.log(`HTTP observations ${observations.length}; static-origin log events ${upstreamEvents.length} (includes listen event); HTTP request events ${upstreamRequests.length}`);
} catch (error) {
  const result = {status: 'failed', stage: 'http-probe', productSha: process.env.QA_PRODUCT_SHA, workflowSha: process.env.GITHUB_SHA, node: process.version, overlaySha256: process.env.QA_OVERLAY_SHA256, error: String(error), observations};
  await (await import('node:fs/promises')).writeFile(output, `${JSON.stringify(result, null, 2)}\n`).catch(() => {});
  console.error(`QA_FAILURE_STAGE=http-probe ${String(error)}`);
  process.exitCode = 1;
}
