/* verify-r3 static server: node vserve.mjs <port> <root> [after|pre3a|pre3]
 * after: everything from <root> (= W).  pre3a: js/xlplay.js + js/boardxl.js from the r3a pre-edit copies (9079abde / 36f3ddd4), HTML = W (new HUD, exports guarded).
 * pre3: those two plus the pre-r3b HTML (486401e3) = the whole build before round 3.  Read-only; counts bytes per request (/__stats). */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const PORT = Number(process.argv[2]);
const ROOT = process.argv[3];
const MODE = process.argv[4] || 'after';
const M = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/';
const P3A = { '/js/xlplay.js': M + 'r3a/xlplay.pre-r3a.js', '/js/boardxl.js': M + 'r3a/boardxl.pre-r3a.js' };
const R3B = { '/js/xlplay.js': M + 'r3c/xlplay.pre-r3c.js', '/boardxl.html': M + 'r3c/boardxl.pre-r3c.html' };
const OVER = MODE === 'r3b' ? R3B : MODE === 'pre3a' ? P3A : MODE === 'pre3' ? { ...P3A, '/boardxl.html': M + 'r3b/boardxl.pre-r3b.html' } : {};
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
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
