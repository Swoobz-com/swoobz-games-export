/* FOLLOWCAM — measure the follow camera on the REAL page, at the size a phone
 * actually gives it, and re-derive every claim from the artefact.
 *
 * WHAT THIS FILE IS FOR. `js/game.js` grew a zoom + follow camera inside the
 * pov* layer. Four things about it can be wrong in ways no count and no
 * screenshot would show:
 *
 *   1  THE SIZE.  The whole reason the camera exists is that the cast is too
 *      small on screen. That is a claim about PIXELS, and neither the logical
 *      draw height (13) nor the CSS panel width is that number on its own. So it
 *      is measured off the renderer's OWN drawImage call, with the live
 *      transform read at the instant of the call.
 *   2  THE WINDOW.  How much board is on screen, re-derived by walking the
 *      exported projection boundary by boundary — deliberately not COLS/CAM_Z,
 *      which would be this file agreeing with its own model of the camera
 *      rather than with the camera, and would keep agreeing after the clamp
 *      broke.
 *   3  THE MOTION.  Whether the thing wobbles. Measured over a real traversal at
 *      the REAL speed — tables.js BASE_PX_PER_FRAME 1.25 at 60.60606 Hz with
 *      TILE 8 = 9.47 tiles/s — because HANDOFF lesson 3 is a walk cycle that
 *      looked cute at 2.2 tiles/s and was 37.9 bobs per second at 9.47.
 *   4  THE TUNNEL WRAP.  entities.js:155 teleports the player a board-width
 *      sideways on the two TUNNEL_ROWS. A smooth follow answers that by sliding
 *      the view across the whole board with the player off screen the entire
 *      time. It is the single worst frame this camera can have, so it gets its
 *      own trace and its own check.
 *
 * THE CONTROL. Every claim is ALSO run against a deliberately wrong input, and
 * the probe only exits green if the control went RED:
 *
 *   SIZE / WINDOW   the same assertions at CAM_Z 1 — today's whole-board framing.
 *   MOTION / WRAP   the same assertions against a NAIVE camera law (plain lerp
 *                   at the player, no deadzone, no teleport cut), recomputed
 *                   frame by frame from the SAME REAL player trace the engine
 *                   produced. Same alpha, same clamp; the only variables are the
 *                   two mechanisms this camera has and that one does not.
 *
 * A probe that cannot show itself going red on a broken camera cannot be
 * trusted when it is green on this one.
 *
 *   node _qa-followcam.mjs [outdir] [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || join(ROOT, 'output', 'followcam');
const PORT = Number(process.argv[3] || 5312);

/* THE REFERENCE PHONE. 393 x 852 at DPR 3 is the iPhone 14 Pro viewport the
 * mobile QA agents already use, and it is the NARROWER of the two phones named
 * in the chassis comments (the Pixel is 412), so it is the worst case for how
 * small the cast gets. Everything below is at this panel unless it says so. */
const PHONE = { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

/* The rungs rendered to output/followcam/. 1.00 is the control — today's
 * framing, byte for byte. The rest are the ~20 / ~16 / ~13 column framings. Tim
 * picks by LOOKING, which is why they are pictures and not a recommendation. */
const LADDER = [1.00, 1.25, 1.62, 1.92];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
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
const page = await browser.newPage();
await page.setViewport(PHONE);
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
/* The cast atlas and both coin sheets are data URIs and STILL decode
 * asynchronously (js/game.js coinSheet()); measure the cast blit before they are
 * ready and you measure the authored-grid FALLBACK, which is a different size.
 * Wait on the renderer's own readiness flag, not on a stopwatch. */
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
}, { timeout: 20000 });
/* READ THE SHIPPED ZOOM BEFORE ANYTHING IN THIS FILE HAS TOUCHED IT, so the
 * report is about the build rather than about the probe's own argument. */
const SHIPPED = await page.evaluate(() => window.SwoobahGame.VIEW.CAM.zoom());
/* THE CAMERA MAY SHIP OFF, AND IT DOES. `CAM_Z = 1` is the whole-board framing
 * and the regression control, so the FOLLOW behaviour has to be measured at a Z
 * where the camera exists — you cannot measure the wobble of a camera that is
 * not running. TEST_Z is the shipped value when the camera is live, and the
 * ladder's ~16-column rung when it is not. Every motion number below is at
 * TEST_Z and says so; every SIZE number is given for the whole ladder. */
const TEST_Z = SHIPPED !== 1 ? SHIPPED : 1.62;
await new Promise((r) => setTimeout(r, 300));

/* ══ EVERYTHING BELOW RUNS IN THE PAGE ═══════════════════════════════════════
 * One evaluate, one page load. Splitting it per rung would rebuild the board and
 * measure four different mazes; `VIEW.CAM.zoom()` exists so it does not have to. */
