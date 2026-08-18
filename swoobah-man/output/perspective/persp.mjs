/* PERSP — THE FREE FRAME. Two constants back to their template values, on the
 * CURRENT art, at the size the player gets.
 *
 *   POV_KX          1.000  ->  1.3125   (measured off Tim's own template)
 *   POV_WALL_TILES  0.10   ->  1.15     (his own call, 14 Aug)
 *
 * NOTHING IN js/ IS MODIFIED. The AFTER build is `js/game.js` with those two
 * literals string-replaced IN MEMORY and served at `/_persp-game.js`; the BEFORE
 * build is the working tree, served at `/`. Both pages are driven by the same
 * injected toolkit, in the same process, so the pair cannot drift.
 *
 * The board positions are the ones `_qa-lavatex.mjs` shoots — mid (12,25),
 * open (12,9), spawn (12,40) — so these are directly comparable with
 * output/lavatiles/WIRE-WIRED-{mid,open,spawn}-ATSIZE377.png.
 *
 *   node output/perspective/persp.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = HERE;
const PORT = Number(process.argv[2] || 5411);
mkdirSync(OUT, { recursive: true });

/* The reference phone, exactly as _qa-lavatex reads it off resize(): a 393 CSS
 * viewport gives the board 377 CSS px, at DPR 2.625 -> 990 device px. */
const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);
const SPOTS = [['mid', 12, 25], ['open', 12, 9], ['spawn', 12, 40]];

const GAME = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const KX_FROM = 'var POV_KX     = 1.000;';
const KX_TO   = 'var POV_KX     = 1.3125;';
const WT_FROM = 'var POV_WALL_TILES = 0.10;';
const WT_TO   = 'var POV_WALL_TILES = 1.15;';
for (const [s, n] of [[KX_FROM, 'POV_KX'], [WT_FROM, 'POV_WALL_TILES']]) {
  const hits = GAME.split(s).length - 1;
  if (hits !== 1) throw new Error(`${n}: expected exactly 1 site, found ${hits}`);
}
const PERSP_GAME = GAME.replace(KX_FROM, KX_TO).replace(WT_FROM, WT_TO);

