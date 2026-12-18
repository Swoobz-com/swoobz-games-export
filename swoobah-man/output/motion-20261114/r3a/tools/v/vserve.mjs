/* verify-r2 static server: node vserve.mjs <port> <root> [after|r1|pre]
 * after: everything from <root> (= W).  r1: js/xlplay.js from the maker's round-1 copy (r2/xlplay.pre-r2.js, md5 43f25df5).
 * pre: the three round-1 pre-edit copies (r1/*.pre.js, pre-round-1).  Read-only; counts bytes per request (/__stats). */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const PORT = Number(process.argv[2]);
const ROOT = process.argv[3];
const MODE = process.argv[4] || 'after';
const M = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/';
const OVER = MODE === 'r1' ? { '/js/xlplay.js': M + 'r2/xlplay.pre-r2.js' }
  : MODE === 'r3pre' ? { '/js/xlplay.js': M + 'r3a/xlplay.pre-r3a.js', '/js/boardxl.js': M + 'r3a/boardxl.pre-r3a.js' }
  : MODE === 'pre' ? { '/js/xlplay.js': M + 'r1/xlplay.pre.js', '/js/xlmobile.js': M + 'r1/xlmobile.pre.js', '/js/boardxl.js': M + 'r1/boardxl.pre.js' } : {};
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