const R = await page.evaluate(async (LADDER, SHIPPED, TEST_Z) => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze, T = window.SwoobahTables;
  const cv = document.querySelector('canvas');
  const S = G.state();
  const out = {};
  const DPR = window.devicePixelRatio;

  /* ── the panel, measured ─────────────────────────────────────────────── */
  const box = cv.getBoundingClientRect();
  const dscale = V.scale();
  const cssScale = dscale / DPR;
  out.panel = { cssW: box.width, cssH: box.height, devW: cv.width, devH: cv.height,
                dpr: DPR, dscale, cssScale,
                VIEW_W: V.W, VIEW_H: V.H, COLS: V.COLS, ROWS: V.ROWS, TILE: V.TILE };

  /* ── the atlas, measured ─────────────────────────────────────────────────
   * The CELL is 24 px; the FIGURE inside it is not. Both are honest answers to
   * "how big is the cast" and they differ by a third, so both are measured, from
   * the atlas's own alpha rather than from the bake script's intent. */
  const atlas = await new Promise((res) => {
    const i = new Image();
    i.onload = () => {
      const c = document.createElement('canvas');
      c.width = i.width; c.height = i.height;
      const x = c.getContext('2d'); x.drawImage(i, 0, 0);
      const cell = window.SwoobahCast.CELL;
      const d = x.getImageData(0, 0, cell, cell).data;      // row 0 col 0 = the player
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let yy = 0; yy < cell; yy++) for (let xx = 0; xx < cell; xx++) {
        if (d[(yy * cell + xx) * 4 + 3] > 8) {
          if (xx < x0) x0 = xx; if (xx > x1) x1 = xx;
          if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
        }
      }
      res({ sheet: [i.width, i.height], cell, figW: x1 - x0 + 1, figH: y1 - y0 + 1 });
    };
    i.src = window.SwoobahCast.src;
  });
  out.atlas = atlas;

  /* ── B. THE CAST, off the renderer's own call ────────────────────────────
   * drawImage is instrumented and ONE real frame rendered. `getTransform()` is
   * the live transform at the instant of the call, so this is the device size
   * the renderer actually asked for — not `13 * dscale * CAM_Z` worked out here
   * and hoped to agree. If castBlit ever stops going through povS, this moves
   * and a derived number would not. */
  function castDeviceSize() {
    const proto = CanvasRenderingContext2D.prototype;
    const orig = proto.drawImage;
    const seen = [];
    proto.drawImage = function (...a) {
      if (a.length === 9 && a[3] === atlas.cell && a[4] === atlas.cell &&
          (a[0].naturalWidth || a[0].width) === atlas.sheet[0]) {
        const t = this.getTransform();
        seen.push({ dh: a[8] * t.d, dw: a[7] * t.a });
      }
      return orig.apply(this, a);
    };
    G.render(S);
    proto.drawImage = orig;
    return seen;
  }

  /* ── C. THE WINDOW, walked boundary by boundary ─────────────────────────── */
  function window_() {
    const near = V.ROWS;                          // the widest row binds the width
    const colW = V.povX(1, near) - V.povX(0, near);
    const rowH = V.povY(1) - V.povY(0);
    let cLo = null, cHi = null, rLo = null, rHi = null;
    for (let c = 0; c <= V.COLS; c++) {
      const x = V.povX(c, near);
      if (x >= 0 && x <= V.W) { if (cLo === null) cLo = c; cHi = c; }
    }
    for (let r = 0; r <= V.ROWS; r++) {
      const y = V.povY(r);
      if (y >= 0 && y <= V.H) { if (rLo === null) rLo = r; rHi = r; }
    }
    /* boundaries clipped off the canvas mean a PARTIAL tile is showing, so the
     * integer span understates; the remainder is added back from the projected
     * pitch, which is also read off the projection */
    const cols = cHi === null ? 0 : (cHi - cLo)
      + (cLo > 0 ? V.povX(cLo, near) / colW : 0)
      + (cHi < V.COLS ? (V.W - V.povX(cHi, near)) / colW : 0);
    const rows = rHi === null ? 0 : (rHi - rLo)
      + (rLo > 0 ? V.povY(rLo) / rowH : 0)
      + (rHi < V.ROWS ? (V.H - V.povY(rHi)) / rowH : 0);
    return { cols, rows, colW, rowH };
  }
  const onScreen = (col, row) => {
    const c = V.cell(col, row);
    return c.cx >= 0 && c.cx <= V.W && c.cy >= 0 && c.cy <= V.H;
  };

  /* ── THE WALKER ───────────────────────────────────────────────────────────
   * Drives the REAL engine: sets wantDir and calls the REAL tick(), so the
   * player moves through the real cornering code and the camera is advanced by
   * the real camFollow on the real logic clock.
   *
   * THREE THINGS ARE HELD, each named rather than nudged:
   *   layer 5   speedFor(5).player = 100%, pxPerFrame 1.25 = 9.47 tiles/s. The
   *             top speed the player ever travels at, i.e. the worst case for a
   *             follow filter.
   *   justAte 0 eating drops him to 87% (8.24 tiles/s), and the board is covered
   *             in dots — left alone this trace would be measured at the SLOW
   *             speed, which is precisely HANDOFF lesson 3's mistake.
   *   stun 0    hunter contact costs 0.7 s of standing still. Real play, but not
   *             a camera measurement.
   * The round is never committed, so `round.phase.kind !== 'active'` and no dot
   * can bust, cash out or resolve anything. The money model is not touched. */
  function walk(frames, pick) {
    S.paused = true;                              // the rAF loop stops ticking
    S.layer = 5;
    const trace = [];
    for (let f = 0; f < frames; f++) {
      S.phase = 'play'; S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
      S.player.wantDir = pick(S.player, f);
      G.tick(S);
      const cam = V.CAM.at();
      trace.push({ px: S.player.x, py: S.player.y, col: S.player.col, row: S.player.row,
                   cx: cam.x, cy: cam.y });
    }
    return trace;
  }

  /** Tick the real logic while pinning the player exactly where he stands. The
   *  camera still advances, which is the only thing being measured; nothing else
   *  in the state is written to. */
  function hold(frames) {
    S.paused = true;
    for (let f = 0; f < frames; f++) {
      S.phase = 'play'; S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
      const px = S.player.x, py = S.player.y, col = S.player.col, row = S.player.row, dir = S.player.dir;
      S.player.wantDir = null;
      G.tick(S);
      S.player.x = px; S.player.y = py; S.player.col = col; S.player.row = row; S.player.dir = dir;
      S.player.acc = 0; S.player.cornerPx = 0;
    }
  }

  function mulberry32(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const legal = (col, row) => Object.keys(D).filter((d) => {
    const nr = row + D[d][1];
    if (nr < 0 || nr >= V.ROWS) return false;
    return !M.isWall(S.grid, M.wrapCol(col + D[d][0], row), nr);
  });
  /** keep going; turn only where the corridor makes you; never reverse unless it
   *  is the only way out. Seeded, so two runs of this probe walk the same path. */
  function roamer(seed) {
    const rnd = mulberry32(seed);
    return (p) => {
      const opts = legal(p.col, p.row);
      if (!opts.length) return p.dir;
      if (opts.indexOf(p.dir) !== -1 && opts.length <= 2) return p.dir;
      const fwd = opts.filter((d) => d !== OPP[p.dir]);
      const pool = fwd.length ? fwd : opts;
      return pool[Math.floor(rnd() * pool.length) % pool.length];
    };
  }

  /** the shortest legal route spawn -> GATE, re-derived from M.isWall */
  function routeToGate() {
    const key = (c, r) => r * V.COLS + c;
    const start = M.PLAYER_SPAWN, goal = M.GATE;
    const prev = new Map([[key(start.col, start.row), null]]);
    const q = [[start.col, start.row]];
    while (q.length) {
      const [c, r] = q.shift();
      if (c === goal.col && r === goal.row) break;
      for (const d of Object.keys(D)) {
        const nc = M.wrapCol(c + D[d][0], r), nr = r + D[d][1];
        if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
        prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
      }
    }
    const path = []; let cur = [goal.col, goal.row];
    while (cur) { path.push(cur); const p = prev.get(key(cur[0], cur[1])); cur = p || null; }
    return path.reverse();
  }

  /** put the player at his own spawn constants — a teleport, which the camera
   *  answers with a cut by design */
  function toSpawn() {
    const sp = M.PLAYER_SPAWN;
    S.player.x = sp.col * V.TILE + V.TILE / 2;
    S.player.y = sp.row * V.TILE + V.TILE / 2;
    S.player.col = sp.col; S.player.row = sp.row;
    S.player.dir = sp.dir; S.player.wantDir = null;
    S.player.acc = 0; S.player.cornerPx = 0; S.player.stall = 0;
  }

  /* the base-space (un-zoomed) projection of a board-px position. Closed form,
   * valid only because the off-switch check below proves povS is flat and povY
   * linear on this camera; it is used ONLY by the control's naive law, never by
   * a measurement of the real one. */
  const BCX = V.X + V.BOARD_W / 2;
  const base = (px, py) => ({ x: BCX + (px / V.TILE - V.COLS / 2) * V.TILE,
                              y: V.Y + V.BOARD_H * (py / V.TILE) / V.ROWS });

  /* ══ THE MEASUREMENT, per rung ═══════════════════════════════════════════ */
  function measure(z) {
    V.CAM.zoom(z);
    toSpawn();
    G.render(S);                                  // zoom() cleared camReady -> cut
    const cast = castDeviceSize();
    const w = window_();
    const cellDev = cast.length ? cast[0].dh : 0;
    return { z: V.CAM.zoom(), castCells: cast.length,
             cellDev, cellCss: cellDev / DPR,
             figCss: cellDev * atlas.figH / atlas.cell / DPR,
             colCss: w.colW * cssScale, cols: w.cols, rows: w.rows, wall: V.WALL };
  }

  /* ══ THE OFF SWITCH ══════════════════════════════════════════════════════
   * CAM_Z 1 must BE the projection that existed before the camera did — not
   * "close to it". Re-derived from the exported CONSTANTS, and only after
   * establishing the two premises that make the closed form valid: povS flat
   * (KX = 1) and povY linear (KY = 1). If either ever moves, this says so
   * instead of quietly comparing against the wrong formula. */
  function offSwitch() {
    V.CAM.zoom(1);
    const flat = V.povS(0) === 1 && V.povS(V.ROWS) === 1 && V.povS(17.3) === 1;
    const h0 = V.povY(1) - V.povY(0), h1 = V.povY(V.ROWS) - V.povY(V.ROWS - 1);
    const linear = Math.abs(h0 - h1) < 1e-12;
    if (!flat || !linear) return { ok: false, premise: false, flat, linear };
    let worstX = 0, worstY = 0, n = 0;
    for (let c = 0; c <= V.COLS; c += 0.5) for (let u = 0; u <= V.ROWS; u += 0.5) {
      const b = base(c * V.TILE, u * V.TILE);
      worstX = Math.max(worstX, Math.abs(V.povX(c, u) - b.x));
      worstY = Math.max(worstY, Math.abs(V.povY(u) - b.y));
      n++;
    }
    return { ok: worstX === 0 && worstY === 0, premise: true, n, worstX, worstY,
             wall: V.WALL, cols: window_().cols };
  }

  /* ══ THE TRAVERSAL ═══════════════════════════════════════════════════════ */
  function traversal(z, frames) {
    V.CAM.zoom(z);
    toSpawn();
    G.render(S);
    const tr = walk(frames, roamer(0x5357414c));
    /* camFollow runs at the END of tick, so cam[i] answers player[i]: the two
     * series are in step and a wrap frame is the same index in both. */
    const sq = (V.BOARD_H / V.ROWS) / V.TILE;      // board px -> base screen px, in y
    const dc = [], dp = [];
    for (let i = 1; i < tr.length; i++) {
      dc.push({ x: Math.abs(tr[i].cx - tr[i - 1].cx), y: Math.abs(tr[i].cy - tr[i - 1].cy),
                sx: Math.sign(tr[i].cx - tr[i - 1].cx) });
      dp.push({ x: Math.abs(tr[i].px - tr[i - 1].px), y: Math.abs(tr[i].py - tr[i - 1].py) * sq,
                sx: Math.sign(tr[i].px - tr[i - 1].px) });
    }
    const wrapAt = [];
    for (let i = 0; i < dp.length; i++) if (dp[i].x > V.BOARD_W / 2) wrapAt.push(i);
    const keep = (i) => wrapAt.indexOf(i) === -1;
    const camSteps = dc.filter((_, i) => keep(i)), plSteps = dp.filter((_, i) => keep(i));
    const peakCam = Math.max(...camSteps.map((d) => Math.max(d.x, d.y)));
    const peakPl = Math.max(...plSteps.map((d) => Math.max(d.x, d.y)));
    const meanPl = plSteps.reduce((a, d) => a + d.x, 0) / plSteps.length;

    /* OSCILLATION — AND THE FIRST VERSION OF THIS CHECK WAS WRONG, so it is
     * worth saying what it now measures and why.
     *
     * It used to read: "through any run of >= 20 frames on one heading the
     * camera must never move the other way". That fails on a CORRECT first-order
     * lag, and it failed here twice in 2400 frames (f941 and f1001, both 0.1
     * base px). A lag that is behind by 13.8 px when the player reverses keeps
     * finishing the move it already owed — it is still catching up to where he
     * WAS. That is lag, not wobble, and it is precisely what the no-overshoot
     * property allows.
     *
     * WOBBLE IS THE CAMERA REVERSING WHEN THE INPUT DID NOT, so that is what is
     * counted: sign changes. A camera with a mode of its own — a spring, a
     * bobbing offset, a fight between two rules — turns round more often than
     * the thing it is following. A pure lag cannot: its velocity is a*(want-cam)
     * and that only changes sign when the target crosses the deadzone from the
     * other side, which needs the player to have turned round first. So
     * `camFlips <= plFlips` is the property stated exactly, with no threshold to
     * tune, and the lag between the two is reported as the settling time. */
    const signs = (arr) => { const s = []; for (const d of arr) if (d.sx !== 0) s.push({ sx: d.sx }); return s; };
    const flips = (arr) => { let n = 0; for (let i = 1; i < arr.length; i++) if (arr[i].sx !== arr[i - 1].sx) n++; return n; };
    const plFlips = flips(signs(dp.filter((_, i) => keep(i))));
    const camFlips = flips(signs(dc.filter((_, i) => keep(i))));
    /* and how long after the player turns does the camera take to agree */
    let settle = 0, lastPlFlip = -1;
    for (let i = 1; i < dp.length; i++) {
      if (!keep(i) || !keep(i - 1)) continue;
      if (dp[i].sx !== 0 && dp[i - 1].sx !== 0 && dp[i].sx !== dp[i - 1].sx) lastPlFlip = i;
      if (dc[i].sx !== 0 && dc[i - 1].sx !== 0 && dc[i].sx !== dc[i - 1].sx && lastPlFlip >= 0) {
        settle = Math.max(settle, i - lastPlFlip);
      }
    }
    /* THE DEADZONE: frames on which the player moved and the camera did not. */
    let absorbed = 0;
    for (let i = 0; i < dc.length; i++) if (keep(i) && dc[i].x === 0 && dc[i].y === 0 && dp[i].x > 0) absorbed++;

    /* REST: hold him still for 200 frames and find the last frame the camera
     * changed on. PROTECT #6 is not satisfied by "small", only by "identical". */
    const frozen = [];
    for (let f = 0; f < 200; f++) {
      S.phase = 'play'; S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
      const px = S.player.x, py = S.player.y, col = S.player.col, row = S.player.row;
      S.player.wantDir = null;
      G.tick(S);
      S.player.x = px; S.player.y = py; S.player.col = col; S.player.row = row;
      const c = V.CAM.at(); frozen.push({ x: c.x, y: c.y });
    }
    let lastMove = 0;
    for (let i = 1; i < frozen.length; i++) if (frozen[i].x !== frozen[i - 1].x || frozen[i].y !== frozen[i - 1].y) lastMove = i;

    /* A CHECK THAT FAILS MUST SAY WHERE. The three worst camera frames, with the
     * player's own step on the same frame beside them — which is the pair that
     * tells a teleport apart from a filter running away. */
    const worst = dc.map((d, i) => ({ i, cam: Math.max(d.x, d.y), plx: dp[i].x, ply: dp[i].y,
                                      px: tr[i].px, py: tr[i].py, npx: tr[i + 1].px, npy: tr[i + 1].py }))
      .filter((d) => keep(d.i)).sort((a, b) => b.cam - a.cam).slice(0, 3);

    return { frames: tr.length, wraps: wrapAt.length, peakCam, peakPl, meanPl,
             plFlips, camFlips, settle, absorbed, restAfter: lastMove, restFrames: frozen.length, worst,
             tr: tr.map((t) => ({ px: t.px, py: t.py, cx: t.cx, cy: t.cy })), wrapAt };
  }

  /* ══ THE DEADZONE, stated directly ══════════════════════════════════════
   * "the camera absorbed some frames" is a statistic and a lerp against a CLAMP
   * produces it too (which is how the first version of this file's own control
   * came out green). The deadzone's defining property is sharper than that: a
   * movement SMALLER THAN THE DEADZONE moves the player and does not move the
   * world AT ALL. So it is asserted as exactly that, on one tile of walking.
   *
   * The tile is chosen in the middle of the board on purpose — where the camera
   * is NOT against its clamp — because at a clamp every camera absorbs every
   * frame and the test would pass on anything. Both the tile and its neighbour
   * are asserted open (HANDOFF lesson 4). */
  function deadzone(z) {
    V.CAM.zoom(z);
    const half = V.CAM.HALF;
    let spot = null;
    for (let rad = 0; rad < 20 && !spot; rad++) {
      for (let dr = -rad; dr <= rad && !spot; dr++) for (let dc2 = -rad; dc2 <= rad && !spot; dc2++) {
        const c = Math.floor(V.COLS / 2) + dc2, r = Math.floor(V.ROWS / 2) + dr;
        if (c < 1 || c >= V.COLS - 1 || r < 1 || r >= V.ROWS - 1) continue;
        if (M.isWall(S.grid, c, r)) continue;
        const b = base(c * V.TILE + V.TILE / 2, r * V.TILE + V.TILE / 2);
        /* strictly inside the clamp, or the test is trivially green */
        if (b.x <= half.x + V.TILE || b.x >= V.W - half.x - V.TILE) continue;
        if (b.y <= half.y + V.TILE || b.y >= V.H - half.y - V.TILE) continue;
        const opts = legal(c, r).filter((d) => d === 'left' || d === 'right');
        if (opts.length) spot = { col: c, row: r, dir: opts[0] };
      }
    }
    if (!spot) throw new Error('followcam: no open, unclamped, horizontally-connected tile near the board centre');
    S.player.x = spot.col * V.TILE + V.TILE / 2; S.player.y = spot.row * V.TILE + V.TILE / 2;
    S.player.col = spot.col; S.player.row = spot.row; S.player.dir = spot.dir;
    S.player.acc = 0; S.player.cornerPx = 0;
    V.CAM.zoom(z);                                // clears camReady -> next tick cuts
    /* SETTLE TO EXACT REST, and HOLD HIM WHILE IT SETTLES. `wantDir = null` does
     * not stop him — updatePlayer keeps walking in `dir` — so the first version
     * of this test walked out of its own tile before the measurement started and
     * measured nothing (0 frames). Pin the position back after each tick. */
    hold(40);
    const at0 = V.CAM.at();
    const tr = [{ px: S.player.x, py: S.player.y, cx: at0.x, cy: at0.y }];
    /* SEVEN FRAMES, not "until the tile index changes": `col` flips at the tile
     * BOUNDARY, half a tile away, so the loop that waited for it measured 5 px
     * of walking and called it a tile. Seven frames at 1.25 px/frame is ~8.8
     * board px — over a tile of travel, and still inside the 12 px deadzone with
     * 3 px to spare. Both numbers are stated so the margin is visible. */
    for (let f = 0; f < 8; f++) {
      S.phase = 'play'; S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
      S.player.wantDir = spot.dir;
      G.tick(S);
      const c = V.CAM.at();
      tr.push({ px: S.player.x, py: S.player.y, cx: c.x, cy: c.y });
    }
    let moved = 0;
    for (let i = 1; i < tr.length; i++) moved += Math.abs(tr[i].cx - tr[i - 1].cx) + Math.abs(tr[i].cy - tr[i - 1].cy);
    return { spot, frames: tr.length - 1, moved,
             plMovedPx: Math.abs(tr[tr.length - 1].px - tr[0].px),
             plMoved: Math.abs(tr[tr.length - 1].px - tr[0].px) / V.TILE, tr,
             deadX: V.CAM.DEAD.x, deadY: V.CAM.DEAD.y };
  }

  /* ══ THE WRAP, on purpose ════════════════════════════════════════════════ */
  function wrapTrace(z) {
    V.CAM.zoom(z);
    const row = M.TUNNEL_ROWS[0];
    /* HANDOFF lesson 4 — assert the tile, do not assume it. An assumed-legal
     * tile fails loudly in one renderer and SILENTLY in another. */
    if (M.isWall(S.grid, 2, row)) throw new Error(`followcam: tile 2,${row} is a WALL — TUNNEL_ROWS moved`);
    S.player.x = 2 * V.TILE + V.TILE / 2; S.player.y = row * V.TILE + V.TILE / 2;
    S.player.col = 2; S.player.row = row; S.player.dir = 'left';
    S.player.acc = 0; S.player.cornerPx = 0;
    G.render(S);                                  // cut onto him
    const tr = walk(60, () => 'left');
    const steps = [];
    for (let i = 1; i < tr.length; i++) {
      steps.push({ i, dp: tr[i].px - tr[i - 1].px, dc: Math.abs(tr[i].cx - tr[i - 1].cx) });
    }
    const wrapIdx = steps.findIndex((s) => Math.abs(s.dp) > V.BOARD_W / 2);
    const after = wrapIdx >= 0 ? (() => {
      const p = V.point(tr[wrapIdx + 1].px, tr[wrapIdx + 1].py);
      return { x: p.x, y: p.y, inside: p.x >= 0 && p.x <= V.W && p.y >= 0 && p.y <= V.H,
               dp: steps[wrapIdx].dp, dc: steps[wrapIdx].dc };
    })() : null;
    const big = steps.filter((s) => s.dc > V.BOARD_W / 8).length;
    return { wrapIdx, after, big, tr: tr.map((t) => ({ px: t.px, py: t.py, cx: t.cx, cy: t.cy })) };
  }

  /* ══ THE CONTROL: a NAIVE camera law over a REAL player trace ════════════
   * lerp straight at the player, no deadzone, no teleport cut — the thing you
   * write in ten minutes and ship. Same alpha, same clamp; the only variables
   * are the two mechanisms the real camera has and this one does not. */
  function naive(tr, half, a) {
    const cam = [{ x: tr[0].cx, y: tr[0].cy }];
    let cx = tr[0].cx, cy = tr[0].cy;
    for (let i = 1; i < tr.length; i++) {
      const t = base(tr[i].px, tr[i].py);
      cx += (t.x - cx) * a; cy += (t.y - cy) * a;
      cx = Math.min(Math.max(cx, half.x), V.W - half.x);
      cy = Math.min(Math.max(cy, half.y), V.H - half.y);
      cam.push({ x: cx, y: cy });
    }
    return cam;
  }
  function naiveStats(tr, z) {
    V.CAM.zoom(z);
    const half = V.CAM.HALF, cam = naive(tr, half, V.CAM.A);
    let peak = 0, absorbed = 0, moved = 0;
    for (let i = 1; i < cam.length; i++) {
      peak = Math.max(peak, Math.abs(cam[i].x - cam[i - 1].x), Math.abs(cam[i].y - cam[i - 1].y));
      moved += Math.abs(cam[i].x - cam[i - 1].x) + Math.abs(cam[i].y - cam[i - 1].y);
      if (cam[i].x === cam[i - 1].x && cam[i].y === cam[i - 1].y) absorbed++;
    }
    return { peak, absorbed, moved, frames: cam.length };
  }

  /* ══ WHAT LEAVES THE WINDOW — reported, never gated ══════════════════════
   * Two numbers the orchestrator asked for by name. FACTS about the chosen Z,
   * not defects this file gets to rule on: an off-screen GATE indicator and the
   * Warden's approach are Tim's calls and are deliberately NOT built here. */
  /** the GATE-visible fraction alone, cheap enough to run at every rung — it is
   *  the price of the zoom and it belongs in the ladder Tim chooses from */
  function gateSeenAt(z) {
    const path = routeToGate();
    V.CAM.zoom(z); toSpawn(); G.render(S);
    const perTile = Math.round(V.TILE / T.BASE_PX_PER_FRAME);
    let seen = 0, n = 0;
    for (const [c, r] of path) for (let f = 0; f < perTile; f++) {
      S.phase = 'play'; S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
      S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
      S.player.col = c; S.player.row = r; S.player.wantDir = null;
      G.tick(S);
      n++; if (onScreen(M.GATE.col, M.GATE.row)) seen++;
    }
    return 100 * (1 - seen / n);
  }

  function offWindow(z) {
    const path = routeToGate();
    V.CAM.zoom(z); toSpawn(); G.render(S);
    const perTile = Math.round(V.TILE / T.BASE_PX_PER_FRAME);   // 6 frames per tile at 100%
    let gateSeen = 0, n = 0;
    for (const [c, r] of path) {
      for (let f = 0; f < perTile; f++) {
        S.phase = 'play'; S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
        S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
        S.player.col = c; S.player.row = r; S.player.wantDir = null;
        G.tick(S);
        n++; if (onScreen(M.GATE.col, M.GATE.row)) gateSeen++;
      }
    }
    /* THE WARDEN'S SPAWN over every open tile: `zoom()` clears camReady, so the
     * following tick CUTS the camera onto that tile — i.e. the best case, the
     * camera perfectly centred on the player. Anything off screen here is off
     * screen at every camera position. */
    let spawnIn = 0, spawnN = 0;
    for (let r = 0; r < V.ROWS; r++) for (let c = 0; c < V.COLS; c++) {
      if (M.isWall(S.grid, c, r)) continue;
      const px = c * V.TILE + V.TILE / 2, py = r * V.TILE + V.TILE / 2;
      V.CAM.zoom(z);
      S.phase = 'idle';
      S.player.x = px; S.player.y = py; S.player.col = c; S.player.row = r;
      G.tick(S);                                  // camFollow cuts onto him
      const sp = G.pursuerSpawn(px, py);
      const scr = V.point(sp.x, sp.y);
      spawnN++;
      if (scr.x >= 0 && scr.x <= V.W && scr.y >= 0 && scr.y <= V.H) spawnIn++;
    }
    return { pathLen: path.length, gateFrames: n, gateSeen,
             gateOffPct: 100 * (1 - gateSeen / n),
             spawnN, spawnIn, spawnOffPct: 100 * (1 - spawnIn / spawnN) };
  }

  /* ══ THE FRAME COST ══════════════════════════════════════════════════════
   * A LIVE CAMERA TURNS OFF THE FLOOR CACHE (drawFloor: the slab and its checker
   * depend on camX/camY now, and those move on most frames of a walk). That is a
   * deliberate trade and it is the one performance regression this change can
   * have, so it is measured rather than argued: the same render, the same board,
   * timed at CAM_Z 1 (cached) and at the shipped Z (uncached).
   *
   * Headless desktop Chrome, so this RANKS the two paths rather than certifying
   * a phone — the same caveat HANDOFF puts on its own 0.32-0.50 ms figure. */
  function frameCost(z, n) {
    V.CAM.zoom(z);
    toSpawn();
    for (let i = 0; i < 20; i++) G.render(S);          // warm
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { S.player.x += (i % 2) ? 1 : -1; G.render(S); }
    return (performance.now() - t0) / n;
  }

  /* ══ RUN IT ══════════════════════════════════════════════════════════════ */
  out.shippedZ = SHIPPED; out.testZ = TEST_Z;
  out.off = offSwitch();
  out.rungs = {};
  const rungs = LADDER.indexOf(SHIPPED) === -1 ? LADDER.concat([SHIPPED]) : LADDER.slice();
  if (rungs.indexOf(TEST_Z) === -1) rungs.push(TEST_Z);
  rungs.sort((a, b) => a - b);
  for (const z of rungs) out.rungs[z.toFixed(2)] = measure(z);
  for (const z of rungs) out.rungs[z.toFixed(2)].gateOffPct = gateSeenAt(z);

  out.trav = traversal(TEST_Z, 2400);
  out.dead = deadzone(TEST_Z);
  out.wrap = wrapTrace(TEST_Z);
  out.ctlWrap = naiveStats(out.wrap.tr, TEST_Z);
  out.ctlDead = naiveStats(out.dead.tr, TEST_Z);
  out.offWindow = offWindow(TEST_Z);
  out.cost = { z1: frameCost(1, 240), zShip: frameCost(TEST_Z, 240) };

  /* ══ THE PICTURES ════════════════════════════════════════════════════════
   * A hunter beside the player, both on tiles ASSERTED open (HANDOFF lesson 4),
   * and the canvas itself shot rather than the page — so the PNG is the device
   * buffer, not a re-scaled screenshot of it. */
  const shots = {};
  {
    const anchor = { col: M.PLAYER_SPAWN.col, row: M.PLAYER_SPAWN.row - 12 };
    if (M.isWall(S.grid, anchor.col, anchor.row)) {
      let r = anchor.row;
      while (r > 1 && M.isWall(S.grid, anchor.col, r)) r--;
      if (M.isWall(S.grid, anchor.col, r)) throw new Error(`followcam: column ${anchor.col} has no open tile above row ${anchor.row}`);
      anchor.row = r;
    }
    /* THE HUNTER NEEDS ITS OWN COLUMN. A sprite is 13 logical px tall and a row
     * projects to 6.88, so two characters in the same column two rows apart draw
     * on top of each other — true at every zoom, and it made the first render
     * unreadable. Prefer a tile that is offset in BOTH axes, and fall back only
     * if the layout has nothing. Every candidate is asserted open. */
    let hSpot = null;
    for (const wantOffset of [true, false]) {
      for (let dr = 3; dr <= 6 && !hSpot; dr++) for (const dc2 of [-2, 2, -1, 1, 0]) {
        if (hSpot) break;
        if (wantOffset && dc2 === 0) continue;
        const c = anchor.col + dc2, r = anchor.row + dr;
        if (c < 0 || c >= V.COLS || r < 0 || r >= V.ROWS) continue;
        if (!M.isWall(S.grid, c, r)) hSpot = { col: c, row: r };
      }
      if (hSpot) break;
    }
    if (!hSpot) throw new Error('followcam: no open tile near the anchor to stand a hunter on');

    for (const z of rungs) {
      V.CAM.zoom(z);
      S.player.x = anchor.col * V.TILE + V.TILE / 2;
      S.player.y = anchor.row * V.TILE + V.TILE / 2;
      S.player.col = anchor.col; S.player.row = anchor.row; S.player.dir = 'up';
      const h = S.hunters[0];
      h.x = hSpot.col * V.TILE + V.TILE / 2; h.y = hSpot.row * V.TILE + V.TILE / 2;
      h.col = hSpot.col; h.row = hSpot.row; h.dir = 'up'; h.mode = 'stalk'; h.eaten = false;
      /* `paused` OFF for the picture: drawOverlays prints a PAUSED plate over the
       * board otherwise, and a render of the pause banner is not a render of the
       * game. Nothing can tick in between — this whole function is one
       * synchronous evaluate, and the rAF loop cannot interleave with it. */
      S.phase = 'play'; S.paused = false; S.warden = null;
      G.render(S);
      shots['z' + z.toFixed(2)] = cv.toDataURL('image/png');
      /* AND THE SAME FRAME AT THE SIZE THE PLAYER GETS. HANDOFF lesson 2 is
       * absolute: judge at ~380 CSS px, never at 1131. The device PNG is the
       * true pixels; this one is what the eye is handed on the phone. */
      {
        const sm = document.createElement('canvas');
        sm.width = Math.round(box.width); sm.height = Math.round(box.height);
        const sx = sm.getContext('2d');
        sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
        sx.drawImage(cv, 0, 0, sm.width, sm.height);
        shots['ATSIZE-z' + z.toFixed(2)] = sm.toDataURL('image/png');
      }
      S.paused = true;
    }
    out.shot = { anchor, hunter: hSpot, devW: cv.width, devH: cv.height,
                 cssW: box.width, cssH: box.height };
  }

  V.CAM.zoom(SHIPPED);
  return { out, shots };
}, LADDER, SHIPPED, TEST_Z);

