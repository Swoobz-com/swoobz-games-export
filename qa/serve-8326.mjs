/* Tiny static file server for the standalone game. Run: node serve.mjs  → http://localhost:8326
 * R22 copy: adds .wav MIME so the biwa-twang samples fetch cleanly (+ Range/206 for the intro mp4). */
import http from 'http';
import { readFile } from 'fs';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));   // qa/ -> repo root
const PORT = 8326;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.mjs': 'text/javascript; charset=utf-8', '.mp4': 'video/mp4', '.wav': 'audio/wav',
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = normalize(join(ROOT, urlPath));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
  readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found: ' + urlPath); return; }
    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
    const noStore = 'no-store, no-cache, must-revalidate';   // always serve fresh code on refresh
    const range = req.headers.range && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (range && (range[1] || range[2])) {
      const start = range[1] ? parseInt(range[1], 10) : 0;
      const end = range[2] ? Math.min(parseInt(range[2], 10), data.length - 1) : data.length - 1;
      if (start > end || start >= data.length) { res.writeHead(416, { 'Content-Range': 'bytes */' + data.length }); res.end(); return; }
      res.writeHead(206, {
        'Content-Type': type, 'Cache-Control': noStore, 'Accept-Ranges': 'bytes',
        'Content-Range': 'bytes ' + start + '-' + end + '/' + data.length, 'Content-Length': end - start + 1,
      });
      res.end(data.subarray(start, end + 1));
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': noStore, 'Accept-Ranges': 'bytes' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log('Maze Runner → http://localhost:' + PORT));
