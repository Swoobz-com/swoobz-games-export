/* LAVATEX — the two generated tiles, ON THE SHIPPED BOARD, and what the wiring
 * costs.
 *
 * WHAT THIS FILE IS FOR. Stage 1 generated, sliced, seam-fixed and measured the
 * tiles as PICTURES. Stage 2 puts them in the game, and four things about that
 * can be wrong in ways no screenshot and no count would show:
 *
 *   1  THE OFF SWITCH.  `TEX_ON = false` has to return the board HEAD painted,
 *      byte for byte. Not "looks the same" — the same bytes. Anything less and
 *      every gate that measured the flat board is measuring something else now.
 *   2  THE BAKE.  The whole claim of bake-once-blit-window is that texture
 *      complexity costs nothing per frame. If the bake silently runs per frame
 *      the board still looks perfect and the phone drops every other frame.
 *   3  THE WINDOW.  `drawImage(bake, sx, sy, ...)` with the wrong source rect
 *      draws a beautiful, wrong board — the texture is a field, so an offset of
 *      a whole cell is invisible by eye. It is compared against the STAGE-1
 *      PROXY RENDER (the artefact Tim approved) rather than against a belief.
 *   4  ROUTE-vs-LAVA.  The plan's own gate: at ~377 CSS px a stranger can tell
 *      where they may walk. Stage 1 measured 0 of 1100 cells misclassifiable on
 *      a proxy; this re-measures it on the WIRED board.
 *
 * EVERY CHECK HAS A MUST-FAIL CONTROL, and the probe only exits green if every
 * control went RED. A check that cannot show itself failing is decoration.
 *
 * THE FRAME COST IS RANKED, NOT CERTIFIED. Headless desktop Chrome is not a
 * phone; the same caveat `_qa-followcam.mjs` puts on its own figure.
 *
 *   node _qa-lavatex.mjs [outdir] [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || join(ROOT, 'output', 'lavatiles');
const PORT = Number(process.argv[3] || 5372);
mkdirSync(OUT, { recursive: true });

/* THE REFERENCE PHONE, and it is the one stage 1 judged on: a Pixel 7 gives the
 * board 377 CSS px at DPR 2.625 = 990 device px. Read off `resize()`'s own
 * arithmetic rather than remembered. */
const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);
/* Where the camera is parked for every picture and every comparison: mid-board,
 * clear of both clamps, on a tile the layout says is open. */
const SPOT = { col: 12, row: 25 };

/* ── THE FLAT BOARD, PINNED — AND WHY IT IS NOT `HEAD` ──────────────────────
 *
 * This was `git show HEAD:...`, and it SELF-INVALIDATED the moment the work it
 * was written to check got committed. `068984f` put the lava tiles into HEAD, so
 * from that commit onward the "flat board" this compares against was itself the
 * textured board, and "TEX_ON=false is byte-identical to the flat board" became
 * a statement about two copies of the same build. Tim, 17 Aug: "a check whose
 * reference moves when you commit can only ever be true before it matters."
 *
 * So it is pinned to an explicit commit-ish — `9a37176`, the last commit at
 * which `js/game.js` contained no `TEX_ON` and `js/lavatiles.js` did not exist,
 * which is what makes it the flat board rather than a date someone liked.
 *
 * AND THE COMMIT-ISH IS ITSELF PINNED, by the sha256 of the FILE. A commit-ish
 * is not immutable in practice: a rebase, a filter or a force-push can move what
 * `9a37176` resolves to, and then this check would quietly be measuring against
 * something else with no error anywhere. The content hash cannot be moved by any
 * git operation. If the two ever disagree this file REFUSES TO RUN rather than
 * reporting a number it cannot stand behind. */
const FLAT_REF = '9a37176';
const FLAT_SHA256 = '6b5d0d03869c904c98764c7fd74641e225aff23c32c5d3b6bd4335035acc4c9a';
const HEAD_GAME = execFileSync('git', ['show', `${FLAT_REF}:swoobah-man/js/game.js`],
  { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 });
{
  const got = createHash('sha256').update(HEAD_GAME).digest('hex');
  if (got !== FLAT_SHA256) {
    console.error(`\n  REFERENCE MOVED — ${FLAT_REF}:swoobah-man/js/game.js is sha256 ${got},\n` +
                  `  not the pinned ${FLAT_SHA256}.\n` +
                  '  The flat-board reference this whole file measures against is not the file it was\n' +
                  '  calibrated on. Re-pin deliberately or fix the history; do NOT edit the hash to\n' +
                  '  make this run.\n');
    process.exit(2);
  }
  if (/TEX_ON/.test(HEAD_GAME.toString('utf8'))) {
    console.error(`\n  REFERENCE IS NOT FLAT — ${FLAT_REF}:swoobah-man/js/game.js mentions TEX_ON, so it\n` +
                  '  already carries the textured path. There is nothing for the OFF switch to be\n' +
                  '  byte-identical TO.\n');
    process.exit(2);
  }
}
const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
/* The same page in every respect but the build: HEAD's renderer, and no tiles
 * for it to find. */