/* ══ PHASE 2 — THE INTEGER SNAP, ACROSS REAL VIEWPORTS ═══════════════════════
 * A SEPARATE CONCERN FROM THE CAMERA and measured separately, because it fixes a
 * different defect and ships on its own switch.
 *
 * The claim under test is not "the sprite is small" (phase 1 measured that) but
 * "the sprite is upscaled by a NON-INTEGER factor, so the artist's pixels are
 * not all the same size on screen". Both halves are read off the renderer's own
 * drawImage with the live transform; the run lengths are then derived from the
 * measured destination rect and the nearest-neighbour sampling rule (dest pixel
 * i takes source floor((i + 0.5 - x0) / scale)) — arithmetic on a measured
 * geometry, not a guess, and labelled as such rather than read back off pixels.
 *
 * A NEW VIEWPORT PER ROW, because dscale is a function of the panel and this is
 * the only way to find where the snap changes its mind. */
const VIEWPORTS = [
  { name: 'Pixel 7',        width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  { name: 'iPhone 14 Pro',  width: 393, height: 852, deviceScaleFactor: 3,     isMobile: true, hasTouch: true },
  { name: 'iPhone SE',      width: 375, height: 667, deviceScaleFactor: 2,     isMobile: true, hasTouch: true },
  { name: 'desktop 1440',   width: 1440, height: 900, deviceScaleFactor: 1,    isMobile: false, hasTouch: false },
  { name: 'desktop 1920',   width: 1920, height: 1080, deviceScaleFactor: 1,   isMobile: false, hasTouch: false },
];
const SNAP = [];
for (const vp of VIEWPORTS) {
  await page.setViewport(vp);
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.CAST && g.CAST.snap);
  }, { timeout: 20000 });
  const row = await page.evaluate((zList) => {
    const G = window.SwoobahGame, V = G.VIEW, C = window.SwoobahCast;
    const S = G.state(); S.paused = true;
    const cell = C.CELL;
    /* the renderer's own blit, with the transform live at the call */
    const measure = () => {
      const proto = CanvasRenderingContext2D.prototype, orig = proto.drawImage;
      let hit = null;
      proto.drawImage = function (...a) {
        if (!hit && a.length === 9 && a[3] === cell && a[4] === cell &&
            (a[0].naturalWidth || a[0].width) === cell * C.POSES) {
          const t = this.getTransform();
          hit = { devH: a[8] * t.d, devW: a[7] * t.a, x0: a[5] * t.a + t.e, logical: a[8] };
        }
        return orig.apply(this, a);
      };
      G.render(S);
      proto.drawImage = orig;
      return hit;
    };
    /* run lengths from the MEASURED rect + the nearest-neighbour rule */
    const runs = (m) => {
      if (!m) return null;
      const sc = m.devW / cell, counts = new Map();
      const first = Math.ceil(m.x0 - 0.5), last = Math.ceil(m.x0 + m.devW - 0.5) - 1;
      for (let i = first; i <= last; i++) {
        const src = Math.floor((i + 0.5 - m.x0) / sc);
        if (src < 0 || src >= cell) continue;
        counts.set(src, (counts.get(src) || 0) + 1);
      }
      const hist = new Map();
      for (const n of counts.values()) hist.set(n, (hist.get(n) || 0) + 1);
      return [...hist.entries()].sort((a, b) => a[0] - b[0]).map(([w, n]) => `${n}x${w}px`).join(' + ');
    };
    const out = { dscale: V.scale(), cssW: document.querySelector('canvas').getBoundingClientRect().width,
                  devW: document.querySelector('canvas').width, drawH: G.CAST.DRAW_H, rungs: {} };
    for (const z of zList) {
      V.CAM.zoom(z);
      G.CAST.snap(false); const off = measure();
      G.CAST.snap(true);  const on  = measure();
      G.CAST.snap(false);
      out.rungs[z.toFixed(2)] = {
        offDev: off ? off.devH : 0, offScale: off ? off.devH / cell : 0, offRuns: runs(off),
        onDev: on ? on.devH : 0,   onScale: on ? on.devH / cell : 0,   onRuns: runs(on),
      };
    }
    V.CAM.zoom(1);
    return out;
  }, LADDER);
  SNAP.push({ vp: vp.name, ...row });
}

