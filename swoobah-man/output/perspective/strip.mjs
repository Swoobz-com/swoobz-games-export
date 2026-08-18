/* STRIP — TIM'S HYPOTHESIS, BUILT AND MEASURED.
 *
 *   "Does it hold if texBakeBoard() keeps baking in flat board-space as it does
 *    now, and render() applies the povS row-scale at blit time as ~50 horizontal
 *    strip drawImage calls instead of one blit?"
 *
 * NOTHING IN js/ IS MODIFIED. Every variant is `js/game.js` with a small number
 * of literal string replacements applied IN MEMORY and served over HTTP. Each
 * replacement is asserted to hit exactly one site, so a silent no-op patch
 * cannot masquerade as a measurement.
 *
 * THE FIVE PATCHES
 *   KX      POV_KX 1.000 -> 1.3125                    (restore convergence)
 *   WALL    POV_WALL_TILES 0.10 -> <w>                (restore thickness)
 *   FLATB   povS0 returns 1 WHILE THE BAKE IS PAINTING (texPaint) — this is
 *           literally "texBakeBoard keeps baking in flat board-space"
 *   STRIP   drawBoardTex's ONE window drawImage -> a loop of horizontal strips,
 *           each scaled in x by povS at its own depth
 *   NOPAT   texPattern returns null — the tiles OFF, so a geometry measurement
 *           is not reading a texture defect
 *   +bakeCv exported, so the bake can be looked at rather than inferred
 *
 * WHAT IS MEASURED: cost, geometric error vs true perspective, seams, the wall
 * case, and whether the bake is camera-independent.
 *
 *   node output/perspective/strip.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5413);
mkdirSync(HERE, { recursive: true });

const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);
const SPOT = { col: 12, row: 25 };

/* THE WORKING TREE IS CRLF (core.autocrlf=true), so every multi-line anchor
 * below is normalised to LF first. Serving LF changes nothing the parser sees. */
const GAME = (await readFile(join(ROOT, 'js', 'game.js'), 'utf8')).replace(/\r\n/g, '\n');
function patch(src, from, to, name) {
  const n = src.split(from).length - 1;
  if (n !== 1) throw new Error(`${name}: expected 1 site, found ${n}`);
  return src.replace(from, to);
}

const P_S0_FROM = '  function povS0(u) { return 1 / (1 + (POV_KX - 1) * (1 - u / ROWS)); }';
const P_S0_TO =
`  function povS0(u) {
    /* PATCH FLATB: while the BAKE is painting, the board is flat board-space —
     * exactly "texBakeBoard keeps baking in flat board-space as it does now".
     * The live path is untouched, so povS/povX/povY still converge. */
    if (texPaint) return 1;
    return 1 / (1 + (POV_KX - 1) * (1 - u / ROWS));
  }`;

const P_BLIT_FROM = '    ctx.drawImage(b.cv, sx, sy, sw, sh, 0, 0, sw, sh);';
const P_BLIT_TO =
`    var SUB = root.__STRIP_SUB | 0;
    if (SUB > 0) {
      /* PATCH STRIP. One horizontal strip per (row / SUB), each taken from the
       * FLAT bake and scaled in x about the board's own centreline by povS at
       * that strip's mid depth. Vertical is 1:1 — povY is affine in the row
       * index at POV_KY 1, so a strip is a pure horizontal scale. */
      var BL = +root.__STRIP_BLEED || 0;
      var cxk = POV_CX * b.k, r, j, drawn = 0;
      for (r = -4; r <= ROWS; r++) {
        for (j = 0; j < SUB; j++) {
          var u0 = r + j / SUB, u1 = r + (j + 1) / SUB;
          var by0 = povY0(u0) * b.k - BL, by1 = povY0(u1) * b.k + BL;
          if (by0 < 0) by0 = 0;
          if (by1 > b.h) by1 = b.h;
          if (by1 <= by0) continue;
          var dy0 = by0 - sy, dy1 = by1 - sy;
          if (dy1 <= 0 || dy0 >= sh) continue;
          var uc = (u0 + u1) / 2;
          if (uc < 0) uc = 0; else if (uc > ROWS) uc = ROWS;
          var st = 1 / (1 + (POV_KX - 1) * (1 - uc / ROWS));
          ctx.drawImage(b.cv, 0, by0, b.w, by1 - by0,
                        cxk * (1 - st) - sx, dy0, b.w * st, dy1 - dy0);
          drawn++;
        }
      }
      root.__STRIP_DRAWN = drawn;
    } else {
      ctx.drawImage(b.cv, sx, sy, sw, sh, 0, 0, sw, sh);
    }`;

