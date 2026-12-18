/* verify-r4c static server. node vserve5.mjs <port> <root> [overrideDir]
 * Serves <root>; if overrideDir is given, a file that exists there (same relative path) is served instead. Read-only. */
import { createServer } from 'node:http';
import { readFile, access } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const PORT = Number(process.argv[2]), ROOT = process.argv[3], OVER = process.argv[4] || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webm': 'video/webm', '.jpg': 'image/jpeg' };
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const sub = normalize(rel.split('/').filter(Boolean).join('/'));
    let file = join(ROOT, sub);
    if (OVER) { const o = join(OVER, sub); try { await access(o); file = o; } catch { /* not overridden */ } }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(`vserve5 http://127.0.0.1:${PORT}/ root ${ROOT} over ${OVER || '-'} (pid ${process.pid})`));
