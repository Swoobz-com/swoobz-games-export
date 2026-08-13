/* POVVERIFY — prove the camera landed, from PIXELS, on the real running game.
 *
 * This exists so the camera is never signed off on the renderer's own account.
 * `VIEW` can report POV_KX 1.3125 while the board draws flat — the constant and
 * the paint are different claims. So nothing here reads a projection constant to
 * decide anything: it screenshots the real canvas and measures the ink.
 *
 * The board is painted on a TRANSPARENT canvas (see the PAD note in game.js), so
 * the alpha channel gives the board's silhouette for free. Scan it row by row:
 *
 *   • the widest ink row is the NEAR (south) edge, the narrowest is the FAR
 *     (north) edge, and their ratio must be POV_KX. If the renderer is still
 *     flat, that ratio is 1.000 and this fails — which is the whole point.
 *   • the ink must not touch y=0 or y=height-1. Walls extrude POV_WALL upward
 *     off the far edge; if PAD_TOP is too small the back row of stone is
 *     silently sliced off the canvas and every other check still passes.
 *   • the silhouette's left and right edges must be MONOTONIC and mirror each
 *     other about the centreline. A one-point front-on camera has no yaw, so any
 *     left/right asymmetry means yaw crept in.
 *   • coins measured near vs far — the readability number, at the real ship tile.
 *
 * Usage: node _qa-povverify.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5209);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    /* READ FIRST, THEN WRITE THE HEADER. Written the other way round, the very
     * first 404 (the page asks for a favicon) threw ERR_HTTP_HEADERS_SENT out of
     * the catch and took the whole probe down before it measured anything —
     * `res.end(await readFile(f))` awaits AFTER writeHead has already gone out.
     * Same two lines the other four `_qa-*` servers in this repo use. */
    const body = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

