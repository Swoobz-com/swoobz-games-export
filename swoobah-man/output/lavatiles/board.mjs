/* board.mjs — THE TILES ON THE REAL BOARD, AND WHAT THEY COST THE MONEY.
 *
 * This is not a mockup. It drives `SwoobahGame.render()` — the shipped render
 * path, the shipped maze, the shipped camera, the shipped coins, cast, rims and
 * banner — through `__setContextsForTest`, with the 2D context wrapped in a
 * PROXY that substitutes exactly two fills:
 *
 *     fillStyle === PAL.floor           -> the causeway tile, as a pattern
 *     fillStyle === the wall gradient   -> the lava tile, as a pattern
 *
 * Everything else in the frame is the game's own paint. NO js/ file is modified;
 * the substitution lives in this instrument and dies with the process.
 *
 * WHY A PATTERN IS THE RIGHT SHAPE, AND WHY IT IS CHEAP. Under camera 2
 * POV_KX = POV_KY = 1, so povX is affine in col and povY is affine in row: the
 * whole board -> screen map is an axis-aligned similarity. One CanvasPattern
 * with one setTransform therefore lands one texture tile on one board cell,
 * everywhere, with no per-cell draw call and no trapezoid. That is the property
 * the plan claimed and this file is where it is exercised rather than asserted.
 *
 * THE MEASUREMENT is `_qa-xray.mjs`'s, not a new one, because the number it has
 * to be comparable with (2.525:1 dead-vs-floor, 501/506 under 3:1) came from
 * there: an A/B differential marks the coin's own ink, the ink's LUMINANCE
 * PERCENTILES are taken over that mask, and the separation is the better of the
 * bright end and the dark end against the surface's median. Both the CONTROL
 * (today's flat #2b2329) and the TREATMENT (the texture) are measured by this
 * one instrument in this one process, so the comparison cannot drift.
 *
 * Usage: node output/lavatiles/board.mjs [port] [FINE|COARSE]
 */
import puppeteer from 'puppeteer-core';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { deltaE00, srgbToLab } from '../hfcoin/de2000.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5191';
const TAG = process.argv[3] || 'COARSE';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/* The measurement resolution, straight from _qa-xray: at 1x a coin is ~1.6px
 * across and a differential over it is noise. */
const K = 6;
/* Pixel 7: 393 CSS wide gives the board 377, at DPR 2.625 -> 990 device px.
 * Both numbers are read off `resize()` rather than remembered. */
const CSS_W = 377, DPR = 2.625;

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE:', m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 400));

