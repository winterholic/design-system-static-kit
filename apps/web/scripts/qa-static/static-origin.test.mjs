import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStaticOrigin} from './static-origin.mjs';

test('Build Output substitute preserves index aliases, direct files, query logging and 404', async () => {
  const root = await mkdtemp(join(tmpdir(), 'qa-static-origin-'));
  const lines = [];
  await mkdir(join(root, 'test-lab/cases/c-815'), {recursive: true});
  await mkdir(join(root, 'src/combos'), {recursive: true});
  await mkdir(join(root, 'combos'), {recursive: true});
  await writeFile(join(root, 'test-lab/cases/c-815/index.html'), 'case');
  await writeFile(join(root, 'src/combos/render.mjs'), 'module');
  await writeFile(join(root, 'combos/render.html'), 'renderer');
  const server = createStaticOrigin(root, line => lines.push(JSON.parse(line)));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const slashless = await fetch(`${base}/test-lab/cases/c-815?x=1`);
    assert.equal(slashless.status, 200);
    assert.equal(slashless.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.equal(await slashless.text(), 'case');
    assert.equal((await fetch(`${base}/test-lab/cases/c-815/`)).status, 200);
    assert.equal(await (await fetch(`${base}/combos/src/combos/render.mjs`)).text(), 'module');
    assert.equal(await (await fetch(`${base}/combos/render.html/`)).text(), 'renderer');
    const missing = await fetch(`${base}/test-lab/no-such-qa-path-20261130`);
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.deepEqual(lines.at(-1).headers, {'X-Robots-Tag': 'noindex, nofollow'});
    assert.deepEqual(lines[0], {method: 'GET', path: '/test-lab/cases/c-815', query: '?x=1', resolvedPath: '/test-lab/cases/c-815/index.html', status: 200, headers: {'X-Robots-Tag': 'noindex, nofollow'}});
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(root, {recursive: true, force: true});
  }
});
