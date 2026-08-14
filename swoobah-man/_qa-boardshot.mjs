/* _qa-boardshot.mjs — the BOARD alone, plus a tile-matched zoom crop.
 *
 * The comparison Tim actually makes is "put the desktop render beside
 * 32-premium-2d.jpg and look", and that is impossible from a full-page
 * screenshot: our tile is 23.6px and the reference's is 112.7px, so any crop
 * pair chosen by pixel coordinates compares two different amounts of board.
 * This crops BOTH by TILES — six tiles square, blown up to the same width — so
 * the two pictures show the same thing at the same size.
 *
 *   node _qa-boardshot.mjs <outdir> [port] [tileCol] [tileRow]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || 'shots-depth';
const PORT = Number(process.argv[3] || 5196);
const COL = Number(process.argv[4] ?? 8), ROW = Number(process.argv[5] ?? 8);
const TILES = 6, WIDE = 1020;
const TYPES = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url,'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control':'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox','--force-color-profile=srgb','--disable-lcd-text','--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 800));

const shots = await page.evaluate(async (TILES, WIDE, COL, ROW) => {
  const cut = (src, sx, sy, sw, sh, dw) => {
    const c = document.createElement('canvas'); c.width = dw; c.height = Math.round(dw*sh/sw);
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  };
  const cv = document.querySelector('canvas');
  const V = SwoobahGame.VIEW, k = V.scale();
  /* OURS: TILES tiles starting at (COL,ROW), THROUGH THE CAMERA.
   *
   * This was `V.X + COL*V.TILE` with a single square side `TILES*V.TILE*k`, and
   * under the camera that is wrong twice over. A tile is a trapezoid whose
   * position depends on its depth, and the region is NOT SQUARE: the ground
   * squashes by 0.50, so TILES tiles across draws roughly twice as wide as
   * TILES tiles deep. Forcing a square made the "same amount of board" claim in
   * this file's own header false — which matters, because the whole point of
   * the file is an eyeball comparison against the reference art. */
  const c0 = V.cell(COL, ROW), c1 = V.cell(COL + TILES - 1, ROW + TILES - 1);
  const ox = c0.x0*k, oy = c0.y0*k;
  const ow = (c1.x1 - c0.x0)*k, oh = (c1.y1 - c0.y0)*k;
  const board = cv.toDataURL('image/png');
  const oursZoom = cut(cv, ox, oy, ow, oh, WIDE);
  /* THE REFERENCE at the SAME number of tiles. Its pitch is measured, not
   * assumed: 112.71px, from the coin-blob lattice (see _qa-depth-audit.mjs). */
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload=()=>res(i); i.onerror=rej;
    i.src = '/output/concept-art/32-premium-2d.jpg'; });
  const RP = 112.71, RX = 201, RY = 274;                 // playfield origin, measured
  const refZoom = cut(img, RX + 1.0*RP, RY + 0.6*RP, TILES*RP, TILES*RP, WIDE);
  return { board, oursZoom, refZoom, tilePx: +(V.TILE*k).toFixed(2) };
}, TILES, WIDE, COL, ROW);

await browser.close(); server.close();
mkdirSync(OUT, { recursive: true });
for (const [k, v] of Object.entries(shots)) {
  if (typeof v !== 'string') continue;
  writeFileSync(join(OUT, k + '.png'), Buffer.from(v.split(',')[1], 'base64'));
}
console.log(`${OUT}: board.png · oursZoom.png · refZoom.png — ${TILES} tiles each, tile ${shots.tilePx}px`);
