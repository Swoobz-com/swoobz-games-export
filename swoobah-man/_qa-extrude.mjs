/* _qa-extrude — THE EXTRUDED, LIT BOARD, MEASURED.
 *
 * Seven checks, each with a MUST-FAIL CONTROL, on the things this pass claims:
 *
 *   1  THE LAVA IS AN ACCENT          25-30% of frame, not 95%
 *   2  THE CLIFF IS ROCK              side faces carry material + AO, not paint
 *   3  THE LIGHT COMES FROM THE LAVA  floor brightness tracks pool proximity
 *   4  THE PAINT CONVERGES            the tile step follows the row, not the far row
 *   5  THE BAKE STILL HAPPENS ONCE    detail is free only if it is paid once
 *   6  THE BOUNDARY IS VISIBLE        you can see where a wall stops
 *   7  THE X-RAYED DOT READS BEHIND   a dot over a lit cliff is still a dot behind stone
 *
 * EVERY CONTROL IS A REAL BUILD. Each is `js/game.js` with ONE literal replaced,
 * served in the same process as the shipped build, so a control cannot pass by
 * measuring a different board. A check whose control does not go red is REPORTED
 * AS BLIND rather than counted.
 *
 *   node _qa-extrude.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'output', 'extrude');
const PORT = Number(process.argv[2] || 5417);
mkdirSync(OUT, { recursive: true });

const CSS_W = 377, DPR = 3, DEV_W = Math.round(CSS_W * DPR);   // iPhone 14 Pro
const GAME = await readFile(join(HERE, 'js', 'game.js'), 'utf8');

/* ── THE MUTANTS ───────────────────────────────────────────────────────────── */
const MUT = {
  /* every cell fully molten — the board this pass exists to stop being */
  ALLHOT: ['var HEAT_BIAS   = 0.383;', 'var HEAT_BIAS   = -9;'],
  /* the lit board off: flat mass faces, ungraded pool — the BEFORE build */
  NOLIT: ['var litBake = texPaint && texCrust && !flash;', 'var litBake = false;'],
  /* the pools stop lighting the causeway */
  NOSPILL: ['var FLOOR_SPILL_A = 0.30;', 'var FLOOR_SPILL_A = 0;'],
  /* THE OLD WHOLE-BOARD PATTERN STEP: the far row's column width, everywhere.
   * BOTH pattern builders have to be neutralised — the ground tile AND the cliff
   * face — or the control still converges through the half this forgot, which is
   * exactly how it read BLIND the first time it was run. */
  OLDPAT: ['var u = row + 0.5, n = cells || TEX_CELLS, ph = phase || 0;',
           'var u = 0, n = cells || TEX_CELLS, ph = phase || 0;',
           'var u = row + 1, t = tiles || TEX_FACE_TILES;',
           'var u = 0, t = tiles || TEX_FACE_TILES;'],
  /* the bake keyed on nothing, so it re-bakes every frame */
  REBAKE: ['if (texBake && texBake.k === k) return texBake;', 'if (false) return texBake;'],
  /* the extrusion taken away — the board goes flat */
  NOEXTRUDE: ['var POV_WALL_TILES = 1.15;', 'var POV_WALL_TILES = 0.10;'],
  /* the x-ray dim turned off: a dot behind stone painted exactly like one in air */
  NOXRAY: ['var COIN_XRAY_A = 0.62;', 'var COIN_XRAY_A = 1;'],
};
const pages = { '': GAME };
for (const [k, spec] of Object.entries(MUT)) {
  let out = GAME;
  for (let i = 0; i < spec.length; i += 2) {
    const n = out.split(spec[i]).length - 1;
    if (n !== 1) throw new Error(`mutant ${k}: expected exactly 1 site for "${spec[i]}", found ${n}`);
    out = out.replace(spec[i], spec[i + 1]);
  }
  pages[k] = out;
}

const INDEX = await readFile(join(HERE, 'index.html'), 'utf8');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const m = /^\/_m-([A-Z]+)\.(html|js)$/.exec(rel);
    if (m) {
      if (m[2] === 'html') {
        res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
        res.end(INDEX.replace('<script src="js/game.js"></script>',
                              `<script src="/_m-${m[1]}.js"></script>`));
      } else {
        res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
        res.end(pages[m[1]]);
      }
      return;
    }
    const f = join(HERE, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(HERE)) { res.writeHead(403).end(); return; }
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