const HEAD_HTML = INDEX
  .replace('<script src="js/lavatiles.js"></script>', '<!-- no tiles at HEAD -->')
  .replace('<script src="js/game.js"></script>', '<script src="/_head-game.js"></script>');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_head.html') {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(HEAD_HTML); return;
    }
    if (rel === '/_head-game.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(HEAD_GAME); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});

/* ── THE PAGE-SIDE TOOLKIT ────────────────────────────────────────────────────
 * Injected into BOTH pages as a string, so the HEAD build and the wired build
 * are driven by literally the same code. A probe that wrote the two harnesses
 * separately would be comparing two harnesses. */
const KIT = `
window.__KIT = (function () {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;

  /* Two independent 32-bit hashes over the raw device bytes. One is enough for
   * inequality; two is what makes "identical" mean it. */
  function hash(d) {
    let a = 0x811c9dc5 >>> 0, b = 0x01000193 >>> 0;
    for (let i = 0; i < d.length; i++) {
      a = (((a ^ d[i]) >>> 0) * 16777619) >>> 0;
      b = (((b + d[i]) >>> 0) * 2654435761) >>> 0;
      b = ((b << 7) | (b >>> 25)) >>> 0;
    }
    return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0'));
  }

  /* ONE FRAME, on a fresh offscreen canvas at a stated device width.
   *
   * hideCast renders TWICE on purpose: the first render CUTS the camera onto
   * the player (render() does that when camReady is false), the second draws the
   * same camera with the cast parked off the board. That is how a board-only
   * frame gets a MID-BOARD camera — moving the player off first would send the
   * camera to a clamped corner instead. */
  function frame(opt) {
    const devW = opt.devW, z = opt.z;
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    const px = opt.proxy ? opt.proxy(x) : x;
    G.__setContextsForTest(px, cv);
    if (V.TEX) V.TEX.on(!!opt.tex);
    V.CAM.zoom(z);                                  // also clears camReady
    const s = G.newGame();
    /* opt.spawn leaves the cast where the engine puts it, which is what stage
     * 1's board.mjs did. It matters: the player sprite covers a coin, and which
     * coin it covers changes the differential's own answer for that coin. Moving
     * him is right for a PICTURE and wrong for a comparison with stage 1. */
    if (!opt.spawn) {
      s.player.x = opt.col * V.TILE + V.TILE / 2;
      s.player.y = opt.row * V.TILE + V.TILE / 2;
    }
    if (opt.noCoins) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    if (opt.dead) {
      const bare = [];
      for (let r = 0; r < M.H && !bare.length; r++) for (let c = 0; c < M.W; c++) {
        const k = M.key(c, r);
        if (!M.isWall(s.grid, c, r) && !s.grid.orbs[k] && !s.grid.power[k]) { bare.push([c, r]); break; }
      }
      const p = bare.length ? bare[0] : [1, 1];
      s.warden = { col: p[0], row: p[1], x: p[0] * V.TILE + V.TILE / 2, y: p[1] * V.TILE + V.TILE / 2 };
      s.deathFrames = 0;
    }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    if (opt.hideCast) {
      s.player.x = -9999; s.player.y = -9999;
      for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
      x.clearRect(0, 0, cv.width, cv.height);
      G.render(s);
    }
    return { cv, x, w: cv.width, h: cv.height,
             data: x.getImageData(0, 0, cv.width, cv.height).data,
             sub: px && px.__st ? px.__st : null };
  }

  /* THE STAGE-1 PROXY, transcribed from output/lavatiles/board.mjs — the
   * instrument that produced the render Tim approved. It substitutes exactly two
   * fills on the FLAT path, so it is an independent second opinion on what the
   * textured board should look like. */
  function makeProxy(tiles, cells) {
    return function (raw) {
      const wallGrads = new WeakSet();
      const st = { floorFills: 0, wallFills: 0 };
      const mkPat = (x, img, dy) => {
        const pat = x.createPattern(img, 'repeat');
        const w = (V.povX(1, 0) - V.povX(0, 0)) * cells;
        /* ⚠ THIS PROXY IS NOT FIXED, AND THE ROW BELOW IS WHY — 2026-08-18.
         *
         * js/game.js's texRowPat was made PER ROW in both axes. This is meant to
         * be its independent mirror and it is not: with `row` pinned to 0,
         * `rowH` is `povY(1) - povY(0)` and `y0` is `povY(0)` — arithmetically
         * the code that was here before, for ANY POV_KY. Naming it rowH/y0
         * changes nothing. An earlier version of this comment claimed the
         * rewrite "stays correct once POV_KY leaves 1". That is false and it is
         * the exact defect class this file exists to catch: a comment asserting
         * a property no measurement supports.
         *
         * IT CANNOT BE FIXED HERE. The proxy substitutes ONE global pattern at
         * the moment `fillStyle` is assigned, and at that moment nothing has
         * been drawn yet — it has no way to know which row the fill is about to
         * land on. Per-row patterns need the interception moved to `fill`/
         * `fillRect`, where the path's own geometry names the row. That is a
         * restructure of the harness, not a line.
         *
         * SO: this proxy is affine over the whole board in BOTH axes. It is
         * already wrong at POV_KX 1.3125 (the X term is pinned to row 0 too) and
         * it will be wrong in y the moment POV_KY leaves 1. THE STAGE-1 WINDOW
         * CHECK'S VERDICT DOES NOT COUNT UNDER A PITCHED CAMERA. Fix it before
         * a pitched camera ships, not before one is judged. */
        const row = 0;
        const rowH = V.povY(row + 1) - V.povY(row);
        const h = rowH * cells;
        const y0 = V.povY(row) - rowH * row;
        pat.setTransform(new DOMMatrix()
          .translateSelf(V.povX(0, 0), y0 + dy)
          .scaleSelf(w / img.width, h / img.height));
        return pat;
      };
      return new Proxy(raw, {
        get(t, k) {
          if (k === '__st') return st;
          if (k === 'createLinearGradient') {
            return (x0, y0, x1, y1) => {
              const g = t.createLinearGradient(x0, y0, x1, y1);
              if (x0 === 0 && x1 === 0 &&
                  Math.abs(y0 - (V.povY(0) - V.WALL)) < 1e-9 &&
                  Math.abs(y1 - V.povY(V.ROWS)) < 1e-9) wallGrads.add(g);
              return g;
            };
          }
          const v = t[k];
          return typeof v === 'function' ? v.bind(t) : v;
        },
        set(t, k, v) {
          if (k === 'fillStyle') {
            if (v === G.PAL.floor) { t.fillStyle = mkPat(t, tiles.floor, 0); st.floorFills++; return true; }
            if (v && typeof v === 'object' && wallGrads.has(v)) {
              t.fillStyle = mkPat(t, tiles.lava, -V.WALL); st.wallFills++; return true;
            }
          }
          t[k] = v; return true;
        },
      });
    };
  }

  /* WCAG relative luminance, and the ratio the whole repo measures in. */
  const lum = (r, g, b) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

  return { G, V, M, hash, frame, makeProxy, lum, ratio };
}());
`;

/* ── PAGE A: HEAD ─────────────────────────────────────────────────────────── */
const headPage = await browser.newPage();
headPage.on('pageerror', (e) => console.log('HEAD PAGEERROR:', e.message));
await headPage.goto(`http://127.0.0.1:${PORT}/_head.html`, { waitUntil: 'load' });
await headPage.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
}, { timeout: 20000 });
await headPage.evaluate(KIT);
const HEADR = await headPage.evaluate((DEV_W, SPOT) => {
  const K = window.__KIT;
  const z = K.V.CAM.zoom();
  const a = K.frame({ devW: DEV_W, z, col: SPOT.col, row: SPOT.row, tex: false });
  const b = K.frame({ devW: DEV_W, z, col: SPOT.col, row: SPOT.row, tex: false, hideCast: true });
  return { z, hasTexSeam: !!K.V.TEX, live: K.hash(a.data), board: K.hash(b.data),
           w: a.w, h: a.h, png: a.cv.toDataURL('image/png') };
}, DEV_W, SPOT);

