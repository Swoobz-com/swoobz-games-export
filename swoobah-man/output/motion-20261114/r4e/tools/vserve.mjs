/* r4d static server (from r4c/tools/vserve.mjs). node vserve.mjs <port> <root> [after|oldca|block]
 * after: everything from <root>.  oldca: the five r4d-edited files from r4d/before/ (old CA), rest from <root>.
 * block: like after, but /js/xlsfx.js answers 404 (module never loads). Read-only. Fixed port, fails if taken. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const PORT = Number(process.argv[2]);
const ROOT = process.argv[3];
const MODE = process.argv[4] || 'after';
const BEFORE = join(dirname(fileURLToPath(import.meta.url)), '..', 'before');
const OVER = MODE === 'oldca' ? Object.fromEntries(['/boardxl.html', '/js/xlsfx.js', '/js/xlplay.js', '/js/envworld.js', '/js/boardxl.js'].map((u) => [u, join(BEFORE, u)])) : {};
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webm': 'video/webm', '.jpg': 'image/jpeg' };
let bytes = 0, reqs = 0;
const srv = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__stats') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ bytes, reqs })); return; }
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    if (MODE === 'block' && rel === '/js/xlsfx.js') throw new Error('blocked');
    const file = OVER[rel] || join(ROOT, normalize(rel.split('/').filter(Boolean).join('/')));
    const body = await readFile(file);
    bytes += body.length; reqs++;
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
});
srv.on('error', (e) => { console.error('vserve error', e.code); process.exit(1); });
srv.listen(PORT, '127.0.0.1', () => console.log(`vserve ${MODE} http://127.0.0.1:${PORT}/ root ${ROOT} (pid ${process.pid})`));
