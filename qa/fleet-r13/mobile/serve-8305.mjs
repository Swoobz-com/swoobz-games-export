/* Tiny static file server for the standalone game — QA-owned copy, port 8305 (8178 is Tim's live
   server, never touch). Run: node serve-8305.mjs → http://localhost:8305 */
import http from 'http';
import { readFile } from 'fs';
import { extname, join, normalize } from 'path';

const ROOT = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\maze-runner';
const PORT = 8305;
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
}).listen(PORT, '127.0.0.1', () => console.log('Maze Runner (QA copy) -> http://localhost:' + PORT));