/* ══ PHASE 3 — SNAPPED vs UNSNAPPED, THE SAME FRAME ══════════════════════════
 * Same board, same pose, same tile, same Z. The only difference between the two
 * PNGs is the destination rect of six drawImage calls. */
/* SHOT WHERE THE DEFECT ACTUALLY IS. The iPhone 14 Pro is the WORST device to
 * photograph this on — it sits at 3.0328x, already within 1% of a whole number,
 * so snapped and unsnapped are the same picture. The Pixel 7 is at 2.7888x (six
 * source columns land 2 px wide beside eighteen at 3 px) and the DPR-1 desktop
 * at 1.1531x (twenty at 1 px beside four at 2 px). Those two are the decision:
 * one is where the snap wins, the other is where it costs 13-28% of the sprite. */
const SHOT_VPS = [
  { key: 'pixel7', vp: VIEWPORTS[0] },
  { key: 'desktop1440', vp: VIEWPORTS[3] },
];
const SNAPSHOTS = {};
for (const sv of SHOT_VPS) {
await page.setViewport(sv.vp);
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.CAST && g.CAST.snap);
}, { timeout: 20000 });
const part = await page.evaluate((anchor, hunter, zList, key) => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const cv = document.querySelector('canvas'), S = G.state();
  S.paused = true;
  if (M.isWall(S.grid, anchor.col, anchor.row)) throw new Error(`followcam: shot anchor ${anchor.col},${anchor.row} is a WALL`);
  if (M.isWall(S.grid, hunter.col, hunter.row)) throw new Error(`followcam: hunter tile ${hunter.col},${hunter.row} is a WALL`);
  const shots = {};
  for (const z of zList) {
    for (const snap of [false, true]) {
      V.CAM.zoom(z); G.CAST.snap(snap);
      S.player.x = anchor.col * V.TILE + V.TILE / 2; S.player.y = anchor.row * V.TILE + V.TILE / 2;
      S.player.col = anchor.col; S.player.row = anchor.row; S.player.dir = 'up';
      const h = S.hunters[0];
      h.x = hunter.col * V.TILE + V.TILE / 2; h.y = hunter.row * V.TILE + V.TILE / 2;
      h.col = hunter.col; h.row = hunter.row; h.dir = 'up'; h.mode = 'stalk'; h.eaten = false;
      S.phase = 'play'; S.paused = false; S.warden = null;
      G.render(S);
      shots[`SNAP-${key}-z${z.toFixed(2)}-${snap ? 'ON' : 'OFF'}`] = cv.toDataURL('image/png');
      /* and a 4x nearest-neighbour blow-up of the player alone, so the run
       * lengths are visible to an eye rather than only to the arithmetic */
      const p = V.point(S.player.x, S.player.y), k = V.scale();
      const box = 30 * k, cut = document.createElement('canvas');
      cut.width = Math.round(box * 2); cut.height = Math.round(box * 2);
      const cx2 = cut.getContext('2d');
      cx2.imageSmoothingEnabled = false;
      cx2.drawImage(cv, Math.round(p.x * k - box / 2), Math.round(p.y * k - box * 0.9),
                    Math.round(box), Math.round(box), 0, 0, cut.width, cut.height);
      shots[`ZOOMCUT-${key}-z${z.toFixed(2)}-${snap ? 'ON' : 'OFF'}`] = cut.toDataURL('image/png');
      S.paused = true;
    }
  }
  V.CAM.zoom(1); G.CAST.snap(false);
  return shots;
}, R.out.shot.anchor, R.out.shot.hunter, [1.00, 1.62], sv.key);
Object.assign(SNAPSHOTS, part);
}

