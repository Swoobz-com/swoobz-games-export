/* verify-r4d static server. node serve2.mjs <port> <root>. Read-only, 127.0.0.1 only, fails if the port is taken.
 * A path starting with /blk/ is the same tree but js/xlsfx.js answers 404 (the "module never loads" case). */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const PORT = Number(process.argv[2]), ROOT = process.argv[3];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webm': 'video/webm', '.jpg': 'image/jpeg' };
const srv = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let rel = decodeURIComponent(url.pathname), blk = false;
    if (rel.startsWith('/blk/')) { blk = true; rel = rel.slice(4); }
    if (rel === '/') rel = '/index.html';
    if (blk && rel === '/js/xlsfx.js') { res.writeHead(404, { 'content-type': 'text/plain' }).end('blocked'); return; }
    const file = join(ROOT, normalize(rel.split('/').filter(Boolean).join('/')));
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'content-length': body.length });
    res.end(body);
  } catch (e) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
});
srv.on('error', (e) => { console.error('listen error', e.code); process.exit(3); });
srv.listen(PORT, '127.0.0.1', () => console.log('serve2 port ' + PORT + ' root ' + ROOT + ' pid ' + process.pid));
