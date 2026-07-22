/* R17 proof server — my OWN serve copy on :8312 (8178 is Tim's LIVE server, off-limits).
 * Serves the maze-runner root; adds video/mp4 mime + HTTP Range support so Chrome can play + SEEK
 * the intro trailer in the entry pane (the 'ended' test seeks near the end). Run: node qa/serve-r17.mjs
 * (copied from serve-r16.mjs, PORT bumped to 8312.)
 */
import http from 'http';
import { readFile, stat, createReadStream } from 'fs';
import { extname, join, normalize, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));   // qa/.. = maze-runner root
const PORT = 8312;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.mjs': 'text/javascript; charset=utf-8', '.mp4': 'video/mp4', '.aac': 'audio/aac',
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = normalize(join(ROOT, urlPath));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
  const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
  stat(filePath, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('not found: ' + urlPath); return; }
    const range = req.headers.range;
    if (range) {                                   // HTTP Range → 206 partial (video seeking)
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      let start = m && m[1] ? parseInt(m[1], 10) : 0;
      let end = m && m[2] ? parseInt(m[2], 10) : st.size - 1;
      if (isNaN(start) || start < 0) start = 0;
      if (isNaN(end) || end >= st.size) end = st.size - 1;
      if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); res.end(); return; }
      res.writeHead(206, {
        'Content-Type': type, 'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1,
        'Cache-Control': 'no-store',
      });
      createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
    readFile(filePath, (e2, data) => {
      if (e2) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
      res.end(data);
    });
  });
}).listen(PORT, '127.0.0.1', () => console.log('R17 proof server → http://localhost:' + PORT));
