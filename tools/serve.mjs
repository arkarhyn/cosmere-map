// Local static server. node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// `swap` replaces files with other text, for tests that compare two sets of data.
export function serve(port = 8137, swap = {}) {
  const s = createServer(async (q, r) => {
    let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith(sep)) p += 'index.html';
    const f = join(root, p);
    if (!f.startsWith(root) || p.includes(`${sep}.`)) { r.writeHead(404).end(); return; }
    try { const k = p.split(sep).filter(Boolean).join('/'), b = k in swap ? swap[k] : await readFile(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); } catch { r.writeHead(404).end('not found'); }
  });
  return new Promise((ok, no) => s.on('error', no).listen(port, '127.0.0.1', () => ok(s)));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) { const p = +process.argv[2] || 8137; await serve(p); console.log(`http://localhost:${p}/`); }