/* ── THE TOOLKIT, injected into every page ─────────────────────────────────── */
const KIT = `window.__K = (function () {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  let cv, x;
  function mount(devW) {
    cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
  }
  function frame(col, row, mut) {
    V.CAM.zoom(1.62);                       // clears camReady, so render() CUTS
    const s = G.newGame();
    if (mut) mut(s);
    s.player.x = col * V.TILE + V.TILE / 2;
    s.player.y = row * V.TILE + V.TILE / 2;
    s.player.col = col; s.player.row = row;
    G.render(s);
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    return s;
  }
  const px = () => x.getImageData(0, 0, cv.width, cv.height);
  const srgb = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
  const lum = (r, g, b) => 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b);
  /* CIEDE2000, the same formula the rest of this suite uses. */
  function lab(r, g, b) {
    const f = (u) => { u = srgb(u); return u; };
    let R = f(r), Gc = f(g), B = f(b);
    let X = R * 0.4124 + Gc * 0.3576 + B * 0.1805;
    let Y = R * 0.2126 + Gc * 0.7152 + B * 0.0722;
    let Z = R * 0.0193 + Gc * 0.1192 + B * 0.9505;
    X /= 0.95047; Z /= 1.08883;
    const h = (t) => t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116);
    const fx = h(X), fy = h(Y), fz = h(Z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function de00(c1, c2) {
    const [L1, a1, b1] = c1, [L2, a2, b2] = c2;
    const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
    const Gf = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7))));
    const A1 = (1 + Gf) * a1, A2 = (1 + Gf) * a2;
    const Cp1 = Math.hypot(A1, b1), Cp2 = Math.hypot(A2, b2);
    const hp = (a, b) => { if (a === 0 && b === 0) return 0; let t = Math.atan2(b, a) * 180 / Math.PI; return t < 0 ? t + 360 : t; };
    const h1 = hp(A1, b1), h2 = hp(A2, b2);
    const dL = L2 - L1, dC = Cp2 - Cp1;
    let dh = 0;
    if (Cp1 * Cp2 !== 0) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
    const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin(dh * Math.PI / 360);
    const Lb = (L1 + L2) / 2, Cpb = (Cp1 + Cp2) / 2;
    let hb = h1 + h2;
    if (Cp1 * Cp2 !== 0) { if (Math.abs(h1 - h2) > 180) hb += (hb < 360 ? 360 : -360); hb /= 2; } else hb = h1 + h2;
    const T = 1 - 0.17 * Math.cos((hb - 30) * Math.PI / 180) + 0.24 * Math.cos(2 * hb * Math.PI / 180)
      + 0.32 * Math.cos((3 * hb + 6) * Math.PI / 180) - 0.20 * Math.cos((4 * hb - 63) * Math.PI / 180);
    const Sl = 1 + (0.015 * Math.pow(Lb - 50, 2)) / Math.sqrt(20 + Math.pow(Lb - 50, 2));
    const Sc = 1 + 0.045 * Cpb, Sh = 1 + 0.015 * Cpb * T;
    const Rt = -2 * Math.sqrt(Math.pow(Cpb, 7) / (Math.pow(Cpb, 7) + Math.pow(25, 7)))
      * Math.sin(60 * Math.exp(-Math.pow((hb - 275) / 25, 2)) * Math.PI / 180);
    return Math.sqrt(Math.pow(dL / Sl, 2) + Math.pow(dC / Sc, 2) + Math.pow(dH / Sh, 2)
      + Rt * (dC / Sc) * (dH / Sh));
  }
  const wcag = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  /* HSV lava ruler — the SAME predicate output/extrude/lavafrac.mjs uses. */
  function isLava(r, g, b) {
    const Mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const s = Mx ? (Mx - mn) / Mx : 0, v = Mx / 255;
    let h = 0;
    if (Mx !== mn) { h = Mx === r ? ((g - b) / (Mx - mn)) * 60 : Mx === g ? (2 + (b - r) / (Mx - mn)) * 60 : (4 + (r - g) / (Mx - mn)) * 60; if (h < 0) h += 360; }
    return s >= 0.55 && v >= 0.45 && (h < 45 || h > 345);
  }
  const k = () => cv.width / V.W;              // device px per logical px
  return { G, V, M, mount, frame, px, lum, lab, de00, wcag, isLava, k,
           get cv() { return cv; }, get x() { return x; } };
}());`;

async function open(tag) {
  const url = tag ? `http://127.0.0.1:${PORT}/_m-${tag}.html` : `http://127.0.0.1:${PORT}/`;
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(url, { waitUntil: 'load' });
  await p.evaluate(KIT);
  await new Promise((r) => setTimeout(r, 700));
  return { p, errs };
}

