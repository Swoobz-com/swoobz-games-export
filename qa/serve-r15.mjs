/* R15 proof static server on 8310 (my own copy — 8178 is Tim's LIVE server, off-limits). ROOT = game root. */
import http from 'http';
import { readFile } from 'fs';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');          // qa/ -> game root
const PORT = 8310;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.jfif': 'image/jpeg', '.jpeg': 'image/jpeg', '.mjs': 'text/javascript; charset=utf-8',
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const fp = normalize(join(ROOT, urlPath));
  if (!fp.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => console.log('R15 proof server on http://localhost:' + PORT + ' ROOT=' + ROOT));