const out = await page.evaluate(async ({ PORT, TAG, K, CSS_W, DPR }) => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW, PAL = G.PAL;
  const log = [];

  const load = (u) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(u)); i.src = u;
  });
  const T = {};
  for (const [k, q] of [['floor', 'TL-floor'], ['lip', 'TR-lip'], ['lava', 'BL-lava'], ['rim', 'BR-rim']]) {
    T[k] = await load(`http://127.0.0.1:${PORT}/output/lavatiles/TILE-${TAG}-${q}-128.png`);
  }

  /* A VALUE TRIM, done IN LINEAR LIGHT. Multiplying the 8-bit values would
   * darken by a different amount at every level and flatten the stone; scaling
   * the linear luminance of each channel is a plain exposure change and leaves
   * the material's ratios alone. This is the "costs no credits" fix the plan
   * predicted, built so it can be measured instead of asserted. */
  const trimTile = (img, f) => {
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const im = x.getImageData(0, 0, cv.width, cv.height), d = im.data;
    const toLin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const toS = (l) => { const v = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
      return Math.max(1, Math.min(255, Math.round(v * 255))); };   // never #000000
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = toS(toLin(d[i + k]) * f);
    x.putImageData(im, 0, 0);
    return cv;
  };
  /* two trims, because one round of solving is not enough: the sep metric's
   * "local floor" is the coin-absent render INSIDE the coin's own antialiased
   * mask, which sits above the causeway's bare median, so the first solve
   * under-shoots. 0.585 is that first solve; 0.46 is 0.585 x the residual the
   * first run reported. Both are measured rather than argued. */
  T.floorTrim = trimTile(T.floor, 0.585);
  T.floorTrim2 = trimTile(T.floor, 0.46);

  /* ── the maze, and which cells are on a lava boundary ──────────────────── */
  const grid0 = M.build();
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? true : M.isWall(grid0, c, r);
  const touchesLava = (c, r) => isW(c - 1, r) || isW(c + 1, r) || isW(c, r - 1) || isW(c, r + 1);
  const touchesFloor = (c, r) => !isW(c - 1, r) || !isW(c + 1, r) || !isW(c, r - 1) || !isW(c, r + 1);
  let openN = 0, openLip = 0;
  for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++)
    if (!isW(c, r)) { openN++; if (touchesLava(c, r)) openLip++; }

  /* ── THE PROXY ─────────────────────────────────────────────────────────── */
  const mkProxy = (raw, cfg) => {
    const wallGrads = new WeakSet();
    const st = { floorFills: 0, wallFills: 0, gradsTagged: 0, pendingLip: false };
    const p = new Proxy(raw, {
      get(t, k) {
        if (k === '__st') return st;
        if (k === 'createLinearGradient') {
          return (x0, y0, x1, y1) => {
            const g = t.createLinearGradient(x0, y0, x1, y1);
            /* THE WALL GRADIENT IS IDENTIFIED BY ITS OWN ENDPOINTS, not by call
             * order. wallGradient() is the only caller that spans the whole
             * board: y0 = povY(0) - WALL and y1 = povY(ROWS). The contact
             * shadow's gradient is row-local and cannot collide. Asserted below
             * as "exactly one tagged per frame". */
            if (x0 === 0 && x1 === 0 &&
                Math.abs(y0 - (V.povY(0) - V.WALL)) < 1e-9 &&
                Math.abs(y1 - V.povY(V.ROWS)) < 1e-9) { wallGrads.add(g); st.gradsTagged++; }
            return g;
          };
        }
        if (k === 'fill') {
          return (...a) => {
            const r = t.fill(...a);
            if (st.pendingLip) { st.pendingLip = false; cfg.lipPass(t); }
            return r;
          };
        }
        const v = t[k];
        return typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, k, v) {
        if (k === 'fillStyle') {
          if (cfg.floorPat && v === PAL.floor) {
            t.fillStyle = cfg.floorPat(t); st.floorFills++;
            if (cfg.lip) st.pendingLip = true;
            return true;
          }
          if (cfg.lavaPat && v && typeof v === 'object' && wallGrads.has(v)) {
            t.fillStyle = cfg.lavaPat(t); st.wallFills++; return true;
          }
        }
        t[k] = v; return true;
      },
    });
    return p;
  };

  /* A pattern whose tile is EXACTLY one board cell, built at paint time so the
   * camera it is anchored to is the one the frame is being drawn with. */
  const mkPat = (x, img, dyLogical, cells) => {
    const n = cells || 1;
    const pat = x.createPattern(img, 'repeat');
    const x0 = V.povX(0, 0), y0 = V.povY(0) + dyLogical;
    const w = (V.povX(1, 0) - V.povX(0, 0)) * n;
    const h = (V.povY(1) - V.povY(0)) * n;
    pat.setTransform(new DOMMatrix().translateSelf(x0, y0).scaleSelf(w / img.width, h / img.height));
    return pat;
  };

  const CFG = {
    /* the CONTROL — no substitution at all; this is HEAD */
    flat: {},
    /* field only: causeway + pool, nothing per-cell */
    field: {
      floorPat: (x) => mkPat(x, T.floor, 0, 1),
      lavaPat: (x) => mkPat(x, T.lava, -V.WALL, 1),
    },
    /* + the LIP on every causeway cell that touches lava */
    lip: {
      floorPat: (x) => mkPat(x, T.floor, 0, 1),
      lavaPat: (x) => mkPat(x, T.lava, -V.WALL, 1),
      lip: true,
      lipPass: (x) => {
        for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
          if (isW(c, r) || !touchesLava(c, r)) continue;
          const x0 = V.povX(c, r), x1 = V.povX(c + 1, r), y0 = V.povY(r), y1 = V.povY(r + 1);
          x.drawImage(T.lip, x0, y0, x1 - x0, y1 - y0);
        }
      },
    },
    /* the texture repeated over TWO cells, to break the per-cell lattice */
    field2: {
      floorPat: (x) => mkPat(x, T.floor, 0, 2),
      lavaPat: (x) => mkPat(x, T.lava, -V.WALL, 2),
    },
    /* field, with the causeway trimmed in linear light to test whether the dead
     * coin can be bought back without touching the coin */
    trim: {
      floorPat: (x) => mkPat(x, T.floorTrim, 0, 1),
      lavaPat: (x) => mkPat(x, T.lava, -V.WALL, 1),
    },
    trim46: {
      floorPat: (x) => mkPat(x, T.floorTrim2, 0, 1),
      lavaPat: (x) => mkPat(x, T.lava, -V.WALL, 1),
    },
  };
  const CFGS = ['flat', 'field', 'lip', 'field2', 'trim', 'trim46'];

  /* ── render one state into one canvas at one device width ──────────────── */
  const shoot = (devW, state, cfgName) => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(devW);
    cv.height = Math.round(devW * V.H / V.W);
    const raw = cv.getContext('2d', { willReadFrequently: true });
    const px = mkProxy(raw, CFG[cfgName]);
    G.__setContextsForTest(px, cv);
    raw.clearRect(0, 0, cv.width, cv.height);
    G.render(state);
    return { cv, raw, st: px.__st };
  };

  /* ── the states ────────────────────────────────────────────────────────── */
  const bare = [];
  for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
    const k = M.key(c, r);
    if (!isW(c, r) && !grid0.orbs[k] && !grid0.power[k]) bare.push([c, r]);
  }
  const liveState = () => G.newGame();
  const deadState = () => {
    /* the run LOCKED, exactly as _qa-xray does it: the death clock counts DOWN,
     * so deathFrames 0 means fully elapsed and runLocked() is true. The Warden
     * is parked on a tile carrying no coin. */
    const s = G.newGame();
    const park = bare.length ? bare[0] : [1, 1];
    s.warden = { col: park[0], row: park[1], x: park[0] * V.TILE + V.TILE / 2, y: park[1] * V.TILE + V.TILE / 2 };
    s.deathFrames = 0;
    return s;
  };
  const noCoins = (s) => {
    for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    return s;
  };
  /* Put the player somewhere and force the camera to CUT onto it. `zoom()` is
   * the exported instrument seam and it clears camReady, which is the only
   * documented way to make render() re-frame. */
  const place = (s, col, row) => {
    s.player.x = col * V.TILE + V.TILE / 2;
    s.player.y = row * V.TILE + V.TILE / 2;
    V.CAM.zoom(V.CAM.zoom());
    return s;
  };

  /* ── THE MEASUREMENT, transcribed from _qa-xray.mjs ─────────────────────── */
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (la, lb) => (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);

  /* THE MEASUREMENT ZOOM, and it is 1.0001 rather than 1 for a reason that was
   * a BUG before it was a comment.
   *
   * `drawFloor` sends the slab through the CACHE — an offscreen canvas — the
   * moment `CAM_ON` is false, and CAM_ON is `CAM_Z !== 1`. At exactly 1 the
   * floor is therefore painted into a context this proxy never sees, and every
   * "textured" number silently measures the FLAT floor. That is what the first
   * run of this file did: floorFills 0, reported as a result.
   *
   * 1.0001 puts CAM_ON true (the direct path, through the proxy) while leaving
   * the whole 25x50 board on canvas, so all 506 coins are measured rather than
   * the ~60% the shipped 1.62 has room for. povS moves by one part in 10^4.
   * Control and treatment are both taken here, so the comparison is exact. */
  const MEAS_Z = 1.0001;

  const measure = (cfgName, mkState) => {
    const W = Math.round(V.W * K), H = Math.round(V.H * K);
    const z0 = V.CAM.zoom();
    V.CAM.zoom(MEAS_Z);
    const A = shoot(W, mkState(), cfgName);
    const B = shoot(W, noCoins(mkState()), cfgName);
    const da = A.raw.getImageData(0, 0, W, H).data;
    const db = B.raw.getImageData(0, 0, W, H).data;
    if (cfgName !== 'flat' && (A.st.floorFills < 1 || A.st.wallFills < 1)) {
      throw new Error(`${cfgName}: proxy substituted nothing (floor ${A.st.floorFills}, wall ${A.st.wallFills})`);
    }

    const half = 1.2;
    const rows = [];
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!grid0.orbs[k] && !grid0.power[k]) continue;
      const cell = V.cell(c, r);
      const cx = Math.round(cell.cx * K), cy = Math.round(cell.cy * K), rad = Math.round(half * K);
      const ink = [], flo = [];
      let iR = 0, iG = 0, iB = 0, fR = 0, fG = 0, fB = 0, n = 0;
      for (let y = cy - rad; y <= cy + rad; y++) {
        if (y < 0 || y >= H) continue;
        for (let x = cx - rad; x <= cx + rad; x++) {
          if (x < 0 || x >= W) continue;
          const i = (y * W + x) * 4;
          if (da[i] === db[i] && da[i + 1] === db[i + 1] && da[i + 2] === db[i + 2]) continue;
          ink.push(lum([da[i], da[i + 1], da[i + 2]]));
          flo.push(lum([db[i], db[i + 1], db[i + 2]]));
          iR += da[i]; iG += da[i + 1]; iB += da[i + 2];
          fR += db[i]; fG += db[i + 1]; fB += db[i + 2];
          n++;
        }
      }
      if (!n) { rows.push({ c, r, n: 0, sep: 0 }); continue; }
      ink.sort((p, q) => p - q); flo.sort((p, q) => p - q);
      const at = (v, f) => v[Math.min(v.length - 1, Math.floor(v.length * f))];
      const sep = Math.max(ratio(at(ink, 0.95), at(flo, 0.50)), ratio(at(ink, 0.05), at(flo, 0.50)));
      rows.push({ c, r, n, sep: +sep.toFixed(4),
                  inkP95: at(ink, 0.95), inkP05: at(ink, 0.05), floP50: at(flo, 0.50),
                  ink: [iR / n, iG / n, iB / n].map((v) => +v.toFixed(1)),
                  flo: [fR / n, fG / n, fB / n].map((v) => +v.toFixed(1)),
                  power: !!grid0.power[k] });
    }
    V.CAM.zoom(z0);            // restore ONLY after every V.cell() read is done
    return rows;
  };

  /* ── the FLOOR ITSELF, sampled where a coin can sit ─────────────────────
   * Independent of the coin: the texture pixels inside the coin's own footprint
   * on every open cell, so "what does the causeway look like under the money"
   * has an answer that does not depend on what is drawn on top of it. */
  const floorSample = (cfgName) => {
    const W = Math.round(V.W * K), H = Math.round(V.H * K);
    const z0 = V.CAM.zoom(); V.CAM.zoom(MEAS_Z);
    const B = shoot(W, noCoins(G.newGame()), cfgName);
    const d = B.raw.getImageData(0, 0, W, H).data;
    const rad = Math.round(1.2 * K);
    const openCells = [], lavaCells = [];
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const cell = V.cell(c, r);
      const cx = Math.round(cell.cx * K), cy = Math.round(cell.cy * K);
      const v = [], rgb = [0, 0, 0]; let n = 0;
      for (let y = cy - rad; y <= cy + rad; y++) {
        if (y < 0 || y >= H) continue;
        for (let x = cx - rad; x <= cx + rad; x++) {
          if (x < 0 || x >= W) continue;
          const i = (y * W + x) * 4;
          v.push(lum([d[i], d[i + 1], d[i + 2]]));
          rgb[0] += d[i]; rgb[1] += d[i + 1]; rgb[2] += d[i + 2]; n++;
        }
      }
      if (!n) continue;
      v.sort((p, q) => p - q);
      const rec = { c, r, p50: v[v.length >> 1], p95: v[Math.floor(v.length * 0.95)],
                    rgb: rgb.map((q) => +(q / n).toFixed(1)) };
      (isW(c, r) ? lavaCells : openCells).push(rec);
    }
    V.CAM.zoom(z0);
    return { openCells, lavaCells };
  };

  /* ── THE ROUTE-vs-LAVA GATE, AS A NUMBER ────────────────────────────────
   *
   * The plan's gate is "at ~380 CSS px a stranger can tell where they may walk
   * in one second". Looking is still how it is judged — but a taste verdict on
   * a texture nobody has seen is worth less than an error rate, and there is a
   * measurable version of exactly that sentence:
   *
   *   a player reading the board at a glance is running a ONE-BIT CLASSIFIER
   *   over local brightness. So: take the board AT THE ANGULAR SIZE THE PHONE
   *   GIVES IT (rendered at 990 device px, resampled to 377 CSS), take each
   *   cell's mean, and ask how well a single threshold separates causeway from
   *   lava. The Bayes error of that classifier IS the fraction of the board a
   *   stranger can get wrong.
   *
   * Cells carrying an entity or under the banner plate are excluded — they are
   * not surface, and including them would credit the cast with legibility that
   * belongs to the board. */
  const legibility = (cfgName) => {
    const devW = Math.round(CSS_W * DPR);
    const z0 = V.CAM.zoom();
    /* the whole board in one frame, at the DEVICE pixel density a phone gives
     * one cell (990/202 * 8 = 39.2 device px per cell at z1, vs 63.5 at the
     * shipped 1.62 — so this UNDER-states the detail, never over-states it) */
    V.CAM.zoom(MEAS_Z);
    const s = noCoins(G.newGame());
    s.player.x = -9999; s.player.y = -9999;
    for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
    const big = shoot(devW, s, cfgName);
    const small = document.createElement('canvas');
    small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
    const sx = small.getContext('2d', { willReadFrequently: true });
    sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
    sx.drawImage(big.cv, 0, 0, small.width, small.height);
    const d = sx.getImageData(0, 0, small.width, small.height).data;
    const scale = small.width / V.W;
    const band = V.banner(2);

    const open = [], lava = [];
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const cell = V.cell(c, r);
      if (cell.cy > band.y0 - 6 && cell.cy < band.y1 + 6) continue;      // banner plate
      const x0 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.2) * scale);
      const x1 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.8) * scale);
      const y0 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.2) * scale);
      const y1 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.8) * scale);
      let s2 = 0, n = 0;
      for (let y = y0; y <= y1; y++) { if (y < 0 || y >= small.height) continue;
        for (let x = x0; x <= x1; x++) { if (x < 0 || x >= small.width) continue;
          const i = (y * small.width + x) * 4; s2 += lum([d[i], d[i + 1], d[i + 2]]); n++; } }
      if (!n) continue;
      (isW(c, r) ? lava : open).push(s2 / n);
    }
    /* the best single threshold, and the error it still makes */
    const all = [...open, ...lava].sort((a, b) => a - b);
    let best = { err: Infinity, th: 0 };
    for (let i = 0; i < all.length - 1; i++) {
      const th = (all[i] + all[i + 1]) / 2;
      const err = open.filter((v) => v > th).length + lava.filter((v) => v <= th).length;
      if (err < best.err) best = { err, th };
    }
    const med = (a) => { const s3 = [...a].sort((p, q) => p - q); return s3[s3.length >> 1]; };
    V.CAM.zoom(z0);
    return { cells: open.length + lava.length, openN: open.length, lavaN: lava.length,
             wrongCells: best.err, errPct: +(100 * best.err / (open.length + lava.length)).toFixed(2),
             threshold: +best.th.toFixed(5),
             openMed: +med(open).toFixed(5), lavaMed: +med(lava).toFixed(5),
             openMax: +Math.max(...open).toFixed(5), lavaMin: +Math.min(...lava).toFixed(5),
             gapRatio: +((med(lava) + 0.05) / (med(open) + 0.05)).toFixed(3) };
  };

  /* ── run it ────────────────────────────────────────────────────────────── */
  const RES = { openN, openLip, sub: {}, measure: {}, floor: {}, legible: {} };
  for (const cfgName of CFGS) {
    RES.measure[cfgName] = { dead: measure(cfgName, deadState), live: measure(cfgName, liveState) };
    RES.floor[cfgName] = floorSample(cfgName);
    RES.legible[cfgName] = legibility(cfgName);
  }

  /* substitution counts — a proxy that silently matched nothing would make the
   * whole comparison a null result reported as a pass */
  {
    const z = V.CAM.zoom();
    for (const zz of [MEAS_Z, 1.62, 1]) {
      V.CAM.zoom(zz);
      for (const cfgName of CFGS) {
        const s = shoot(400, liveState(), cfgName);
        RES.sub[`${cfgName}@z${zz}`] = { floorFills: s.st.floorFills, wallFills: s.st.wallFills, gradsTagged: s.st.gradsTagged };
      }
    }
    V.CAM.zoom(z);
  }

  /* ── the pictures ──────────────────────────────────────────────────────── */
  const shots = {};
  const SPOTS = [['mid', 12, 25], ['open', 12, 9], ['spawn', 12, 40]];
  for (const cfgName of CFGS) {
    for (const [nm, col, row] of SPOTS) {
      const dev = shoot(Math.round(CSS_W * DPR), place(liveState(), col, row), cfgName);
      shots[`${cfgName}-${nm}-DEVICE`] = dev.cv.toDataURL('image/png');
      /* the honest phone simulation: rendered at DEVICE resolution, then shown
       * at the ANGULAR size the phone gives it. Rendering straight at 377 would
       * be a DPR-1 board and a different picture. */
      const small = document.createElement('canvas');
      small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
      const sx = small.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(dev.cv, 0, 0, small.width, small.height);
      shots[`${cfgName}-${nm}-ATSIZE377`] = small.toDataURL('image/png');
    }
    const dead = shoot(Math.round(CSS_W * DPR), place(deadState(), 12, 25), cfgName);
    shots[`${cfgName}-dead-DEVICE`] = dead.cv.toDataURL('image/png');
  }

  return { RES, shots, log, VIEW: { W: V.W, H: V.H, TILE: V.TILE, COLS: V.COLS, ROWS: V.ROWS,
    Z: V.CAM.zoom(), WALL: V.WALL, COIN_R: V.COIN_R,
    cell0: V.cell(0, 0), cell1: V.cell(1, 1) } };
}, { PORT, TAG, K, CSS_W, DPR });

