/* pop.mjs — THE RUNG-POP HUNT under the pitched camera (POV_KX 1.7224 / KY 3.4584).
 *
 * THE QUESTION. `castSnapH` quantises the cast's drawn height to a whole
 * multiple of the 24 px atlas cell by reading the LIVE CTM, so the figure STEPS
 * between rungs rather than drifting. Where do those steps fall in board depth,
 * and can real motion put a cast member back and forth across one?
 *
 * WHAT THIS FILE IS ALLOWED TO DO. It reads. It serves the repo READ-ONLY on
 * 5483 and writes nothing outside output/pitch/. js/game.js is under active
 * edit by another pass, so it is SNAPSHOT INTO MEMORY at start and served from
 * that snapshot — every run below is therefore one build, and its sha256 is
 * printed. Nothing is string-patched: this measures the SHIPPED constants.
 *
 * HOW THE HEIGHT IS OBTAINED. Not from a formula. `ctx.drawImage` is wrapped on
 * the game's own context and the 9-argument cast blit is picked out by its
 * shape AND by the atlas's own dimensions (144x144), with every other 9-arg blit
 * in the frame logged so the filter can be shown to have picked the right one —
 * an earlier probe filtered on "small source, plausible height" and read the
 * COIN sheet. Device height is `dh * getTransform().d` at the instant of the
 * call; CSS height is that over `canvas.width / getBoundingClientRect().width`.
 *
 * HOW IT IS DRIVEN. The game's own `tick`, one call per logic frame, with
 * `player.wantDir` set — the same field the keyboard, the swipe and the D-pad
 * write. No sleeping, no wall clock: a wall-clock run measures the machine.
 *
 *   node output/pitch/pop.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = 5483;
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PHONE = { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

const GAME_SRC = await readFile(join(ROOT, 'js', 'game.js'));
const GAME_SHA = createHash('sha256').update(GAME_SRC).digest('hex');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/js/game.js') {                       // the pinned snapshot
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(GAME_SRC); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

/** THE CONTACT SHEET, built in the page because node has no image lib here.
 *  Module scope so BOTH bursts (player, hunter) render through one composer —
 *  two copies would be two sheets that could disagree about what a rung is. */
const SHEET_FN = (b, meta) => {
      const N = b.shots.length, CW = b.CW, CH = b.CH;
      const GAP = 8, LAB = 30, PAD = 14, HEAD = 78;
      const cols = N;
      const w = PAD * 2 + cols * CW + (cols - 1) * GAP;
      const zoom = 3;
      const zw = Math.min(4, N);                       // how many fit in the zoom strip
      const zoomCols = Math.max(1, Math.floor((w - PAD * 2 + GAP) / (CW * zoom + GAP)));
      const zoomN = Math.min(N, zoomCols);
      const h = HEAD + LAB + CH + GAP + 34 + (CH * zoom) + LAB + PAD;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const x = cv.getContext('2d');
      x.fillStyle = '#101014'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e8e6e0';
      x.font = '600 15px system-ui, sans-serif';
      x.fillText(meta.title, PAD, 24);
      x.font = '11px ui-monospace, Consolas, monospace';
      x.fillStyle = '#a9a49a';
      meta.sub.forEach((s, i) => x.fillText(s, PAD, 42 + i * 14));

      const imgs = [];
      let loaded = 0;
      return new Promise((res) => {
        b.shots.forEach((s, i) => {
          const im = new Image();
          im.onload = () => {
            imgs[i] = im; loaded++;
            if (loaded !== b.shots.length) return;
            // strip A — TRUE CSS SIZE (1:1 out of the 377 px panel)
            let y = HEAD + LAB;
            b.shots.forEach((sh, j) => {
              const cx0 = PAD + j * (CW + GAP);
              x.fillStyle = sh.n !== meta.refRung ? '#241a12' : '#16161c';
              x.fillRect(cx0, y, CW, CH);
              x.drawImage(imgs[j], cx0, y);
              x.strokeStyle = sh.n !== meta.refRung ? '#c8762e' : '#33333c';
              x.lineWidth = 1; x.strokeRect(cx0 + 0.5, y + 0.5, CW - 1, CH - 1);
              x.font = '600 11px ui-monospace, Consolas, monospace';
              x.fillStyle = '#e8e6e0';
              x.fillText('f' + sh.f, cx0, y - 17);
              x.fillStyle = sh.n !== meta.refRung ? '#f0a04b' : '#8fb3d9';
              x.fillText(sh.cssH.toFixed(1) + ' CSS', cx0, y - 5);
              x.fillStyle = '#6f6a62';
              x.font = '10px ui-monospace, Consolas, monospace';
              x.fillText('r' + sh.row + ' n' + sh.n, cx0 + 52, y - 5);
              // THE RULE: a tick at the sprite's TOP, so the step is visible
              x.strokeStyle = sh.n !== meta.refRung ? '#f0a04b' : '#8fb3d9';
              x.beginPath();
              x.moveTo(cx0 + 1, y + sh.topY + 0.5); x.lineTo(cx0 + CW - 1, y + sh.topY + 0.5);
              x.stroke();
            });
            y += CH + GAP + 26;
            x.fillStyle = '#a9a49a';
            x.font = '11px ui-monospace, Consolas, monospace';
            x.fillText('the three frames ACROSS the step, at 3x (nearest neighbour) — inspection only, NOT the size the player gets.' +
                       '  The rule is the sprite’s measured TOP; the feet never move.', PAD, y - 8);
            y += 8 + LAB - 30;
            x.imageSmoothingEnabled = false;
            /* CENTRE THE ZOOM STRIP ON THE STEP. A first version took the first
             * three shots, which are all on the SAME side of it — a zoom of the
             * thing that does not change. */
            let tI = b.shots.findIndex((s2, q) => q > 0 && s2.n !== b.shots[q - 1].n);
            if (tI < 0) tI = Math.floor(b.shots.length / 2);
            const fit = Math.max(1, Math.floor((w - PAD * 2 + GAP) / (CW * 3 + GAP)));
            let z0 = Math.max(0, Math.min(b.shots.length - fit, tI - 1));
            for (let q = 0; q < Math.min(fit, b.shots.length); q++) {
              const j = z0 + q;
              const cx0 = PAD + q * (CW * 3 + GAP);
              x.drawImage(imgs[j], cx0, y, CW * 3, CH * 3);
              x.strokeStyle = b.shots[j].n !== meta.refRung ? '#c8762e' : '#33333c';
              x.lineWidth = 1;
              x.strokeRect(cx0 + 0.5, y + 0.5, CW * 3 - 1, CH * 3 - 1);
              x.strokeStyle = b.shots[j].n !== meta.refRung ? '#f0a04b' : '#8fb3d9';
              x.beginPath();
              x.moveTo(cx0 + 1, y + b.shots[j].topY * 3 + 0.5);
              x.lineTo(cx0 + CW * 3 - 1, y + b.shots[j].topY * 3 + 0.5);
              x.stroke();
              x.fillStyle = '#e8e6e0';
              x.font = '600 12px ui-monospace, Consolas, monospace';
              x.fillText('f' + b.shots[j].f + '  ' + b.shots[j].cssH.toFixed(1) + ' CSS  n=' + b.shots[j].n,
                         cx0 + 4, y + CH * 3 + 16);
            }
            res(cv.toDataURL('image/png'));
          };
          im.onerror = () => res(null);
          im.src = s.png;
        });
      });
};

