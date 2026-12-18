/* r4f static server, read-only, 127.0.0.1 only, exits if the port is taken.
 * node srv.mjs <port> <root> [oldDir]
 * /old/<path>: the same tree, but a file that exists under oldDir (the saved pre-r4f boardxl.html, js/xlsfx.js, js/xlplay.js)
 * is served from there instead, i.e. the CA exactly as it was before this round. */
import { createServer } from 'node:http';
import { readFile, access } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const PORT = Number(process.argv[2]), ROOT = process.argv[3], OLD = process.argv[4] || null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webm': 'video/webm', '.jpg': 'image/jpeg' };
const srv = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let rel = decodeURIComponent(url.pathname), old = false;
    if (OLD && rel.startsWith('/old/')) { old = true; rel = rel.slice(4); }
    if (rel === '/') rel = '/index.html';
    const clean = normalize(rel.split('/').filter(Boolean).join('/'));
    let file = join(ROOT, clean);
    if (old) { const o = join(OLD, clean); try { await access(o); file = o; } catch {} }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'content-length': body.length });
    res.end(body);
  } catch (e) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
});
srv.on('error', (e) => { console.error('listen error', e.code); process.exit(3); });
srv.listen(PORT, '127.0.0.1', () => console.log('srv port ' + PORT + ' root ' + ROOT + ' old ' + OLD + ' pid ' + process.pid));