const P_PAT_FROM = '  function texPattern(x, img, dy) {\n    var p = x.createPattern(img, \'repeat\');';
const P_PAT_TO = '  function texPattern(x, img, dy) {\n    if (root.__NO_PATTERN) return null;\n    var p = x.createPattern(img, \'repeat\');';

const P_EXP_FROM = '        size: function () { return texBake ? { w: texBake.w, h: texBake.h, k: texBake.k } : null; },';
const P_EXP_TO = P_EXP_FROM +
  '\n        bakeCv: function () { return texBake ? texBake.cv : null; },';

/* Every served build carries the instrument patches (bakeCv, the two run-time
 * switches); WHICH path runs is chosen at run time by the globals, so a cost
 * comparison can never be comparing two different builds. */
function build(kx, wall) {
  let s = GAME;
  s = patch(s, 'var POV_KX     = 1.000;', `var POV_KX     = ${kx};`, 'POV_KX');
  s = patch(s, 'var POV_WALL_TILES = 0.10;', `var POV_WALL_TILES = ${wall};`, 'POV_WALL_TILES');
  s = patch(s, P_EXP_FROM, P_EXP_TO, 'bakeCv');
  s = patch(s, P_PAT_FROM, P_PAT_TO, 'texPattern');
  s = patch(s, P_BLIT_FROM, P_BLIT_TO, 'stripBlit');
  return s;
}
/* The FLATB patch is what makes the bake camera-space-flat, and it is the one
 * difference between the TRUTH build and the STRIP build. */
const BUILDS = {
  'truth-115': build('1.3125', '1.15'),
  'strip-115': patch(build('1.3125', '1.15'), P_S0_FROM, P_S0_TO, 'flatBake'),
  'truth-010': build('1.3125', '0.10'),
  'strip-010': patch(build('1.3125', '0.10'), P_S0_FROM, P_S0_TO, 'flatBake'),
};

