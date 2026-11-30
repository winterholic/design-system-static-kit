import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import test from 'node:test';

const sourceScript = fileURLToPath(new URL('./sync-static.mjs', import.meta.url));

async function fixture(t) {
  const tempRoot = await mkdtemp(join(tmpdir(), 'dsk-sync-static-'));
  const root = await realpath(tempRoot);
  t.after(() => rm(root, {recursive: true, force: true}));
  const web = join(root, 'apps/web');
  const site = join(root, 'site');
  await mkdir(join(web, 'scripts'), {recursive: true});
  await mkdir(join(web, 'assets/fonts'), {recursive: true});
  await cp(sourceScript, join(web, 'scripts/sync-static.mjs'));
  for (const path of ['examples/demo/index.html', 'v1/catalog.json', 'gallery/index.html', 'test-lab/index.html', 'test-lab/cases/demo/index.html', 'src/combos/render.mjs', 'previews/demo.svg', 'catalog-chunks/demo.json', 'docs/reference.html', 'combos/render.html']) {
    const file = join(site, path);
    await mkdir(join(file, '..'), {recursive: true});
    await writeFile(file, `fixture:${path}`);
  }
  await writeFile(join(site, 'catalog-index.json'), 'fixture:catalog-index.json');
  await writeFile(join(site, 'search-index.json'), 'fixture:search-index.json');
  await writeFile(join(web, 'assets/fonts/qa.woff2'), 'fixture:font');
  return {root, web, site};
}

function run(script, args = []) {
  return spawnSync(process.execPath, [script, ...args], {encoding: 'utf8'});
}

async function filesUnder(path, prefix = '') {
  const entries = await readdir(path, {withFileTypes: true});
  const found = [];
  for (const entry of entries) {
    const rel = join(prefix, entry.name).replaceAll('\\', '/');
    if (entry.isDirectory()) found.push(...await filesUnder(join(path, entry.name), rel));
    else found.push(rel);
  }
  return found.sort();
}

async function startBuildOutputServer(staticRoot, routes) {
  const server = createServer(async (request, response) => {
    const requestUrl = new URL(request.url, 'http://local.test');
    const originalPath = requestUrl.pathname;
    let pathname = originalPath;
    const headers = {};
    for (const route of routes) {
      const match = pathname.match(new RegExp(route.src));
      if (!match) continue;
      Object.assign(headers, route.headers ?? {});
      if (route.dest) {
        if (route.check) {
          const candidate = resolve(staticRoot, `.${pathname}`);
          const candidateInfo = await stat(candidate).catch(() => null);
          if (candidateInfo?.isFile()) break;
        }
        pathname = route.dest.replaceAll('$1', match[1] ?? '');
        break;
      }
      if (!route.continue) break;
    }
    const target = resolve(staticRoot, `.${pathname}`);
    if (target !== staticRoot && !target.startsWith(staticRoot + sep)) {
      response.writeHead(400, headers).end('invalid path');
      return;
    }
    const info = await stat(target).catch(() => null);
    if (!info?.isFile()) {
      const error = info?.isDirectory() ? 'EISDIR' : 'ENOENT';
      response.writeHead(info?.isDirectory() ? 500 : 404, {...headers, 'X-Local-Resolution-Error': error}).end(error);
      return;
    }
    const bytes = await readFile(target);
    const type = extname(target) === '.html' ? 'text/html; charset=utf-8' : extname(target) === '.mjs' ? 'text/javascript; charset=utf-8' : 'application/octet-stream';
    response.writeHead(200, {...headers, 'Content-Type': type, 'Content-Length': bytes.length, 'X-Observed-Query': requestUrl.search}).end(bytes);
  });
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  return {server, origin: `http://127.0.0.1:${server.address().port}`};
}

test('default mode keeps the full Vercel public copy including all established public groups', async t => {
  const {web} = await fixture(t);
  const result = run(join(web, 'scripts/sync-static.mjs'));
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(await filesUnder(join(web, 'public')), [
    'catalog-chunks/demo.json', 'catalog-index.json', 'combos/render.html', 'docs/reference.html',
    'examples/demo/index.html', 'fonts/qa.woff2', 'gallery/index.html', 'previews/demo.svg',
    'search-index.json', 'src/combos/render.mjs', 'test-lab/cases/demo/index.html', 'test-lab/index.html', 'v1/catalog.json',
  ]);
});

test('QA artifact mode preserves the legacy URL tree and dependencies while excluding unrelated public files', async t => {
  const {web} = await fixture(t);
  const out = join(web, '.qa/qa-static');
  const result = run(join(web, 'scripts/sync-static.mjs'), ['--mode', 'qa-artifact', '--out', out]);
  assert.equal(result.status, 0, result.stderr);
  const staticRoot = join(out, '.vercel/output/static');
  assert.deepEqual(await filesUnder(out), [
    '.vercel/output/config.json', '.vercel/output/static/combos/render.html',
    '.vercel/output/static/fonts/qa.woff2', '.vercel/output/static/src/combos/render.mjs',
    '.vercel/output/static/test-lab/cases/demo/index.html', '.vercel/output/static/test-lab/index.html',
  ]);
  assert.equal(await readFile(join(staticRoot, 'combos/render.html'), 'utf8'), 'fixture:combos/render.html');
  assert.equal(await readFile(join(staticRoot, 'src/combos/render.mjs'), 'utf8'), 'fixture:src/combos/render.mjs');
  const config = JSON.parse(await readFile(join(out, '.vercel/output/config.json'), 'utf8'));
  assert.equal(config.version, 3);
  assert.ok(config.routes.some(({src, dest}) => src === '^/test-lab/?$' && dest === '/test-lab/index.html'));
  assert.ok(config.routes.some(({src, dest}) => src === '^/test-lab/(.+)/$' && dest === '/test-lab/$1/index.html'));
  assert.ok(config.routes.some(({src, headers, continue: keepRouting}) => src === '^/test-lab(?:/.*)?$' && headers?.['X-Robots-Tag'] === 'noindex, nofollow' && keepRouting));
  assert.ok(config.routes.some(({src, dest}) => src === '^/combos/src/(.+)$' && dest === '/src/$1'));
});

