/* THE SMOOTHNESS CAMERA — the same walk, four motion recipes, real render, one GIF each.
 *
 *   node _preview-smooth.mjs
 *
 * Tim (S31): "het voelt nog niet super smooth". Instead of guessing which of the three
 * motions is the culprit (the sheet's 24 fps texture change, the engine bob at 2.6 Hz,
 * the walker's per-frame step), this serves js/xlplay.js with ONE constant patched per
 * variant — the S28 rope-camera trick: the candidate bytes at the shipped URL, so the
 * game's own loader and draw path run — walks the player right for ~1.4 s while
 * capturing a rAF-synced crop every frame, and writes output/smooth/<variant>.gif at 4x
 * plus a frame-timing + step table. Nothing tracked is edited.
 *
 * Variants (constant → value):
 *   A-current     as shipped (sheet 24 fps, bob 0.09 @ 2.6 Hz)
 *   B-sheet12     PLAYER_ART_FPS 12
 *   C-sheetfrozen PLAYER_ART_FPS 0.0001 (frame 0 always) — engine bob only
 *   D-nobob       PLAYER_BOB_FRAC 0 — sheet only, no engine bob
 *   E-slowbob     PLAYER_WALK_HZ 1.6 + PLAYER_ART_FPS 12
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/smooth/';
const PORT = 6400 + (process.pid % 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const VARIANTS = {
  'A-current': {},
  'B-sheet12': { PLAYER_ART_FPS: '12' },
  'C-sheetfrozen': { PLAYER_ART_FPS: '0.0001' },
  'D-nobob': { PLAYER_BOB_FRAC: '0' },
  'E-slowbob-sheet12': { PLAYER_WALK_HZ: '1.6', PLAYER_ART_FPS: '12' },
};
let patched = readFileSync('js/xlplay.js', 'utf8');
const ORIGINAL = patched;

function patchFor(overrides) {
  let s = ORIGINAL;
  for (const [k, v] of Object.entries(overrides)) {
    const re = new RegExp(`(var ${k} = )([^;]+)(;)`);
    if (!re.test(s)) throw new Error(`constant ${k} not found`);
    s = s.replace(re, `$1${v}$3`);
  }
  return s;
}

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    if (rel.replace(/\\/g, '/') === 'js/xlplay.js') {
      r.writeHead(200, { 'Content-Type': 'text/javascript', 'cache-control': 'no-store' });
      r.end(patched); return;
    }
    const body = readFileSync(join(process.cwd(), rel));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

const CAPTURE = `(function (nFrames) {
  return new Promise((resolve) => {
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, gc = document.querySelector('canvas'), g = gc.getContext('2d');
    const c0 = P.playerCell(); const xy0 = B.cellToScreen(c0[0], c0[1]); const s = P.__cellPx(c0[0], c0[1]);
    // a fixed window: 12 cells wide from the start cell, 5 tall — the walker crosses it
    const x0 = Math.round(xy0[0] - 2 * s), y0 = Math.round(xy0[1] - 3 * s), w = Math.round(12 * s), h = Math.round(5 * s);
    const frames = []; let last = performance.now();
    const off = document.createElement('canvas'); off.width = w * 3; off.height = h * 3; const og = off.getContext('2d'); og.imageSmoothingEnabled = false;
    function tick(t) {
      og.drawImage(gc, x0, y0, w, h, 0, 0, w * 3, h * 3);
      frames.push({ dt: t - last, png: off.toDataURL('image/png') }); last = t;
      if (frames.length < nFrames) requestAnimationFrame(tick); else resolve({ x0, y0, w, h, frames });
    }
    requestAnimationFrame(tick);
  });
})`;

let browser;
try {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const table = [];
  for (const [name, ov] of Object.entries(VARIANTS)) {
    patched = patchFor(ov);
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
    await page.waitForFunction('!!window.SwoobahXLPlay', { timeout: 30000 });
    const consts = await page.evaluate('({fps: window.SwoobahXLPlay.PLAYER_ART_FPS, bob: window.SwoobahXLPlay.PLAYER_BOB_FRAC, hz: window.SwoobahXLPlay.PLAYER_WALK_HZ})');
    await page.evaluate('(async function(){ const P = window.SwoobahXLPlay; P.__setManual(true); await P.startRound(); })()');
    await page.waitForFunction('window.SwoobahXLPlay.__playerArtReady ? window.SwoobahXLPlay.__playerArtReady() : true', { timeout: 10000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1200));   /* let the sheets land */
    await page.keyboard.down('d');
    const cap = await page.evaluate(`(${CAPTURE})(84)`);
    await page.keyboard.up('d');
    cap.frames.forEach((f, i) => writeFileSync(`${OUT}${name}-f${String(i).padStart(2, '0')}.png`, Buffer.from(f.png.split(',')[1], 'base64')));
    const dts = cap.frames.slice(1).map((f) => f.dt);
    table.push({ name, consts, frames: cap.frames.length, dt_mean: +(dts.reduce((a, b) => a + b, 0) / dts.length).toFixed(2), dt_max: +Math.max(...dts).toFixed(1), rect: [cap.x0, cap.y0, cap.w, cap.h] });
    console.log(`  ${name.padEnd(20)} consts ${JSON.stringify(consts)} · ${cap.frames.length} frames · dt mean ${table.at(-1).dt_mean} ms max ${table.at(-1).dt_max}`);
    await page.close();
  }
  writeFileSync(OUT + 'TABLE.json', JSON.stringify(table, null, 2));
  process.exit(0);
} catch (e) {
  console.error('  SMOOTH ERROR:', (e && e.stack) || e);
  process.exit(1);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