await browser.close(); server.close();

/* ══ REPORT ═════════════════════════════════════════════════════════════════ */
const O = R.out, P = O.panel, A = O.atlas;
const ship = O.rungs[O.testZ.toFixed(2)], ctlR = O.rungs['1.00'];
mkdirSync(OUT, { recursive: true });
const written = [];
for (const [k, v] of Object.entries(R.shots)) {
  const z = Number(k.replace('ATSIZE-z', '').replace('z', ''));
  const tag = z === O.shippedZ ? '-SHIPPED' : z === 1 ? '-CONTROL' : '';
  const p = join(OUT, `${k}${tag}.png`);
  writeFileSync(p, Buffer.from(v.split(',')[1], 'base64'));
  written.push(p);
}
for (const [k, v] of Object.entries(SNAPSHOTS)) {
  const p = join(OUT, `${k}.png`);
  writeFileSync(p, Buffer.from(v.split(',')[1], 'base64'));
  written.push(p);
}
written.sort();

const FAIL = [], BLIND = [];
const chk = (ok, name, ev) => {
  console.log(`  ${ok ? 'PASS ' : 'FAIL '}  ${name}`);
  console.log(`           ${ev}`);
  if (!ok) FAIL.push(name);
};
const ctl = (red, name, ev) => {
  console.log(`  ${red ? 'RED  ' : 'GREEN'}  [control] ${name}`);
  console.log(`           ${ev}`);
  if (!red) BLIND.push(name);
};
const f = (n, d = 2) => Number(n).toFixed(d);
const CEIL = P.cssW / A.cell;              // columns that fit if one column == one atlas cell

