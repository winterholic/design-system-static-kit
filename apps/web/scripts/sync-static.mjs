// 호환 정적 산출물(03-interfaces.md 5.2절)을 커밋된 site/에서 public/으로 복사한다.
// 바이트를 만들지 않고 복사만 한다. site/는 루트 verify(check-generated)가 새 빌드와 바이트 동일함을 보증한다.
import {cp, lstat, mkdir, rm, readdir, stat, writeFile} from 'node:fs/promises';
import {join, resolve, relative, sep} from 'node:path';

const web = resolve(import.meta.dirname, '..');
const site = resolve(web, '../../site');
const out = join(web, 'public');
const trees = ['examples', 'v1', 'gallery', 'test-lab', 'src', 'previews', 'catalog-chunks'];
const fontAssets = join(web, 'assets/fonts');

async function assertNoSymlinkParents(output) {
  const qaRoot = join(web, '.qa');
  const parts = relative(qaRoot, output).split(sep);
  let current = qaRoot;
  for (let i = 0; i <= parts.length; i += 1) {
    const info = await lstat(current).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!info) return;
    if (info.isSymbolicLink()) throw new Error(`QA artifact output path cannot traverse a symlink: ${current}`);
    if (i < parts.length && !info.isDirectory()) throw new Error(`QA artifact output parent is not a directory: ${current}`);
    current = join(current, parts[i] ?? '');
  }
}

function parseArgs(args) {
  let mode = 'default';
  let output;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--mode' && args[i + 1]) {
      mode = args[++i];
    } else if (args[i] === '--out' && args[i + 1]) {
      output = resolve(args[++i]);
    } else {
      throw new Error(`Unknown or incomplete argument: ${args[i]}`);
    }
  }
  if (mode === 'default' && output) throw new Error('--out is only valid with --mode qa-artifact');
  if (mode !== 'default' && mode !== 'qa-artifact') throw new Error(`Unsupported mode: ${mode}`);
  if (mode === 'qa-artifact') {
    if (!output) throw new Error('--mode qa-artifact requires --out <directory>');
    const qaRoot = join(web, '.qa');
    const rel = relative(qaRoot, output);
    if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || resolve(output) === resolve(web)) {
      throw new Error(`QA artifact output must be a child of ${qaRoot}`);
    }
    for (const source of [site, fontAssets, out]) {
      const sourceRel = relative(resolve(source), output);
      const outputRel = relative(output, resolve(source));
      if (!sourceRel.startsWith(`..${sep}`) && sourceRel !== '..' && sourceRel !== '') {
        throw new Error(`QA artifact output cannot contain source directory: ${source}`);
      }
      if (!outputRel.startsWith(`..${sep}`) && outputRel !== '..' && outputRel !== '') {
        throw new Error(`QA artifact output cannot replace or contain source directory: ${source}`);
      }
      if (resolve(output) === resolve(source)) throw new Error(`QA artifact output cannot replace source directory: ${source}`);
    }
  }
  return {mode, output};
}

async function requireSources(paths) {
  for (const path of paths) {
    const info = await stat(path).catch(() => null);
    if (!info?.isDirectory() && !info?.isFile()) throw new Error(`Required static asset source is missing: ${path}`);
  }
}

const {mode, output} = parseArgs(process.argv.slice(2));

if (mode === 'qa-artifact') {
  await assertNoSymlinkParents(output);
  // Preserve the established public paths as the artifact root: /test-lab, /src and /combos/render.html.
  // Fonts stay at /fonts because rendered QA cases and the legacy renderer may request them at the origin root.
  const qaSources = [join(site, 'test-lab'), join(site, 'src'), join(site, 'combos/render.html'), fontAssets];
  const deployRoot = join(output, '.vercel/output');
  const staticRoot = join(deployRoot, 'static');
  await requireSources(qaSources);
  await rm(output, {recursive: true, force: true});
  await mkdir(staticRoot, {recursive: true});
  await cp(qaSources[0], join(staticRoot, 'test-lab'), {recursive: true});
  await cp(qaSources[1], join(staticRoot, 'src'), {recursive: true});
  await mkdir(join(staticRoot, 'combos'), {recursive: true});
  await cp(qaSources[2], join(staticRoot, 'combos/render.html'));
  await cp(qaSources[3], join(staticRoot, 'fonts'), {recursive: true});
  const config = {
    version: 3,
    routes: [
      {src: '^/test-lab(?:/.*)?$', headers: {'X-Robots-Tag': 'noindex, nofollow'}, continue: true},
      {src: '^/test-lab/?$', dest: '/test-lab/index.html'},
      {src: '^/test-lab/(.+)/$', dest: '/test-lab/$1/index.html'},
      // Keep direct files when they exist, then rewrite slashless directory requests to their index.html.
      {src: '^/test-lab/(.+)$', dest: '/test-lab/$1/index.html', check: true},
      {src: '^/combos/src/(.+)$', dest: '/src/$1'},
      {src: '^/combos/render\\.html/$', dest: '/combos/render.html'},
    ],
  };
  await mkdir(deployRoot, {recursive: true});
  await writeFile(join(deployRoot, 'config.json'), `${JSON.stringify(config, null, 2)}\n`);
  console.log(`QA_ARTIFACT test-lab, src, combos/render.html, fonts → ${staticRoot}`);
} else {
  await rm(out, {recursive: true, force: true});
  await mkdir(join(out, 'docs'), {recursive: true});
  await mkdir(join(out, 'combos'), {recursive: true});
  // site/ 의 생성물이 없으면 조용히 넘기지 않는다. 미리보기가 빠진 채 배포되면 목록 카드가 모두 빈 자리가 된다(npm run build 를 먼저 실행한다).
  for (const t of trees) await cp(join(site, t), join(out, t), {recursive: true});
  for (const f of (await readdir(join(site, 'docs'))).filter(f => f.endsWith('.html'))) await cp(join(site, 'docs', f), join(out, 'docs', f));
  await cp(join(site, 'combos/render.html'), join(out, 'combos/render.html'));
  for (const single of ['catalog-index.json', 'search-index.json']) await cp(join(site, single), join(out, single));
  await cp(fontAssets, join(out, 'fonts'), {recursive: true});
  console.log(`SYNCED ${trees.join(', ')}, docs/*.html, combos/render.html, catalog-index.json, fonts → apps/web/public`);
}