await browser.close();

/* ── report ───────────────────────────────────────────────────────────────── */
for (const [k, url] of Object.entries(out.shots)) {
  await writeFile(join(HERE, `BOARD-${TAG}-${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
}

const stat = (arr) => {
  const v = arr.filter((x) => x.n > 0).map((x) => x.sep).sort((a, b) => a - b);
  return { n: v.length, min: +v[0].toFixed(3), p50: +v[v.length >> 1].toFixed(3),
           max: +v[v.length - 1].toFixed(3), under3: v.filter((x) => x < 3).length };
};
const de = (rows) => {
  const v = rows.filter((x) => x.n > 0).map((x) => deltaE00(srgbToLab(x.ink), srgbToLab(x.flo))).sort((a, b) => a - b);
  return { min: +v[0].toFixed(2), p50: +v[v.length >> 1].toFixed(2), max: +v[v.length - 1].toFixed(2) };
};

/* the same list the page used, read back off the result rather than restated */
const CFGS = Object.keys(out.RES.measure);

console.log('VIEW', JSON.stringify(out.VIEW));
console.log('open cells', out.RES.openN, '· of which touch lava', out.RES.openLip,
  `(${(100 * out.RES.openLip / out.RES.openN).toFixed(1)}%)`);
console.log('\nSUBSTITUTIONS PER FRAME (proxy sanity — 0 would make every number below a null result)');
for (const [k, v] of Object.entries(out.RES.sub)) console.log('  ', k.padEnd(7), JSON.stringify(v));

console.log('\nDEAD COIN vs the surface it sits on   (WCAG, _qa-xray method, 3:1 floor)');
console.log('  cfg      n    min     median  max     under 3:1        dE00 min/med/max');
for (const [k, v] of Object.entries(out.RES.measure)) {
  const s = stat(v.dead), d = de(v.dead);
  console.log(`  ${k.padEnd(7)} ${String(s.n).padEnd(4)} ${String(s.min).padEnd(7)} ${String(s.p50).padEnd(7)} ${String(s.max).padEnd(7)} ${String(s.under3 + '/' + s.n).padEnd(16)} ${d.min}/${d.p50}/${d.max}`);
}
console.log('\nLIVE (gold) COIN vs the surface it sits on');
console.log('  cfg      n    min     median  max     under 3:1        dE00 min/med/max');
for (const [k, v] of Object.entries(out.RES.measure)) {
  const s = stat(v.live), d = de(v.live);
  console.log(`  ${k.padEnd(7)} ${String(s.n).padEnd(4)} ${String(s.min).padEnd(7)} ${String(s.p50).padEnd(7)} ${String(s.max).padEnd(7)} ${String(s.under3 + '/' + s.n).padEnd(16)} ${d.min}/${d.p50}/${d.max}`);
}

/* THE WHITE-HOT INK, and the value trim, computed in node off the sampled
 * surface. #FFE7D6 is a flat ink, so this is a colour-pair question and needs
 * no differential. */
const lumHex = (h) => { const n = parseInt(h.slice(1), 16);
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
const rgbHex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const R = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

console.log('\nFLAT INK vs the SAMPLED SURFACE  (per-cell local median, over every cell of that kind)');
console.log('  ink        cfg      surface  n     worst   median  best    under3   dE00 med');
for (const [ink, hex] of [['player/GATE', '#FFE7D6'], ['live gold', '#f0b542'], ['dead coin', '#4d5a66']]) {
  const li = lumHex(hex), labI = srgbToLab(rgbHex(hex));
  for (const cfgName of CFGS) {
    for (const [surf, cells] of [['causeway', out.RES.floor[cfgName].openCells], ['lava', out.RES.floor[cfgName].lavaCells]]) {
      const v = cells.map((x) => R(li, x.p50)).sort((a, b) => a - b);
      const d = cells.map((x) => deltaE00(labI, srgbToLab(x.rgb))).sort((a, b) => a - b);
      console.log(`  ${ink.padEnd(10)} ${cfgName.padEnd(8)} ${surf.padEnd(8)} ${String(v.length).padEnd(5)} ${v[0].toFixed(3).padEnd(7)} ${v[v.length >> 1].toFixed(3).padEnd(7)} ${v[v.length - 1].toFixed(3).padEnd(7)} ${String(v.filter((x) => x < 3).length).padEnd(8)} ${d[d.length >> 1].toFixed(2)}`);
    }
  }
}

/* HOW MUCH DARKER WOULD THE CAUSEWAY HAVE TO BE? Solve the WCAG ratio for the
 * surface luminance the dead coin's own measured bright ink needs, then express
 * that as a multiplier on the surface's linear luminance. */
console.log('\nROUTE-vs-LAVA at 377 CSS px — the plan\'s gate, as the error rate of a one-bit read');
console.log('  cfg      cells  wrong  err%    causeway L  lava L   gap    brightest causeway / darkest lava');
for (const [k, v] of Object.entries(out.RES.legible)) {
  console.log(`  ${k.padEnd(7)} ${String(v.cells).padEnd(6)} ${String(v.wrongCells).padEnd(6)} ${String(v.errPct).padEnd(7)} ${String(v.openMed).padEnd(11)} ${String(v.lavaMed).padEnd(8)} ${String(v.gapRatio).padEnd(6)} ${v.openMax} / ${v.lavaMin}`);
}

/* THE VALUE TRIM, on the SAME statistic the separation uses.
 * sep is (inkP95 + 0.05) / (floorP50 + 0.05), so the surface luminance that
 * would put the median coin at 3:1 is (inkP95 + 0.05)/3 - 0.05 — and using the
 * MEAN ink here instead of the p95 (which the first cut of this file did) makes
 * the requirement come out NEGATIVE, i.e. "impossible", for a trim that is in
 * fact perfectly reachable. */
console.log('\nVALUE TRIM — what the causeway would have to lose to put the MEDIAN dead coin at 3:1');
for (const cfgName of CFGS) {
  const rows = out.RES.measure[cfgName].dead.filter((x) => x.n > 0)
    .slice().sort((a, b) => a.sep - b.sep);
  const m = rows[rows.length >> 1];
  const needFlo = (m.inkP95 + 0.05) / 3 - 0.05;
  const openMed = out.RES.floor[cfgName].openCells.map((x) => x.p50).sort((a, b) => a - b);
  const medSurf = openMed[openMed.length >> 1];
  console.log(`  ${cfgName.padEnd(7)} median coin: inkP95 L ${m.inkP95.toFixed(4)}  local floor L ${m.floP50.toFixed(4)}  sep ${m.sep}` +
    `\n          -> needs floor L <= ${needFlo.toFixed(4)}  (x${(needFlo / m.floP50).toFixed(3)} of the floor under it;` +
    ` x${(needFlo / medSurf).toFixed(3)} of the causeway's own median ${medSurf.toFixed(4)})` +
    (needFlo < 0 ? '   UNREACHABLE — no floor is dark enough' : ''));
}

await writeFile(join(HERE, `board-${TAG}.json`), JSON.stringify(out.RES, null, 1));
console.log('\nwrote board-' + TAG + '.json and ' + Object.keys(out.shots).length + ' pictures');