console.log();
console.log(`  FOLLOWCAM — CAM_Z ships at ${f(O.shippedZ)}${O.shippedZ === 1 ? " (OFF — today's whole-board framing)" : ''}` +
            `, motion measured at Z ${f(O.testZ)} · ${PHONE.width}x${PHONE.height} phone at DPR ${P.dpr}`);
console.log('  ' + '-'.repeat(78));
console.log();
console.log(`  panel   canvas ${f(P.cssW, 1)} x ${f(P.cssH, 1)} CSS  =  ${P.devW} x ${P.devH} device`);
console.log(`          ${f(P.dscale, 4)} device px / logical px · ${f(P.cssScale, 4)} CSS px / logical px`);
console.log(`  atlas   ${A.sheet[0]}x${A.sheet[1]} sheet · ${A.cell}px cells · the FIGURE in cell 0 fills ${A.figW} x ${A.figH} of one`);
console.log();

chk(O.off.premise && O.off.ok && O.off.cols >= P.COLS,
  'CAM_Z 1 IS THE OFF SWITCH — the projection is the pre-camera one, to 0 ulp',
  O.off.premise
    ? `${O.off.n} points swept over the whole board · worst |dx| ${O.off.worstX} px · worst |dy| ${O.off.worstY} px · ` +
      `wall extrusion back to ${f(O.off.wall, 3)} · ${f(O.off.cols, 1)} columns on screen (the whole board)`
    : `PREMISE GONE — povS flat ${O.off.flat}, povY linear ${O.off.linear}: the closed form this check compares against is no longer the camera`);