/* ── THE MEASUREMENTS, all run inside one page ─────────────────────────────── */
const MEASURE = ({ DEV_W }) => {
  const K = window.__K, V = K.V, M = K.M;
  K.mount(DEV_W);
  const R = {};
  const SPOTS = [[12, 25], [12, 9], [12, 40]];

  /* 1 — HOW MUCH OF THE FRAME IS LAVA, at three board positions */
  R.lava = [];
  for (const [c, r] of SPOTS) {
    K.frame(c, r);
    const d = K.px().data;
    let n = 0, hot = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      n++;
      if (K.isLava(d[i], d[i + 1], d[i + 2])) hot++;
    }
    R.lava.push(+(100 * hot / n).toFixed(2));
  }

  /* 2 — THE CLIFF FACES. Their rects are re-derived from the projection and the
   *     real layout, then sampled on the real frame. Two numbers: the spread of
   *     luminance inside a face (material), and top-band minus bottom-band (AO). */
  /* THE STONE ALONE. Dots and cast are drawn AFTER the board and their own light
   * lands on it — an ember glowing onto the cliff beside it is CORRECT lighting,
   * but it is not the baked AO, and an instrument that cannot tell them apart is
   * measuring the halo and calling it the stone. Both are painted from the same
   * state with the dots and the crew taken out. */
  const bare = (s) => { s.grid.orbs = {}; s.grid.power = {}; s.hunters = []; };
  const s0 = K.frame(12, 25, bare);
  const img = K.px(), D = img.data, W = K.cv.width, H = K.cv.height, kk = K.k();
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(s0.grid, c, r);
  /* HOW MUCH OF A CLIFF IS ACTUALLY ON SCREEN. At 1.15 tiles a wall stands
   * 2.17 ROW DEPTHS tall, so the top face of any block within two rows in FRONT
   * is drawn OVER the lower part of this one's face. Measuring the whole rect
   * measures that block's pool and calls it this block's cliff — which is what
   * made the first run report the top of a cliff as darker than its bottom.
   * The visible band is computed from the same painter's order the renderer
   * uses, and the coverage fraction is reported rather than assumed. */
  let faceArea = 0, faceSeen = 0;
  const faceStats = () => {
    const vals = [], top = [], bot = [];
    for (let r = 0; r < M.H; r++) {
      const yB = V.povY(r + 1), yT = yB - V.WALL;
      if (yT < 2 || yB > V.H - 2) continue;
      for (let c = 0; c < M.W; c++) {
        if (!isW(c, r) || isW(c, r + 1)) continue;
        const xl = V.povX(c, r + 1), xr = V.povX(c + 1, r + 1);
        if (xl < 2 || xr > V.W - 2) continue;
        let yVis = yB;
        for (let k2 = 2; k2 <= 4 && r + k2 < M.H; k2++) {
          if (isW(c, r + k2)) yVis = Math.min(yVis, V.povY(r + k2) - V.WALL);
        }
        yVis = Math.max(yT, Math.min(yB, yVis));
        faceArea += (yB - yT) * (xr - xl);
        faceSeen += (yVis - yT) * (xr - xl);
        if (yVis - yT < 3) continue;                 // nothing left to measure
        const px0 = Math.ceil((xl + (xr - xl) * 0.22) * kk), px1 = Math.floor((xr - (xr - xl) * 0.22) * kk);
        const py0 = Math.ceil((yT + 0.06 * (yVis - yT)) * kk), py1 = Math.floor((yVis - 0.06 * (yVis - yT)) * kk);
        if (px1 <= px0 || py1 <= py0) continue;
        for (let y = py0; y < py1; y++) {
          for (let xp = px0; xp < px1; xp++) {
            const i = (y * W + xp) * 4;
            if (D[i + 3] < 8) continue;
            const L = K.lum(D[i], D[i + 1], D[i + 2]);
            vals.push(L);
            const f = (y / kk - yT) / (yVis - yT);
            if (f < 0.34) top.push(L); else if (f > 0.66) bot.push(L);
          }
        }
      }
    }
    const mean = (a) => a.reduce((p, q) => p + q, 0) / (a.length || 1);
    const m = mean(vals);
    const sd = Math.sqrt(mean(vals.map((v) => (v - m) * (v - m))));
    return { n: vals.length, mean: +m.toFixed(5), sd: +sd.toFixed(5),
             top: +mean(top).toFixed(5), bot: +mean(bot).toFixed(5),
             aoRatio: +(mean(top) / Math.max(1e-6, mean(bot))).toFixed(3),
             visibleFrac: +(faceSeen / Math.max(1e-6, faceArea)).toFixed(4) };
  };
  R.face = faceStats();

  /* 3 — DOES THE FLOOR'S BRIGHTNESS TRACK THE POOLS? Pearson r between each
   *     open cell's measured luminance and the renderer's OWN floorLit. */
  const spill = () => {
    const xs = [], ys = [];
    for (let r = 0; r < M.H; r++) {
      const y0 = V.povY(r), y1 = V.povY(r + 1);
      if (y0 < 3 || y1 > V.H - 3) continue;
      for (let c = 0; c < M.W; c++) {
        if (isW(c, r)) continue;
        const cell = V.cell(c, r);
        if (cell.x0 < 3 || cell.x1 > V.W - 3) continue;
        /* the cell's own quad, minus the disc the coin and its ring occupy */
        let sum = 0, n = 0;
        const px0 = Math.ceil(cell.x0 * kk), px1 = Math.floor(cell.x1 * kk);
        const py0 = Math.ceil(y0 * kk), py1 = Math.floor(y1 * kk);
        for (let y = py0; y < py1; y++) {
          for (let xp = px0; xp < px1; xp++) {
            const dx = xp / kk - cell.cx, dy = (y / kk - cell.cy) / 0.6;
            if (dx * dx + dy * dy < 25) continue;         // skip the coin + its ring
            const i = (y * W + xp) * 4;
            if (D[i + 3] < 8) continue;
            sum += K.lum(D[i], D[i + 1], D[i + 2]); n++;
          }
        }
        if (n < 12) continue;
        xs.push(V.LIGHT.lit(s0.grid, c, r));
        ys.push(sum / n);
      }
    }
    const mn = (a) => a.reduce((p, q) => p + q, 0) / a.length;
    const mx = mn(xs), my = mn(ys);
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < xs.length; i++) {
      sxy += (xs[i] - mx) * (ys[i] - my);
      sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2;
    }
    /* THE TWO ENDS ARE QUARTILES OF WHAT IS THERE, not fixed cut-offs. A fixed
     * "lit < 0.10" bucket came back EMPTY at this camera and reported a mean of
     * zero, which is an instrument reporting its own bin edges. */
    const order = xs.map((v, i) => i).sort((a, b) => xs[a] - xs[b]);
    const q = Math.max(1, Math.floor(order.length / 4));
    const lo = order.slice(0, q).map((i) => ys[i]), hi = order.slice(-q).map((i) => ys[i]);
    return { n: xs.length, r: +(sxy / Math.sqrt(sxx * syy || 1e-9)).toFixed(4),
             darkMean: +mn(lo).toFixed(5), litMean: +mn(hi).toFixed(5),
             darkLit: +mn(order.slice(0, q).map((i) => xs[i])).toFixed(4),
             litLit: +mn(order.slice(-q).map((i) => xs[i])).toFixed(4),
             nDark: lo.length, nLit: hi.length };
  };
  R.spill = spill();

  /* 4 — DOES THE PAINT CONVERGE WITH THE GEOMETRY? Read off the pattern
   *     transforms the BAKE actually issues, not off the source. */
  R.pat = (function () {
    const proto = CanvasPattern.prototype, orig = proto.setTransform;
    const seen = [];
    proto.setTransform = function (m) { seen.push(m.a); return orig.apply(this, arguments); };
    V.CAM.zoom(1.25); V.CAM.zoom(1.62);            // force a fresh bake
    K.frame(12, 25);
    proto.setTransform = orig;
    const u = [...new Set(seen.map((v) => +v.toFixed(6)))].sort((a, b) => a - b);
    /* THREE FAMILIES OF SCALE share this list — the base tile, its beat layer,
     * and the cliff face — and they are separated by large ratios while the
     * ROWS inside one family differ by only ~0.6%. So they are split on a GAP
     * rather than on a guessed midpoint: any step of more than 10% starts a new
     * family. The claim is about what happens INSIDE a family. */
    const fam = [[u[0]]];
    for (let i = 1; i < u.length; i++) {
      if (u[i] / u[i - 1] > 1.10) fam.push([u[i]]); else fam[fam.length - 1].push(u[i]);
    }
    fam.sort((a, b) => b.length - a.length);
    const big = fam[0];
    return { calls: seen.length, distinct: u.length, families: fam.length,
             rowsInFamily: big.length,
             ratio: +(big[big.length - 1] / big[0]).toFixed(6),
             min: +big[0].toFixed(6), max: +big[big.length - 1].toFixed(6),
             convergence: (V.povX(M.W, M.H) - V.povX(0, M.H)) /
                          (V.povX(M.W, 0) - V.povX(0, 0)) };
  }());

  /* 5 — THE BAKE HAPPENS ONCE over a real walk at the real speed */
  R.bakes = (function () {
    V.CAM.zoom(1.25); V.CAM.zoom(1.62);
    const s = K.G.newGame();
    K.G.render(s);
    const cold = V.TEX.bakes();
    const dirs = ['left', 'up', 'right', 'down'];
    for (let i = 0; i < 240; i++) { s.player.wantDir = dirs[(i / 30 | 0) % 4]; K.G.tick(s); K.G.render(s); }
    return { cold: 1, over240: V.TEX.bakes() - cold, size: V.TEX.size() };
  }());

  /* 6 — CAN YOU SEE WHERE A WALL STOPS? The luminance STEP across every
   *     wall/corridor boundary that is on screen, sampled either side. */
  R.edge = (function () {
    /* THE STONE ALONE, for the same reason the cliff check uses it: this is a
     * claim about the board's GEOMETRY, and dots, their glow and their x-ray
     * seats are drawn over it afterwards. */
    K.frame(12, 25, bare);
    const d2 = K.px().data, steps = [];
    for (let r = 1; r < M.H - 1; r++) {
      for (let c = 0; c < M.W; c++) {
        if (!isW(c, r) || isW(c, r + 1)) continue;      // a south-facing wall edge
        const cell = V.cell(c, r);
        const xm = (cell.x0 + cell.x1) / 2;
        const yWall = V.povY(r + 1) - V.WALL * 0.5;     // mid-cliff
        const yFloor = V.povY(r + 1) + (V.povY(r + 2) - V.povY(r + 1)) * 0.5;
        if (xm < 4 || xm > V.W - 4 || yWall < 4 || yFloor > V.H - 4) continue;
        const at = (lx, ly) => {
          const i = ((Math.round(ly * kk)) * W + Math.round(lx * kk)) * 4;
          return d2[i + 3] < 8 ? null : K.lum(d2[i], d2[i + 1], d2[i + 2]);
        };
        const a = at(xm, yWall), b = at(xm, yFloor);
        if (a === null || b === null) continue;
        steps.push(Math.abs(a - b));
      }
    }
    steps.sort((p, q) => p - q);
    return { n: steps.length, median: +steps[steps.length >> 1].toFixed(5),
             p10: +steps[Math.floor(steps.length * 0.1)].toFixed(5),
             worst: +steps[0].toFixed(5),
             belowJND: steps.filter((v) => v < 0.008).length };
  }());

  /* 7 — THE X-RAYED DOT. Two frames, identical but for the dots, so a dot's own
   *     pixels are found by DIFFERENCE rather than by assuming where they are —
   *     and its background is read from the frame where it is not there. */
  R.xray = (function () {
    const grid0 = K.G.newGame().grid;
    const top = new Float64Array(M.W * M.H);
    for (let c = 0; c < M.W; c++) {
      let t = Infinity;
      for (let r = M.H - 1; r >= 0; r--) {
        top[r * M.W + c] = t;
        if (isW(c, r)) t = V.povY(r) - V.WALL;
      }
    }
    const rows = [], worst = { localR: 1e9 }, all = [];
    for (const [pc, pr] of [[12, 25], [12, 9], [12, 40], [1, 3], [12, 33]]) {
      /* THE CREW COMES OFF BOTH FRAMES. The cast is drawn AFTER the coins, so a
       * dot standing under a hunter produces NO difference between the two
       * frames and reads as unpainted — the exact defect HANDOFF names at
       * `_qa-xray.mjs:201-205`. Removing them from both frames is what makes
       * "0 invisible" a statement about the DOTS. */
      K.frame(pc, pr, (s) => { s.hunters = []; });
      const withDots = K.px().data;
      K.frame(pc, pr, (s) => { s.hunters = []; s.grid.orbs = {}; s.grid.power = {}; });
      const noDots = K.px().data;
      for (let r = 0; r < M.H; r++) {
        const sc = V.povS(r + 0.5);
        const sq = (V.povY(r + 1) - V.povY(r)) / (V.TILE * sc);
        for (let c = 0; c < M.W; c++) {
          const key = M.key(c, r);
          if (!grid0.orbs[key] && !grid0.power[key]) continue;
          const cell = V.cell(c, r);
          if (cell.cx < 6 || cell.cx > V.W - 6 || cell.cy < 6 || cell.cy > V.H - 6) continue;
          /* the PLAYER cannot be removed (the camera is framed on him), so the
           * two tiles his sprite covers are excluded by name rather than
           * silently counted as invisible dots */
          if (Math.abs(c - pc) <= 1 && Math.abs(r - pr) <= 2) continue;
          const hidden = top[r * M.W + c] < cell.cy + K.G.COIN.R * sc * sq;
          const bx = Math.round(cell.cx * kk), by = Math.round(cell.cy * kk);
          const rad = Math.ceil(K.G.COIN.R * sc * kk) + 1;
          let dn = 0, dr = 0, dg = 0, db = 0, br = 0, bg = 0, bb = 0;
          for (let y = by - rad; y <= by + rad; y++) {
            for (let xp = bx - rad; xp <= bx + rad; xp++) {
              if (y < 0 || y >= H || xp < 0 || xp >= W) continue;
              const i = (y * W + xp) * 4;
              const dd = Math.abs(withDots[i] - noDots[i]) + Math.abs(withDots[i + 1] - noDots[i + 1])
                + Math.abs(withDots[i + 2] - noDots[i + 2]);
              if (dd < 26) continue;                      // not this dot's own ink
              dn++;
              dr += withDots[i]; dg += withDots[i + 1]; db += withDots[i + 2];
              br += noDots[i]; bg += noDots[i + 1]; bb += noDots[i + 2];
            }
          }
          /* A FIXED DISC, sampled identically in both builds, so the dim can be
           * compared per tile. The DIFFERENCE set above cannot do that job: at
           * a lower alpha fewer pixels clear the difference threshold, so the
           * two builds end up averaging DIFFERENT pixels and the comparison
           * measures its own threshold. That is what read -6.5% and BLIND. */
          let fn = 0, fr = 0, fg2 = 0, fb = 0;
          /* INSIDE the x-ray ring, deliberately: at the full coin radius the
           * ring's own ink bleeds into the disc and the per-tile differential
           * measures the ring instead of the dim. */
          const radIn = Math.max(1, Math.round(rad * 0.75));
          for (let y = by - radIn; y <= by + radIn; y++) {
            for (let xp = bx - radIn; xp <= bx + radIn; xp++) {
              if (y < 0 || y >= H || xp < 0 || xp >= W) continue;
              if ((y - by) * (y - by) + (xp - bx) * (xp - bx) > radIn * radIn) continue;
              const i = (y * W + xp) * 4;
              fn++; fr += withDots[i]; fg2 += withDots[i + 1]; fb += withDots[i + 2];
            }
          }
          const discL = fn ? K.lum(fr / fn, fg2 / fn, fb / fn) : 0;
          /* WHAT THE EYE ACTUALLY HAS TO DO: separate the dot from the ring of
           * board immediately around it, IN THE SAME FRAME. Contrast against the
           * stone that would have been there is a different question and cannot
           * see the dark seat at all — the seat is part of the surround. */
          let sn = 0, sr2 = 0, sg2 = 0, sb2 = 0;
          const rad2 = Math.round(rad * 2.2);
          for (let y = by - rad2; y <= by + rad2; y++) {
            for (let xp = bx - rad2; xp <= bx + rad2; xp++) {
              if (y < 0 || y >= H || xp < 0 || xp >= W) continue;
              const dd2 = (y - by) * (y - by) + (xp - bx) * (xp - bx);
              if (dd2 <= rad * rad || dd2 > rad2 * rad2) continue;
              const i = (y * W + xp) * 4;
              sn++; sr2 += withDots[i]; sg2 += withDots[i + 1]; sb2 += withDots[i + 2];
            }
          }
          const surL = sn ? K.lum(sr2 / sn, sg2 / sn, sb2 / sn) : 0;
          const localR = K.wcag(discL, surL);
          const localDe = K.de00(K.lab(fr / Math.max(1, fn), fg2 / Math.max(1, fn), fb / Math.max(1, fn)),
                                 K.lab(sr2 / Math.max(1, sn), sg2 / Math.max(1, sn), sb2 / Math.max(1, sn)));
          if (dn < 6) { all.push({ c, r, hidden, painted: dn, disc: discL }); continue; }
          const fL = K.lum(dr / dn, dg / dn, db / dn), bL = K.lum(br / dn, bg / dn, bb / dn);
          const ratio = K.wcag(fL, bL);
          const de = K.de00(K.lab(dr / dn, dg / dn, db / dn), K.lab(br / dn, bg / dn, bb / dn));
          const rec = { c, r, hidden, painted: dn, ratio: +ratio.toFixed(3), de: +de.toFixed(2),
                        fg: +fL.toFixed(4), bg: +bL.toFixed(4), disc: +discL.toFixed(5),
                        localR: +localR.toFixed(3), localDe: +localDe.toFixed(2), sur: +surL.toFixed(4) };
          all.push(rec);
          if (hidden) { rows.push(rec); if (localR < worst.localR || worst.localR === undefined) Object.assign(worst, rec); }
        }
      }
      break;                                              // one frame is enough for the sweep
    }
    const seenAll = all.filter((q) => q.painted >= 6);
    const hid = rows.map((q) => q.localR).sort((a, b) => a - b);
    const open = seenAll.filter((q) => !q.hidden).map((q) => q.localR).sort((a, b) => a - b);
    const hidDe = rows.map((q) => q.localDe).sort((a, b) => a - b);
    const fgByTile = {};
    for (const q of all) if (q.painted >= 6) fgByTile[q.c + ',' + q.r] = { fg: q.disc, hidden: q.hidden };
    return {
      fgByTile,
      invisibleTiles: all.filter((q) => q.painted < 6).map((q) => q.c + ',' + q.r),
      onScreen: all.length, painted: seenAll.length, invisible: all.filter((q) => q.painted < 6).length,
      hidden: rows.length, worst,
      hidMedian: hid.length ? +hid[hid.length >> 1].toFixed(3) : null,
      hidWorst: hid.length ? +hid[0].toFixed(3) : null,
      openMedian: open.length ? +open[open.length >> 1].toFixed(3) : null,
      deMedian: hidDe.length ? +hidDe[hidDe.length >> 1].toFixed(2) : null,
      deWorst: hidDe.length ? +hidDe[0].toFixed(2) : null,
    };
  }());

  return R;
};