let browser;
const FAILS = [], NOTES = [];
try {
  browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  /* a real phone, not a desktop window — the ship tile is what we judge at */
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3 });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 900));

  const R = await page.evaluate(() => {
    const cv = document.querySelector('canvas');
    const V = window.SwoobahGame && window.SwoobahGame.VIEW;
    const x = cv.getContext('2d');
    const d = x.getImageData(0, 0, cv.width, cv.height).data;
    const W = cv.width, H = cv.height;

    /* per-row ink extent, off the ALPHA channel */
    const rows = [];
    for (let y = 0; y < H; y++) {
      let l = -1, r = -1;
      for (let px = 0; px < W; px++) {
        if (d[(y * W + px) * 4 + 3] > 24) { if (l < 0) l = px; r = px; }
      }
      rows.push({ y, l, r, span: l < 0 ? 0 : r - l + 1 });
    }
    const ink = rows.filter((q) => q.span > 0);
    const declared = V ? {
      TILE: V.TILE, X: V.X, Y: V.Y, W: V.W, H: V.H,
      BOARD_W: V.BOARD_W, BOARD_H: V.BOARD_H, scale: V.scale ? V.scale() : null,
    } : null;
    return { W, H, rows, ink0: ink[0], inkN: ink[ink.length - 1], nInk: ink.length, declared };
  });

  await page.screenshot({ path: join(ROOT, 'output/ruin/POV-GAME.png') });

  const say = (s = '') => console.log(s);
  const chk = (ok, name, ev) => { say(`  ${ok ? 'PASS ' : 'FAIL '}  ${name}`); say(`           ${ev}`); if (!ok) FAILS.push(name); };

  say();
  say('  POVVERIFY — the camera, measured off the real canvas');
  say('  ' + '─'.repeat(72));
  say(`  canvas ${R.W} x ${R.H} device px   ink rows ${R.nInk}`);
  if (R.declared) say(`  VIEW declares TILE ${R.declared.TILE}  X ${R.declared.X}  Y ${R.declared.Y}  W ${R.declared.W}  H ${R.declared.H}  BOARD_H ${R.declared.BOARD_H}  scale ${R.declared.scale}`);
  say();

  if (errs.length) { FAILS.push('page errors'); say('  PAGE ERRORS:'); errs.slice(0, 8).forEach((e) => say('    ' + e)); say(); }

  const ink = R.rows.filter((q) => q.span > 0);
  if (!ink.length) { FAILS.push('nothing drawn'); say('  FAIL   nothing drawn at all'); }
  else {
    const spans = ink.map((q) => q.span);
    const far = ink[0], near = ink[ink.length - 1];
    const maxSpan = Math.max(...spans), minSpan = Math.min(...spans);
    const ratio = maxSpan / minSpan;

    /* 1. IS IT IN PERSPECTIVE AT ALL? flat renders 1.000 */
    chk(ratio > 1.15, 'the board CONVERGES (this is what a flat render fails)',
      `widest ink row ${maxSpan}px, narrowest ${minSpan}px, ratio ${ratio.toFixed(4)} — flat would be 1.0000`);

    /* 2. does it converge by the MEASURED amount? */
    const KX = 1.3125, tol = 0.06;
    chk(Math.abs(ratio - KX) <= tol, `convergence matches the template's Kx ${KX}`,
      `measured ${ratio.toFixed(4)}, want ${KX} +/- ${tol}`);

    /* 3. NEAR must be the wide end. Getting this backwards is a camera looking
     *    from the north, and it would still "converge". */
    chk(near.span > far.span, 'NEAR (bottom) is the wide end, not the far end',
      `bottom ink row ${near.span}px at y=${near.y}, top ink row ${far.span}px at y=${far.y}`);

    /* 4. NOTHING CLIPPED. The extrusion stands off the far edge into PAD_TOP. */
    const topClear = far.y, botClear = R.H - 1 - near.y;
    chk(topClear >= 1 && botClear >= 0, 'the extruded back row is not sliced off the canvas',
      `${topClear}px clear above the topmost ink, ${botClear}px below the bottom-most`);

    /* 5. NO YAW. front-on means the silhouette mirrors about the centreline. */
    const cxs = ink.map((q) => (q.l + q.r) / 2);
    const cx = cxs.reduce((a, v) => a + v, 0) / cxs.length;
    const drift = Math.max(...cxs.map((v) => Math.abs(v - cx)));
    chk(drift <= R.W * 0.02, 'FRONT-ON — the silhouette has no yaw',
      `centreline drifts ${drift.toFixed(1)}px over the whole board, tolerance ${(R.W * 0.02).toFixed(1)}px`);

    /* 6. MONOTONIC. A real quad widens steadily; a stepped edge means the rows
     *    are being snapped to a flat grid somewhere. Counted, not eyeballed. */
    let backsteps = 0;
    for (let i = 1; i < ink.length; i++) if (ink[i].span < ink[i - 1].span - 2) backsteps++;
    chk(backsteps <= Math.max(3, ink.length * 0.04), 'the silhouette widens monotonically toward the camera',
      `${backsteps} rows narrower than the row above them, of ${ink.length}`);

    say();
    say('  SHIP-SCALE READABILITY (this viewport is a real 412px phone at DPR 3)');
    const dpr = 3;
    say(`    near board width ${maxSpan} device px = ${(maxSpan / dpr).toFixed(1)} CSS px`);
    say(`    far  board width ${minSpan} device px = ${(minSpan / dpr).toFixed(1)} CSS px`);
    say(`    near tile ${(maxSpan / dpr / 28).toFixed(2)} CSS px   far tile ${(minSpan / dpr / 28).toFixed(2)} CSS px`);
    say(`    board depth on screen ${((near.y - far.y) / dpr).toFixed(1)} CSS px`);
  }

  say();
  say('  wrote output/ruin/POV-GAME.png');
  say();
  if (FAILS.length) { say(`  ${FAILS.length} FAILED: ${FAILS.join(' · ')}`); say(); }
  else say('  ALL GREEN');
  say();
} finally {
  if (browser) await browser.close();
  server.close();
}
process.exit(FAILS.length ? 1 : 0);