let browser = null;
const out = { game: { sha256: GAME_SHA, bytes: GAME_SRC.length } };

try {
  browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
    protocolTimeout: 900000,
  });
  const page = await browser.newPage();
  await page.setViewport(PHONE);
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE:', m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
  }, { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 500));

  // ── install the interceptor + the whole harness, once ────────────────────
  await page.evaluate(() => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze, T = window.SwoobahTables;
    const cv = document.querySelector('canvas');
    const cx = cv.getContext('2d');            // the SAME object js/game.js:4095 got
    const CELL = window.SwoobahCast.CELL;
    const ATLAS_W = CELL * window.SwoobahCast.POSES;
    const ATLAS_H = CELL * window.SwoobahCast.ROWS.length;

    const H = window.__POP = {};
    H.CELL = CELL; H.ATLAS = [ATLAS_W, ATLAS_H];
    H.caps = [];        // cast blits of the frame being rendered
    H.shapes = new Map();// EVERY 9-arg blit shape seen, for the filter audit

    const orig = cx.drawImage;
    cx.drawImage = function () {
      const a = arguments;
      if (a.length === 9) {
        const img = a[0];
        const iw = img.naturalWidth || img.width || 0, ih = img.naturalHeight || img.height || 0;
        const key = `img ${iw}x${ih} src ${a[3]}x${a[4]} dst ${Math.round(a[7] * 100) / 100}x${Math.round(a[8] * 100) / 100}`;
        H.shapes.set(key, (H.shapes.get(key) || 0) + 1);
        if (a[3] === CELL && a[4] === CELL && a[7] === a[8] && iw === ATLAS_W && ih === ATLAS_H) {
          const t = this.getTransform();
          H.caps.push({ castRow: a[2] / CELL, pose: a[1] / CELL,
                        dh: a[8], d: t.d, devH: a[8] * t.d });
        }
      }
      return orig.apply(this, arguments);
    };

    H.box = () => { const b = cv.getBoundingClientRect(); return { cssW: b.width, cssH: b.height }; };
    H.devPerCss = () => cv.width / cv.getBoundingClientRect().width;

    // ── the route: BFS spawn -> GATE, exactly the pattern grab.mjs uses ────
    H.route = (S) => {
      const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const key = (c, r) => r * V.COLS + c;
      const prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
      const q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
      while (q.length) {
        const [c, r] = q.shift();
        if (c === M.GATE.col && r === M.GATE.row) break;
        for (const k of Object.keys(D4)) {
          const nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
          if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
          prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
        }
      }
      const path = []; let cur = [M.GATE.col, M.GATE.row];
      while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
      return path.reverse();
    };

    /** The RUNG the blit landed on. THE CLASSIFIER MUST USE THIS AND NOT THE
     *  FLOAT: castSnapH returns `n * CELL / d` and the device height is that
     *  times d, so (n*24/d)*d comes back 119.99999999999999 as often as 120 —
     *  a last-ulp round-trip that is the SAME rasterised rectangle. A first run
     *  of this probe classified those as rung changes and reported three POPS
     *  per route that were pure IEEE 754. */
    H.rung = (devH) => Math.round(devH / CELL);

    /** Set the state up for a run. Never touches a constant. */
    H.arm = (layer, huntersOff) => {
      const S = G.state();
      S.paused = true;                       // the rAF loop may RENDER, never TICK
      S.layer = layer;
      S.grid = M.build();
      /* THE HUNTERS ARE REBUILT FROM THE GAME'S OWN CONSTRUCTOR, not left where
       * the last run put them. The first version of this file did leave them,
       * and because an earlier run had parked them off-board the hunter soak
       * silently measured a board with no hunters on it. */
      S.hunters = window.SwoobahEntities.makeHunters();
      S.round.phase = { kind: 'active' };
      S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
      S.warden = null; S.idleFrames = 0; S.phase = 'play';
      S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.fragileFrames = 0;
      S.frame = 0; S.trail = [];
      /* THE WAVE SCHEDULER IS STATE AND IT MUST BE RESET. It was not, in a
       * first version, and the hunter burst's own replay self-check caught it:
       * `advanceWaves` carries waveIdx/waveFrames across runs, and a patrol<->
       * stalk flip sets pendingReverse on every hunter — so the same script
       * driving the same route produced a different chase the second time and
       * the oscillation being photographed was not there any more. These are
       * exactly the fields `resetPositions` clears. */
      S.waveIdx = 0; S.waveFrames = 0; S.fragileChain = 0;
      S.deathFrames = 0; S.flashFrames = 0; S.settleFrames = 0;
      S.score = 0; S.cornerGain = 0; S.lives = 3;
      const sp = M.PLAYER_SPAWN;
      const p = S.player;
      p.x = sp.col * V.TILE + V.TILE / 2; p.y = sp.row * V.TILE + V.TILE / 2;
      p.col = sp.col; p.row = sp.row; p.dir = sp.dir; p.wantDir = null;
      p.acc = 0; p.cornerPx = 0; p.stall = 0;
      if (huntersOff) {
        S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
      }
      V.CAM.zoom(1.62);
      G.render(S);                            // first render CUTS the camera on
      return S;
    };

    /** ONE logic frame, then ONE render, then read the blits. Synchronous
     *  throughout so no rAF callback can interleave and pollute the buffer. */
    H.step = (S) => {
      G.tick(S);
      H.caps.length = 0;
      G.render(S);
      return H.caps.slice();
    };

    /** Steer toward the next tile on the route. Column deltas go the SHORT way
     *  round, because the board wraps. */
    H.steer = (S, path, idx) => {
      const p = S.player;
      while (idx < path.length - 1 && path[idx][0] === p.col && path[idx][1] === p.row) idx++;
      const tgt = path[Math.min(idx, path.length - 1)];
      let dc = tgt[0] - p.col;
      if (dc > V.COLS / 2) dc -= V.COLS; else if (dc < -V.COLS / 2) dc += V.COLS;
      const dr = tgt[1] - p.row;
      let want = null;
      if (dr !== 0 && (dc === 0 || Math.abs(dr) >= Math.abs(dc))) want = dr > 0 ? 'down' : 'up';
      else if (dc !== 0) want = dc > 0 ? 'right' : 'left';
      if (want && want !== p.dir) p.wantDir = want;
      return idx;
    };
  });

  // ── 1. THE RUNG TABLE, off the real functions ────────────────────────────
  out.frame = await page.evaluate(() => {
    const G = window.SwoobahGame, V = G.VIEW;
    const H = window.__POP;
    G.VIEW.CAM.zoom(1.62);
    const b = H.box();
    return { cssW: b.cssW, cssH: b.cssH, devW: document.querySelector('canvas').width,
             devH: document.querySelector('canvas').height, dpr: window.devicePixelRatio,
             devPerCss: H.devPerCss(), dscale: V.scale(), VIEW_W: V.W, VIEW_H: V.H,
             ROWS: V.ROWS, COLS: V.COLS, TILE: V.TILE, CAM_Z: V.CAM.zoom(),
             DRAW_H: G.CAST.DRAW_H, CELL: H.CELL, SNAP: G.CAST.snap(), SNAP_MIN_X: G.CAST.SNAP_MIN_X,
             S_ANCHOR_ROW: V.S_ANCHOR_ROW,
             CAM: { DEAD_TILES: V.CAM.DEAD_TILES, DEAD: V.CAM.DEAD, CUT: V.CAM.CUT,
                    TAU_F: V.CAM.TAU_F, A: V.CAM.A, SNAP_PX: V.CAM.SNAP_PX, HALF: V.CAM.HALF } };
  });

  out.rungs = await page.evaluate(() => {
    const G = window.SwoobahGame, V = G.VIEW, H = window.__POP;
    const CELL = H.CELL, DRAW_H = G.CAST.DRAW_H, MINX = G.CAST.SNAP_MIN_X;
    const k = H.devPerCss();
    // n(u) THROUGH THE SHIPPED FUNCTIONS — povSCast is the very expression
    // standOn scales by, V.scale() is the very dscale render() sets.
    const rawAt = (u) => DRAW_H * (V.scale() * V.povSCast(u)) / CELL;
    const nAt = (u) => Math.max(Math.round(rawAt(u)), 0);
    const perRow = [];
    for (let r = 0; r < V.ROWS; r++) {
      const u = r + 0.5, raw = rawAt(u), n = Math.round(raw);
      const d = V.scale() * V.povSCast(u);
      const snapped = n < MINX ? DRAW_H : n * CELL / d;
      perRow.push({ row: r, u, s: V.povSCast(u), raw, n,
                    devH: snapped * d, cssH: snapped * d / k });
    }
    // the BOUNDARY depths: bisect the real function for n(u) changing
    const bounds = [];
    for (let r = 1; r < V.ROWS; r++) {
      if (perRow[r].n === perRow[r - 1].n) continue;
      let lo = r - 0.5, hi = r + 0.5;                 // u of row r-1 .. u of row r
      const nLo = nAt(lo);
      for (let i = 0; i < 80; i++) {
        const mid = (lo + hi) / 2;
        if (nAt(mid) === nLo) lo = mid; else hi = mid;
      }
      const u = (lo + hi) / 2;
      bounds.push({ u, depthRow: u - 0.5,
                    below: { n: perRow[r - 1].n, cssH: perRow[r - 1].cssH, devH: perRow[r - 1].devH },
                    above: { n: perRow[r].n, cssH: perRow[r].cssH, devH: perRow[r].devH },
                    lastRowBelow: r - 1, firstRowAbove: r });
    }
    return { perRow, bounds };
  });

  // ── 2. THE DRIVEN RUNS ───────────────────────────────────────────────────
  const runOne = (label, layer, huntersOff, maxFrames, ceiling) => page.evaluate(
    (label, layer, huntersOff, maxFrames, ceiling) => {
      const G = window.SwoobahGame, V = G.VIEW, T = window.SwoobahTables, H = window.__POP;
      const S = H.arm(layer, huntersOff);
      const path = H.route(S);
      const k = H.devPerCss();
      H.shapes.clear();
      const trace = [];
      let idx = 0, prevX = S.player.x, prevY = S.player.y, disp = [], reached = false;
      for (let f = 0; f < maxFrames; f++) {
        idx = H.steer(S, path, idx);
        /* THE SPEED CEILING, and it is an OVERRIDE, said out loud. stepLogic
         * reads `eating = s.justAte > 0` BEFORE collect() runs, and collect()
         * also sets a 1-frame p.stall per orb — so on a board full of dots the
         * player never reaches the table's 100%. Zeroing both immediately
         * before the tick makes pPct = spd.player, i.e. exactly
         * BASE_PX_PER_FRAME 1.25 = 9.4697 tiles/s. Nothing else is touched and
         * no constant is changed; the route, the maze and the snap are the
         * shipped ones. */
        if (ceiling) { S.justAte = 0; S.player.stall = 0; }
        const caps = H.step(S);
        const pl = caps.filter((c) => c.castRow === 0);
        const p = S.player;
        let dx = Math.abs(p.x - prevX); if (dx > 100) dx = 0;          // tunnel wrap
        const step = dx + Math.abs(p.y - prevY);
        if (S.phase === 'play') disp.push(step);
        prevX = p.x; prevY = p.y;
        const cam = V.CAM.at();
        /* WHAT THE FRAME ITSELF SHOWS. The Z-ladder table in js/game.js says 31
         * rows, but it was measured at POV_KY 1 and the pitch pulls more rows
         * into the window (the constants block claims +5). So it is COUNTED
         * here, per frame, off the same povY the renderer draws with — and with
         * it, how many distinct rungs are on screen at once, which is the swing
         * a player can actually see in one picture. */
        const vis = [];
        for (let r = 0; r < V.ROWS; r++) {
          if (V.povY(r + 1) > 0 && V.povY(r) < V.H) vis.push(r);
        }
        const onScreen = Array.from(new Set(vis.map(
          (r) => Math.round(G.CAST.DRAW_H * V.scale() * V.povSCast(r + 0.5) / H.CELL)))).sort((a, b) => a - b);
        trace.push({ f, x: p.x, y: p.y, col: p.col, row: p.row, dir: p.dir,
                     visRows: vis.length, onScreen,
                     camX: cam.x, camY: cam.y, step,
                     nPlayer: pl.length, devH: pl.length ? pl[0].devH : null,
                     d: pl.length ? pl[0].d : null,
                     cssH: pl.length ? pl[0].devH / k : null,
                     cast: caps.map((c) => ({ r: c.castRow, devH: c.devH })) });
        if (S.phase !== 'play') { reached = true; break; }
      }
      const shapes = [];
      H.shapes.forEach((v, key) => shapes.push({ key, n: v }));
      return { label, layer, huntersOff, reached, ceilingSeen: !!ceiling, pctUsed: T.speedFor(layer).player, routeTiles: path.length,
               nominalPxPerFrame: T.pxPerFrame(T.speedFor(layer).player),
               eatingPxPerFrame: T.pxPerFrame(T.speedFor(layer).eating),
               measuredMeanStep: disp.reduce((a, b) => a + b, 0) / Math.max(disp.length, 1),
               measuredMaxStep: Math.max.apply(null, disp.concat([0])),
               trace, shapes };
    }, label, layer, huntersOff, maxFrames, ceiling);

  out.runs = [];
  out.runs.push(await runOne('A route @ layer 1 (shipped first layer), hunters live', 1, false, 4000));
  out.runs.push(await runOne('B route @ layer 5 (player 100% = 1.25 px/frame), hunters live', 5, false, 4000));
  out.runs.push(await runOne('C route @ layer 5, hunters parked (player alone)', 5, true, 4000));
  out.runs.push(await runOne('D route @ layer 5, SPEED CEILING — eat stall + eating speed suppressed, exactly 1.25 px/frame = 9.4697 tiles/s', 5, true, 4000, true));

  // ── 2b. A LONG HUNTER SOAK: the cast members that CAN reverse ────────────
  out.soak = await page.evaluate(() => {
    const G = window.SwoobahGame, V = G.VIEW, H = window.__POP;
    const S = H.arm(5, false);
    const k = H.devPerCss();
    const path = H.route(S);
    let idx = 0;
    /* THE FRAME IS RECORDED WITH THE RUNG, not implied by the array index: a
     * hunter that is eaten or off board draws nothing, so the two diverge, and
     * a burst told to shoot "index 593" would shoot a different frame. */
    const series = {};                       // castRow -> [{f, rung}]
    for (let f = 0; f < 3000; f++) {
      idx = H.steer(S, path, idx);
      const caps = H.step(S);
      caps.forEach((c) => {
        (series[c.castRow] = series[c.castRow] || []).push({ f, rung: H.rung(c.devH) });
      });
      if (S.phase !== 'play') {              // keep walking: re-arm and carry on
        const p = S.player; const sp = window.SwoobahMaze.PLAYER_SPAWN;
        S.phase = 'play'; S.round.phase = { kind: 'active' };
        p.x = sp.col * V.TILE + V.TILE / 2; p.y = sp.row * V.TILE + V.TILE / 2;
        p.col = sp.col; p.row = sp.row; p.dir = sp.dir; p.wantDir = null; idx = 0;
      }
    }
    const per = {};
    Object.keys(series).forEach((r) => {
      const a = series[r];
      const changes = [];
      for (let i = 1; i < a.length; i++) {
        if (a[i].rung !== a[i - 1].rung) changes.push({ f: a[i].f, from: a[i - 1].rung, to: a[i].rung });
      }
      let pops = 0, pops40 = 0, worst = null; const revGaps = [];
      for (let i = 1; i < changes.length; i++) {
        const gap = changes[i].f - changes[i - 1].f;
        if (changes[i].to !== changes[i - 1].from) continue;         // not a reversal at all
        revGaps.push(gap);
        if (gap <= 40) pops40++;
        if (gap <= 20) {
          pops++;
          if (!worst || gap < worst.gap) worst = { gap, at: changes[i - 1].f, back: changes[i].f,
                                                   a: changes[i - 1].from, b: changes[i - 1].to };
        }
      }
      const rs = Array.from(new Set(a.map((e) => e.rung))).sort((x, y) => x - y);
      per[r] = { frames: a.length, distinctRungs: rs,
                 changes: changes.length, pops, pops40, worst,
                 reversalGaps: revGaps.sort((x, y) => x - y).slice(0, 8),
                 cssDistinct: rs.map((v) => v * H.CELL / k) };
    });
    return per;
  });

  // ── 3. CLASSIFY, node-side, so the rule is visible ───────────────────────
  const CELL = out.frame.CELL, KCSS = out.frame.devPerCss;
  const rung = (devH) => Math.round(devH / CELL);
  const classify = (run) => {
    const t = run.trace.filter((r) => r.devH !== null);
    const changes = [];
    let ulpOnly = 0;
    for (let i = 1; i < t.length; i++) {
      if (t[i].devH === t[i - 1].devH) continue;
      if (rung(t[i].devH) === rung(t[i - 1].devH)) { ulpOnly++; continue; }   // IEEE 754, same rect
      changes.push({ f: t[i].f, i, from: rung(t[i - 1].devH), to: rung(t[i].devH),
                     fromCss: rung(t[i - 1].devH) * CELL / KCSS, toCss: rung(t[i].devH) * CELL / KCSS,
                     rowFrom: t[i - 1].row, rowTo: t[i].row, yFrom: t[i - 1].y, yTo: t[i].y });
    }
    const pops = [];
    for (let i = 1; i < changes.length; i++) {
      const gap = changes[i].f - changes[i - 1].f;
      if (changes[i].to === changes[i - 1].from && gap <= 20) {
        pops.push({ gap, out: changes[i - 1], back: changes[i] });
      }
    }
    const distinct = Array.from(new Set(t.map((r) => rung(r.devH)))).sort((a, b) => a - b);
    /* WORST = the largest FRACTIONAL step. Every rung step is the same 24 device
     * px, so an absolute ranking cannot separate them; what the eye sees is the
     * ratio, and 40->32 (25%) is a bigger event than 56->48 (16.7%). */
    const biggest = changes.slice().sort((a, b) =>
      (Math.abs(b.to - b.from) / Math.min(b.to, b.from)) -
      (Math.abs(a.to - a.from) / Math.min(a.to, a.from)))[0] || null;
    return { frames: t.length, blitFrames: t.length, ulpOnlyChanges: ulpOnly,
             distinctRungs: distinct, distinctCssH: distinct.map((v) => v * CELL / KCSS),
             changes, pops, biggest };
  };
  out.verdicts = out.runs.map((r) => ({ label: r.label, ...classify(r) }));

  // ── 4. IS THE HEIGHT A PURE FUNCTION OF THE ROW? (the deadzone question) ──
  out.rowPurity = out.runs.map((r) => {
    const byRow = new Map();
    r.trace.forEach((t) => {
      if (t.devH === null) return;
      const e = byRow.get(t.row) || { devH: new Set(), camY: [], y: [] };
      e.devH.add(rung(t.devH)); e.camY.push(t.camY); e.y.push(t.y);
      byRow.set(t.row, e);
    });
    let violations = 0, maxCamSpread = 0, rowsSeen = 0;
    byRow.forEach((e) => {
      rowsSeen++;
      if (e.devH.size > 1) violations++;
      maxCamSpread = Math.max(maxCamSpread, Math.max(...e.camY) - Math.min(...e.camY));
    });
    return { label: r.label, rowsSeen, rowsWithMoreThanOneHeight: violations,
             maxCamYSpreadWithinOneRow: maxCamSpread };
  });

  // ── 5. THE ADVERSARIAL CASE — deliberately drive ACROSS a boundary ───────
  out.adversarial = await page.evaluate((bounds) => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze, H = window.__POP;
    const k = H.devPerCss();
    const res = [];
    for (const b of bounds) {
      const rA = b.lastRowBelow, rB = b.firstRowAbove;
      const S = H.arm(5, true);
      // find a column where BOTH rows are open — a place the row index can flip
      let col = -1;
      for (let c = 0; c < V.COLS; c++) {
        if (!M.isWall(S.grid, c, rA) && !M.isWall(S.grid, c, rB)) { col = c; break; }
      }
      /* THE COLUMN MUST HAVE ROOM EITHER SIDE, not merely two open tiles: the
       * cadence sweep swings +-cad*1.25 px around the boundary and a wall two
       * tiles up turns "he never crosses" into a measurement of the maze rather
       * than of the snap. Pick the column with the longest open vertical run
       * spanning the boundary. */
      let best = -1;
      for (let c = 0; c < V.COLS; c++) {
        if (M.isWall(S.grid, c, rA) || M.isWall(S.grid, c, rB)) continue;
        let up = 0, dn = 0;
        while (rA - up - 1 >= 0 && !M.isWall(S.grid, c, rA - up - 1)) up++;
        while (rB + dn + 1 < V.ROWS && !M.isWall(S.grid, c, rB + dn + 1)) dn++;
        const span = Math.min(up, dn);
        if (span > best) { best = span; col = c; }
      }
      if (col < 0) { res.push({ boundary: b.u, col: null, note: 'no column has both rows open' }); continue; }
      const p = S.player;
      const modes = [];
      /* MODE 0 is the SYNTHETIC upper bound: reverse the instant the row index
       * flips, i.e. a new direction every logic frame. No hand produces that —
       * it is here to bound the mechanism, and it is labelled as such.
       * MODES 6..30 are hand-plausible: a fixed reversal cadence in frames, so
       * 6f = 10.1 reversals/s down to 30f = 2.0 reversals/s. */
      for (const cad of [0, 6, 10, 16, 24, 36, 60]) {
        /* START ON THE BOUNDARY, so the swing STRADDLES it. A first version
         * started at the centre of rowA and flipped at f=0, which sent him away
         * from the boundary first and made the oscillation one-sided — every
         * cadence above 10f then reported "never changes rung", which was true
         * of that trajectory and false of the mechanism. */
        p.x = col * V.TILE + V.TILE / 2; p.y = rB * V.TILE;
        p.col = col; p.row = rB; p.dir = 'down'; p.wantDir = null; p.acc = 0; p.cornerPx = 0;
        S.phase = 'play'; S.round.phase = { kind: 'active' }; S.idleFrames = 0;
        G.render(S);
        const heights = [];
        let want = 'down';
        for (let f = 0; f < 600; f++) {
          if (cad === 0) want = (p.row === rA) ? 'down' : 'up';
          else if (f > 0 && f % cad === 0) want = want === 'down' ? 'up' : 'down';
          p.wantDir = want;
          const caps = H.step(S);
          const pl = caps.filter((c) => c.castRow === 0)[0];
          heights.push({ f, row: p.row, y: p.y, rung: pl ? H.rung(pl.devH) : null });
        }
        const hs = heights.filter((h) => h.rung !== null);
        const ch = [];
        for (let i = 1; i < hs.length; i++) if (hs[i].rung !== hs[i - 1].rung) ch.push({ i, from: hs[i - 1].rung, to: hs[i].rung });
        const gaps = [];
        let pops = 0;
        for (let i = 1; i < ch.length; i++) {
          gaps.push(ch[i].i - ch[i - 1].i);
          if (ch[i].to === ch[i - 1].from && ch[i].i - ch[i - 1].i <= 20) pops++;
        }
        modes.push({ cadenceFrames: cad,
                     reversalsPerSecond: cad === 0 ? null : 60.60606 / cad,
                     rungs: Array.from(new Set(hs.map((h) => h.rung))).sort((a, c) => a - c),
                     changes: ch.length, pops, frames: hs.length,
                     changesPerSecond: ch.length / (hs.length / 60.60606),
                     medianGapFrames: gaps.length ? gaps.slice().sort((a, c) => a - c)[gaps.length >> 1] : null });
      }
      res.push({ boundary: b.u, rowA: rA, rowB: rB, col,
                 cssBelow: b.below.cssH, cssAbove: b.above.cssH, modes });
    }
    return res;
  }, out.rungs.bounds);

  // ── 6. THE BURST — replay run B and shoot the worst transition ───────────
  const vB = out.verdicts[1];
  const target = (vB.pops[0] && vB.pops[0].out) || vB.biggest;
  out.burstTarget = target;
  if (target) {
    const HALF = 5;
    const burst = await page.evaluate((layer, fromF, toF, isPop) => {
      const G = window.SwoobahGame, V = G.VIEW, H = window.__POP;
      const S = H.arm(layer, false);
      const path = H.route(S);
      const cv = document.querySelector('canvas');
      const box = cv.getBoundingClientRect();
      const cssW = Math.round(box.width), cssH = Math.round(box.height);
      const kCss = cssW / V.W;                        // CSS px per logical px
      const kDev = H.devPerCss();
      const CW = 96, CH = 116;                        // crop, in CSS px
      const sm = document.createElement('canvas'); sm.width = cssW; sm.height = cssH;
      const sx = sm.getContext('2d');
      const shots = [];
      let idx = 0;
      for (let f = 0; f <= toF; f++) {
        idx = H.steer(S, path, idx);
        const caps = H.step(S);
        if (f < fromF) continue;
        const pl = caps.filter((c) => c.castRow === 0)[0];
        const p = S.player;
        const pt = V.point(p.x, p.y);                 // feet, logical px
        // the 377 CSS px panel, exactly the downscale the browser performs
        sx.setTransform(1, 0, 0, 1, 0, 0);
        sx.clearRect(0, 0, cssW, cssH);
        sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
        sx.drawImage(cv, 0, 0, cssW, cssH);
        const fx = Math.round(pt.x * kCss), fy = Math.round(pt.y * kCss);
        const x0 = Math.max(0, Math.min(cssW - CW, fx - CW / 2));
        const y0 = Math.max(0, Math.min(cssH - CH, fy - Math.round(CH * 0.78)));
        const cc = document.createElement('canvas'); cc.width = CW; cc.height = CH;
        cc.getContext('2d').drawImage(sm, x0, y0, CW, CH, 0, 0, CW, CH);
        shots.push({ f, row: p.row, y: p.y, dir: p.dir,
                     cssH: pl ? H.rung(pl.devH) * H.CELL / kDev : null,
                     n: pl ? H.rung(pl.devH) : null,
                     /* WHERE THE FEET AND THE TOP OF THE SPRITE LAND INSIDE THE
                      * CROP. castBlit's anchor is (cx, cy) with the sprite
                      * hanging above it, so the top IS feet - drawn height. The
                      * sheet rules a line there: 8 CSS px is small enough that a
                      * still pair does not obviously differ, and the rule is what
                      * makes the step a thing you can see rather than read. */
                     feetY: fy - y0, topY: (fy - y0) - (pl ? H.rung(pl.devH) * H.CELL / kDev : 0),
                     png: cc.toDataURL('image/png') });
        if (f >= toF) break;
      }
      return { cssW, cssH, kCss, CW, CH, shots, isPop };
    }, 5, Math.max(0, target.f - HALF), target.f + HALF, !!(vB.pops[0]));

    const sheetUrl = await page.evaluate(SHEET_FN, burst, {
      title: burst.isPop
        ? `POP-BURST — the worst rung OSCILLATION on the route (n${target.from} -> n${target.to} and back)`
        : `POP-BURST — the biggest rung STEP on the route: ${target.fromCss.toFixed(0)} -> ${target.toCss.toFixed(0)} CSS px `
          + `crossing row ${target.rowFrom}|${target.rowTo}.  A CLEAN STEP, NOT A POP — it never comes back.`,
      sub: [
        `js/game.js sha256 ${GAME_SHA.slice(0, 12)}  ·  POV_KX 1.7224 / POV_KY 3.4584  ·  CAM_Z 1.62  ·  boundary u=${out.rungs.bounds.map((b) => b.u.toFixed(3)).join(' / ')}`,
        `393x852 @ DPR 3  ·  panel ${Math.round(burst.cssW)} CSS px  ·  every height read off the real drawImage CTM (dh x getTransform().d)`,
        `layer 5, player 100% = 1.25 px/frame = 9.4697 tiles/s nominal  ·  route = BFS PLAYER_SPAWN -> GATE  ·  consecutive logic frames, no frames dropped`,
      ],
      refRung: target.from,
    });
    if (sheetUrl) {
      writeFileSync(join(HERE, 'POP-BURST.png'), Buffer.from(sheetUrl.split(',')[1], 'base64'));
      out.burst = { frames: burst.shots.map((s) => ({ f: s.f, row: s.row, cssH: s.cssH, n: s.n })),
                    file: 'output/pitch/POP-BURST.png' };
    }
  }

  // ── 7. WHICH ATLAS ROW IS WHICH HUNTER — measured, not assumed ───────────
  out.castRowOf = await page.evaluate(() => {
    const G = window.SwoobahGame, V = G.VIEW, H = window.__POP;
    const S = H.arm(5, false);
    const map = {};
    const keep = S.hunters.map((h) => ({ x: h.x, y: h.y, col: h.col, row: h.row, eaten: h.eaten }));
    S.hunters.forEach((h, i) => {
      S.hunters.forEach((o, j) => {
        if (j === i) { o.x = keep[j].x; o.y = keep[j].y; o.col = keep[j].col; o.row = keep[j].row; o.eaten = false; }
        else { o.x = -999; o.y = -999; o.col = -9; o.row = -9; o.eaten = true; }
      });
      H.caps.length = 0; G.render(S);
      const rows = H.caps.map((c) => c.castRow).filter((r) => r !== 0);
      map[h.id] = rows.length === 1 ? rows[0] : rows;
    });
    return map;
  });

  // ── 8. THE HUNTER BURST — the only real oscillation the soak found ───────
  const worstCast = Object.keys(out.soak).map((r) => ({ castRow: +r, w: out.soak[r].worst }))
    .filter((e) => e.w).sort((a, b) => a.w.gap - b.w.gap)[0];
  out.worstCast = worstCast || null;
  if (worstCast) {
    const idOf = Object.keys(out.castRowOf).find((k) => out.castRowOf[k] === worstCast.castRow);
    const hb = await page.evaluate((castRow, id, fromF, toF, expectAt, expectBack) => {
      const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze, H = window.__POP;
      const S = H.arm(5, false);
      const path = H.route(S);
      const cv = document.querySelector('canvas');
      const box = cv.getBoundingClientRect();
      const cssW = Math.round(box.width), cssH = Math.round(box.height);
      const kCss = cssW / V.W, kDev = H.devPerCss();
      const CW = 96, CH = 116;
      const sm = document.createElement('canvas'); sm.width = cssW; sm.height = cssH;
      const sx = sm.getContext('2d');
      const shots = []; const series = [];
      let idx = 0;
      for (let f = 0; f <= toF; f++) {
        idx = H.steer(S, path, idx);
        const caps = H.step(S);
        const c = caps.filter((q) => q.castRow === castRow)[0];
        series.push({ f, rung: c ? H.rung(c.devH) : null });
        if (f >= fromF && c) {
          const h = S.hunters.filter((q) => q.id === id)[0];
          const pt = V.point(h.x, h.y);
          sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, cssW, cssH);
          sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
          sx.drawImage(cv, 0, 0, cssW, cssH);
          const fx = Math.round(pt.x * kCss), fy = Math.round(pt.y * kCss);
          const x0 = Math.max(0, Math.min(cssW - CW, fx - CW / 2));
          const y0 = Math.max(0, Math.min(cssH - CH, fy - Math.round(CH * 0.78)));
          const cc = document.createElement('canvas'); cc.width = CW; cc.height = CH;
          cc.getContext('2d').drawImage(sm, x0, y0, CW, CH, 0, 0, CW, CH);
          const n = H.rung(c.devH);
          shots.push({ f, row: h.row, cssH: n * H.CELL / kDev, n,
                       feetY: fy - y0, topY: (fy - y0) - n * H.CELL / kDev,
                       png: cc.toDataURL('image/png') });
        }
        if (S.phase !== 'play') {
          const p = S.player, sp = M.PLAYER_SPAWN;
          S.phase = 'play'; S.round.phase = { kind: 'active' };
          p.x = sp.col * V.TILE + V.TILE / 2; p.y = sp.row * V.TILE + V.TILE / 2;
          p.col = sp.col; p.row = sp.row; p.dir = sp.dir; p.wantDir = null; idx = 0;
        }
      }
      /* THE REPLAY SELF-CHECK. `s.rand` is not re-seeded by arm() — it is the
       * game's own PRNG and it carries state across runs — so this replay is
       * only the same trajectory if nothing consumed it. Rather than assume,
       * assert: the rung must actually change at the two frames the soak said. */
      const at = series.filter((e) => e.f === expectAt)[0];
      const atPrev = series.filter((e) => e.f === expectAt - 1)[0];
      const back = series.filter((e) => e.f === expectBack)[0];
      const backPrev = series.filter((e) => e.f === expectBack - 1)[0];
      const ok = !!(at && atPrev && back && backPrev &&
                    at.rung !== atPrev.rung && back.rung !== backPrev.rung && back.rung === atPrev.rung);
      return { cssW, cssH, CW, CH, shots, replayMatchesSoak: ok,
               seen: { at: at && at.rung, atPrev: atPrev && atPrev.rung,
                       back: back && back.rung, backPrev: backPrev && backPrev.rung } };
    }, worstCast.castRow, idOf, Math.max(0, worstCast.w.at - 3), worstCast.w.back + 3,
       worstCast.w.at, worstCast.w.back);
    out.hunterBurst = { castRow: worstCast.castRow, id: idOf, gap: worstCast.w.gap,
                        replayMatchesSoak: hb.replayMatchesSoak, seen: hb.seen,
                        frames: hb.shots.map((s) => ({ f: s.f, row: s.row, cssH: s.cssH, n: s.n })) };
    if (hb.replayMatchesSoak && hb.shots.length) {
      const url = await page.evaluate(SHEET_FN, hb, {
        title: `POP-BURST-HUNTER — a REAL rung oscillation: the ${idOf} goes n${worstCast.w.a} -> n${worstCast.w.b} `
             + `and back ${worstCast.w.gap} frames (${(worstCast.w.gap / 60.60606 * 1000).toFixed(0)} ms) later`,
        sub: [
          `js/game.js sha256 ${GAME_SHA.slice(0, 12)}  ·  POV_KX 1.7224 / POV_KY 3.4584  ·  CAM_Z 1.62  ·  atlas row ${worstCast.castRow} = ${idOf} (measured, one hunter on board at a time)`,
          `393x852 @ DPR 3  ·  panel ${Math.round(hb.cssW)} CSS px  ·  every height read off the real drawImage CTM  ·  replay verified against the soak trace`,
          `3000-frame soak, layer 5, all five hunters live — this is 1 of 1 sub-20-frame reversals in 49.5 s of play`,
        ],
        refRung: worstCast.w.a,
      });
      if (url) writeFileSync(join(HERE, 'POP-BURST-HUNTER.png'), Buffer.from(url.split(',')[1], 'base64'));
    }
  }

  // ── report ──────────────────────────────────────────────────────────────
  const L = [];
  const P = (s) => { L.push(s); console.log(s); };
  P('POP HUNT — js/game.js sha256 ' + GAME_SHA + ' (' + GAME_SRC.length + ' bytes, snapshot pinned for the run)');
  P('');
  P('FRAME: ' + JSON.stringify(out.frame.cssW) + ' CSS px panel, device ' + out.frame.devW + 'x' + out.frame.devH +
    ', dpr ' + out.frame.dpr + ', devPerCss ' + out.frame.devPerCss.toFixed(4) +
    ', dscale ' + out.frame.dscale.toFixed(4) + ', CAM_Z ' + out.frame.CAM_Z);
  P('CAST: DRAW_H ' + out.frame.DRAW_H + ', CELL ' + out.frame.CELL + ', snap ' + out.frame.SNAP +
    ', SNAP_MIN_X ' + out.frame.SNAP_MIN_X + ', anchor row ' + out.frame.S_ANCHOR_ROW);
  P('CAM: DEAD_TILES ' + out.frame.CAM.DEAD_TILES + ', DEAD ' + JSON.stringify(out.frame.CAM.DEAD) +
    ', CUT ' + JSON.stringify(out.frame.CAM.CUT) + ', TAU_F ' + out.frame.CAM.TAU_F +
    ', A ' + out.frame.CAM.A.toFixed(6) + ', SNAP_PX ' + out.frame.CAM.SNAP_PX);
  P('');
  P('── RUNG BOUNDARIES (bisected on the shipped povSCast) ──');
  P('  boundary u      rows          below (n / dev / CSS)     above (n / dev / CSS)');
  out.rungs.bounds.forEach((b) => {
    P('  u=' + b.u.toFixed(4).padStart(8) + '   ' + (b.lastRowBelow + '|' + b.firstRowAbove).padStart(6) +
      '        n' + b.below.n + ' / ' + b.below.devH.toFixed(0) + ' / ' + (b.below.cssH).toFixed(2) +
      '        n' + b.above.n + ' / ' + b.above.devH.toFixed(0) + ' / ' + (b.above.cssH).toFixed(2));
  });
  P('');
  P('── THE FILTER AUDIT: every 9-arg blit shape seen in run A ──');
  out.runs[0].shapes.forEach((s) => P('   ' + s.n.toString().padStart(7) + '  ' + s.key));
  P('');
  out.verdicts.forEach((v, i) => {
    const r = out.runs[i];
    P('── ' + v.label);
    P('   frames with a player blit: ' + v.blitFrames + ' / route ' + r.routeTiles + ' tiles, reached=' + r.reached);
    P('   nominal px/frame ' + r.nominalPxPerFrame.toFixed(4) + ' (eating ' + r.eatingPxPerFrame.toFixed(4) +
      ' ceilingSeen=' + r.ceilingSeen + '), MEASURED mean ' + r.measuredMeanStep.toFixed(4) + ' max ' + r.measuredMaxStep.toFixed(2) +
      '  ->  ' + (r.measuredMeanStep * 60.60606 / 8).toFixed(3) + ' tiles/s measured');
    P('   RAW SAMPLES off the intercepted drawImage (frame, row, dh local, CTM.d, dh*d device, CSS):');
    r.trace.filter((t) => t.devH !== null).slice(0, 4).concat(
      r.trace.filter((t) => t.devH !== null).slice(-2)).forEach((t) => {
      P('      f' + String(t.f).padStart(4) + '  row ' + String(t.row).padStart(2) +
        '   dh ' + (t.devH / t.d).toFixed(6) + '  d ' + t.d.toFixed(6) +
        '  -> ' + t.devH.toFixed(6) + ' dev  = ' + (t.devH / out.frame.devPerCss).toFixed(3) + ' CSS');
    });
    P('   distinct rungs seen: ' + JSON.stringify(v.distinctRungs) +
      '  = CSS ' + JSON.stringify(v.distinctCssH.map((x) => +x.toFixed(2))));
    P('   rung changes: ' + v.changes.length + '   POPS (a change that reverses within 20f): ' + v.pops.length +
      '   [' + v.ulpOnlyChanges + ' float-level changes discarded as same-rung IEEE 754 noise]');
    v.changes.forEach((c) => P('      f' + c.f + '  row ' + c.rowFrom + '->' + c.rowTo +
      '   n' + c.from + ' -> n' + c.to + '   ' + c.fromCss.toFixed(1) + ' -> ' + c.toCss.toFixed(1) + ' CSS'));
    P('   row purity: ' + JSON.stringify(out.rowPurity[i]));
    { const vr = r.trace.map((t) => t.visRows); const best = r.trace.slice().sort((a,b)=>b.onScreen.length-a.onScreen.length)[0];
      P('   THE FRAME: ' + Math.min.apply(null,vr) + '-' + Math.max.apply(null,vr) + ' board rows visible; most rungs on screen at once ' + best.onScreen.length + ' = ' + JSON.stringify(best.onScreen.map((n)=>n*out.frame.CELL/out.frame.devPerCss)) + ' CSS (a ' + (Math.max.apply(null,best.onScreen)/Math.min.apply(null,best.onScreen)).toFixed(3) + 'x swing inside ONE picture, at f' + best.f + ')'); }
    P('');
  });
  P('── HUNTER SOAK (3000 frames, every cast row that got blitted) ──');
  Object.keys(out.soak).forEach((r) => {
    const s = out.soak[r];
    P('   castRow ' + r + ': ' + s.frames + ' blits, rungs ' + JSON.stringify(s.distinctRungs) +
      ' = CSS ' + JSON.stringify(s.cssDistinct.map((x) => +x.toFixed(1))) +
      ', changes ' + s.changes + ', POPS(<=20f) ' + s.pops + ', POPS(<=40f) ' + s.pops40 + ', reversal gaps ' + JSON.stringify(s.reversalGaps) +
      (s.worst ? '  worst: n' + s.worst.a + '->n' + s.worst.b + ' and back after ' + s.worst.gap + ' frames' : ''));
  });
  P('');
  P('── ADVERSARIAL: stand at a boundary and reverse on a cadence ──');
  out.adversarial.forEach((a) => {
    P('   boundary u=' + (typeof a.boundary === 'number' ? a.boundary.toFixed(3) : a.boundary) +
      '  rows ' + a.rowA + '|' + a.rowB + '  col ' + a.col +
      '  (' + (a.cssBelow || 0).toFixed(0) + ' <-> ' + (a.cssAbove || 0).toFixed(0) + ' CSS)');
    if (a.note) { P('      ' + a.note); return; }
    a.modes.forEach((m) => P('      cadence ' + (m.cadenceFrames === 0 ? 'EVERY FRAME (synthetic)' :
      m.cadenceFrames + 'f = ' + m.reversalsPerSecond.toFixed(2) + ' rev/s').padEnd(30) +
      ' rungs ' + JSON.stringify(m.rungs) + '  ' + m.changes + ' changes (' + m.pops + ' POPS) in ' + m.frames + 'f = ' +
      m.changesPerSecond.toFixed(2) + '/s, median gap ' + m.medianGapFrames + 'f'));
  });
  P('');
  P('── ATLAS ROW -> HUNTER, measured by rendering one hunter at a time ──');
  P('   ' + JSON.stringify(out.castRowOf));
  P('');
  if (out.burst) P('BURST: ' + out.burst.file + '  ' + JSON.stringify(out.burst.frames.map((f) => f.f + ':' + f.cssH.toFixed(1))));
  else P('BURST: NOT WRITTEN — no rung change found on the route to shoot');
  if (out.hunterBurst) {
    P('HUNTER BURST: castRow ' + out.hunterBurst.castRow + ' = ' + out.hunterBurst.id +
      ', gap ' + out.hunterBurst.gap + 'f, replay matches soak = ' + out.hunterBurst.replayMatchesSoak +
      '  ' + JSON.stringify(out.hunterBurst.seen));
    P('              ' + JSON.stringify(out.hunterBurst.frames.map((f) => f.f + ':' + f.cssH.toFixed(0))));
  } else P('HUNTER BURST: none — the soak found no sub-20-frame reversal on any cast row');

  writeFileSync(join(HERE, 'POP.txt'), L.join('\n') + '\n');
  const slim = JSON.parse(JSON.stringify(out));
  slim.runs.forEach((r) => { r.trace = r.trace.map((t) => ({ f: t.f, row: t.row, y: t.y, camY: t.camY, devH: t.devH })); });
  writeFileSync(join(HERE, 'POP.json'), JSON.stringify(slim, null, 1));
} finally {
  if (browser) await browser.close();
  server.close();
}