/* ── run the shipped build, then only the mutants each check needs ─────────── */
const base = await open('');
const B = await base.p.evaluate(MEASURE, { DEV_W });
const errs = { base: base.errs };
await base.p.close();

const ctl = {};
for (const tag of ['ALLHOT', 'NOLIT', 'NOSPILL', 'OLDPAT', 'REBAKE', 'NOEXTRUDE', 'NOXRAY']) {
  const pg = await open(tag);
  ctl[tag] = await pg.p.evaluate(MEASURE, { DEV_W });
  errs[tag] = pg.errs;
  await pg.p.close();
}
await browser.close();
server.close();

/* ── the verdicts ──────────────────────────────────────────────────────────── */
let pass = 0, fail = 0, blind = 0;
const lines = [];
function check(name, ok, detail, ctlName, ctlRed, ctlDetail) {
  lines.push(`  ${ok ? 'PASS  ' : 'FAIL  '} ${name}`);
  lines.push(`           ${detail}`);
  ok ? pass++ : fail++;
  if (ctlName) {
    lines.push(`  ${ctlRed ? 'RED   ' : 'BLIND '} [control ${ctlName}] ${ctlDetail}`);
    if (!ctlRed) blind++;
  }
}
const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;

const lavaMean = mean(B.lava), lavaHot = mean(ctl.ALLHOT.lava);
check('THE LAVA IS AN ACCENT — 25-30% of frame, the band Tim set off his own reference',
  lavaMean >= 22 && lavaMean <= 32,
  `${B.lava.join('% · ')}% at the three board positions, mean ${lavaMean.toFixed(2)}% · `
  + `map new.jpg cropped to its board reads 22.70% on the same ruler · the board this replaces read 55.77-60.44%`,
  'ALLHOT', lavaHot > lavaMean * 1.4,
  `every cell forced fully molten reads ${lavaHot.toFixed(2)}% — ${(lavaHot / lavaMean).toFixed(2)}x the shipped board, `
  + `and 42% of the frame is corridor that can never be lava, so this is the ceiling the ruler can see`);