const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const PERSP_HTML = INDEX.replace('<script src="js/game.js"></script>',
                                 '<script src="/_persp-game.js"></script>');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_persp.html') {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(PERSP_HTML); return;
    }
    if (rel === '/_persp-game.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(PERSP_GAME); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});

const KIT = `
window.__KIT = (function () {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;

  function frame(opt) {
    const cv = document.createElement('canvas');
    cv.width = opt.devW; cv.height = Math.round(opt.devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    if (V.TEX) V.TEX.on(opt.tex !== false);
    V.CAM.zoom(opt.z);
    const s = G.newGame();
    s.player.x = opt.col * V.TILE + V.TILE / 2;
    s.player.y = opt.row * V.TILE + V.TILE / 2;
    G.render(s);                       // frame 1 CUTS the camera onto the player
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    return { cv, x, w: cv.width, h: cv.height };
  }

  /* THE NEVER-OCCLUDE COUNT, re-derived from the renderer's OWN exports —
   * occlusionTable + behindStone, in the same arithmetic, off V.povY / V.WALL /
   * V.povS / V.cell / COIN.R. A coin is x-rayed when the nearest stone south of
   * it reaches below the coin's own bottom edge. */
  function xrayCount() {
    const grid = G.newGame().grid;
    const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid, c, r);
    const top = new Float64Array(M.W * M.H);
    for (let c = 0; c < M.W; c++) {
      let t = Infinity;
      for (let r = M.H - 1; r >= 0; r--) {
        top[r * M.W + c] = t;
        if (isW(c, r)) t = V.povY(r) - V.WALL;
      }
    }
    let coins = 0, hid = 0;
    for (let r = 0; r < M.H; r++) {
      const sc = V.povS(r + 0.5);
      const sq = (V.povY(r + 1) - V.povY(r)) / (V.TILE * sc);
      for (let c = 0; c < M.W; c++) {
        const k = M.key(c, r);
        if (!grid.orbs[k] && !grid.power[k]) continue;
        coins++;
        const cy = V.cell(c, r).cy;
        if (top[r * M.W + c] < cy + V.COIN_R * sc * sq) hid++;
      }
    }
    return { coins, hid };
  }

  /* HOW MUCH FLOOR REACHES THE SCREEN — _qa-pacshot's number, re-derived: the
   * fraction of open-cell ground area not covered by the stone in front of it.
   * Sampled on the projected quad, per open cell, at the shipped camera. */
  function floorVisible() {
    const grid = G.newGame().grid;
    const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid, c, r);
    const top = new Float64Array(M.W * M.H);
    for (let c = 0; c < M.W; c++) {
      let t = Infinity;
      for (let r = M.H - 1; r >= 0; r--) {
        top[r * M.W + c] = t;
        if (isW(c, r)) t = V.povY(r) - V.WALL;
      }
    }
    let area = 0, seen = 0;
    for (let r = 0; r < M.H; r++) {
      const y0 = V.povY(r), y1 = V.povY(r + 1), h = y1 - y0;
      for (let c = 0; c < M.W; c++) {
        if (isW(c, r)) continue;
        area += h;
        const t = top[r * M.W + c];
        seen += Math.max(0, Math.min(y1, t) - y0);
      }
    }
    return { pct: +(100 * seen / area).toFixed(1) };
  }

  return { G, V, M, frame, xrayCount, floorVisible };
}());
`;

async function open(url, tag) {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(url, { waitUntil: 'load' });
  await p.evaluate(KIT);
  await new Promise((r) => setTimeout(r, 500));            // let the data URIs decode
  return { p, errs, tag };
}

const BEFORE = await open(`http://127.0.0.1:${PORT}/`, 'BEFORE');
const AFTER = await open(`http://127.0.0.1:${PORT}/_persp.html`, 'AFTER');

async function shoot(pg, tag) {
  return pg.p.evaluate(async ({ DEV_W, CSS_W, SPOTS, tag }) => {
    const K = window.__KIT, V = K.V, M = K.M;
    const shots = {}, geom = {};

    /* THE PROJECTION, as numbers — read off the build's own exported functions
     * rather than off its source. */
    const nearW = V.povX(M.W, M.H) - V.povX(0, M.H);
    const farW = V.povX(M.W, 0) - V.povX(0, 0);
    geom.VIEW_W = V.W; geom.VIEW_H = V.H;
    geom.rows = M.H; geom.cols = M.W;
    geom.zoom = V.CAM.zoom();
    geom.WALL_screen = V.WALL;
    geom.rowDepth = V.povY(1) - V.povY(0);
    geom.wallRows = +(V.WALL / (V.povY(1) - V.povY(0))).toFixed(3);
    geom.convergence = +(nearW / farW).toFixed(4);
    geom.nearColCss = +(((V.povX(1, M.H) - V.povX(0, M.H)) / V.W) * CSS_W).toFixed(2);
    geom.farColCss = +(((V.povX(1, 0) - V.povX(0, 0)) / V.W) * CSS_W).toFixed(2);
    geom.texReady = V.TEX ? V.TEX.ready() : null;
    geom.bake = V.TEX ? V.TEX.size() : null;
    geom.xray = K.xrayCount();
    geom.floor = K.floorVisible();

    for (const [nm, col, row] of SPOTS) {
      const f = K.frame({ devW: DEV_W, z: V.CAM.zoom(), col, row, tex: true });
      shots[`${tag}-${nm}-DEVICE`] = f.cv.toDataURL('image/png');
      const small = document.createElement('canvas');
      small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
      const sx = small.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(f.cv, 0, 0, small.width, small.height);
      shots[`${tag}-${nm}-ATSIZE377`] = small.toDataURL('image/png');
      geom[`bakeAfter_${nm}`] = V.TEX ? V.TEX.size() : null;
    }
    return { shots, geom };
  }, { DEV_W, CSS_W, SPOTS, tag });
}

const B = await shoot(BEFORE, 'BEFORE');
const A = await shoot(AFTER, 'AFTER');

/* ── the side-by-side pair, both panels at their own native 377 CSS px ─────── */
const pairs = await BEFORE.p.evaluate(async ({ before, after, SPOTS, CSS_W }) => {
  const load = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = u; });
  const out = {};
  for (const [nm] of SPOTS) {
    const b = await load(before[`BEFORE-${nm}-ATSIZE377`]);
    const a = await load(after[`AFTER-${nm}-ATSIZE377`]);
    const GAP = 16, LAB = 22;
    const cv = document.createElement('canvas');
    cv.width = b.width + GAP + a.width;
    cv.height = Math.max(b.height, a.height) + LAB;
    const x = cv.getContext('2d');
    x.fillStyle = '#0d0b0a'; x.fillRect(0, 0, cv.width, cv.height);
    x.drawImage(b, 0, LAB); x.drawImage(a, b.width + GAP, LAB);
    x.fillStyle = '#e8ded6';
    x.font = '600 12px system-ui, sans-serif';
    x.fillText('BEFORE  KX 1.000  WALL 0.10', 4, 15);
    x.fillText('AFTER  KX 1.3125  WALL 1.15', b.width + GAP + 4, 15);
    out[`PAIR-${nm}-ATSIZE377`] = cv.toDataURL('image/png');
  }
  return out;
}, { before: B.shots, after: A.shots, SPOTS, CSS_W });