chk(ship.castCells >= 6 && ship.cellCss >= A.cell,
  'THE CAST reaches 1.0x native — one atlas pixel gets at least one CSS pixel',
  `${ship.castCells} atlas blits in the frame · cell ${f(ship.cellDev, 1)} device px = ${f(ship.cellCss, 2)} CSS px ` +
  `against a ${A.cell}px cell = ${f(ship.cellCss / A.cell, 3)}x CSS, ${f(ship.cellDev / A.cell, 3)}x device · ` +
  `the FIGURE stands ${f(ship.figCss, 1)} CSS px (${f(ctlR.figCss, 1)} at Z 1)`);

chk(ship.cols <= CEIL,
  'THE WINDOW crops far enough that a column is at least one atlas cell wide',
  `${f(ship.cols, 2)} columns x ${f(ship.rows, 2)} rows on screen, board is ${P.COLS} x ${P.ROWS} · ` +
  `a column is ${f(ship.colCss, 2)} CSS px · ceiling is panel/cell = ${f(P.cssW, 0)}/${A.cell} = ${f(CEIL, 2)} columns`);

const TV = O.trav;
chk(TV.peakCam <= TV.peakPl + 1e-9,
  'NO OVERSHOOT — the camera never moves faster than the player it follows',
  `${TV.frames} frames at 9.47 tiles/s (layer 5, 100% = 1.25 px/frame, mean step ${f(TV.meanPl, 3)} base px) · ` +
  `peak camera step ${f(TV.peakCam, 4)} vs peak player step ${f(TV.peakPl, 4)} base px · ` +
  `${TV.wraps} tunnel wrap(s) excluded here and measured on their own below\n           worst frames: ` +
  TV.worst.map((w) => `f${w.i} cam ${f(w.cam, 2)} while the player went (${f(w.px, 0)},${f(w.py, 0)})->(${f(w.npx, 0)},${f(w.npy, 0)})`).join(' · '));

chk(TV.camFlips <= TV.plFlips && TV.plFlips > 0,
  'NO WOBBLE — the camera turns round no more often than the player does',
  `over ${TV.frames} frames the player reversed ${TV.plFlips} times in x and the camera ${TV.camFlips} · ` +
  `worst settling lag from a player reversal to the camera agreeing: ${TV.settle} frames (tau is 6, so 3 tau = 18)`);

const DZ = O.dead;
/* ASSERTED IN BOARD PX, NOT TILES, and both bounds stated. The property is "a
 * movement SMALLER than the deadzone moves nothing", so the trace has to prove
 * two things about the player before the camera's zero means anything: he moved
 * a real distance, and that distance was inside the deadzone. Counting whole
 * tiles was the wrong unit and made the check brittle — the first frame of the
 * walk is spent turning at the tile centre, so 8 frames at 1.25 px/frame arrive
 * as 7 board px, and "0.88 tiles" reddened a green camera. */
chk(DZ.moved === 0 && DZ.plMovedPx >= P.TILE * 0.75 && DZ.plMovedPx < DZ.deadX,
  'THE DEADZONE — a sub-deadzone walk moves the player and does not move the world AT ALL',
  `from EXACT rest on open tile ${DZ.spot.col},${DZ.spot.row} (mid-board, clear of the clamp), ` +
  `walking ${DZ.spot.dir} for ${DZ.frames} frames: player moved ${f(DZ.plMovedPx, 1)} board px = ${f(DZ.plMoved, 2)} tiles ` +
  `(want >= ${f(P.TILE * 0.75, 1)} and < the ${f(DZ.deadX, 1)} deadzone), camera moved ${f(DZ.moved, 6)} base px · ` +
  `deadzone is ${f(DZ.deadX, 2)} x ${f(DZ.deadY, 2)} base px · corroborating: ${TV.absorbed} of ${TV.frames} ` +
  'roaming frames also moved the player and not the camera');

chk(TV.restAfter < TV.restFrames - 60,
  'IT COMES TO REST — exactly, not asymptotically (PROTECT #6)',
  `held still for ${TV.restFrames} frames: the camera last changed on frame ${TV.restAfter}, ` +
  `and the ${TV.restFrames - TV.restAfter} after it are bit-identical`);

const W = O.wrap;
chk(O.cost.zShip < 16.67 / 2,
  'THE FRAME COST — turning the floor cache off still leaves half the 60 fps budget spare',
  `${f(O.cost.z1, 3)} ms/frame cached at CAM_Z 1 -> ${f(O.cost.zShip, 3)} ms/frame uncached at ${f(O.testZ)}, ` +
  `${f(O.cost.zShip / O.cost.z1, 2)}x · budget 16.67 ms, gate 8.33 · headless desktop, so this ranks rather than certifies`);

chk(W.wrapIdx >= 0 && W.big === 1 && W.after && W.after.inside,
  'THE TUNNEL WRAP IS A CUT — one frame, and the player is on screen after it',
  W.wrapIdx < 0 ? 'the player never wrapped in 60 frames of walking west on a tunnel row'
  : `wrap on frame ${W.wrapIdx}: player stepped ${f(W.after.dp, 1)} board px, camera cut ${f(W.after.dc, 1)} base px · ` +
    `${W.big} frame of large camera movement in the whole 60-frame trace · ` +
    `he lands at screen (${f(W.after.x, 1)}, ${f(W.after.y, 1)}), inside 0..${f(P.VIEW_W, 0)} x 0..${f(P.VIEW_H, 1)}`);

console.log();
ctl(ctlR.cols > CEIL,
  "the WINDOW check, fed CAM_Z 1 (today's whole-board framing)",
  `${f(ctlR.cols, 1)} columns on screen against a ceiling of ${f(CEIL, 2)} — a column is ` +
  `${f(ctlR.colCss, 2)} CSS px, ${f(100 * ctlR.colCss / A.cell, 0)}% of an atlas cell, and the figure is ${f(ctlR.figCss, 1)} CSS px`);

ctl(O.ctlWrap.peak > TV.peakPl,
  'the OVERSHOOT check, fed a NAIVE camera (lerp at the player, no deadzone, no cut) on the REAL wrap trace',
  `${O.ctlWrap.frames} frames · peak naive camera step ${f(O.ctlWrap.peak, 2)} base px against a player peak of ` +
  `${f(TV.peakPl, 2)} — ${f(O.ctlWrap.peak / TV.peakPl, 1)}x too fast, all of it on the tunnel wrap`);