check('THE CLIFF IS ROCK — the side faces carry material and AO, not one flat colour',
  B.face.sd > 0.012 && B.face.aoRatio > 1.35 && B.face.sd > ctl.NOLIT.face.sd * 1.5,
  `${B.face.n} VISIBLE face pixels — only ${(B.face.visibleFrac * 100).toFixed(1)}% of all cliff area reaches the screen, `
  + `the rest is covered by the block in front (a 1.15-tile wall is 2.17 row depths tall) · `
  + `measured on the STONE ALONE (no dots, no crew) · luminance spread sd ${B.face.sd} `
  + `against ${ctl.NOLIT.face.sd} for the flat-paint build = ${(B.face.sd / ctl.NOLIT.face.sd).toFixed(2)}x the material · `
  + `top band ${B.face.top} vs bottom band ${B.face.bot} = ${B.face.aoRatio}x, so the cliff darkens into the floor it stands on`,
  'NOLIT', ctl.NOLIT.face.sd < B.face.sd * 0.67 || ctl.NOLIT.face.aoRatio < B.face.aoRatio * 0.75,
  `the same faces painted the old way: sd ${ctl.NOLIT.face.sd}, AO ${ctl.NOLIT.face.aoRatio}x`);

check('THE LIGHT COMES FROM THE LAVA — a corridor is as bright as the pools beside it',
  B.spill.r > ctl.NOSPILL.spill.r + 0.12 && B.spill.litMean > B.spill.darkMean * 1.25,
  `Pearson r ${B.spill.r} over ${B.spill.n} open cells, against the renderer's OWN floorLit `
  + `(no-spill build: ${ctl.NOSPILL.spill.r}) · darkest quartile (mean lit ${B.spill.darkLit}) reads L `
  + `${B.spill.darkMean}, brightest quartile (mean lit ${B.spill.litLit}) reads L ${B.spill.litMean} `
  + `= ${(B.spill.litMean / B.spill.darkMean).toFixed(2)}x · the causeway's own tile noise is what holds r down, `
  + `which is why the bound is against the control rather than against 1.0`,
  'NOSPILL', ctl.NOSPILL.spill.r < B.spill.r - 0.12
    && (ctl.NOSPILL.spill.litMean / ctl.NOSPILL.spill.darkMean) < (B.spill.litMean / B.spill.darkMean) * 0.9,
  `with the spill pass off, r falls to ${ctl.NOSPILL.spill.r} and the two ends flatten to `
  + `${ctl.NOSPILL.spill.darkMean} vs ${ctl.NOSPILL.spill.litMean} = ${(ctl.NOSPILL.spill.litMean / ctl.NOSPILL.spill.darkMean).toFixed(2)}x`);

