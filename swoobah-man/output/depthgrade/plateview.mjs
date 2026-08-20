/* plateview.mjs — A PREVIEW OF A PLATE INK TIM HAS NOT SEEN. IT SHIPS NOTHING.
 *
 *   node output/depthgrade/plateview.mjs [port]
 *
 * Tim asked to SEE a stone-toned banner plate before deciding, and said
 * explicitly that he does not want it shipped unseen. So this file renders the
 * pair and writes two PNGs, and js/game.js's PLATE_INK stays at #0b0709.
 *
 * ── HOW THE VARIANT IS SERVED, AND WHY NOT A HOOK ──────────────────────────
 * A SERVE-TIME STRING SUBSTITUTION over js/game.js — the same trick
 * _qa-recess.mjs uses for its two git-blob controls and its bent-camera ruler.
 * A hook would mean adding a seam to the shipped file for a value that is not
 * going to ship, and the substitution is provably one variable: the exact
 * source line is matched, the match count is asserted to be 1, and the served
 * bytes differ from the file's by that line alone.
 *
 * ── WHERE THE STONE TONE COMES FROM. NOT PICKED BY EYE ─────────────────────
 * js/game.js's STONE_LIN is [0.0272, 0.0116, 0.0212] — the board's stone, in
 * LINEAR light, at full value. Encoded to sRGB that is exactly
 *
 *      #2d1c28   = (45, 28, 40)
 *
 * i.e. the plate ink IS the board's own stone colour rather than a near-black
 * someone tinted until it looked right. Its brightest channel is 45 where
 * #0b0709's is 11, which is the "roughly 40 bytes instead of 10" the brief
 * describes. The hue is the board's by construction, so the plate reads as a
 * darkened piece of the same rock instead of as a hole cut in it.
 *
 * ── WHAT THE PAIR IS NOT ────────────────────────────────────────────────────
 * It is NOT a legibility measurement and no verdict is issued from it. The one
 * thing that WOULD have to be re-measured before any such value shipped is the
 * colour law: #0b0709 was chosen structurally, so that no stone at any darkness
 * can drive the composite to #000000 (see the comment above PLATE_INK). A
 * brighter ink can only help that, but "can only help" is an argument and this
 * repo does not ship arguments — output/dots/measure.mjs would have to be run.
 * It has not been, because nothing here is being shipped.
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PIN_ARGS, CHROME } from '../pitch/grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5733);

const SHIP_LINE = "  var PLATE_INK = '#0b0709';";
const STONE_INK = '#2d1c28';
const STONE_LINE = `  var PLATE_INK = '${STONE_INK}';`;

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

const GAME = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const hits = GAME.split('\n').filter((l) => l === SHIP_LINE).length;
if (hits !== 1) { console.error(`PLATE_INK source line matched ${hits} times, not 1 — refusing to substitute`); process.exit(1); }
const GAME_STONE = GAME.replace(SHIP_LINE, STONE_LINE);

let variant = false;
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if (f === join(ROOT, 'js', 'game.js')) {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(variant ? GAME_STONE : GAME);
      return;
    }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: [...PIN_ARGS], protocolTimeout: 600000 });
try {
  /* warm-up, discarded */
  { const w = await browser.newPage();
    await w.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await w.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await w.waitForFunction(() => { const g = window.SwoobahGame; return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast); }, { timeout: 30000 });
    await w.close(); }

  for (const [tag, isVariant] of [['SHIPPED-0b0709', false], ['PREVIEW-2d1c28', true]]) {
    variant = isVariant;
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
      await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
      await page.waitForFunction(() => { const g = window.SwoobahGame; return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM); }, { timeout: 30000 });
      const r = await page.evaluate(() => {
        const G = window.SwoobahGame, V = G.VIEW;
        const cv = document.querySelector('canvas');
        const S = G.state();
        /* the IDLE frame — the one that draws PLACE A BET, which is the plate */
        S.phase = 'idle'; S.paused = false; S.frame = 0;
        V.CAM.zoom(1.62);
        G.render(S);
        const k = cv.width / V.W;
        return { w: cv.width, h: cv.height, url: cv.toDataURL('image/png'),
                 k, viewW: V.W, plateInk: (window.getComputedStyle ? '' : ''), };
      });
      writeFileSync(join(HERE, `PLATE-${tag}.png`), Buffer.from(r.url.split(',')[1], 'base64'));
      console.log(`PLATE-${tag}.png   ${r.w}x${r.h}   device px per logical ${r.k.toFixed(4)}`);
    } finally { await page.close().catch(() => {}); }
  }
  console.log(`\nink shipped ${'#0b0709'}   ink previewed ${STONE_INK}  (js/game.js on disk is UNCHANGED)`);
} finally {
  await browser.close().catch(() => {});
  server.close();
}