ctl(O.ctlDead.moved > 0,
  'the DEADZONE check, fed the same naive camera on the SAME one-tile trace',
  `a lerp with no deadzone moved ${f(O.ctlDead.moved, 3)} base px over the identical ${O.ctlDead.frames - 1} frames ` +
  `in which the real camera moved ${f(DZ.moved, 6)} — the check is not passing because nothing was moving`);

console.log();
console.log('  ── THE Z LADDER (measured on the page, not derived) ' + '-'.repeat(27));
console.log('     Z      cols    rows    column     cast cell         the figure    GATE off screen');
console.log('                             CSS px    dev px / CSS px   CSS px        on the route');
for (const [z, m] of Object.entries(O.rungs).sort((a, b) => Number(a[0]) - Number(b[0]))) {
  console.log(`    ${z}   ${f(m.cols, 1).padStart(5)}   ${f(m.rows, 1).padStart(5)}   ` +
    `${f(m.colCss, 1).padStart(6)}    ${f(m.cellDev, 0).padStart(5)} / ${f(m.cellCss, 1).padStart(5)}   ` +
    `${f(m.figCss, 1).padStart(7)}      ${(f(m.gateOffPct, 1) + '%').padStart(6)}` +
    `${Number(z) === O.shippedZ ? '   <- SHIPPED' : ''}${Number(z) === O.testZ && Number(z) !== O.shippedZ ? '   <- measured here' : ''}`);
}

console.log();
console.log('  ── THE FRAME COST — the floor cache is OFF while the camera is live ' + '-'.repeat(12));
console.log(`  render()  ${f(O.cost.z1, 3)} ms/frame at CAM_Z 1 (cached slab)  ->  ${f(O.cost.zShip, 3)} ms/frame at ${f(O.shippedZ)} ` +
            `(slab repainted every frame) — ${f(O.cost.zShip / O.cost.z1, 2)}x, against a 16.67 ms budget at 60 fps`);
console.log('            headless desktop Chrome: this RANKS the two paths, it does not certify a phone');

/* ── THE INTEGER SNAP, ACROSS REAL VIEWPORTS ────────────────────────────────── */
console.log();
console.log('  == THE INTEGER SNAP — a SEPARATE change from the camera, on its own switch ' + '='.repeat(3));
console.log();
console.log('  The camera CANNOT fix crispness: zoom raises the device scale, so a non-integer');
console.log('  upscale gets LARGER with Z, not sharper. HANDOFF:114-117 reads the LOGICAL 13 as');
console.log('  a screen size; measured off the real drawImage it is 2.79-3.03x the 24px atlas.');
console.log();
console.log('  viewport          dscale   Z      UNSNAPPED               SNAPPED           change');
console.log('                                    dev px  x atlas         dev px  x atlas');
for (const v of SNAP) {
  for (const [z, m] of Object.entries(v.rungs).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    const nm = z === LADDER[0].toFixed(2) ? v.vp.padEnd(16) : ''.padEnd(16);
    const ds = z === LADDER[0].toFixed(2) ? f(v.dscale, 3).padStart(6) : ''.padStart(6);
    const d = m.onDev / m.offDev - 1;
    console.log(`  ${nm}${ds}   ${z}   ${f(m.offDev, 2).padStart(6)}  ${f(m.offScale, 4).padStart(6)}x` +
      `        ${f(m.onDev, 2).padStart(6)}  ${f(m.onScale, 4).padStart(6)}x   ` +
      `${(d >= 0 ? '+' : '') + f(100 * d, 1)}%`);
  }
}
console.log();
console.log('  RUN LENGTHS — how wide each of the 24 source columns lands, derived from the');
console.log('  MEASURED destination rect and the nearest-neighbour rule (not read back off px):');
for (const v of SNAP) {
  const m = v.rungs[LADDER[0].toFixed(2)];
  console.log(`    ${v.vp.padEnd(16)} unsnapped  ${m.offRuns}`);
  console.log(`    ${''.padEnd(16)} snapped    ${m.onRuns}`);
}
console.log();
const desk = SNAP.filter((v) => v.vp.startsWith('desktop'));
const phone = SNAP.filter((v) => !v.vp.startsWith('desktop'));
const worstPhone = Math.max(...phone.map((v) => Math.abs(v.rungs[LADDER[0].toFixed(2)].onDev / v.rungs[LADDER[0].toFixed(2)].offDev - 1)));
const worstDesk = Math.max(...desk.map((v) => Math.abs(v.rungs[LADDER[0].toFixed(2)].onDev / v.rungs[LADDER[0].toFixed(2)].offDev - 1)));
console.log(`  VERDICT, MEASURED: on the three PHONES the snap moves the sprite by at most ` +
            `${f(100 * worstPhone, 1)}% and lands it on an exact pixel grid — a strict win.`);
console.log(`  At DPR 1 it moves it by up to ${f(100 * worstDesk, 1)}%, because 13 x dscale / 24 sits near 1.4 there —`);
console.log('  halfway between 1x and 2x, the worst place on the number line. There is no snap that is');
console.log("  right at 1.4. THAT is why CAST_SNAP ships FALSE: it is Tim's call, not this file's.");
const bnd = (n) => `${f(n, 3)}`;
{
  const dh = SNAP[0].drawH, cell = O.atlas.cell;
  console.log();
  console.log('  WHERE IT CHANGES ITS MIND — the snap picks round(13 x dscale / 24), so the boundaries');
  console.log(`  are dscale = ${bnd(1.5 * cell / dh)} (1x|2x), ${bnd(2.5 * cell / dh)} (2x|3x), ${bnd(3.5 * cell / dh)} (3x|4x).`);
  for (const v of SNAP) {
    const n = Math.round(v.drawH * v.dscale / cell);
    console.log(`    ${v.vp.padEnd(16)} dscale ${f(v.dscale, 3).padStart(6)} -> ${n}x` +
      (v.vp.startsWith('desktop') ? '   (a DPR-1 board maxes at 524 CSS px = dscale 2.594, so DPR 1 is ALWAYS 1x — it never jumps, it is just small)' : ''));
  }
}

const OW = O.offWindow;
console.log();
console.log("  ── WHAT LEAVES THE WINDOW — reported, NOT gated (Tim's calls) " + '-'.repeat(17));
console.log(`  THE GATE     off screen for ${f(OW.gateOffPct, 1)}% of the ${OW.pathLen}-tile spawn->GATE route ` +
            `(${OW.gateFrames - OW.gateSeen} of ${OW.gateFrames} frames). No indicator exists and none was built.`);
console.log(`  THE WARDEN   the bolt's spawn point is off the canvas from ${f(OW.spawnOffPct, 1)}% of the ` +
            `${OW.spawnN} open tiles (${OW.spawnN - OW.spawnIn}), measured with the camera CENTRED on the player`);
console.log();
console.log(`  renders  ${written.length} PNGs. z*.png are ${O.shot.devW}x${O.shot.devH} — the TRUE DEVICE PIXELS, ${P.dpr}x life size at 100%.`);
console.log(`           ATSIZE-*.png are ${Math.round(O.shot.cssW)}x${Math.round(O.shot.cssH)} — the size the phone hands your EYE. Judge on those (HANDOFF lesson 2).`);
console.log(`           player on tile ${O.shot.anchor.col},${O.shot.anchor.row} · hunter on ${O.shot.hunter.col},${O.shot.hunter.row} — both asserted open`);
for (const p of written) console.log('           ' + p);
console.log();
if (FAIL.length) console.log(`  ${FAIL.length} FAILED: ${FAIL.join(' · ')}`);
if (BLIND.length) console.log(`  ${BLIND.length} CONTROL(S) DID NOT GO RED — this probe is blind: ${BLIND.join(' · ')}`);
if (!FAIL.length && !BLIND.length) console.log('  ALL GREEN, AND EVERY CONTROL WENT RED');
console.log();
process.exit(FAIL.length || BLIND.length ? 1 : 0);