check('THE PAINT CONVERGES WITH THE GEOMETRY — the tile step follows the ROW, not the far row',
  Math.abs(B.pat.ratio - B.pat.convergence) < 0.01 && B.pat.rowsInFamily >= 45,
  `${B.pat.calls} pattern transforms in one bake, ${B.pat.distinct} distinct x-scales in ${B.pat.families} families · `
  + `the largest family holds ${B.pat.rowsInFamily} of 50 rows and its near/far step ratio is ${B.pat.ratio}, `
  + `against the board's own convergence ${B.pat.convergence.toFixed(6)} `
  + `(delta ${Math.abs(B.pat.ratio - B.pat.convergence).toExponential(2)})`,
  'OLDPAT', Math.abs(ctl.OLDPAT.pat.ratio - 1) < 1e-6 && ctl.OLDPAT.pat.rowsInFamily === 1,
  `the old whole-board step gives ${ctl.OLDPAT.pat.rowsInFamily} scale for all 50 rows, ratio ${ctl.OLDPAT.pat.ratio} — `
  + `i.e. ${((B.pat.convergence - 1) * 100).toFixed(1)}% too dense at the near row`);

check('THE BAKE STILL HAPPENS ONCE — all this detail is free only if it is paid once',
  B.bakes.over240 === 0,
  `1 bake cold, ${B.bakes.over240} over 240 frames of a real walk at the real speed · `
  + `bake ${B.bakes.size.w}x${B.bakes.size.h} = ${(B.bakes.size.w * B.bakes.size.h / 1e6).toFixed(3)} Mpx (AREA) `
  + `/ ${(B.bakes.size.w * B.bakes.size.h * 4 / 1048576).toFixed(2)} MiB (MEMORY)`,
  'REBAKE', ctl.REBAKE.bakes.over240 > 100,
  `a bake keyed on nothing runs ${ctl.REBAKE.bakes.over240} times over the same 240 frames`);