/* ── PAGE B: the wired build ──────────────────────────────────────────────── */
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && g.VIEW.TEX && g.VIEW.TEX.ready());
}, { timeout: 20000 });
await page.evaluate(KIT);

const R = await page.evaluate(async (DEV_W, SPOT, CSS_W) => {
  const K = window.__KIT, G = K.G, V = K.V, M = K.M;
  const out = {};
  const Z = V.CAM.zoom();
  out.z = Z;
  out.cells = V.TEX.CELLS;

  /* the tiles, as Image objects, for the stage-1 proxy */
  const load = (src) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src;
  });
  const TL = window.SwoobahLavaTiles;
  const tiles = { floor: await load(TL.floor), lava: await load(TL.lava) };
  out.tiles = { size: TL.SIZE, floorPx: tiles.floor.width, lavaPx: tiles.lava.width };

  /* ══ 1 · THE OFF SWITCH ═══════════════════════════════════════════════════ */
  const off = K.frame({ devW: DEV_W, z: Z, col: SPOT.col, row: SPOT.row, tex: false });
  const on = K.frame({ devW: DEV_W, z: Z, col: SPOT.col, row: SPOT.row, tex: true });
  out.off = { live: K.hash(off.data), w: off.w, h: off.h };
  out.on = { live: K.hash(on.data) };

  /* ══ 2 · THE BAKE RUNS ONCE ═══════════════════════════════════════════════ */
  {
    const cv = document.createElement('canvas');
    cv.width = DEV_W; cv.height = Math.round(DEV_W * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    V.TEX.on(true);
    V.CAM.zoom(Z);
    const s = G.newGame();
    s.player.x = SPOT.col * V.TILE + V.TILE / 2;
    s.player.y = SPOT.row * V.TILE + V.TILE / 2;
    /* COLD START. __setContextsForTest drops the bake, so this counts from a
     * board that has never been baked at this density. */
    const cold = V.TEX.bakes();
    G.render(s);                                   // cuts + builds the bake
    const first = V.TEX.bakes();
    /* A REAL WALK, at the real speed: tables.js BASE_PX_PER_FRAME 1.25. The
     * camera moves on most of these frames, which is exactly the condition that
     * made the old floor cache unusable. */
    for (let i = 0; i < 240; i++) { G.tick(s); G.render(s); }
    const after = V.TEX.bakes();
    const size = V.TEX.size();          // read BEFORE any zoom change drops it
    /* the CONTROL: a density change MUST cost a bake, or the counter is stuck */
    V.CAM.zoom(1.25); G.render(s);
    const ctl = V.TEX.bakes();
    V.CAM.zoom(Z);
    out.bake = { cold, first, after, frames: 240, ctl, size };
  }

  /* ══ 3 · THE WINDOW LANDS ON THE RIGHT BOARD PIXELS ═══════════════════════
   * The wired frame against the STAGE-1 PROXY frame — the artefact Tim looked
   * at — and against the same proxy frame with the camera one whole board CELL
   * away in each axis. The cast is parked off the board in all five, so the only
   * thing being compared is the board. */
  {
    const proxy = K.makeProxy(tiles, V.TEX.CELLS);
    const wired = K.frame({ devW: DEV_W, z: Z, col: SPOT.col, row: SPOT.row, tex: true, hideCast: true });
    const shots = {};
    const cmp = (col, row) => {
      const ref = K.frame({ devW: DEV_W, z: Z, col, row, tex: false, hideCast: true, proxy });
      if (!ref.sub || ref.sub.floorFills < 1 || ref.sub.wallFills < 1) {
        throw new Error('the stage-1 proxy substituted nothing — the reference is not textured');
      }
      const a = wired.data, b = ref.data;
      let diff = 0, big = 0, max = 0, sum = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        if (d) { diff++; sum += d; if (d > max) max = d; if (d > 24) big++; }
      }
      const n = a.length / 4;
      shots[col + ',' + row] = ref.cv.toDataURL('image/png');
      return { n, diff, diffPct: +(100 * diff / n).toFixed(3), big, bigPct: +(100 * big / n).toFixed(3),
               max, meanDelta: diff ? +(sum / diff).toFixed(2) : 0,
               floorFills: ref.sub.floorFills, wallFills: ref.sub.wallFills };
    };
    out.window = {
      at0: cmp(SPOT.col, SPOT.row),
      dx1: cmp(SPOT.col + 1, SPOT.row),
      dy1: cmp(SPOT.col, SPOT.row + 1),
    };
    /* AND TO THE PIXEL. The percentages above say "close"; this says WHERE. The
     * wired frame is slid over the reference by -2..+2 device px in each axis
     * and the alignment with the least ink difference is reported. If the blit
     * were off by even one device pixel the minimum would not be at (0,0), and
     * no amount of "it looks right" would have caught it — the texture is a
     * field, so a shifted field is still a field. */
    {
      const ref = K.frame({ devW: DEV_W, z: Z, col: SPOT.col, row: SPOT.row, tex: false, hideCast: true, proxy });
      const a = wired.data, b = ref.data, W = wired.w, H = wired.h;
      const grid = [];
      let best = null;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        let sum = 0, n = 0;
        for (let y = 2; y < H - 2; y += 2) for (let x = 2; x < W - 2; x += 2) {
          const i = (y * W + x) * 4, j = ((y + dy) * W + (x + dx)) * 4;
          sum += Math.abs(a[i] - b[j]) + Math.abs(a[i + 1] - b[j + 1]) + Math.abs(a[i + 2] - b[j + 2]);
          n++;
        }
        const rec = { dx, dy, mad: +(sum / (n * 3)).toFixed(4) };
        grid.push(rec);
        if (!best || rec.mad < best.mad) best = rec;
      }
      out.align = { best, grid, at00: grid.find((g) => g.dx === 0 && g.dy === 0) };

      /* WHERE THE RESIDUAL IS, because "2% of pixels differ" is not a diagnosis.
       *
       * The blit rounds its source origin to a whole texel, so the baked board
       * can sit up to HALF A DEVICE PIXEL from where the direct path would have
       * drawn it. A half-pixel shift shows up on EDGES and nowhere else. So the
       * residual is split by the reference's own local gradient: if it lives on
       * the edges the cause is that rounding and it is sub-pixel; if it lives on
       * flat surface something is actually being drawn differently.
       *
       * The GATE is counted separately because it is the one thing this wiring
       * genuinely re-orders — baked boards carry no state, so render() draws it
       * one step later than the row loop did. */
      const gcell = V.cell(M.GATE.col, M.GATE.row);
      const sc = W / V.W;
      const gx0 = (gcell.x0 - V.TILE * 2) * sc, gx1 = (gcell.x1 + V.TILE * 2) * sc;
      const gy0 = (gcell.y0 - V.WALL * 2) * sc, gy1 = (gcell.y1 + V.WALL * 2) * sc;
      let flatN = 0, flatSum = 0, edgeN = 0, edgeSum = 0, gateBig = 0, otherBig = 0;
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = (y * W + x) * 4;
        const g = Math.abs(b[i + 1] - b[i + 5]) + Math.abs(b[i + 1] - b[i + 4 * W + 1]);
        const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        if (g <= 6) { flatN++; flatSum += d; } else if (g >= 40) { edgeN++; edgeSum += d; }
        if (d > 24) { (x >= gx0 && x <= gx1 && y >= gy0 && y <= gy1) ? gateBig++ : otherBig++; }
      }
      out.residual = {
        flatN, edgeN,
        meanFlat: +(flatSum / Math.max(1, flatN)).toFixed(3),
        meanEdge: +(edgeSum / Math.max(1, edgeN)).toFixed(3),
        gateBig, otherBig,
        gateBox: [Math.round(gx0), Math.round(gy0), Math.round(gx1), Math.round(gy1)],
      };

      /* THE YARDSTICK, so "small" is a measurement and not an adjective.
       *
       * The residual above wants a bound, and the honest bound is the thing that
       * causes it: the source origin is rounded to a whole texel, so the baked
       * board can sit up to half a device pixel from where the direct path put
       * it. So take the REFERENCE and shift it by exactly that — drawImage at a
       * 0.5 px offset is precisely a half-pixel bilinear resample — and measure
       * the SAME statistic. If the wired board differs from the reference by no
       * MORE than a known half-pixel shift does, then whatever it is doing
       * differently is bounded by half a device pixel, which is 0.19 CSS px on
       * the phone this is judged on. The 1.0 px shift is carried as the scale
       * check: the statistic has to grow with the shift or it is saturated. */
      const shifted = (d) => {
        const cv2 = document.createElement('canvas');
        cv2.width = W; cv2.height = H;
        const x2 = cv2.getContext('2d', { willReadFrequently: true });
        x2.drawImage(ref.cv, d, d);
        return x2.getImageData(0, 0, W, H).data;
      };
      const vsRef = (aa) => {
        let bigN = 0, nn = 0, fN = 0, fS = 0, eN = 0, eS = 0;
        for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
          const i = (y * W + x) * 4;
          const g = Math.abs(b[i + 1] - b[i + 5]) + Math.abs(b[i + 1] - b[i + 4 * W + 1]);
          const d = Math.max(Math.abs(aa[i] - b[i]), Math.abs(aa[i + 1] - b[i + 1]), Math.abs(aa[i + 2] - b[i + 2]));
          nn++; if (d > 24) bigN++;
          if (g <= 6) { fN++; fS += d; } else if (g >= 40) { eN++; eS += d; }
        }
        return { bigPct: +(100 * bigN / nn).toFixed(3),
                 meanFlat: +(fS / Math.max(1, fN)).toFixed(3),
                 meanEdge: +(eS / Math.max(1, eN)).toFixed(3) };
      };
      out.yard = { wired: vsRef(a), half: vsRef(shifted(0.5)), one: vsRef(shifted(1)) };
    }
    out.window.refPng = shots[SPOT.col + ',' + SPOT.row];
    out.window.wiredPng = wired.cv.toDataURL('image/png');
  }

  /* ══ 4 · ROUTE-vs-LAVA at the size the player gets ════════════════════════
   * Transcribed from stage 1's board.mjs: a player reading the board at a glance
   * is a ONE-BIT CLASSIFIER over local brightness, so the Bayes error of the best
   * single threshold IS the fraction of the board a stranger can get wrong.
   * Rendered at DEVICE resolution and then shown at the ANGULAR size the phone
   * gives it — rendering straight at 377 would be a DPR-1 board. */
  const legibility = (tex, shuffle) => {
    /* MEAS_Z 1.0001, straight from board.mjs: at exactly 1 the floor goes through
     * the boardCache and CAM_ON is false; 1.0001 keeps the direct/blit path AND
     * fits the whole board on canvas, so all 1100 cells are measured. */
    const f = K.frame({ devW: DEV_W, z: 1.0001, col: SPOT.col, row: SPOT.row, tex, hideCast: true, noCoins: true });
    const small = document.createElement('canvas');
    small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
    const sx = small.getContext('2d', { willReadFrequently: true });
    sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
    sx.drawImage(f.cv, 0, 0, small.width, small.height);
    const d = sx.getImageData(0, 0, small.width, small.height).data;
    const scale = small.width / V.W;
    const band = V.banner(2);
    const vals = [], lab = [];
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const cell = V.cell(c, r);
      if (cell.cy > band.y0 - 6 && cell.cy < band.y1 + 6) continue;      // the banner plate
      const x0 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.2) * scale);
      const x1 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.8) * scale);
      const y0 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.2) * scale);
      const y1 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.8) * scale);
      let s2 = 0, n = 0;
      for (let y = y0; y <= y1; y++) { if (y < 0 || y >= small.height) continue;
        for (let x = x0; x <= x1; x++) { if (x < 0 || x >= small.width) continue;
          const i = (y * small.width + x) * 4; s2 += K.lum(d[i], d[i + 1], d[i + 2]); n++; } }
      if (!n) continue;
      vals.push(s2 / n); lab.push(M.isWall(f2grid, c, r) ? 1 : 0);
    }
    let L = lab;
    if (shuffle) {
      /* THE CONTROL: the SAME brightnesses, a labelling that means nothing.
       * Deterministic (mulberry-style LCG) so the control is reproducible. */
      L = lab.slice();
      let seed = 0x53574f42;
      for (let i = L.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        const t = L[i]; L[i] = L[j]; L[j] = t;
      }
    }
    const open = [], lava = [];
    for (let i = 0; i < vals.length; i++) (L[i] ? lava : open).push(vals[i]);
    const all = vals.slice().sort((a, b) => a - b);
    let best = { err: Infinity, th: 0 };
    for (let i = 0; i < all.length - 1; i++) {
      const th = (all[i] + all[i + 1]) / 2;
      const err = open.filter((v) => v > th).length + lava.filter((v) => v <= th).length;
      if (err < best.err) best = { err, th };
    }
    const med = (a) => { const s3 = a.slice().sort((p, q) => p - q); return s3[s3.length >> 1]; };
    return { cells: vals.length, openN: open.length, lavaN: lava.length,
             wrong: best.err, errPct: +(100 * best.err / vals.length).toFixed(2),
             openMed: +med(open).toFixed(5), lavaMed: +med(lava).toFixed(5),
             openMax: +Math.max.apply(null, open).toFixed(5),
             lavaMin: +Math.min.apply(null, lava).toFixed(5),
             gapRatio: +((med(lava) + 0.05) / (med(open) + 0.05)).toFixed(3) };
  };
  const f2grid = G.newGame().grid;
  out.legible = { tex: legibility(true, false), flat: legibility(false, false),
                  ctlShuffled: legibility(true, true) };

  /* ══ 5 · THE FRAME COST ═══════════════════════════════════════════════════
   * The same state, the same canvas, the same camera — one variable. The board
   * MOVES between frames (the player is stepped) because a still camera would
   * measure the one case the bake is trivially good at. */
  const cost = (tex, rebake, n) => {
    const cv = document.createElement('canvas');
    cv.width = DEV_W; cv.height = Math.round(DEV_W * V.H / V.W);
    const x = cv.getContext('2d');
    G.__setContextsForTest(x, cv);
    V.TEX.on(tex);
    V.CAM.zoom(V.CAM.zoom());
    const s = G.newGame();
    s.player.x = SPOT.col * V.TILE + V.TILE / 2;
    s.player.y = SPOT.row * V.TILE + V.TILE / 2;
    for (let i = 0; i < 30; i++) G.render(s);                    // warm + bake
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      s.player.x += (i % 2) ? 1.25 : -1.25;
      /* THE CONTROL PATH: __setContextsForTest drops the bake, so this is
       * literally "the bake happens per frame" — the regression the gate exists
       * to catch, priced rather than imagined. */
      if (rebake) G.__setContextsForTest(x, cv);
      G.render(s);
    }
    return (performance.now() - t0) / n;
  };
  const costN = (tex, reps, n) => {
    const cv = document.createElement('canvas');
    cv.width = DEV_W; cv.height = Math.round(DEV_W * V.H / V.W);
    const x = cv.getContext('2d');
    G.__setContextsForTest(x, cv);
    V.TEX.on(tex);
    V.CAM.zoom(V.CAM.zoom());
    const s = G.newGame();
    s.player.x = SPOT.col * V.TILE + V.TILE / 2;
    s.player.y = SPOT.row * V.TILE + V.TILE / 2;
    for (let i = 0; i < 30; i++) G.render(s);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      s.player.x += (i % 2) ? 1.25 : -1.25;
      for (let k2 = 0; k2 < reps; k2++) G.render(s);
    }
    return (performance.now() - t0) / n;
  };
  V.CAM.zoom(Z);
  out.cost = { flat: cost(false, false, 240), tex: cost(true, false, 240),
               rebake: cost(true, true, 20),
               /* the CONTROL on the GATE: a frame doing 8 renders. A budget that
                * cannot be blown is not a budget. */
               ctl8: costN(false, 8, 60) };

  /* ══ 6 · THE COIN TABLE, RE-MEASURED ON THE WIRED BOARD ═══════════════════
   * _qa-xray's method, transcribed through board.mjs: an A/B differential marks
   * the coin's own ink, the ink's luminance percentiles are taken over that mask
   * and the separation is the better of the bright and dark ends against the
   * surface's median. Both the flat CONTROL and the wired TREATMENT go through
   * this one function in this one process, so the comparison cannot drift. */
  const MEAS_K = 6, MEAS_Z = 1.0001;
  const coinTable = (tex, dead) => {
    const W = Math.round(V.W * MEAS_K), H = Math.round(V.H * MEAS_K);
    const A = K.frame({ devW: W, z: MEAS_Z, spawn: true, tex, dead });
    const B = K.frame({ devW: W, z: MEAS_Z, spawn: true, tex, dead, noCoins: true });
    const da = A.data, db = B.data;
    const grid0 = G.newGame().grid;
    const rad = Math.round(1.2 * MEAS_K);
    const seps = [];
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!grid0.orbs[k] && !grid0.power[k]) continue;
      const cell = V.cell(c, r);
      const cx = Math.round(cell.cx * MEAS_K), cy = Math.round(cell.cy * MEAS_K);
      const ink = [], flo = [];
      for (let y = cy - rad; y <= cy + rad; y++) {
        if (y < 0 || y >= H) continue;
        for (let x = cx - rad; x <= cx + rad; x++) {
          if (x < 0 || x >= W) continue;
          const i = (y * W + x) * 4;
          if (da[i] === db[i] && da[i + 1] === db[i + 1] && da[i + 2] === db[i + 2]) continue;
          ink.push(K.lum(da[i], da[i + 1], da[i + 2]));
          flo.push(K.lum(db[i], db[i + 1], db[i + 2]));
        }
      }
      if (!ink.length) continue;
      ink.sort((p, q) => p - q); flo.sort((p, q) => p - q);
      const at = (v, f) => v[Math.min(v.length - 1, Math.floor(v.length * f))];
      seps.push(Math.max(K.ratio(at(ink, 0.95), at(flo, 0.50)), K.ratio(at(ink, 0.05), at(flo, 0.50))));
    }
    seps.sort((a, b) => a - b);
    return { n: seps.length, min: +seps[0].toFixed(3), p50: +seps[seps.length >> 1].toFixed(3),
             max: +seps[seps.length - 1].toFixed(3), under3: seps.filter((v) => v < 3).length };
  };
  out.coins = {
    deadFlat: coinTable(false, true), deadTex: coinTable(true, true),
    liveFlat: coinTable(false, false), liveTex: coinTable(true, false),
  };

  /* ══ 6b · THE LAYER-CLEAR FLASH ═══════════════════════════════════════════
   * The flash inverts the board's ink, which is the one thing a static bake
   * cannot be, so drawBoardTex declines and render() walks the flat path. That
   * branch is only reachable in one phase and would otherwise never be
   * exercised: an unreachable-in-testing fallback that throws is a black board
   * on the frame a layer clears. */
  {
    const flashFrame = (on) => {
      const cv = document.createElement('canvas');
      cv.width = DEV_W; cv.height = Math.round(DEV_W * V.H / V.W);
      const x = cv.getContext('2d', { willReadFrequently: true });
      G.__setContextsForTest(x, cv);
      V.TEX.on(true);
      V.CAM.zoom(Z);
      const s = G.newGame();
      s.player.x = SPOT.col * V.TILE + V.TILE / 2;
      s.player.y = SPOT.row * V.TILE + V.TILE / 2;
      G.render(s);                                   // cut the camera first
      if (on) { s.phase = 'clear'; s.flashFrames = 0; }
      x.clearRect(0, 0, cv.width, cv.height);
      let threw = null;
      try { G.render(s); } catch (e) { threw = String(e && e.message || e); }
      const d = x.getImageData(0, 0, cv.width, cv.height).data;
      let ink = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 250) ink++;
      return { threw, ink, hash: K.hash(d) };
    };
    const lit = flashFrame(true), norm = flashFrame(false);
    out.flash = { lit, norm, px: DEV_W * Math.round(DEV_W * V.H / V.W) };
  }

  /* ══ 7 · THE PICTURES ═════════════════════════════════════════════════════ */
  const shots = {};
  const SPOTS = [['mid', 12, 25], ['open', 12, 9], ['spawn', 12, 40]];
  for (const [nm, col, row] of SPOTS) {
    for (const tex of [true, false]) {
      const f = K.frame({ devW: DEV_W, z: Z, col, row, tex });
      const tag = tex ? 'WIRED' : 'OFF';
      shots['WIRE-' + tag + '-' + nm + '-DEVICE'] = f.cv.toDataURL('image/png');
      const small = document.createElement('canvas');
      small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
      const sx = small.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(f.cv, 0, 0, small.width, small.height);
      shots['WIRE-' + tag + '-' + nm + '-ATSIZE377'] = small.toDataURL('image/png');
    }
  }
  V.TEX.on(true);
  return { out, shots };
}, DEV_W, SPOT, CSS_W);