const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    const m = /^\/_b-([a-z0-9-]+)\.(html|js)$/.exec(rel);
    if (m && BUILDS[m[1]]) {
      if (m[2] === 'js') {
        res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
        res.end(BUILDS[m[1]]); return;
      }
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(INDEX.replace('<script src="js/game.js"></script>',
                            `<script src="/_b-${m[1]}.js"></script>`));
      return;
    }
    if (rel === '/') rel = '/index.html';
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

  function mk(devW) {
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    return { cv, x };
  }
  function frame(o) {
    const { cv, x } = o.surf || mk(o.devW);
    G.__setContextsForTest(x, cv);
    V.TEX.on(o.tex !== false);
    window.__NO_PATTERN = !!o.noPat;
    window.__STRIP_SUB = o.sub | 0;
    window.__STRIP_BLEED = +o.bleed || 0;
    V.CAM.zoom(o.z);
    const s = G.newGame();
    s.player.x = o.col * V.TILE + V.TILE / 2;
    s.player.y = o.row * V.TILE + V.TILE / 2;
    if (o.boardOnly) {
      for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    }
    G.render(s);                       // frame 1 CUTS the camera onto the player
    if (o.boardOnly) { s.player.x = -9999; s.player.y = -9999;
      for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; } }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    return { cv, x, w: cv.width, h: cv.height,
             data: x.getImageData(0, 0, cv.width, cv.height).data,
             drawn: window.__STRIP_DRAWN | 0, cam: V.CAM.at() };
  }

  /* THE FRAME COST, measured exactly the way _qa-lavatex.mjs measures it: same
   * state, same canvas, same camera, one variable, and the board MOVES between
   * frames so a still camera cannot flatter the bake. */
  function cost(o, n) {
    const surf = mk(o.devW);
    const { cv, x } = surf;
    G.__setContextsForTest(x, cv);
    V.TEX.on(o.tex !== false);
    window.__NO_PATTERN = !!o.noPat;
    window.__STRIP_SUB = o.sub | 0;
    window.__STRIP_BLEED = +o.bleed || 0;
    V.CAM.zoom(o.z);
    const s = G.newGame();
    s.player.x = o.col * V.TILE + V.TILE / 2;
    s.player.y = o.row * V.TILE + V.TILE / 2;
    for (let i = 0; i < 40; i++) G.render(s);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { s.player.x += (i % 2) ? 1.25 : -1.25; G.render(s); }
    return (performance.now() - t0) / n;
  }

  /* THE GEOMETRIC ERROR, in DEVICE px, of the strip approximation against true
   * perspective — computed off the projection itself rather than off a picture,
   * so it is not confounded by antialiasing or by the texture.
   *
   * FLOOR: a point at depth u is carried by the strip whose band contains u, so
   * it is scaled by povS at that strip's MID depth instead of at u.
   * WALL TOP: a top face is drawn LIFTED by the extrusion, so it lands in the
   * strip belonging to a depth WALL/rowDepth SHALLOWER than its own, and is
   * scaled for that depth instead. That is the case one scale per row cannot
   * serve, and it is measured, not argued. */
  function geomErr(sub, dev) {
    const KX = 1.3125, ROWS = M.H, COLS = M.W, TILE = V.TILE;
    const k = dev.k, cam = dev.cam, sx = dev.sx, sw = dev.sw;
    const CX = dev.POV_CX;
    const s0 = (u) => 1 / (1 + (KX - 1) * (1 - Math.max(0, Math.min(ROWS, u)) / ROWS));
    const stripMid = (u) => {
      const q = Math.floor(u * sub) / sub;
      return (q + q + 1 / sub) / 2;
    };
    const lift = dev.wallRowsUnzoomed;           // extrusion, in ROWS of depth
    const acc = { floor: { max: 0, sum: 0, n: 0 }, wall: { max: 0, sum: 0, n: 0 } };
    for (let u = 0; u <= ROWS; u += 0.05) {
      for (let c = 0; c <= COLS; c++) {
        const half = (c - COLS / 2) * TILE;
        const xTrue = (CX + half * s0(u)) * k - sx;
        if (xTrue < -2 || xTrue > sw + 2) continue;
        const xF = (CX + half * s0(stripMid(u))) * k - sx;
        const eF = Math.abs(xTrue - xF);
        acc.floor.max = Math.max(acc.floor.max, eF); acc.floor.sum += eF; acc.floor.n++;
        const xW = (CX + half * s0(stripMid(u - lift))) * k - sx;
        const eW = Math.abs(xTrue - xW);
        acc.wall.max = Math.max(acc.wall.max, eW); acc.wall.sum += eW; acc.wall.n++;
      }
    }
    return {
      floorMax: +acc.floor.max.toFixed(3), floorMean: +(acc.floor.sum / acc.floor.n).toFixed(3),
      wallMax: +acc.wall.max.toFixed(3), wallMean: +(acc.wall.sum / acc.wall.n).toFixed(3),
    };
  }

  /* THE SEAM. Two neighbouring strips carry different scales, so at their shared
   * edge the image JUMPS. This is that jump, in device px, at the widest visible
   * point — the discontinuity a long vertical wall edge shows at every strip
   * boundary. */
  function seam(sub, dev) {
    const KX = 1.3125, ROWS = M.H, COLS = M.W, TILE = V.TILE;
    const s0 = (u) => 1 / (1 + (KX - 1) * (1 - Math.max(0, Math.min(ROWS, u)) / ROWS));
    let worst = 0, at = 0;
    for (let i = 1; i < ROWS * sub; i++) {
      const uB = i / sub;
      const dA = s0(uB - 0.5 / sub), dB = s0(uB + 0.5 / sub);
      for (let c = 0; c <= COLS; c++) {
        const half = (c - COLS / 2) * TILE;
        const xA = (dev.POV_CX + half * dA) * dev.k - dev.sx;
        const xB = (dev.POV_CX + half * dB) * dev.k - dev.sx;
        if (xA < -2 || xA > dev.sw + 2) continue;
        const j = Math.abs(xA - xB);
        if (j > worst) { worst = j; at = uB; }
      }
    }
    return { px: +worst.toFixed(3), atRow: +at.toFixed(1) };
  }

  function diff(a, b) {
    const da = a.data, db = b.data;
    let n = 0, tot = 0, sum = 0, mx = 0;
    for (let i = 0; i < da.length; i += 4) {
      if (da[i + 3] < 8 && db[i + 3] < 8) continue;
      tot++;
      const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
      sum += d; if (d > mx) mx = d;
      if (d > 8) n++;
    }
    return { pctOver8: +(100 * n / tot).toFixed(2), mean: +(sum / tot).toFixed(2), max: mx, tot };
  }

  /* GAPS: strips that do not meet leave the canvas showing through. The frame is
   * composed over a KEY colour that cannot occur in the art, and any key pixel
   * inside the board's own footprint is a hole. */
  function keyHoles(f) {
    const d = f.data;
    let holes = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 8 && d[i] < 40 && d[i + 1] > 150 && d[i + 2] < 90) holes++;
    }
    return holes;
  }

  return { G, V, M, mk, frame, cost, geomErr, seam, diff, keyHoles };
}());
`;

async function open(name) {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  await p.goto(`http://127.0.0.1:${PORT}/_b-${name}.html`, { waitUntil: 'load' });
  if (errs.length) { console.error(`BUILD ${name} threw on load:`, errs); process.exit(1); }
  await p.evaluate(KIT);
  await new Promise((r) => setTimeout(r, 500));
  return { p, errs, name };
}