/* THE BOUND IS RELATIVE, AND DELIBERATELY SO. "You can see where a wall stops"
 * has no absolute luminance number attached to it that is not invented; what the
 * extrusion CLAIMS is that it buys separation the flat board did not have, and
 * that is a comparison against the flat board. The absolutes are printed so a
 * later session can hold this to them. */
/* THE BOUND IS ON THE 10th PERCENTILE, not the median, and that is the whole
 * point: the median boundary was never the one you could not see. What the
 * extrusion has to buy is the WEAK boundaries — the ones where a cooled pool
 * meets a dark causeway and the colours alone say nothing. */
check('THE BOUNDARY IS VISIBLE — the extrusion buys separation the flat board did not have',
  B.edge.p10 > ctl.NOEXTRUDE.edge.p10 * 2 && B.edge.median > ctl.NOEXTRUDE.edge.median,
  `${B.edge.n} south-facing wall/corridor boundaries on screen · luminance step median ${B.edge.median} `
  + `against ${ctl.NOEXTRUDE.edge.median} flat = ${(B.edge.median / ctl.NOEXTRUDE.edge.median).toFixed(2)}x · `
  + `10th percentile ${B.edge.p10} against ${ctl.NOEXTRUDE.edge.p10} = ${(B.edge.p10 / ctl.NOEXTRUDE.edge.p10).toFixed(2)}x · `
  + `worst ${B.edge.worst} · ${B.edge.belowJND} of ${B.edge.n} below a 0.008 JND (flat: ${ctl.NOEXTRUDE.edge.belowJND})`,
  'NOEXTRUDE', ctl.NOEXTRUDE.edge.p10 < B.edge.p10 * 0.7,
  `with the extrusion taken back to 0.10 tiles the same boundaries step ${ctl.NOEXTRUDE.edge.median} median / ${ctl.NOEXTRUDE.edge.p10} p10`);