test('generated Build Output routes preserve slashless test-lab indexes and all legacy request contracts', async t => {
  const {web, site} = await fixture(t);
  const sample = join(site, 'test-lab/cases/c-815/index.html');
  const directHtml = join(site, 'test-lab/cases/c-815/detail.html');
  const rendererHtml = join(site, 'combos/render.html');
  const rendererModule = join(site, 'src/combos/render.mjs');
  await mkdir(join(sample, '..'), {recursive: true});
  await writeFile(sample, '<!doctype html><meta name="robots" content="noindex, nofollow"><p>case c-815</p>');
  await writeFile(directHtml, '<!doctype html><p>direct html</p>');
  await writeFile(rendererHtml, '<!doctype html><meta name="robots" content="noindex"><script type="module" src="../src/combos/render.mjs"></script>');
  await writeFile(rendererModule, 'export const renderer = "legacy";');
  const out = join(web, '.qa/qa-static');
  const result = run(join(web, 'scripts/sync-static.mjs'), ['--mode', 'qa-artifact', '--out', out]);
  assert.equal(result.status, 0, result.stderr);
  const staticRoot = join(out, '.vercel/output/static');
  const config = JSON.parse(await readFile(join(out, '.vercel/output/config.json'), 'utf8'));
  const {server, origin} = await startBuildOutputServer(staticRoot, config.routes);
  t.after(() => new Promise(resolveClose => server.close(resolveClose)));

  for (const [path, expectedFile] of [
    ['/test-lab', join(site, 'test-lab/index.html')],
    ['/test-lab/', join(site, 'test-lab/index.html')],
    ['/test-lab/cases/c-815', sample],
    ['/test-lab/cases/c-815/', sample],
  ]) {
    const response = await fetch(origin + path + '?sample=c-815&query=a%20b');
    assert.equal(response.status, 200, `${path}: ${response.headers.get('x-local-resolution-error') ?? 'route failed'}`);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.equal(response.headers.get('x-observed-query'), '?sample=c-815&query=a%20b');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(expectedFile));
  }
  const slashlessRule = config.routes.find(({src}) => src === '^/test-lab/(.+)$');
  assert.deepEqual(slashlessRule, {src: '^/test-lab/(.+)$', dest: '/test-lab/$1/index.html', check: true}, 'slashless directories need an explicit filesystem-aware index rewrite');

  const direct = await fetch(origin + '/test-lab/cases/c-815/detail.html?view=direct');
  assert.equal(direct.status, 200);
  assert.equal(direct.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(direct.headers.get('x-observed-query'), '?view=direct');
  assert.deepEqual(Buffer.from(await direct.arrayBuffer()), await readFile(directHtml));
  const missing = await fetch(origin + '/test-lab/cases/not-a-case.html');
  assert.equal(missing.status, 404);

  const expectedRenderer = await readFile(rendererHtml);
  for (const pagePath of ['/combos/render.html?mode=old', '/combos/render.html/?mode=old']) {
    const page = await fetch(origin + pagePath);
    assert.equal(page.status, 200, pagePath);
    assert.equal(page.headers.get('x-observed-query'), '?mode=old');
    assert.deepEqual(Buffer.from(await page.arrayBuffer()), expectedRenderer);
    const moduleUrl = new URL('../src/combos/render.mjs', page.url);
    const module = await fetch(moduleUrl);
    assert.equal(module.status, 200, moduleUrl.pathname);
    assert.deepEqual(Buffer.from(await module.arrayBuffer()), await readFile(rendererModule));
  }
});

test('invalid QA artifact arguments fail before changing the default public tree', async t => {
  const {web} = await fixture(t);
  const marker = join(web, 'public/keep.txt');
  await mkdir(join(web, 'public'), {recursive: true});
  await writeFile(marker, 'preserve');
  const result = run(join(web, 'scripts/sync-static.mjs'), ['--mode', 'qa-artifact']);
  assert.notEqual(result.status, 0);
  assert.equal(await readFile(marker, 'utf8'), 'preserve');
});


test('QA artifact mode refuses a symlinked .qa parent before deleting its target', async t => {
  const {web, site} = await fixture(t);
  const target = join(site, 'qa-static');
  await mkdir(target);
  await writeFile(join(target, 'keep.txt'), 'preserve');
  await symlink(site, join(web, '.qa'), 'dir');
  const result = run(join(web, 'scripts/sync-static.mjs'), ['--mode', 'qa-artifact', '--out', join(web, '.qa/qa-static')]);
  assert.notEqual(result.status, 0);
  assert.equal(await readFile(join(target, 'keep.txt'), 'utf8'), 'preserve');
});