const R = {};
for (const w of ['115', '010']) {
  const T = await open(`truth-${w}`);
  const S = await open(`strip-${w}`);

  /* ── the reference frame + the device numbers the analytic error needs ──── */
  const ref = await T.p.evaluate(({ DEV_W, SPOT }) => {
    const K = window.__KIT, V = K.V;
    const Z = V.CAM.zoom();
    const f = K.frame({ devW: DEV_W, z: Z, col: SPOT.col, row: SPOT.row, boardOnly: true, noPat: true, sub: 0 });
    const b = V.TEX.size();
    const cam = V.CAM.at(), H = V.CAM.HALF;
    return {
      png: f.cv.toDataURL('image/png'),
      dev: { k: b.k, sx: Math.round((cam.x - H.x) * b.k), sy: Math.round((cam.y - H.y) * b.k),
             sw: f.w, sh: f.h, POV_CX: V.povX(V.COLS !== undefined ? 0 : 0, 0) * 0 + (V.W / 2),
             wallRowsUnzoomed: V.WALL / (V.povY(1) - V.povY(0)) },
      bake: b, cam,
      rowDepthDev: (V.povY(1) - V.povY(0)) * (f.w / V.W),
    };
  }, { DEV_W, SPOT });

  /* POV_CX is MAZE_X + BOARD_W/2 = PAD + BOARD_W/2, and VIEW_W = BOARD_W + 2*PAD,
   * so VIEW_W/2 === POV_CX exactly. Asserted rather than assumed. */
  const chk = await T.p.evaluate(() => {
    const V = window.__KIT.V, M = window.__KIT.M;
    return { povCX_from_povX: (V.povX(0, M.H) + V.povX(M.W, M.H)) / 2, viewHalf: V.W / 2,
             zoom: V.CAM.zoom() };
  });

  const out = { chk, dev: ref.dev, bake: ref.bake, rowDepthDev: ref.rowDepthDev, subs: {}, errs: [] };

  /* ── correctness + seams + pictures, at three strip densities ──────────── */
  for (const sub of [1, 4, 16]) {
    const s = await S.p.evaluate(({ DEV_W, SPOT, sub, dev, refPng }) => {
      const K = window.__KIT, V = K.V;
      const Z = V.CAM.zoom();
      const f = K.frame({ devW: DEV_W, z: Z, col: SPOT.col, row: SPOT.row, boardOnly: true, noPat: true, sub });
      return { png: f.cv.toDataURL('image/png'), drawn: f.drawn,
               geom: K.geomErr(sub, dev), seam: K.seam(sub, dev) };
    }, { DEV_W, SPOT, sub, dev: ref.dev, refPng: ref.png });

    /* the image diff is done on the TRUTH page so both frames are decoded by the
     * same decoder in the same process */
    const d = await T.p.evaluate(async ({ a, b }) => {
      const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
      const [ia, ib] = [await load(a), await load(b)];
      const g = (img) => { const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
        return { data: x.getImageData(0, 0, cv.width, cv.height).data }; };
      return window.__KIT.diff(g(ia), g(ib));
    }, { a: ref.png, b: s.png });

    out.subs[sub] = { drawn: s.drawn, geom: s.geom, seam: s.seam, diff: d };
    if (sub === 1 && w === '115') {
      writeFileSync(join(HERE, 'STRIP-truth-115-DEVICE.png'), Buffer.from(ref.png.split(',')[1], 'base64'));
      writeFileSync(join(HERE, 'STRIP-sub1-115-DEVICE.png'), Buffer.from(s.png.split(',')[1], 'base64'));
    }
  }

  /* ── the seam GAP test: a bleed of 0 vs 1 device px, over a key colour ──── */
  out.gaps = await S.p.evaluate(({ DEV_W, SPOT }) => {
    const K = window.__KIT, V = K.V, Z = V.CAM.zoom();
    const res = {};
    for (const bleed of [0, 0.5, 1]) {
      const surf = K.mk(DEV_W);
      surf.x.fillStyle = '#12b04a';                       // the KEY: not in the art
      surf.x.fillRect(0, 0, surf.cv.width, surf.cv.height);
      /* render() clears the canvas first, so the key has to go UNDER the frame:
       * composite the rendered frame over a key plate instead. */
      const f = K.frame({ devW: DEV_W, z: Z, col: SPOT.col, row: SPOT.row, boardOnly: true, noPat: true, sub: 1, bleed });
      const cv = document.createElement('canvas');
      cv.width = f.w; cv.height = f.h;
      const x = cv.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#12b04a'; x.fillRect(0, 0, cv.width, cv.height);
      x.drawImage(f.cv, 0, 0);
      res[bleed] = window.__KIT.keyHoles({ data: x.getImageData(0, 0, cv.width, cv.height).data });
    }
    return res;
  }, { DEV_W, SPOT });

  /* ── COST. Same page, same canvas, one variable. ───────────────────────── */
  out.cost = {};
  out.cost.trueTrapezoid = await T.p.evaluate(({ DEV_W, SPOT }) =>
    window.__KIT.cost({ devW: DEV_W, z: window.__KIT.V.CAM.zoom(), col: SPOT.col, row: SPOT.row, tex: false }, 240),
    { DEV_W, SPOT });
  out.cost.oneBlit = await T.p.evaluate(({ DEV_W, SPOT }) =>
    window.__KIT.cost({ devW: DEV_W, z: window.__KIT.V.CAM.zoom(), col: SPOT.col, row: SPOT.row, tex: true, sub: 0 }, 240),
    { DEV_W, SPOT });
  for (const sub of [1, 4, 16]) {
    out.cost['strip' + sub] = await S.p.evaluate(({ DEV_W, SPOT, sub }) =>
      window.__KIT.cost({ devW: DEV_W, z: window.__KIT.V.CAM.zoom(), col: SPOT.col, row: SPOT.row, tex: true, sub }, 240),
      { DEV_W, SPOT, sub });
  }

  /* ── IS THE BAKE CAMERA-INDEPENDENT? The decisive test, and it is about the
   *    TRUTH build (today's projected bake), not the strip one: window the same
   *    bake from FOUR camera positions and compare each against the LIVE
   *    trapezoid path at the same position. If the projected bake is only valid
   *    from one camera, this diverges as the camera moves. */
  out.window = await T.p.evaluate(({ DEV_W }) => {
    const K = window.__KIT, V = K.V, Z = V.CAM.zoom();
    const rows = [];
    for (const [col, row] of [[12, 25], [12, 9], [12, 40], [3, 30]]) {
      const a = K.frame({ devW: DEV_W, z: Z, col, row, boardOnly: true, noPat: true, tex: true, sub: 0 });
      const b = K.frame({ devW: DEV_W, z: Z, col, row, boardOnly: true, noPat: true, tex: false });
      rows.push({ at: `${col},${row}`, d: K.diff(a, b) });
    }
    return rows;
  }, { DEV_W });

  out.errs = [...T.errs, ...S.errs];
  R[w] = out;
  await T.p.close(); await S.p.close();
}

