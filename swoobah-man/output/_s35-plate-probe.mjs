/* S35 diagnostic: the mean colour of a FIXED board rectangle with the walker far away and the drift
 * pinned — the S33 "canvas-source blit shifts the whole plate" signature, measured. Throwaway. */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 6200 + (process.pid % 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(process.cwd(), rel));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('nope'); }
});
await new Promise((res) => server.listen(PORT, '127.0.0.1', res));
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'], defaultViewport: { width: 1600, height: 900 } });
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
await p.waitForFunction('window.SwoobahXLPlay && window.pinDrift', { timeout: 30000 });
await p.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000, polling: 200 });
const out = await p.evaluate(() => {
  const P = window.SwoobahXLPlay;
  P.__setManual(true); window.pinDrift(0);
  P.__placeAt(1, 1); P.repaint();
  const cv = document.getElementById('screen');
  const g = cv.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(172, 580, 126, 126).data;
  let r = 0, gg = 0, bb = 0, n = 126 * 126;
  for (let i = 0; i < n; i++) { r += d[i * 4]; gg += d[i * 4 + 1]; bb += d[i * 4 + 2]; }
  return { rect: [r / n, gg / n, bb / n].map((v) => +v.toFixed(2)), art: P.__artReady() };
});
console.log('plate rect mean rgb', out.rect);
await b.close(); server.close();
