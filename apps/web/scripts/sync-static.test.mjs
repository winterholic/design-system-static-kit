import assert from 'node:assert/strict';
import {cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile} from 'node:fs/promises';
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