/* ── the eye test: the strip board WITH the real tiles, at 377 CSS px ─────── */
{
  const S = await open('strip-115');
  const T = await open('truth-115');
  for (const [pg, tag, sub] of [[T, 'BLIT', 0], [S, 'STRIP', 1], [S, 'STRIP4', 4]]) {
    const png = await pg.p.evaluate(({ DEV_W, CSS_W, SPOT, sub }) => {
      const K = window.__KIT, V = K.V;
      const f = K.frame({ devW: DEV_W, z: V.CAM.zoom(), col: SPOT.col, row: SPOT.row, sub });
      const small = document.createElement('canvas');
      small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
      const sx = small.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(f.cv, 0, 0, small.width, small.height);
      return { at: small.toDataURL('image/png'), dev: f.cv.toDataURL('image/png') };
    }, { DEV_W, CSS_W, SPOT, sub });
    writeFileSync(join(HERE, `TEX-${tag}-ATSIZE377.png`), Buffer.from(png.at.split(',')[1], 'base64'));
    writeFileSync(join(HERE, `TEX-${tag}-DEVICE.png`), Buffer.from(png.dev.split(',')[1], 'base64'));
  }
  await S.p.close(); await T.p.close();
}

await browser.close();
server.close();
writeFileSync(join(HERE, 'strip.json'), JSON.stringify(R, null, 1));

