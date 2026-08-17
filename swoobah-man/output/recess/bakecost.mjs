/* WHAT THE SURFACE COSTS, cold and warm — the one number this change makes
 * WORSE, so it is measured rather than mentioned.
 *   node bakecost.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = Number(process.argv[2] || 5403);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream' });
    res.end(b);
  } catch { res.writeHead(404).end(); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN.ready(), { timeout: 30000 });
const r = await page.evaluate(() => {
  const G = window.SwoobahGame, V = G.VIEW;
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = 990; cv.height = 1741;
    const x = cv.getContext('2d');
    G.__setContextsForTest(x, cv);      // drops the projected bake
    V.CAM.zoom(V.CAM.zoom());
    return G.newGame();
  };
  /* the page has already rendered once, so the raster exists — measure the
   * WARM re-bake (the projection alone), then throw the raster away by hand and
   * measure the COLD one (the whole shader) */
  const a = mk(); let t = performance.now(); G.render(a); const warm = performance.now() - t;
  V.RECESS.drop();
  const b = mk(); t = performance.now(); G.render(b); const cold = performance.now() - t;
  const c = mk(); t = performance.now(); G.render(c); const warm2 = performance.now() - t;
  /* and a plain frame, with everything already built */
  t = performance.now(); for (let i = 0; i < 60; i++) G.render(c); const per = (performance.now() - t) / 60;
  return { cold: +cold.toFixed(1), warm: +warm.toFixed(1), warm2: +warm2.toFixed(1),
           perFrame: +per.toFixed(3), bakes: V.TEX.bakes(), ppc: V.RECESS.PPC };
});
await browser.close(); server.close();
console.log(`  THE SURFACE, priced (headless desktop Chrome, 990x1741 device px, CAM_Z 1.62)`);
console.log(`    COLD bake  ${r.cold} ms   the whole board-space shader at ${r.ppc} px/cell, ONCE per page load`);
console.log(`    WARM bake  ${r.warm} / ${r.warm2} ms   a re-bake (zoom, rotation) — the PROJECTION alone; the raster is density-independent`);
console.log(`    per frame  ${r.perFrame} ms   one drawImage of the window into the bake`);
console.log(`    bakes      ${r.bakes}`);
