/* r4c copy: mode 'prepage' serves tools/boardxl.pre-r4b.html (112b9fc7, no sound script) as /boardxl.html over root.
 * r4a static server: node vserve.mjs <port> <root> [after|pre]
 * after: everything from <root> (= CA).  pre: js/xlplay.js, js/boardxl.js, js/xlmobile.js from the r4a pre-edit
 * copies (e0cc77e2 / 21fb8580 / 33d6eafb), everything else from <root>. Read-only. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const PORT = Number(process.argv[2]);
const ROOT = process.argv[3];
const MODE = process.argv[4] || 'after';
const R4A = join(dirname(fileURLToPath(import.meta.url)), '..');
const OVER = MODE === 'prepage' ? { '/boardxl.html': join(dirname(fileURLToPath(import.meta.url)), 'boardxl.pre-r4b.html') } : MODE === 'pre' ? { '/js/xlplay.js': join(R4A, 'xlplay.pre-r4a.js'), '/js/boardxl.js': join(R4A, 'boardxl.pre-r4a.js'), '/js/xlmobile.js': join(R4A, 'xlmobile.pre-r4a.js') } : {};
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webm': 'video/webm', '.jpg': 'image/jpeg' };
let bytes = 0, reqs = 0;
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__stats') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ bytes, reqs })); return; }
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = OVER[rel] || join(ROOT, normalize(rel.split('/').filter(Boolean).join('/')));
    const body = await readFile(file);
    bytes += body.length; reqs++;
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(`vserve ${MODE} http://127.0.0.1:${PORT}/ root ${ROOT} (pid ${process.pid})`));