/* THE CONTROL IS DIFFERENTIAL, PER TILE. Comparing the two POPULATIONS (behind
 * stone vs in open air) cannot see the dim, because the two stand on different
 * surfaces and the contrast moves for that reason alone. Comparing THE SAME TILE
 * across the shipped build and the no-dim build can: with the dim on, a hidden
 * dot is painted darker and an open one is painted identically. */
const xw = B.xray.worst;
let dimHid = 0, dimOpen = 0, nHid = 0, nOpen = 0;
for (const [tk, v] of Object.entries(B.xray.fgByTile)) {
  const o = ctl.NOXRAY.xray.fgByTile[tk];
  if (!o) continue;
  /* MAGNITUDE, not sign. An x-rayed dot is 0.62 of coin over 0.38 of whatever
   * it is standing on, and on a HOT pool that stone is brighter than the coin —
   * so the dim moves some dots down and some up. The claim is that it moves the
   * hidden ones AT ALL and the open ones NOT AT ALL, and that is an absolute. */
  const d = o.fg > 0 ? Math.abs(o.fg - v.fg) / o.fg : 0;
  if (v.hidden) { dimHid += d; nHid++; } else { dimOpen += d; nOpen++; }
}
dimHid = nHid ? dimHid / nHid : 0; dimOpen = nOpen ? dimOpen / nOpen : 0;
/* THREE THINGS, AND "DIMMER THAN AN OPEN DOT" IS NOT ONE OF THEM ANY MORE.
 * Against its own LOCAL surround an open dot reads LOWER than an x-rayed one,
 * because an open dot stands inside its own halo and an x-rayed one does not —
 * so that comparison measures the halo, not the x-ray. What has to be true is:
 * no dot is invisible, every x-rayed dot separates from what is around it by
 * more than a few JND, and the DIM is demonstrably on (the control). */
check('THE X-RAYED DOT STILL READS AS BEHIND — and NO dot is invisible',
  B.xray.invisible === 0 && B.xray.deWorst >= 3 && B.xray.hidWorst > 1.0,
  `${B.xray.onScreen} dots on screen, ${B.xray.invisible} INVISIBLE`
  + (B.xray.invisible ? ` (${B.xray.invisibleTiles.join(' ')})` : '')
  + ` · ${B.xray.hidden} x-rayed through stone · against its OWN LOCAL SURROUND an x-rayed dot reads `
  + `median ${B.xray.hidMedian}:1, WORST ${B.xray.hidWorst}:1 at tile ${xw.c},${xw.r} `
  + `(dE00 ${xw.localDe}; dot L ${xw.disc} against surround L ${xw.sur}) · dE00 median ${B.xray.deMedian}, worst ${B.xray.deWorst} · `
  + `dots in open air median ${B.xray.openMedian}:1 · the dim itself: hidden dots are painted `
  + `${(dimHid * 100).toFixed(1)}% (magnitude) against COIN_XRAY_A off, open dots ${(dimOpen * 100).toFixed(1)}%`,
  'NOXRAY', dimHid > 0.08 && dimOpen < 0.01,
  `per TILE across the two builds, as a MAGNITUDE: the dim moves the hidden dots ${(dimHid * 100).toFixed(1)}% `
  + `and leaves the open ones at ${(dimOpen * 100).toFixed(1)}% — if it were off, both would be 0`);

writeFileSync(join(OUT, 'extrude.json'), JSON.stringify({ base: B, ctl, errs }, null, 1));
console.log('\n  _qa-extrude — THE EXTRUDED, LIT BOARD');
console.log(`  ${DEV_W}x${Math.round(DEV_W * 355.2 / 202)} device px (iPhone 14 Pro: ${CSS_W} CSS at DPR ${DPR}) · CAM_Z 1.62\n`);
console.log(lines.join('\n'));
console.log(`\n  ${pass} PASS / ${fail} FAIL / ${blind} BLIND`);
for (const [k, v] of Object.entries(errs)) if (v.length) console.log(`  page errors ${k || 'SHIPPED'}:`, v);
console.log('');
process.exit(fail || blind ? 1 : 0);
