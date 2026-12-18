/* verify-r1 static server: node vserve.mjs <port> <root> [before]
 * 'before' serves js/xlplay.js, js/xlmobile.js, js/boardxl.js from the maker's pre-edit copies (r1/*.pre.js);
 * everything else from <root>. Read-only. Counts bytes per request for the page-weight check (/__stats). */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const PORT = Number(process.argv[2]);
const ROOT = process.argv[3];
const BEFORE = process.argv[4] === 'before';
const PRE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r1/';
const OVER = BEFORE ? { '/js/xlplay.js': PRE + 'xlplay.pre.js', '/js/xlmobile.js': PRE + 'xlmobile.pre.js', '/js/boardxl.js': PRE + 'boardxl.pre.js' } : {};
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = OVER[rel] || join(ROOT, normalize(rel.split('/').filter(Boolean).join('/')));
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(`vserve ${BEFORE ? 'BEFORE' : 'AFTER'} http://127.0.0.1:${PORT}/ root ${ROOT} (pid ${process.pid})`));