await browser.close();
server.close();

for (const bag of [B.shots, A.shots, pairs]) {
  for (const [k, url] of Object.entries(bag)) {
    writeFileSync(join(OUT, `${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}
writeFileSync(join(OUT, 'persp.json'), JSON.stringify(
  { before: B.geom, after: A.geom, errs: { before: BEFORE.errs, after: AFTER.errs } }, null, 1));

/* ── report ───────────────────────────────────────────────────────────────── */
const b = B.geom, a = A.geom;
const row = (k, f) => `  ${k.padEnd(34)} ${String(f(b)).padStart(12)}   ${String(f(a)).padStart(12)}`;
console.log('\n  THE FREE FRAME — two constants, current art, 377 CSS px / 990 device px\n');
console.log(`  ${''.padEnd(34)} ${'BEFORE'.padStart(12)}   ${'AFTER'.padStart(12)}`);
console.log(row('POV_KX', () => 0) .replace(/0 *$/, '').slice(0, 0) || '');
console.log(`  ${'POV_KX'.padEnd(34)} ${'1.000'.padStart(12)}   ${'1.3125'.padStart(12)}`);
console.log(`  ${'POV_WALL_TILES'.padEnd(34)} ${'0.10'.padStart(12)}   ${'1.15'.padStart(12)}`);
console.log(row('VIEW_H (logical px)', (g) => g.VIEW_H));
console.log(row('wall extrusion (screen px)', (g) => +g.WALL_screen.toFixed(3)));
console.log(row('wall height, in ROWS', (g) => g.wallRows));
console.log(row('near col / far col (convergence)', (g) => g.convergence));
console.log(row('near column, CSS px', (g) => g.nearColCss));
console.log(row('far  column, CSS px', (g) => g.farColCss));
console.log(row('coins on the board', (g) => g.xray.coins));
console.log(row('coins X-RAYED through stone', (g) => g.xray.hid));
console.log(row('floor visible, %', (g) => g.floor.pct));
console.log(row('bake w x h (device px)', (g) => g.bake ? `${g.bake.w}x${g.bake.h}` : 'null'));
console.log(row('bake MiB', (g) => g.bake ? +(g.bake.w * g.bake.h * 4 / 1048576).toFixed(2) : 'null'));
console.log(row('tiles decoded', (g) => g.texReady));
console.log('\n  page errors  BEFORE:', BEFORE.errs.length ? BEFORE.errs : 'none');
console.log('  page errors  AFTER :', AFTER.errs.length ? AFTER.errs : 'none');
console.log('\n  pictures in output/perspective/ — judge PAIR-*-ATSIZE377.png\n');
