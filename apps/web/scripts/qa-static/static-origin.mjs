import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {access, stat} from 'node:fs/promises';
import {extname, join, resolve, sep} from 'node:path';

const mime = {'.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff'};

export function createStaticOrigin(staticRoot, log = console.log) {
  const root = resolve(staticRoot);
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://static-origin');
    const originalPath = url.pathname;
    let pathname = originalPath;
    let robots = false;
    if (/^\/test-lab(?:\/.*)?$/.test(pathname)) robots = true;
    if (pathname === '/test-lab' || pathname === '/test-lab/') pathname = '/test-lab/index.html';
    else if (/^\/test-lab\/.+\/$/.test(pathname)) pathname = `${pathname.slice(0, -1)}/index.html`;
    else if (/^\/test-lab\/.+$/.test(pathname)) {
      const direct = resolve(root, `.${pathname}`);
      let info;
      try { info = await stat(direct); } catch {}
      if (!info?.isFile()) pathname = `${pathname}/index.html`;
    }
    if (/^\/combos\/render\.html\/$/.test(pathname)) pathname = '/combos/render.html';
    if (/^\/combos\/src\/.+/.test(pathname)) pathname = pathname.replace(/^\/combos\/src\//, '/src/');
    const file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(`${root}${sep}`)) {
      res.writeHead(400).end();
      return;
    }
    const exists = await access(file).then(() => true, () => false);
    const responseHeaders = robots ? {'X-Robots-Tag': 'noindex, nofollow'} : {};
    log(JSON.stringify({method: req.method, path: url.pathname, query: url.search, resolvedPath: pathname, status: exists ? 200 : 404, headers: responseHeaders}));
    for (const [name, value] of Object.entries(responseHeaders)) res.setHeader(name, value);
    if (!exists) { res.writeHead(404).end('Not Found'); return; }
    res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
    res.writeHead(200);
    createReadStream(file).pipe(res);
  });
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const root = process.env.STATIC_ROOT;
  const port = Number(process.env.STATIC_PORT ?? 4100);
  if (!root) throw new Error('STATIC_ROOT is required');
  createStaticOrigin(root).listen(port, '127.0.0.1', () => console.log(JSON.stringify({event: 'listening', port, root})));
}
