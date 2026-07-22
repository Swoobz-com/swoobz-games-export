/* animotty isolated static server — copy of serve.mjs, ROOT pinned to game root, PORT 8302.
   8178 is Tim's LIVE server (never touched). Run from anywhere; kill own PID at end. */
import http from 'http';
import { readFile } from 'fs';
import { extname, join, normalize } from 'path';

const ROOT = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\maze-runner';
const PORT = 8302;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.mjs': 'text/javascript; charset=utf-8',
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = normalize(join(ROOT, urlPath));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
  readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found: ' + urlPath); return; }
    res.writeHead(200, {
      'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log('animotty server -> http://127.0.0.1:' + PORT + ' (pid ' + process.pid + ')'));