/* ── report ───────────────────────────────────────────────────────────────── */
const f = (v, n = 3) => Number(v).toFixed(n);
for (const w of ['115', '010']) {
  const o = R[w];
  console.log(`\n\n  ══ POV_WALL_TILES ${w === '115' ? '1.15' : '0.10'} · POV_KX 1.3125 · CAM_Z ${o.chk.zoom} ══`);
  console.log(`  bake ${o.bake.w} x ${o.bake.h} @ k ${f(o.bake.k)} · row depth ${f(o.rowDepthDev)} device px` +
              ` · wall = ${f(o.dev.wallRowsUnzoomed)} rows of depth`);
  console.log(`  POV_CX check: from povX ${f(o.chk.povCX_from_povX)} vs VIEW_W/2 ${f(o.chk.viewHalf)}`);

  console.log('\n  1 · COST (whole G.render frame, 240 frames, board moving)');
  console.log(`     true trapezoid path        ${f(o.cost.trueTrapezoid)} ms/frame`);
  console.log(`     ONE window blit (today)    ${f(o.cost.oneBlit)} ms/frame`);
  for (const s of [1, 4, 16]) {
    console.log(`     STRIP sub ${String(s).padStart(2)} (${String(o.subs[s].drawn).padStart(3)} drawImage) ${f(o.cost['strip' + s])} ms/frame`);
  }

  console.log('\n  2 · CORRECTNESS — geometric error vs true perspective, DEVICE px');
  console.log('     sub   floor max  floor mean   walltop max  walltop mean   img %>8  img mean');
  for (const s of [1, 4, 16]) {
    const q = o.subs[s];
    console.log(`     ${String(s).padStart(3)}   ${f(q.geom.floorMax).padStart(9)}  ${f(q.geom.floorMean).padStart(10)}` +
      `   ${f(q.geom.wallMax).padStart(11)}  ${f(q.geom.wallMean).padStart(12)}   ${f(q.diff.pctOver8, 2).padStart(7)}  ${f(q.diff.mean, 2).padStart(8)}`);
  }

  console.log('\n  3 · SEAMS — the jump at a strip boundary, device px, and holes over a key plate');
  for (const s of [1, 4, 16]) {
    console.log(`     sub ${String(s).padStart(2)}  worst seam ${f(o.subs[s].seam.px).padStart(7)} px at row ${o.subs[s].seam.atRow}`);
  }
  console.log(`     key-colour holes at bleed 0 / 0.5 / 1 device px: ${o.gaps[0]} / ${o.gaps[0.5]} / ${o.gaps[1]}`);

  console.log('\n  5 · IS THE PROJECTED BAKE CAMERA-INDEPENDENT? (bake+window vs live trapezoids)');
  for (const r of o.window) console.log(`     camera at ${r.at.padEnd(6)} px differing >8: ${f(r.d.pctOver8, 2)}%  mean ${f(r.d.mean, 2)}  max ${r.d.max}`);
  if (o.errs.length) console.log('\n  PAGE ERRORS:', o.errs);
}
console.log('\n  pictures: STRIP-*-DEVICE.png · TEX-{BLIT,STRIP,STRIP4}-ATSIZE377.png\n');