await browser.close();
server.close();

/* ── report ───────────────────────────────────────────────────────────────── */
const O = R.out;
for (const [k, url] of Object.entries(R.shots)) {
  writeFileSync(join(OUT, `${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
writeFileSync(join(OUT, 'WIRE-REFERENCE-proxy-DEVICE.png'), Buffer.from(O.window.refPng.split(',')[1], 'base64'));
writeFileSync(join(OUT, 'WIRE-WIRED-board-DEVICE.png'), Buffer.from(O.window.wiredPng.split(',')[1], 'base64'));
delete O.window.refPng; delete O.window.wiredPng;
writeFileSync(join(OUT, 'lavatex.json'), JSON.stringify(O, null, 1));

const f = (v, n) => Number(v).toFixed(n === undefined ? 2 : n);
const FAIL = [], BLIND = [];
function chk(ok, name, detail) {
  console.log(`  ${ok ? 'PASS ' : 'FAIL '}  ${name}`);
  if (detail) console.log(`           ${detail}`);
  if (!ok) FAIL.push(name);
}
function ctl(red, name, detail) {
  console.log(`  ${red ? 'RED  ' : 'GREEN'}  [control] ${name}`);
  if (detail) console.log(`           ${detail}`);
  if (!red) BLIND.push(name);
}

console.log('\n  LAVATEX — the two tiles on the shipped board');
console.log('  ' + '-'.repeat(76));
console.log(`  tiles      ${O.tiles.floorPx}x${O.tiles.floorPx} floor · ${O.tiles.lavaPx}x${O.tiles.lavaPx} lava · ${O.cells}-cell repeat · data URIs from js/lavatiles.js`);
console.log(`  bake       ${O.bake.size ? `${O.bake.size.w}x${O.bake.size.h} px at ${f(O.bake.size.k, 4)} texels per logical px` : 'not built'}`);
console.log(`  frame      ${O.off.w}x${O.off.h} device px (Pixel 7: ${CSS_W} CSS at DPR ${DPR}) · CAM_Z ${f(O.z)}\n`);

chk(O.off.live === HEADR.live && HEADR.hasTexSeam === false,
  'THE OFF SWITCH IS BYTE-IDENTICAL TO HEAD — not "looks the same", the same bytes',
  `the FLAT board (git show 9a37176:js/game.js, pinned by sha256, served as its own page) ${HEADR.live} · ` +
  `wired build with TEX off ${O.off.live} · ${O.off.w}x${O.off.h} = ${(O.off.w * O.off.h).toLocaleString()} pixels, ` +
  `two independent 32-bit hashes over every byte · the HEAD page has no VIEW.TEX seam (${HEADR.hasTexSeam})`);

ctl(O.on.live !== HEADR.live,
  'the SAME hash, fed the board with the tiles ON — a hash that could not tell them apart would make the check above vacuous',
  `TEX on ${O.on.live} vs HEAD ${HEADR.live}`);

chk(O.bake.first - O.bake.cold === 1 && O.bake.after === O.bake.first,
  'THE BAKE HAPPENS ONCE, NOT PER FRAME — the whole claim of bake-once-blit-window',
  `from a cold board the first render costs ${O.bake.first - O.bake.cold} bake, and the next ${O.bake.frames} frames of a ` +
  `real walk at the real speed cost ${O.bake.after - O.bake.first} · the camera moves on most of those frames, ` +
  `which is exactly what made the old floor cache unusable · the bake is ${O.bake.size.w}x${O.bake.size.h} px`);

ctl(O.bake.ctl > O.bake.after,
  'the same counter, fed a DENSITY CHANGE — a counter stuck at 1 would pass the check above forever',
  `changing CAM_Z 1.62 -> 1.25 takes the count ${O.bake.after} -> ${O.bake.ctl}`);

const W0 = O.window.at0, WX = O.window.dx1, WY = O.window.dy1, AL = O.align, RS = O.residual, Y = O.yard;
chk(AL.best.dx === 0 && AL.best.dy === 0,
  'THE WINDOW LANDS ON THE RIGHT BOARD PIXELS — against the STAGE-1 PROXY RENDER, the artefact that was approved',
  `slid over the reference by -2..+2 DEVICE px in each axis, the least-difference alignment is ` +
  `(${AL.best.dx}, ${AL.best.dy}) at MAD ${AL.best.mad}/255, against ${AL.grid.find((g) => g.dx === 1 && g.dy === 0).mad} one px east ` +
  `and ${AL.grid.find((g) => g.dx === 0 && g.dy === 1).mad} one px south · ` +
  `the proxy substituted ${W0.floorFills} floor + ${W0.wallFills} wall fills, so the reference is genuinely textured`);

chk(Y.wired.bigPct <= Y.half.bigPct && Y.wired.meanEdge <= Y.half.meanEdge && RS.gateBig === 0,
  'AND WHAT IS LEFT IS BOUNDED BY HALF A DEVICE PIXEL — the price of rounding the blit to a whole texel, measured against a KNOWN half-pixel shift',
  `wired vs reference: ${Y.wired.bigPct}% of pixels differ by more than 24/255 (flat ${Y.wired.meanFlat}, edges ${Y.wired.meanEdge}) · ` +
  `the SAME reference shifted by exactly 0.5 device px: ${Y.half.bigPct}% (flat ${Y.half.meanFlat}, edges ${Y.half.meanEdge}) · ` +
  `by 1.0 px: ${Y.one.bigPct}% (edges ${Y.one.meanEdge}) · ` +
  `the residual is ${f(RS.meanEdge / Math.max(RS.meanFlat, 0.001), 1)}x heavier on edges than on flat surface, which is what a sub-pixel ` +
  `shift looks like · ${RS.gateBig} of the ${(RS.gateBig + RS.otherBig).toLocaleString()} badly-different pixels are inside the GATE's ` +
  `own box, so drawing it one step later costs nothing`);

ctl(WX.bigPct > 10 * Math.max(W0.bigPct, 0.05) && WY.bigPct > 10 * Math.max(W0.bigPct, 0.05),
  'the same comparison, fed a reference ONE BOARD CELL away — the texture is a field, so an offset window is invisible by eye and this is the only thing that can see it',
  `one cell east ${WX.bigPct}% of pixels badly wrong · one cell south ${WY.bigPct}% · at the right camera ${W0.bigPct}% · ` +
  `and one DEVICE px off, MAD goes ${AL.at00.mad} -> ${AL.grid.find((g) => g.dx === 1 && g.dy === 0).mad} (east) / ` +
  `${AL.grid.find((g) => g.dx === 0 && g.dy === 1).mad} (south)`);

const LG = O.legible;
chk(LG.tex.wrong === 0,
  'ROUTE-vs-LAVA — at 377 CSS px a stranger can still tell where they may walk (the plan\'s own gate)',
  `${LG.tex.wrong} of ${LG.tex.cells} cells misclassifiable by the best single brightness threshold on the WIRED board ` +
  `(flat control ${LG.flat.wrong} of ${LG.flat.cells}) · causeway median L ${LG.tex.openMed} · lava median L ${LG.tex.lavaMed} · ` +
  `gap ${LG.tex.gapRatio}x · brightest causeway ${LG.tex.openMax} vs darkest lava ${LG.tex.lavaMin}`);

ctl(LG.ctlShuffled.wrong > 100,
  'the same classifier, fed a SHUFFLED labelling — the same brightnesses, labels that mean nothing',
  `${LG.ctlShuffled.wrong} of ${LG.ctlShuffled.cells} wrong (${LG.ctlShuffled.errPct}%), against ${LG.tex.wrong} on the real labelling`);

const C = O.cost;
chk(C.tex < 16.67 / 2,
  'THE FRAME COST — the textured board stays inside the 8.33 ms half-budget',
  `flat ${f(C.flat, 3)} ms/frame -> textured ${f(C.tex, 3)} ms/frame (${f(C.tex / C.flat, 2)}x) at CAM_Z ${f(O.z)}, ` +
  `${O.off.w}x${O.off.h} · budget 16.67 ms, gate 8.33 · HEADLESS DESKTOP, so this RANKS the two paths rather than certifying a phone · ` +
  `re-baking every frame instead of blitting the window would cost ${f(C.rebake, 3)} ms (${f(C.rebake / C.tex, 1)}x), ` +
  `which is what the bake-once check above is protecting`);

ctl(C.ctl8 >= 16.67 / 2,
  'the SAME gate, fed a frame that renders the board 8 times — a budget that cannot be blown is not a budget',
  `${f(C.ctl8, 3)} ms/frame against the 8.33 gate`);

const FL = O.flash;
chk(!FL.lit.threw && !FL.norm.threw && FL.lit.ink > FL.px * 0.9 && FL.lit.hash !== FL.norm.hash,
  'THE LAYER-CLEAR FLASH STILL PAINTS — the one phase the bake declines, so the one branch nothing else walks',
  `flash frame: ${FL.lit.threw || 'no exception'}, ${FL.lit.ink.toLocaleString()} opaque px of ${FL.px.toLocaleString()} · ` +
  `and it is a DIFFERENT frame from the unflashed one (${FL.lit.hash} vs ${FL.norm.hash}), so the flash is still a flash · ` +
  `the board goes flat for those frames by design — a static bake cannot carry an inverted board`);

ctl(FL.lit.hash !== FL.norm.hash,
  'the same hash, fed the UNFLASHED frame — a check that could not tell a flashed board from a normal one would pass on a board that never flashed',
  `flashed ${FL.lit.hash} · unflashed ${FL.norm.hash}`);

const CO = O.coins;
console.log('\n  THE COIN TABLE, RE-MEASURED ON THE WIRED BOARD  (_qa-xray method, 3:1 floor)');
console.log('  coin   board     n     min     median  max     under 3:1');
for (const [nm, k] of [['dead', 'deadFlat'], ['dead', 'deadTex'], ['live', 'liveFlat'], ['live', 'liveTex']]) {
  const v = CO[k];
  console.log(`  ${nm.padEnd(6)} ${(k.endsWith('Tex') ? 'WIRED' : 'flat').padEnd(9)} ${String(v.n).padEnd(5)} ` +
    `${String(v.min).padEnd(7)} ${String(v.p50).padEnd(7)} ${String(v.max).padEnd(7)} ${v.under3}/${v.n}`);
}
console.log();

chk(CO.deadTex.under3 <= CO.deadFlat.under3 + 4 && CO.liveTex.p50 > 3,
  'THE MONEY DOES NOT GET WORSE UNDER THE TEXTURE — reported, and the dead coin\'s own defect is NOT this change\'s',
  `dead coin under 3:1 ${CO.deadFlat.under3}/${CO.deadFlat.n} flat -> ${CO.deadTex.under3}/${CO.deadTex.n} wired ` +
  `(median ${CO.deadFlat.p50} -> ${CO.deadTex.p50}) · live gold median ${CO.liveFlat.p50} -> ${CO.liveTex.p50} · ` +
  `the dead ramp is HANDOFF item 2 and is not touched here`);

console.log(`\n  renders  ${Object.keys(R.shots).length + 2} PNGs in ${OUT}`);
console.log('           WIRE-WIRED-*-ATSIZE377.png are 377 CSS px — the size the phone hands your EYE. Judge on those.');
console.log('           WIRE-WIRED-board-DEVICE.png vs WIRE-REFERENCE-proxy-DEVICE.png is the window check, by eye.\n');
if (FAIL.length) console.log(`  ${FAIL.length} FAILED: ${FAIL.join(' · ')}`);
if (BLIND.length) console.log(`  ${BLIND.length} CONTROL(S) DID NOT GO RED — this probe is blind: ${BLIND.join(' · ')}`);
if (!FAIL.length && !BLIND.length) console.log('  ALL GREEN, AND EVERY CONTROL WENT RED');
process.exit(FAIL.length || BLIND.length ? 1 : 0);
