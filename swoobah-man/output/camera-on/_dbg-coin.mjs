/* Why does the coin sampler read 1.00:1? Dump the real pixels. */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = 5413;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
}, { timeout: 20000 });
const R = await page.evaluate(() => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const cv = document.querySelector('canvas'), S = G.state(), x = cv.getContext('2d');
  S.paused = true;
  S.round.phase = { kind: 'active' }; S.round.survived = 1e9; S.round.rung = 0;
  S.round.outcome = null; S.warden = null; S.phase = 'play';
  S.player.x = 11 * V.TILE + 4; S.player.y = 14 * V.TILE + 4; S.player.col = 11; S.player.row = 14;
  G.tick(S); G.render(S);
  const k = V.scale();
  const d = x.getImageData(0, 0, cv.width, cv.height).data;
  const px = (X, Y) => { const i = (Math.round(Y) * cv.width + Math.round(X)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
  const out = [];
  for (let r = 0; r < V.ROWS && out.length < 6; r++) {
    for (let c = 0; c < V.COLS && out.length < 6; c++) {
      if (!S.grid.orbs[M.key(c, r)]) continue;
      const cell = V.cell(c, r);
      const cx = cell.cx * k, cy = cell.cy * k;
      if (cx < 30 || cy < 30 || cx > cv.width - 30 || cy > cv.height - 30) continue;
      const ring = [];
      for (const rad of [8, 13, 16, 19, 24, 30]) ring.push([rad, px(cx + rad, cy)]);
      out.push({ c, r, cx: Math.round(cx), cy: Math.round(cy), face: px(cx, cy), ring });
    }
  }
  return { out, k, coinR: V.COIN_R, cell: V.cell(11, 14), canvas: [cv.width, cv.height],
           spin: G.COIN.cell(S), cells: G.COIN.CELLS };
});
await browser.close(); server.close();
console.log(JSON.stringify(R, null, 1));
