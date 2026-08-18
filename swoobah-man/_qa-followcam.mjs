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
 *   SIZE / WINDOW   the same assertions at CAM_Z 1 — the PRE-CAMERA whole-board
 *                   framing, which since 17 Aug is the control and nothing else.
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
import { contrast, ciede2000, lum, hex2rgb } from './output/camera-on/_colour.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || join(ROOT, 'output', 'followcam');
const PORT = Number(process.argv[3] || 5312);

/* THE REFERENCE PHONE. 393 x 852 at DPR 3 is the iPhone 14 Pro viewport the
 * mobile QA agents already use, and it is the NARROWER of the two phones named
 * in the chassis comments (the Pixel is 412), so it is the worst case for how
 * small the cast gets. Everything below is at this panel unless it says so. */
const PHONE = { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

/* The rungs rendered to output/followcam/. 1.00 is now the CONTROL ONLY — the
 * pre-camera framing, which is no longer what ships. 1.62 is Tim's call of
 * 17 Aug and is the shipped value; the other two are the ~20 and ~13 column
 * framings, kept so the ladder stays a ladder rather than a single number. */
const LADDER = [1.00, 1.25, 1.62, 1.92];

/* ══ THE PROJECTION THIS FILE IS POINTED AT ══════════════════════════════════
 *
 * UNTIL 18 AUG THIS FILE'S PREMISE WAS "povS IS FLAT AND povY IS LINEAR", i.e.
 * POV_KX = POV_KY = 1 — camera 2, the oblique board. It was asserted rather than
 * assumed, and on 18 Aug it FIRED: Tim picked panel C off the five-panel sheet
 * (output/pitch/PITCH-SHEET.png) and js/game.js now reads POV_KX 1.7224,
 * POV_KY 3.4584, solved back from the reference's own measured frame KX 1.4405 /
 * KY 1.9727 (output/pitch/{PREREG,MEASURE,SOLVE,PANELS}.txt).
 *
 * SO THE TRIPWIRE IS RETARGETED, NOT REMOVED, AND IT IS AIMED THE OTHER WAY. It
 * used to say "this camera has no pitch"; it now says "this camera has EXACTLY
 * THIS pitch". Both are the same kind of statement — a premise the rest of the
 * file's closed form depends on — and the retarget only moves which projection
 * the closed form is written for. The numbers below are the ONLY place this file
 * knows them: they are NOT read out of js/game.js (POV_KX / POV_KY are module
 * locals and are deliberately not exported), so a drift in either constant makes
 * the live projection disagree with these and this file goes red. That is the
 * whole point — a probe that read the constant it is checking would agree with
 * any value the renderer happened to hold.
 *
 * WHAT `POV_KY != 1` COSTS EVERY MEASUREMENT DOWNSTREAM, named rather than
 * absorbed: povY is now QUADRATIC in the row index. The far row is 3.09 logical
 * px deep and the near row 10.67 against a flat 6.88, so THERE IS NO LONGER A
 * ROW HEIGHT — every "px per row" in this file has to be taken at the depth it
 * is used at. See window_() for the one that was wrong.
 *
 *   s(u)  = 1 / (1 + (KX-1)(1 - u/ROWS))               ... s(ROWS) === 1
 *   y(u)  = MAZE_Y + BOARD_H (u + (KY-1)u^2/(2 ROWS)) / (ROWS (1 + (KY-1)/2)) */
const PITCH = { KX: 1.7224, KY: 3.4584 };
/* The read-back bound. KX and KY are recovered from the LIVE projection by
 * closed form — KX = 1/povS(0) exactly, and KY = h(ROWS)/h(0) where h is the
 * central difference of povY, which is EXACT for a quadratic at any step — so
 * this is a float round-trip and nothing else. Any real drift (back to the
 * template's 1.3125, or to the pinhole's KX^2 = 2.0751, or to 1) is 0.1 or
 * bigger, four orders above where this bound sits, so the bound has never had a
 * judgement call in it. */
const K_TOL = 1e-9;

/* ══ THE MUST-FAIL CONTROL FOR THE PREMISE ITSELF ════════════════════════════
 *
 * A TRIPWIRE THAT HAS ONLY EVER BEEN SEEN GREEN IS NOT A TRIPWIRE. The premise
 * above is the one check in this file with no `ctl()` beside it — a control for
 * it would have to be a DIFFERENT CAMERA, and there is only one build. So the
 * different camera is made, the way `_qa-recess.mjs`'s KYCTL control makes one:
 * the SHIPPED js/game.js is read, the projection constant is substituted IN A
 * STRING, and the result is served over HTTP in its place.
 *
 *   MUT_KX=1.3125 node _qa-followcam.mjs out 5481     the template's convergence
 *   MUT_KY=1 node _qa-followcam.mjs out 5481          camera 2's linear povY
 *
 * IT NEVER WRITES js/game.js. Nothing on disk changes, the substitution lives
 * for the lifetime of one node process, and with neither variable set the server
 * is byte-identical to what it was — the mutated branch is not even built.
 *
 * IF THE SUBSTITUTION EVER STOPS MATCHING IT THROWS, rather than quietly serving
 * the shipped projection and reporting a control that could not have moved. */
const MUT = {};
for (const nm of ['POV_KX', 'POV_KY']) {
  const v = process.env['MUT_' + nm.slice(4)];
  if (v !== undefined && v !== '') MUT[nm] = Number(v);
}
const MUTATED = Object.keys(MUT).length > 0;
const MUT_GAME = MUTATED ? await (async () => {
  let src = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
  for (const [nm, v] of Object.entries(MUT)) {
    const re = new RegExp(`(var ${nm}(\\s*)= )[0-9.]+;`);
    if (!re.test(src)) throw new Error(`followcam: the premise control cannot bend ${nm} — js/game.js no longer declares it as a bare literal`);
    src = src.replace(re, `$1${v};`);
  }
  return src;
})() : null;

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (MUTATED && rel === '/js/game.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(MUT_GAME);
      return;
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
/* THE CAMERA MAY SHIP OFF — IT NO LONGER DOES, AND THIS STAYS. `CAM_Z = 1` is
 * the whole-board framing and the regression control, and the moment it stopped
 * being the shipped value it became ONLY that. The follow behaviour still has to
 * be measured at a Z where the camera exists — you cannot measure the wobble of
 * a camera that is not running — so TEST_Z is the shipped value when the camera
 * is live and the ladder's ~16-column rung when it is not. That fallback is kept
 * deliberately: it is what lets this file still be run against a build with the
 * camera switched back off, which is the whole point of an off switch. */
const TEST_Z = SHIPPED !== 1 ? SHIPPED : 1.62;
await new Promise((r) => setTimeout(r, 300));

/* ══ EVERYTHING BELOW RUNS IN THE PAGE ═══════════════════════════════════════
 * One evaluate, one page load. Splitting it per rung would rebuild the board and
 * measure four different mazes; `VIEW.CAM.zoom()` exists so it does not have to. */
const R = await page.evaluate(async (LADDER, SHIPPED, TEST_Z, PITCH, K_TOL) => {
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
    /* THE FAR ROW'S PITCH, AND IT IS LABELLED AS SUCH RATHER THAN AS "rowH".
     * It was called rowH and used as THE row height for the partial-tile
     * remainders below, which was true only while povY was linear. It is now the
     * SMALLEST pitch on the board — 3.09 logical px against the near row's
     * 10.67 — so dividing a remainder by it overstated that remainder by up to
     * 3.45x. Reported for the record; the remainders no longer touch it. */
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
     * pitch, which is also read off the projection.
     *
     * COLUMNS ARE STILL ONE PITCH, AND THAT IS NOT AN OVERSIGHT. povX's width
     * scale s(u) depends on the DEPTH and not on the column, so at a fixed depth
     * every column on the board is exactly colW wide — `near` here — and one
     * pitch is the right pitch for both remainders. povY has no such freedom:
     * its argument IS the depth.
     *
     * ROWS TAKE EACH PARTIAL ROW'S OWN PITCH, 18 Aug. Both remainders used to
     * divide by the FAR row's height, which under a linear povY was every row's
     * height and is now the shortest of fifty. The row hanging off the TOP of
     * the canvas is row rLo-1 and its pitch is povY(rLo) - povY(rLo-1); the one
     * hanging off the BOTTOM is row rHi and its pitch is povY(rHi+1) - povY(rHi)
     * — the tallest rows on the board, and the two the old form was most wrong
     * about. Only the row immediately outside each boundary can be partial: any
     * row beyond it is wholly off the canvas and contributes nothing. */
    const cols = cHi === null ? 0 : (cHi - cLo)
      + (cLo > 0 ? V.povX(cLo, near) / colW : 0)
      + (cHi < V.COLS ? (V.W - V.povX(cHi, near)) / colW : 0);
    const pTop = rHi !== null && rLo > 0 ? V.povY(rLo) - V.povY(rLo - 1) : null;
    const pBot = rHi !== null && rHi < V.ROWS ? V.povY(rHi + 1) - V.povY(rHi) : null;
    const fTop = pTop === null ? 0 : V.povY(rLo) / pTop;
    const fBot = pBot === null ? 0 : (V.H - V.povY(rHi)) / pBot;
    const rows = rHi === null ? 0 : (rHi - rLo) + fTop + fBot;
    /* AND THE OLD EXPRESSION'S ANSWER, kept and printed beside the new one. It
     * is the only way to SEE that the correction moved the ruler and not the
     * bar: on a LINEAR povY every pitch is the far row's pitch, so these two are
     * identical by construction, and the run against the POV_KY = 1 control
     * build prints them equal. The gap between them on the shipped board is
     * exactly the size of the defect. */
    const rowsOld = rHi === null ? 0 : (rHi - rLo)
      + (rLo > 0 ? V.povY(rLo) / rowH : 0)
      + (rHi < V.ROWS ? (V.H - V.povY(rHi)) / rowH : 0);
    return { cols, rows, rowsOld, colW, rowH,
             /* the two pitches the remainders actually used and the fractions
              * they produced, so the row count can be re-derived by hand from
              * the printed numbers rather than believed */
             rowHTop: pTop, rowHBot: pBot, fracTop: fTop, fracBot: fBot, rLo, rHi };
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

  /* ── THE CLOSED FORM, WRITTEN FOR THE PITCHED CAMERA ──────────────────────
   *
   * The base-space (un-zoomed) projection of a board-px position, re-derived
   * here from PITCH and from the board's own exported dimensions — never from
   * the renderer's functions, or it would agree with them by construction.
   *
   * IT WAS THE FLAT FORM UNTIL 18 AUG and it is now the pitched one. The old
   * pair was `x = BCX + (col - COLS/2)*TILE` and `y = Y + BOARD_H*u/ROWS`: no
   * `s(u)` in x because povS was 1 at every depth, and a straight line in y
   * because povY was linear in the row index. Both of those were PREMISES, both
   * were asserted by offSwitch() below, and both are now false. Left alone this
   * function would have gone on returning a projection nothing in the build
   * uses — and it is read by three things that would all have quietly become
   * measurements of the wrong board:
   *
   *   offSwitch()  compares the LIVE povX/povY against it at CAM_Z 1. That is
   *                the identity the off switch IS, so this is where a stale
   *                closed form does the most damage: it would report the camera
   *                as broken while the camera was fine.
   *   naive()      the CONTROL camera's target. A control aimed at a point the
   *                real camera never chases is a control that goes red for the
   *                wrong reason, which is the same as not having one.
   *   deadzone()   picks a tile provably clear of the clamp. Off by the pitch,
   *                it can pick a tile that is AT the clamp, where every camera
   *                absorbs every frame and the deadzone test passes on anything.
   *
   * X IS NOW DEPTH-DEPENDENT and that is not a detail: `base` takes a board-px
   * position and the DEPTH of that position is what sets the row's width, so the
   * two arguments stopped being separable the moment KX left 1. */
  const KX = PITCH.KX, KY = PITCH.KY, KYD = KY - 1;
  const YDEN = V.ROWS * (1 + KYD / 2);
  /** width magnification at depth u — s(ROWS) === 1, the near row is pinned */
  const s0 = (u) => 1 / (1 + (KX - 1) * (1 - u / V.ROWS));
  /** screen y of the far edge of row u — QUADRATIC in u, so far rows are short
   *  and near rows are tall while the total depth stays BOARD_H */
  const y0 = (u) => V.Y + V.BOARD_H * (u + KYD * u * u / (2 * V.ROWS)) / YDEN;
  const BCX = V.X + V.BOARD_W / 2;
  const base = (px, py) => {
    const u = py / V.TILE;
    return { x: BCX + (px / V.TILE - V.COLS / 2) * V.TILE * s0(u), y: y0(u) };
  };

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
             colCss: w.colW * cssScale, cols: w.cols, rows: w.rows, wall: V.WALL,
             /* the row pitches the row count was actually built from — printed
              * so `rows` can be re-derived by hand rather than believed */
             rLo: w.rLo, rHi: w.rHi, rowHFar: w.rowH, rowHTop: w.rowHTop, rowHBot: w.rowHBot,
             fracTop: w.fracTop, fracBot: w.fracBot, rowsOld: w.rowsOld };
  }

  /* ══ THE OFF SWITCH, AND THE PITCH IT IS MEASURED IN ═════════════════════
   *
   * CAM_Z 1 must BE the projection that existed before the camera did — not
   * "close to it". Re-derived from the exported board dimensions and PITCH, and
   * only after establishing the premise that makes the closed form valid.
   *
   * ── THE PREMISE IS RETARGETED, 18 AUG, AND IT IS NOT WEAKER ───────────────
   *
   * It used to be `povS flat && povY linear` — literally KX === 1 and KY === 1 —
   * and it FIRED on 18 Aug, correctly, on the frame Tim's pick landed. The
   * temptation at that point is to delete it: the thing it was guarding against
   * has happened on purpose, so the guard "is wrong". That is exactly backwards.
   * The premise was never "the camera is flat"; it was "the camera is the one
   * the closed form below is written for, and I will not compare against a
   * formula that has stopped describing it". So it now asserts the CURRENT
   * camera with the same force it asserted the old one:
   *
   *   THE CONVERGENCE   povS is s(u) = 1/(1 + (KX-1)(1 - u/ROWS)) with
   *                     KX = PITCH.KX, and the NEAR row is pinned: povS(ROWS)
   *                     is exactly 1, which is the identity the whole board's
   *                     width budget rests on (BOARD_W must fit VIEW_W).
   *   THE PITCH         povY is the quadratic, with KY = PITCH.KY.
   *
   * BOTH ARE STATED TWICE, ON PURPOSE, AND THE TWO STATEMENTS FAIL DIFFERENTLY:
   *
   *   1  THE CONSTANT, READ BACK OFF THE LIVE PROJECTION. s(0) = 1/KX exactly,
   *      so KX = 1/povS(0). And povY is a quadratic, so its CENTRAL DIFFERENCE
   *      h(u) = (povY(u+1) - povY(u-1))/2 is its exact derivative at any step —
   *      h(u) = B(1 + (KY-1)u/ROWS), so h(ROWS)/h(0) = KY, with B, MAZE_Y and
   *      BOARD_H all cancelling. Neither read-back knows the closed form's
   *      shape, so this arm survives an algebra mistake in y0/s0 above.
   *   2  THE WHOLE FUNCTION, at every quarter row from 0 to ROWS. A constant can
   *      be right while the curve is wrong — swap the u^2 term for a u^1.5 and
   *      the endpoints still land — so the residual against s0/y0 is taken over
   *      the entire depth range and not at three sample points.
   *
   * A drift in either constant fails BOTH arms; a drift in the FORM fails only
   * the second, and that is the arm the old `povS(17.3) === 1` third sample was
   * reaching for. */
  function offSwitch(shipZ) {
    V.CAM.zoom(1);
    /* the constants, recovered from the live projection */
    const kx = 1 / V.povS(0);
    const pin = V.povS(V.ROWS);
    const hAt = (u) => (V.povY(u + 1) - V.povY(u - 1)) / 2;
    const hFar = hAt(0), hNear = hAt(V.ROWS);
    const ky = hNear / hFar;
    /* and the whole curve, against the closed form the sweep below uses */
    let sRes = 0, yRes = 0;
    for (let u = 0; u <= V.ROWS; u += 0.25) {
      sRes = Math.max(sRes, Math.abs(V.povS(u) - s0(u)));
      yRes = Math.max(yRes, Math.abs(V.povY(u) - y0(u)));
    }
    const conv  = Math.abs(kx - KX) <= K_TOL && Math.abs(pin - 1) <= K_TOL && sRes <= 1e-12;
    const pitch = Math.abs(ky - KY) <= K_TOL && yRes <= 1e-9;
    const premise = { kx, ky, pin, sRes, yRes, hFar, hNear, conv, pitch,
                      wantKX: KX, wantKY: KY, flatRowH: V.BOARD_H / V.ROWS };
    if (!conv || !pitch) return { ok: false, premise: false, ...premise };
    const sweep = () => {
      let wx = 0, wy = 0, k = 0;
      for (let c = 0; c <= V.COLS; c += 0.5) for (let u = 0; u <= V.ROWS; u += 0.5) {
        const b = base(c * V.TILE, u * V.TILE);
        wx = Math.max(wx, Math.abs(V.povX(c, u) - b.x));
        wy = Math.max(wy, Math.abs(V.povY(u) - b.y));
        k++;
      }
      return { wx, wy, k };
    };
    const at1 = sweep();
    const cols1 = window_().cols, wall1 = V.WALL;
    /* AND THE OTHER HALF OF AN OFF SWITCH: the ON state has to be measurably
     * DIFFERENT. Before 17 Aug this file only ever proved that CAM_Z 1 is the
     * identity — which a camera that silently failed to turn on would also
     * satisfy, and which is now the more likely regression, because 1 is no
     * longer what ships. So the shipped rung is swept through the SAME closed
     * form and has to disagree with it by real pixels. */
    V.CAM.zoom(shipZ);
    const atShip = sweep();
    const colsShip = window_().cols, wallShip = V.WALL;
    V.CAM.zoom(1);
    return { ok: at1.wx === 0 && at1.wy === 0, premise: true, n: at1.k,
             worstX: at1.wx, worstY: at1.wy, wall: wall1, cols: cols1,
             shipZ, shipWorstX: atShip.wx, shipWorstY: atShip.wy,
             shipCols: colsShip, shipWall: wallShip, ...premise };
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
  out.off = offSwitch(SHIPPED);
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
}, LADDER, SHIPPED, TEST_Z, PITCH, K_TOL);

/* ══ PHASE 1B — THE GATE BEACON AND THE WHITE-HOT PALETTE ════════════════════
 *
 * Two things landed with the camera that this file did not previously measure,
 * and both are the ANSWER to a cost this file itself reported and then refused
 * to gate ("what leaves the window — Tim's calls"). Now that they are built,
 * they are gated.
 *
 * Every claim below is read off the RUNNING renderer — the beacon's own exported
 * data, and the canvas's own PIXELS — never off a model of either. */
const B = await page.evaluate(async (TEST_Z) => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze, T = window.SwoobahTables;
  const cv = document.querySelector('canvas');
  const S = G.state();
  const px2 = cv.getContext('2d');
  S.paused = true;
  const out = {};
  /** THE BOARD AS IT STARTS, taken before anything in this evaluate walks it.
   *  Every `put()` below ticks the engine, and ticking EATS the coin under the
   *  player — so by the end of this file the board is missing exactly the coins
   *  nearest the route, which are precisely the coins the beacon gets closest
   *  to. `grid.orbs` is a flat boolean array (js/maze.js:249), so the copy is
   *  exact and the restore is total. */
  const orbs0 = S.grid.orbs.slice(), remaining0 = S.grid.remaining;

  const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  /** the shortest legal route spawn -> GATE, re-derived from M.isWall */
  function routeToGate() {
    const key = (c, r) => r * V.COLS + c;
    const start = M.PLAYER_SPAWN, goal = M.GATE;
    const prev = new Map([[key(start.col, start.row), null]]);
    const q = [[start.col, start.row]];
    while (q.length) {
      const [c, r] = q.shift();
      if (c === goal.col && r === goal.row) break;
      for (const d of Object.keys(D4)) {
        const nc = M.wrapCol(c + D4[d][0], r), nr = r + D4[d][1];
        if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
        prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
      }
    }
    const path = []; let cur = [goal.col, goal.row];
    while (cur) { path.push(cur); const p = prev.get(key(cur[0], cur[1])); cur = p || null; }
    return path.reverse();
  }
  /** Arm a live round — the beacon only burns while the GATE is accepting, the
   *  same rule the arch's own bloom runs on. NOTHING IS WAGERED: `commit` is
   *  never called, the phase is written directly, and no dot can resolve. */
  function arm() {
    S.round.phase = { kind: 'active' };
    S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
    S.warden = null; S.idleFrames = 0; S.phase = 'play';
  }
  function put(c, r) {
    S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
    S.player.col = c; S.player.row = r; S.player.wantDir = null;
    S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
    G.tick(S);
  }
  /** THE ARCH'S OWN BOX on screen, re-derived exactly as drawGate traces it, so
   *  "can the player see the gate itself" is measured on the DRAWN geometry
   *  rather than on the tile centre. Those are different questions and they
   *  disagree at the handover, which is the frame that matters. */
  function archBox() {
    const row = M.GATE.row;
    const foot = V.povY(row + 1);
    const xl = V.povX(M.GATE.col, row + 1), xr = V.povX(M.GATE.col + 1, row + 1);
    const cx = (xl + xr) / 2, half = (xr - xl) * 0.40;
    const springs = foot - V.WALL * 0.55;
    return { x0: cx - half, x1: cx + half, y0: springs - half, y1: foot };
  }
  const boxOnCanvas = (b) => b.x1 >= 0 && b.x0 <= V.W && b.y1 >= 0 && b.y0 <= V.H;

  /* ── THE WALK, and everything the beacon does on it ───────────────────── */
  V.CAM.zoom(TEST_Z);
  const path = routeToGate();
  const perTile = Math.round(V.TILE / T.BASE_PX_PER_FRAME);
  const trace = [];
  for (const [c, r] of path) {
    for (let f = 0; f < perTile; f++) {
      arm();
      put(c, r);
      const b = G.gateBeacon(S);
      const me = V.point(S.player.x, S.player.y);
      const cell = V.cell(M.GATE.col, M.GATE.row);
      const tx = cell.cx - me.x, ty = cell.cy - me.y;
      const tl = Math.hypot(tx, ty) || 1;
      const bx = (M.GATE.col + 0.5) * V.TILE - S.player.x, by = (M.GATE.row + 0.5) * V.TILE - S.player.y;
      /* THE NAIVE ALTERNATIVE, computed on the same frame: clamp the GATE's
       * projected point to the nearest rim, per axis. It is the obvious
       * implementation, and it points somewhere else whenever the camera is
       * against its clamp — which is the last stretch of every walk. */
      const nx = Math.min(Math.max(cell.cx, 0), V.W), ny = Math.min(Math.max(cell.cy, 0), V.H);
      const nvx = nx - me.x, nvy = ny - me.y;
      const nl = Math.hypot(nvx, nvy) || 1;
      trace.push({
        col: c, row: r,
        board: Math.hypot(bx, by),
        arch: boxOnCanvas(archBox()),
        beacon: b ? { x: b.x, y: b.y, ex: b.ex, ey: b.ey, ux: b.ux, uy: b.uy, r: b.r, a: b.a, dist: b.dist, push: b.push } : null,
        trueU: [tx / tl, ty / tl],
        naiveU: [nvx / nl, nvy / nl],
      });
    }
  }
  out.route = { tiles: path.length, frames: trace.length };
  out.trace = trace;

  /* ── THE TUNNEL WRAP ──────────────────────────────────────────────────── */
  {
    const row = M.TUNNEL_ROWS[0];
    if (M.isWall(S.grid, 2, row)) throw new Error('followcam: tile 2,' + row + ' is a WALL — TUNNEL_ROWS moved');
    arm();
    S.player.x = 2 * V.TILE + V.TILE / 2; S.player.y = row * V.TILE + V.TILE / 2;
    S.player.col = 2; S.player.row = row; S.player.dir = 'left';
    S.player.acc = 0; S.player.cornerPx = 0;
    G.render(S);
    const w = [];
    for (let f = 0; f < 60; f++) {
      arm();
      S.player.wantDir = 'left';
      S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
      G.tick(S);
      const b = G.gateBeacon(S);
      const me = V.point(S.player.x, S.player.y);
      const cell = V.cell(M.GATE.col, M.GATE.row);
      const tx = cell.cx - me.x, ty = cell.cy - me.y, tl = Math.hypot(tx, ty) || 1;
      w.push({ px: S.player.x, col: S.player.col,
               beacon: b ? { x: b.x, y: b.y, ux: b.ux, uy: b.uy, r: b.r, a: b.a } : null,
               trueU: [tx / tl, ty / tl] });
    }
    let idx = -1;
    for (let i = 1; i < w.length; i++) if (Math.abs(w[i].px - w[i - 1].px) > V.BOARD_W / 2) { idx = i; break; }
    out.wrap = { idx, n: w.length, before: idx > 0 ? w[idx - 1] : null, after: idx > 0 ? w[idx] : null,
                 nulls: w.filter((q) => !q.beacon).length };
  }

  /* ── COIN LEGIBILITY, ON REAL PIXELS, AS A DIFFERENCE ──────────────────
   * The beacon is ADDITIVE and painted between the stone pass and the coin
   * pass, so it structurally cannot touch a coin's own pixels — but it CAN lift
   * the floor a coin sits on, and that is a contrast claim, so it is measured on
   * the composited canvas rather than argued from the draw order.
   *
   * IT IS MEASURED AS A DIFFERENCE, AND THAT IS THE WHOLE DESIGN OF THIS CHECK.
   * The absolute coin-vs-floor number on this board belongs to two things that
   * are not mine: the coin's own SPIN (the whole board shares one spin cell, and
   * an edge-on cell is a sliver — HANDOFF §54), and the dead-coin ramp (a known,
   * separately-bisected defect that arrived with the lava floor at 012f759). An
   * absolute threshold here would be measuring those. So the SAME frame is
   * rendered with the beacon and without it, and what is asserted is that no
   * coin got worse.
   *
   * THE FIRST VERSION OF THIS SAMPLER WAS WRONG AND SAID SO LOUDLY: it read the
   * coin's CENTRE pixel and reported 1.00:1 for every coin on the board. The
   * centre of this coin is rgb(46,26,5) — nearly black — because the sheet is a
   * 3D render and its face deliberately carries gold AND near-black (js/
   * coinsheet.js: no all-gold shape can be seen on this stone). A coin is a DISC
   * with a value range, not a point, so the face is its p85 inside its own drawn
   * radius and the ground is the median of a ring outside it.
   *
   * THE SPIN IS PINNED to the face-on cell in every render here, so the three
   * frames are comparable to each other. That is not a claim that the coin is
   * always this legible — it is a claim that the beacon does not change it. */
  function coinSep() {
    const k = V.scale();
    const img = px2.getImageData(0, 0, cv.width, cv.height);
    const d = img.data;
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const at = (x, y) => {
      const ix = Math.round(x), iy = Math.round(y);
      if (ix < 0 || iy < 0 || ix >= cv.width || iy >= cv.height) return null;
      const i = (iy * cv.width + ix) * 4;
      return 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
    };
    /* the coin's DRAWN radius, read off the renderer's own numbers rather than
     * assumed: COIN_R logical, times the projection's width scale, times the
     * device scale. povS is flat under this camera, so povS(0) is that factor. */
    const map = new Map();
    for (let r = 0; r < V.ROWS; r++) {
      /* ── THE DISC IS PER ROW, AND IT WAS NOT ───────────────────────────────
       * This read `V.COIN_R * V.povS(0) * k` under a comment saying "povS is
       * flat under this camera, so povS(0) is that factor". That was true at
       * POV_KX 1 and has been FALSE since the convergence was restored on
       * 17 Aug — povS(0) is the FAR row's scale, the smallest on the board, so
       * every near coin was being sampled with a disc too small: by 1.31x then
       * and by 1.72x at POV_KX 1.7224.
       *
       * IT MATTERS BECAUSE IT MOVES A VERDICT, NOT JUST A NUMBER. The beacon
       * check reads a coin crossing the 3:1 floor by 0.02, and it was reading
       * it with this ruler. A bound argued from a broken ruler is not a bound.
       * The fix is the ruler; not one threshold in this file moves. */
      const rad = V.COIN_R * V.povS(r + 0.5) * k;
      for (let c = 0; c < V.COLS; c++) {
        if (!S.grid.orbs[M.key(c, r)]) continue;
        const cell = V.cell(c, r);
        const cx = cell.cx * k, cy = cell.cy * k;
        if (cx < rad * 2.6 || cy < rad * 2.6 || cx > cv.width - rad * 2.6 || cy > cv.height - rad * 2.6) continue;
        const face = [];
        for (let dy = -rad; dy <= rad; dy += 1) {
          for (let dx = -rad; dx <= rad; dx += 1) {
            if (dx * dx + dy * dy > rad * rad * 0.81) continue;
            const v = at(cx + dx, cy + dy);
            if (v !== null) face.push(v);
          }
        }
        const ring = [];
        for (let a = 0; a < 24; a++) {
          const th = a * Math.PI / 12;
          const v = at(cx + rad * 1.95 * Math.cos(th), cy + rad * 1.95 * Math.sin(th));
          if (v !== null) ring.push(v);
        }
        if (face.length < 8 || ring.length < 12) continue;
        face.sort((x, y) => x - y);
        ring.sort((x, y) => x - y);
        const lit = face[Math.floor(face.length * 0.85)];
        const bg = ring[Math.floor(ring.length / 2)];
        map.set(r * V.COLS + c, { c, r, lit, bg, sep: (Math.max(lit, bg) + 0.05) / (Math.min(lit, bg) + 0.05) });
      }
    }
    return map;
  }
  const summary = (m) => {
    const v = [...m.values()].sort((a, b) => a.sep - b.sep);
    return { n: v.length, worst: v[0], median: v[Math.floor(v.length / 2)],
             under3: v.filter((x) => x.sep < 3).length };
  };
  /** COMPARE TWO FIELDS. What comes back is the PROPERTY plus the context a
   *  human needs to read it — and only the property is gated.
   *
   *  lost      coins pushed ACROSS the 3:1 legibility floor. THE ASSERTION.
   *  touched   how many coins the overlay changed AT ALL. This is what stops
   *            "0 lost" being a statement about an overlay that did nothing.
   *  nearest   the closest surviving coin to the floor, after. How much room
   *            the property has left, measured rather than assumed.
   *  worst     the biggest RELATIVE loss and where. Reported, not gated — see
   *            the assertion below for why it stopped being the criterion.
   *  deepened  coins already BELOW the floor that got worse. Outside the
   *            property (they were illegible before the overlay arrived), so
   *            it is reported rather than gated. */
  const delta = (base, other) => {
    let worst = 0, worstAt = null, lost = 0, n = 0, touched = 0, deepened = 0;
    let u3base = 0, u3other = 0, nearest = Infinity, nearestAt = null, nearestPlain = null;
    for (const [k, b] of base) {
      const o = other.get(k);
      if (!o) continue;
      n++;
      const drop = 1 - o.sep / b.sep;
      if (drop > worst) { worst = drop; worstAt = `${b.c},${b.r}` }
      if (o.sep !== b.sep) touched++;
      if (o.sep < 3) u3other++;
      if (b.sep < 3) { u3base++; if (o.sep < b.sep) deepened++; continue; }
      if (o.sep < 3) lost++;
      if (o.sep < nearest) { nearest = o.sep; nearestAt = `${b.c},${b.r}`; nearestPlain = b.sep; }
    }
    return { worst, worstAt, lost, n, touched, deepened, u3base, u3other,
             nearest: isFinite(nearest) ? nearest : null, nearestAt, nearestPlain };
  };
  /* STAND WHERE THE BEACON IS HOTTEST, AND FIND THAT TILE IN THE SAME CAMERA
   * STATE THE SHOT WILL USE. The first version took the hottest frame off the
   * route trace, which is walked with a FOLLOWING camera, and then shot it with
   * a CUT one — and at that tile a cut camera puts the GATE back on screen, so
   * the beacon was NULL and the whole differential was comparing a frame with
   * itself. It reported the same 1.34% at alpha 0.26 and at 0.70, which is what
   * a vacuous measurement looks like if you are lucky enough to notice. */
  let hot = null;
  for (const [c, r] of path) {
    V.CAM.zoom(TEST_Z);                               // clears camReady -> the tick CUTS
    arm();
    put(c, r);
    const b = G.gateBeacon(S);
    if (b && (!hot || b.a > hot.beacon.a)) hot = { col: c, row: r, board: b.dist, beacon: b };
  }
  if (!hot) throw new Error('followcam: no tile on the route carries a beacon under a cut camera');
  /* ONE TICK, THEN THREE RENDERS OF THE SAME FRAME. The first version of this
   * ticked between the three, and the hunters walked: a hunter beside a coin
   * changes that coin's background ring completely, and the "difference" was
   * measuring the cast rather than the light. It reported a 74.8% loss with the
   * beacon dimmed, which is what a noisy differential looks like. Nothing moves
   * between these three renders except one boolean. */
  V.CAM.zoom(TEST_Z);
  arm();
  put(hot.col, hot.row);
  S.frame = 0;                                        // pin the coin spin, face-on
  const shoot = (mode) => {
    S.round.phase = { kind: mode === 'beacon' ? 'active' : 'bet-entry' };
    S.phase = mode === 'banner' ? 'idle' : 'play';    // 'idle' makes drawOverlays paint the plate
    S.paused = false; G.render(S); S.paused = true;
    return coinSep();
  };
  /** How many device pixels the two renders differ by — the sanity check that
   *  makes the whole differential mean something. A beacon that drew NOTHING
   *  would score a perfect 0% loss, and that is exactly the bug this counts. */
  const pixelDiff = () => {
    S.round.phase = { kind: 'active' }; S.phase = 'play';
    S.paused = false; G.render(S); S.paused = true;
    const a = px2.getImageData(0, 0, cv.width, cv.height).data;
    S.round.phase = { kind: 'bet-entry' };
    S.paused = false; G.render(S); S.paused = true;
    const b = px2.getImageData(0, 0, cv.width, cv.height).data;
    let n = 0, worst = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d0 = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      if (d0 > 0) { n++; if (d0 > worst) worst = d0; }
    }
    return { n, worst, total: a.length / 4 };
  };
  const withB = shoot('beacon');
  const without = shoot('noBeacon');
  const withBanner = shoot('banner');
  out.lit = pixelDiff();
  S.round.phase = { kind: 'active' }; S.phase = 'play';
  const liveB = G.gateBeacon(S);
  out.hot = { col: hot.col, row: hot.row, a: liveB ? liveB.a : 0, r: liveB ? liveB.r : 0,
              board: hot.board, drew: !!liveB };
  out.coins = { beacon: summary(withB), plain: summary(without), banner: summary(withBanner),
                dBeacon: delta(without, withB), dBanner: delta(without, withBanner) };
  /* and the DEAD field's absolute number, reported for the record — the same
   * instrument, the same frame, the coins repainted in orbDead */
  arm();
  put(hot.col, hot.row);
  S.warden = { col: S.player.col, row: S.player.row, start: S.frame,
               run: { x0: S.player.x, y0: S.player.y, x1: S.player.x, y1: S.player.y } };
  S.phase = 'dying';
  S.deathFrames = G.DEATH.TOTAL_F - G.DEATH.REST_AT;      // well past the LOCK
  G.render(S);
  out.coinsDead = summary(coinSep());
  S.warden = null;

  /* ── THE LIGHT GOES OUT WHEN THE GATE IS BARRED ────────────────────────
   *
   * THE CLAIM IS ABOUT A PAINT, SO IT IS MEASURED AT THE PAINT. `drawGateGlow`
   * returns on `runLocked(s)` — the same predicate `drawGate` bars the mouth
   * with — so from the lock frame the beacon draws NOTHING. That is the property.
   *
   * THE OLD FORM WAS A PROXY AND THE PROXY BROKE. It rendered the frame with
   * `round.phase.kind` 'active' and again with 'bet-entry', counted the device
   * pixels that differed, and called `> 2000` "LIT". But `phase.kind` is not the
   * beacon's switch: the ARCH answers to it too, and on this frame the top sliver
   * of the arch is on screen. On the flat pool that sliver differed by 1734 px
   * and the proxy read "dark"; the moment the lava became TILES the same sliver
   * differed by 2044 px and the proxy read "LIT" — with the beacon painting
   * nothing in either case (output/lavatiles/probe-lockdiff.mjs, which bisected
   * it, boxes those pixels at device [611,0,683,25] flat and [611,0,683,30]
   * tiled: the same 72px-wide column at the GATE, taller by five rows of ink).
   * A threshold calibrated against one board's ink is a measurement of that ink.
   *
   * SO THE LIGHT IS COUNTED AT THE CONTEXT. `globalCompositeOperation =
   * 'lighter'` appears exactly once in the whole renderer (js/game.js:3133, in
   * drawGateGlow), so `arc` and `fill` are wrapped for exactly one render and
   * every additive disc is recorded with its geometry. What comes back is what
   * the renderer DID — not what a pixel threshold inferred, and not what
   * `gateBeacon()` would have returned.
   *
   * IT CARRIES ITS OWN POSITIVE CONTROL, WHICH A COUNT CANNOT. One frame before
   * the lock the spy must see EXACTLY ONE disc at EXACTLY the geometry
   * `gateBeacon(s)` reports, to 1e-9. A spy that had gone blind — patched the
   * wrong prototype, or the paint moved to a call it does not watch — then FAILS
   * the check instead of certifying silence.
   *
   * AND `gateBeacon()` KEEPS RETURNING A SOURCE ON ALL THREE FRAMES: the data
   * function knows nothing about the lock, which is exactly why reading it would
   * not answer this question and the DRAW is what has to be measured.
   *
   * The old count is still taken and still printed, with its bounding box beside
   * the arch's own drawn box, so the reason this was retargeted stays on the
   * record instead of being deleted along with it. */
  {
    /** One render with the additive-paint spy armed. The prototype is restored
     *  in `finally`, so a throw inside render cannot leave the page patched. */
    const spyRender = () => {
      const proto = CanvasRenderingContext2D.prototype;
      const rArc = proto.arc, rFill = proto.fill;
      const discs = [];
      let pending = null;
      proto.arc = function (x, y, r) {
        if (this.globalCompositeOperation === 'lighter') pending = { x: x, y: y, r: r };
        return rArc.apply(this, arguments);
      };
      proto.fill = function () {
        if (this.globalCompositeOperation === 'lighter') { discs.push(pending); pending = null; }
        return rFill.apply(this, arguments);
      };
      try { G.render(S); } finally { proto.arc = rArc; proto.fill = rFill; }
      return discs;
    };
    const frameAt = (e) => {
      arm();
      put(hot.col, hot.row);
      const sp = G.pursuerSpawn(S.player.x, S.player.y);
      S.warden = { col: S.player.col, row: S.player.row, start: S.frame,
                   run: { x0: sp.x, y0: sp.y, x1: S.player.x, y1: S.player.y } };
      S.phase = 'dying';
      S.deathFrames = G.DEATH.TOTAL_F - e;
      const b = G.gateBeacon(S);
      S.paused = false;
      const discs = spyRender();
      S.paused = true;
      const a = px2.getImageData(0, 0, cv.width, cv.height).data;
      /* THE OLD PROXY, kept as a diagnostic and not as an assertion */
      const keep = S.round.phase;
      S.round.phase = { kind: 'bet-entry' };
      S.paused = false; G.render(S); S.paused = true;
      const q = px2.getImageData(0, 0, cv.width, cv.height).data;
      S.round.phase = keep;
      let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i] === q[i] && a[i + 1] === q[i + 1] && a[i + 2] === q[i + 2]) continue;
        n++;
        const p = i / 4, x = p % cv.width, y = (p - x) / cv.width;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      const err = (discs.length === 1 && discs[0] && b)
        ? Math.max(Math.abs(discs[0].x - b.x), Math.abs(discs[0].y - b.y), Math.abs(discs[0].r - b.r))
        : null;
      const k = V.scale(), ab = archBox();
      return { e: e, painted: discs.length, disc: discs[0] || null, err: err,
               data: b ? { x: b.x, y: b.y, r: b.r } : null,
               diff: n, box: n ? [x0, y0, x1, y1] : null,
               archDev: [Math.round(ab.x0 * k), Math.round(ab.y0 * k),
                         Math.round(ab.x1 * k), Math.round(ab.y1 * k)] };
    };
    const late = 12;
    out.lock = { late: late, before: frameAt(G.DEATH.LOCK_AT - 1),
                 atLock: frameAt(G.DEATH.LOCK_AT), after: frameAt(G.DEATH.LOCK_AT + late) };
    S.warden = null; S.phase = 'play'; arm();
  }

  /* ── DOES CYAN REACH THE CANVAS — measured on PIXELS ────────────────────
   * Not on the palette object: a token can be changed while a literal survives
   * inside a draw function, and the only statement worth making is about what
   * the player's eye receives. Scans a real frame for the cyan band. */
  function hueScan() {
    const img = px2.getImageData(0, 0, cv.width, cv.height);
    const d = img.data;
    let cyan = 0, purple = 0, white = 0, black = 0, opaque = 0;
    let cyanSample = null, purpleSample = null;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 250) continue;
      opaque++;
      const R = d[i] / 255, Gc = d[i + 1] / 255, Bl = d[i + 2] / 255;
      const mx = Math.max(R, Gc, Bl), mn = Math.min(R, Gc, Bl), ch = mx - mn;
      if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) white++;
      if (d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 0) black++;
      if (ch < 0.18 || mx < 0.18) continue;                 // too grey to have a hue
      let h;
      if (mx === R) h = (((Gc - Bl) / ch) % 6) * 60;
      else if (mx === Gc) h = ((Bl - R) / ch + 2) * 60;
      else h = ((R - Gc) / ch + 4) * 60;
      if (h < 0) h += 360;
      if (h >= 165 && h <= 225) { cyan++; if (!cyanSample) cyanSample = [d[i], d[i + 1], d[i + 2]]; }
      if (h >= 255 && h <= 300) { purple++; if (!purpleSample) purpleSample = [d[i], d[i + 1], d[i + 2]]; }
    }
    return { cyan, purple, white, black, opaque, cyanSample, purpleSample };
  }
  arm();
  put(hot.col, hot.row);
  S.paused = false; G.render(S); S.paused = true;
  out.hues = hueScan();
  /* ══ THE CONTROL: put volt back, in the LIVE palette, and rescan ═══════════
   *
   * `G.PAL` is the renderer's own object, so this is the real ink on the real
   * frame — not a simulation of what volt would have done. That much is
   * unchanged. TWO THINGS ABOUT IT WERE WRONG, and both were found by the
   * projection landing rather than by reading it:
   *
   * 1  IT WENT BLIND ON THE PITCHED BOARD, 18 AUG. The control put the volt into
   *    PAL.player, which is where it used to live. On camera 2 (POV_KY = 1) that
   *    painted 1760 cyan-band pixels and the control went red. On Tim's panel C
   *    (POV_KY 3.4584) THE IDENTICAL INJECTION PAINTS 0 — same code, same frame,
   *    only the projection differs — so the control could no longer turn the
   *    check red, and a control that cannot go red is not a control.
   *
   *    WHY, measured rather than argued. PAL.player has exactly one OPAQUE
   *    consumer that can reach this frame: drawGate's arch stroke (js/game.js
   *    5723 `strokeStyle = shut ? PAL.textDim : PAL.player`, stroked at 5733 and
   *    again at 5734). The GATE is on row 1 — the FAR row — and under KY 3.4584
   *    the far row is 3.09 logical px deep against a flat 6.88, so the arch is
   *    3.06 px tall; POV_WALL_TILES is 0, so it gets no extrusion to stand on;
   *    and at the hottest-beacon tile the whole arch box lands at
   *    y -11.25..-8.18 against a canvas 355.2 logical px tall. THAT IS 0% OF IT
   *    ON THE CANVAS. What is left of the player ink on this frame is
   *    drawGateGlow's beacon, which is ADDITIVE at alpha <= 0.238 over a
   *    near-black floor: it changes FIVE FIGURES of device px — the control
   *    prints that count on every run, beside the 0 it reaches in the band — and
   *    not one of them clears hueScan's OWN 0.18 chroma / 0.18 value floor, so
   *    the scan correctly counts none of them as cyan. The check was fine; the
   *    control was pointed at a paint that had left the canvas.
   *
   * 2  IT RENDERED A FRAME THE CHECK NEVER SAW. `G.render(S)` was called with
   *    `S.paused` still true, and drawOverlays paints the PAUSED banner on a
   *    paused state — so the control was scanning a board with a plate and a
   *    caption over it while the check above scanned one without. `shot()` below
   *    renders the check's own frame, the same way line 1388 does.
   *
   * SO IT IS RE-ROUTED THROUGH PAL.pit, AND THE CHOICE IS STRUCTURAL RATHER THAN
   * LUCKY. pit is the board's own shade: the cavern plate is a full-canvas
   * `fillRect` of it (js/game.js:4006), every floor row is darkened with
   * `fade(PAL.pit, ...)` by its own light (4590), and contactShadow puts a disc
   * of it under the player and under every hunter (6528) — and the player is on
   * the canvas on every frame this camera renders, which is the one thing a
   * follow camera guarantees. It does not depend on the GATE being framed, on a
   * wall having height, or on a banner being up. On the shipped pitched board it
   * puts SIX FIGURES of cyan-band px on the canvas — printed, not asserted as a
   * constant, because the only thing this control is entitled to require is that
   * the number is not zero.
   *
   * AND THE CONTROL NOW PROVES ITS OWN SIGHT, which is the whole point:
   *
   *   painted   device px the injection CHANGED. A control that paints nothing
   *             reads exactly like a subject that is not there — that is the
   *             #FFFFFF defect, where a colour law was judged from the one
   *             render that could not contain its subject. Asserted, not
   *             assumed: 0 here makes this control GREEN and the run BLIND.
   *   revert    device px still differing after the restore. This control runs
   *             in the middle of the evaluate and everything downstream measures
   *             the same canvas, so it may not leave a tinted board behind it.
   *             0 is the assertion.
   *
   * Two renders of the same state are BIT-IDENTICAL on this build (measured:
   * 0 px over three consecutive renders), so `painted` has no noise floor to
   * clear — any nonzero count is the injection and nothing else. */
  {
    const VOLT = '#00F0FF', VOLT_DIM = '#00848C';
    const rawPx = () => px2.getImageData(0, 0, cv.width, cv.height).data;
    /** the CHECK'S OWN FRAME — unpaused, exactly as line 1388 takes it */
    const shot = () => { S.paused = false; G.render(S); S.paused = true; };
    const changed = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
      }
      return n;
    };
    const SHIPPED_PX = rawPx();
    /** Put the volt into the LIVE palette, re-render the check's own frame, scan
     *  it, and put the palette back. Returns the hue scan PLUS the two numbers
     *  that decide whether that scan was looking at anything at all. */
    const inject = (keys) => {
      const keep = {};
      for (const k of Object.keys(keys)) { keep[k] = G.PAL[k]; G.PAL[k] = keys[k]; }
      shot();
      const h = hueScan(), on = rawPx();
      for (const k of Object.keys(keep)) G.PAL[k] = keep[k];
      shot();
      return Object.assign(h, { keys: Object.keys(keys).join(' + '),
                                painted: changed(SHIPPED_PX, on),
                                revert: changed(SHIPPED_PX, rawPx()) });
    };
    out.huesCtl = inject({ pit: VOLT });
    /* THE OLD ROUTE, KEPT AND MEASURED rather than deleted — it is the evidence
     * for the paragraph above, re-derived on every run instead of believed. */
    out.huesCtlOld = inject({ player: VOLT, playerDim: VOLT_DIM });
  }

  out.pal = {};
  for (const k of ['player', 'playerDim', 'floor', 'wall', 'wallLit', 'wallMass', 'orb', 'orbHi', 'orbLo',
                   'orbDead', 'orbDeadHi', 'orbDeadLo', 'danger', 'text', 'pit']) out.pal[k] = G.PAL[k];
  out.castPlayer = G.CAST.palette.player;
  out.chaser = G.CAST.palette.chaser.body;
  out.css = {};
  {
    const cs = getComputedStyle(document.documentElement);
    for (const v of ['--player', '--player-dim', '--value', '--text', '--plaque', '--room']) {
      out.css[v] = cs.getPropertyValue(v).trim();
    }
  }
  /* THE ATLAS PLAYER, measured — the figure a browser actually paints. The
   * ember tokens above do NOT reach him, and reporting "the player is white-hot"
   * without this number would be the hollow half of that sentence. */
  {
    const C = window.SwoobahCast;
    const img = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = C.src; });
    const cnv = document.createElement('canvas');
    cnv.width = img.width; cnv.height = img.height;
    const x = cnv.getContext('2d'); x.drawImage(img, 0, 0);
    const dd = x.getImageData(0, 0, C.CELL, C.CELL).data;     // row 0 col 0 = the player, pose UP
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    let n = 0, rs = 0, gs = 0, bs = 0, best = -1, bestPx = null;
    for (let i = 0; i < dd.length; i += 4) {
      if (dd[i + 3] < 128) continue;
      n++; rs += dd[i]; gs += dd[i + 1]; bs += dd[i + 2];
      const L = 0.2126 * lin(dd[i]) + 0.7152 * lin(dd[i + 1]) + 0.0722 * lin(dd[i + 2]);
      if (L > best) { best = L; bestPx = [dd[i], dd[i + 1], dd[i + 2]]; }
    }
    out.atlasPlayer = { lit: n, mean: [Math.round(rs / n), Math.round(gs / n), Math.round(bs / n)],
                        brightest: bestPx, brightestL: best };
  }
  arm();
  V.CAM.zoom(TEST_Z);
  /* ── THE SAME PROPERTY, WALKED ─────────────────────────────────────────
   *
   * ONE FRAME WAS NEVER THE CLAIM. js/game.js:3038 states the constraint as
   * "no coin loses more than ... ANYWHERE ON THE ROUTE", and this file only ever
   * measured the single frame where the beacon's ALPHA is highest. Those are not
   * the same frame. Alpha is monotone in the distance still to walk, but the
   * DAMAGE depends on which coins the disc happens to lie over — and measured
   * below, the hottest-alpha station is NOT the worst-damage station: the worst
   * is further from the GATE, where a dimmer, wider disc lands on a busier piece
   * of causeway.
   *
   * So the property is evaluated at EVERY TILE OF THE ROUTE THAT CARRIES A
   * BEACON, each one the same with/without difference, on the same pinned
   * face-on spin cell, with the camera CUT to the player exactly as the
   * hottest-frame shot does it.
   *
   * EVERY tile, and not a sampled subset, because a sample rate is a tunable and
   * this file has just been burnt twice by tunables. The first version of this
   * sweep took eight evenly-spaced stations and MISSED the defect it was written
   * to catch: the pre-fix beacon crosses the floor at tile 12,33, and 12,33 is
   * not on the every-seventh-tile grid. A sampling parameter that decides
   * whether a known defect is found is a threshold wearing a different hat.
   * Walking all of them costs a few seconds — measured, not assumed — which is
   * cheaper than the argument about what rate would have been enough.
   *
   * THIS IS WHAT GIVES THE 3:1 PROPERTY ITS TEETH, and it was measured rather
   * than assumed. At the hottest frame alone the PRE-FIX beacon of
   * js/game.js:3029 (alpha 0.42/0.12, the source a flat 6 px outside the rim —
   * the build whose measurement set today's constants) crosses NOTHING on
   * today's board; it only costs 16.9% of one coin, which still stands at
   * 3.78:1. WALKED, the same build puts four coins under the floor at three
   * stations. output/lavatiles/_mutate-beacon.mjs is that experiment, run
   * against this file rather than argued.
   *
   * It runs LAST in this evaluate, deliberately: walking eats coins, and nothing
   * downstream should be measuring a board this block emptied. */
  {
    const shootPhase = (kind) => {
      S.round.phase = { kind: kind }; S.phase = 'play';
      S.paused = false; G.render(S); S.paused = true;
      return coinSep();
    };
    const stations = [];
    let walked = 0;
    for (const [c, r] of path) {
      walked++;
      V.CAM.zoom(TEST_Z);                             // clears camReady -> the tick CUTS
      arm();
      put(c, r);
      const b = G.gateBeacon(S);
      if (!b) continue;
      /* MEASURE THE LIGHT AGAINST THE WHOLE FIELD, not against whatever this
       * probe has already eaten. THIS IS NOT A DETAIL — the first version of
       * this sweep ran on the depleted board and let a deliberately-broken
       * beacon through: output/lavatiles/_mutate-beacon.mjs M3 came back GREEN
       * because the marginal coin it pushes under the floor (12,18) had been
       * swallowed three walks earlier. Wrong subject, not wrong arithmetic —
       * the same class of mistake as measuring the wrong region of the canvas,
       * which is why both of this file's beacon checks were retargeted in the
       * first place. Restored per station, so no station is measured against a
       * board the previous station ate. */
      S.grid.orbs = orbs0.slice(); S.grid.remaining = remaining0;
      S.frame = 0;                                    // pin the coin spin, face-on
      const on = shootPhase('active');
      const off = shootPhase('bet-entry');
      const d = delta(off, on);
      d.col = c; d.row = r; d.a = b.a; d.board = b.dist;
      stations.push(d);
    }
    out.stations = stations;
    out.walked = walked;
  }

  return out;
}, TEST_Z);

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
                  devW: document.querySelector('canvas').width, drawH: G.CAST.DRAW_H,
                  minX: G.CAST.SNAP_MIN_X, dpr: window.devicePixelRatio, rungs: {} };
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
    V.CAM.zoom(zList[0]);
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
if (MUTATED) {
  console.log();
  console.log('  ' + '!'.repeat(78));
  console.log('  MUST-FAIL CONTROL RUN — js/game.js is being SERVED with ' +
    Object.entries(MUT).map(([k, v]) => `${k} bent to ${v}`).join(' and ') + '.');
  console.log('  Nothing on disk was touched. THE PREMISE LINE BELOW IS EXPECTED TO GO RED; every');
  console.log('  check after it is measuring a board that does not ship and means nothing.');
  console.log('  ' + '!'.repeat(78));
}
console.log(`  FOLLOWCAM — CAM_Z ships at ${f(O.shippedZ)}${O.shippedZ === 1 ? " (OFF — today's whole-board framing)" : ''}` +
            `, motion measured at Z ${f(O.testZ)} · ${PHONE.width}x${PHONE.height} phone at DPR ${P.dpr}`);
console.log('  ' + '-'.repeat(78));
console.log();
console.log(`  panel   canvas ${f(P.cssW, 1)} x ${f(P.cssH, 1)} CSS  =  ${P.devW} x ${P.devH} device`);
console.log(`          ${f(P.dscale, 4)} device px / logical px · ${f(P.cssScale, 4)} CSS px / logical px`);
console.log(`  atlas   ${A.sheet[0]}x${A.sheet[1]} sheet · ${A.cell}px cells · the FIGURE in cell 0 fills ${A.figW} x ${A.figH} of one`);
console.log();

/* THE PITCH IS ASSERTED FIRST, AND THE OFF SWITCH SECOND, IN ONE LINE — because
 * they are one statement: "the projection at CAM_Z 1 is EXACTLY the camera Tim
 * picked, and the camera term is the only thing CAM_Z adds to it". Splitting
 * them would let the identity sweep report green against a closed form that had
 * stopped describing the build, which is precisely the failure the retargeted
 * premise exists to make impossible. */
chk(O.off.premise && O.off.ok && O.off.cols >= P.COLS &&
    (O.shippedZ === 1 || (O.off.shipWorstX > 1 && O.off.shipCols < P.COLS)),
  `THE PITCH IS POV_KX ${PITCH.KX} / POV_KY ${PITCH.KY}, AND CAM_Z 1 IS STILL THE OFF SWITCH ON IT`,
  O.off.premise
    ? `THE PROJECTION, read back off the live functions: POV_KX = 1/povS(0) = ${O.off.kx.toFixed(6)} against ` +
      `${PITCH.KX} (|d| ${Math.abs(O.off.kx - PITCH.KX).toExponential(2)}, bound ${K_TOL.toExponential(0)}) and the ` +
      `near row pinned at povS(ROWS) = ${O.off.pin.toFixed(12)} · POV_KY = h(ROWS)/h(0) = ${O.off.ky.toFixed(6)} ` +
      `against ${PITCH.KY} (|d| ${Math.abs(O.off.ky - PITCH.KY).toExponential(2)}), h being povY's own central ` +
      `difference, which is EXACT for a quadratic: the far row is ${f(O.off.hFar, 2)} logical px deep and the near ` +
      `row ${f(O.off.hNear, 2)}, against ${f(O.off.flatRowH, 2)} if povY were still linear
` +
      `           AND THE WHOLE CURVE, not just its two ends: over ${4 * P.ROWS + 1} depths at quarter-row steps the ` +
      `live povS differs from s(u) = 1/(1+(KX-1)(1-u/ROWS)) by at most ${O.off.sRes.toExponential(2)} and the live ` +
      `povY from the quadratic by at most ${O.off.yRes.toExponential(2)} logical px — a constant can be right while ` +
      `the curve is wrong, so both are stated
` +
      `           AT CAM_Z 1: ${O.off.n} points swept over the whole board · worst |dx| ${O.off.worstX} px · worst ` +
      `|dy| ${O.off.worstY} px · wall extrusion back to ${f(O.off.wall, 3)} · ${f(O.off.cols, 1)} columns on screen ` +
      `(the whole board)
` +
      `           AT THE SHIPPED ${f(O.off.shipZ)}: the SAME sweep against the SAME closed form is off by ` +
      `${f(O.off.shipWorstX, 1)} px in x and ${f(O.off.shipWorstY, 1)} px in y, the wall is ${f(O.off.shipWall, 3)} ` +
      `and ${f(O.off.shipCols, 1)} columns are on screen — so the branch is exercised BOTH ways, and a camera that ` +
      'silently failed to turn on would fail here rather than pass quietly'
    : `THE CAMERA IS NOT THE ONE THIS FILE IS POINTED AT. Read back off the live projection: POV_KX = 1/povS(0) = ` +
      `${O.off.kx.toFixed(6)} (want ${PITCH.KX}), near-row pin povS(ROWS) = ${O.off.pin.toFixed(12)} (want 1), ` +
      `POV_KY = h(ROWS)/h(0) = ${O.off.ky.toFixed(6)} (want ${PITCH.KY}) · worst |povS - s(u)| ` +
      `${O.off.sRes.toExponential(2)} (bound 1e-12), worst |povY - y(u)| ${O.off.yRes.toExponential(2)} px ` +
      `(bound 1e-9) · convergence ${O.off.conv ? 'OK' : 'WRONG'}, pitch ${O.off.pitch ? 'OK' : 'WRONG'}
` +
      `           EITHER js/game.js's POV_KX/POV_KY have drifted from the 18 Aug pick, or the projection's FORM has ` +
      `changed under them. Nothing below this line has been compared against the right board: the closed form, the ` +
      `naive control and the deadzone's clamp-clearance all read the same s(u) and y(u) this premise just failed on.`);

chk(ship.castCells >= 6 && ship.cellCss >= A.cell,
  'THE CAST reaches 1.0x native — one atlas pixel gets at least one CSS pixel',
  `${ship.castCells} atlas blits in the frame · cell ${f(ship.cellDev, 1)} device px = ${f(ship.cellCss, 2)} CSS px ` +
  `against a ${A.cell}px cell = ${f(ship.cellCss / A.cell, 3)}x CSS, ${f(ship.cellDev / A.cell, 3)}x device · ` +
  `the FIGURE stands ${f(ship.figCss, 1)} CSS px (${f(ctlR.figCss, 1)} at Z 1)`);

/* THE ROW COUNT IS NOT THE ONE THIS FILE USED TO PRINT, and the difference is
 * the instrument rather than the camera: under a quadratic povY the two PARTIAL
 * rows at the canvas edges are the TALLEST on the board and the old remainder
 * divided them both by the FAR row's pitch — the shortest. The integer span was
 * always right; only the fractions moved. Both pitches are printed so the
 * arithmetic can be redone by hand off this line. */
chk(ship.cols <= CEIL,
  'THE WINDOW crops far enough that a column is at least one atlas cell wide',
  `${f(ship.cols, 2)} columns x ${f(ship.rows, 2)} rows on screen, board is ${P.COLS} x ${P.ROWS} · ` +
  `a column is ${f(ship.colCss, 2)} CSS px · ceiling is panel/cell = ${f(P.cssW, 0)}/${A.cell} = ${f(CEIL, 2)} columns\n` +
  `           the rows: boundaries ${ship.rLo}..${ship.rHi} land on the canvas, so ${ship.rHi - ship.rLo} WHOLE rows, ` +
  `plus ${ship.rowHTop === null ? 'no top partial (the far edge is on screen)' :
     f(ship.fracTop, 3) + ' of row ' + (ship.rLo - 1) + ' at its own ' + f(ship.rowHTop, 2) + ' px pitch'} ` +
  `and ${ship.rowHBot === null ? 'no bottom partial (the near edge is on screen)' :
     f(ship.fracBot, 3) + ' of row ' + ship.rHi + ' at its own ' + f(ship.rowHBot, 2) + ' px pitch'} · ` +
  `dividing BOTH partials by the far row's ${f(ship.rowHFar, 2)} px pitch instead — the form this file used until ` +
  `18 Aug — reads ${f(ship.rowsOld, 2)} rows. On a LINEAR povY the two are identical by construction; the gap ` +
  `between them here is the whole size of the defect, and it is why the 31.0 on the record is not this board`);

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
  'the WINDOW check, fed CAM_Z 1 (the PRE-CAMERA framing, which is no longer what ships)',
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

/* ══ THE GATE BEACON — the answer to a cost this file used only to report ════
 *
 * EVERY CONTROL BELOW RUNS THE SAME ASSERTION AGAINST A BROKEN INPUT. Not a
 * rephrasing of it and not a hand-computed "this would fail": the assertions are
 * lifted into named functions and the control calls the identical function with
 * the naive/constant/dead input. A control that is a second implementation of
 * the check is a second thing that can be wrong. */
console.log();
console.log('  == THE GATE BEACON — how a player finds a PLACE the camera cropped off ' + '='.repeat(7));
console.log();
const TR = B.trace, beac = TR.filter((t) => t.beacon);

/** THE BEARING ASSERTION: every beacon points along `pick(frame)`, to 1e-9. */
const bearingErr = (pick) => Math.max(...beac.map((t) => {
  const u = pick(t);
  return Math.max(Math.abs(u[0] - t.beacon.ux), Math.abs(u[1] - t.beacon.uy));
}));
const errTrue = bearingErr((t) => t.trueU);
const errNaive = bearingErr((t) => t.naiveU);

chk(beac.length > 0 && errTrue <= 1e-9,
  'WHICH WAY — the beacon sits where the ray to the GATE leaves the view, exactly',
  `${beac.length} of ${TR.length} frames on the ${B.route.tiles}-tile spawn->GATE route carry a beacon · ` +
  `worst bearing error against the TRUE direction ${errTrue.toExponential(2)} (bound 1e-9) · ` +
  `the source travels x ${f(Math.min(...beac.map((t) => t.beacon.ex)), 0)}..${f(Math.max(...beac.map((t) => t.beacon.ex)), 0)} ` +
  `and y ${f(Math.min(...beac.map((t) => t.beacon.ey)), 0)}..${f(Math.max(...beac.map((t) => t.beacon.ey)), 0)} ` +
  `on a ${f(P.VIEW_W, 0)} x ${f(P.VIEW_H, 0)} canvas`);

/** THE NEVER-NEITHER ASSERTION, over a beacon-visibility predicate. */
const gaps = (hasBeacon) => TR.filter((t) => !t.arch && !hasBeacon(t)).length;
const gapReal = gaps((t) => !!t.beacon);
/* THE THRESHOLD IS DERIVED, not picked: the midpoint of the range the real
 * beacon actually burns over, so the control provably strips the NEARER HALF of
 * the beacon frames. A hand-typed "12 tiles" stripped nothing — the beacon
 * never gets closer than 12.9 tiles — and the control came out green, which is
 * a control that proves nothing. */
const beaconD = beac.map((t) => t.board);
const FAR_ONLY = (Math.min(...beaconD) + Math.max(...beaconD)) / 2;
const gapFarOnly = gaps((t) => !!t.beacon && t.board >= FAR_ONLY);
const both = TR.filter((t) => t.beacon && t.arch).length;
chk(gapReal === 0,
  'YOU ARE NEVER LEFT WITH NEITHER — the arch takes over from the light, with no gap',
  `${TR.length} frames: ${TR.filter((t) => t.arch).length} show the arch itself, ${beac.length} carry the beacon, ` +
  `${both} carry both (the handover), and ${gapReal} carry NOTHING · the arch box is re-derived from drawGate's ` +
  'own geometry, not from the GATE tile centre — they disagree at exactly this handover');

/** THE HOW-FAR ASSERTION: reach and alpha never rise as the distance rises, and
 *  they actually MOVE (a constant light is monotone for free). */
const howFar = (rOf, aOf) => {
  const by = beac.slice().sort((x, y) => x.board - y.board);
  let ok = true;
  for (let i = 1; i < by.length; i++) {
    if (rOf(by[i]) > rOf(by[i - 1]) + 1e-9 || aOf(by[i]) > aOf(by[i - 1]) + 1e-9) ok = false;
  }
  const rs = beac.map(rOf), as = beac.map(aOf);
  const rSp = Math.max(...rs) - Math.min(...rs), aSp = Math.max(...as) - Math.min(...as);
  return { ok: ok && rSp > 10 && aSp > 0.05, mono: ok, rSp, aSp,
           rMin: Math.min(...rs), rMax: Math.max(...rs), aMin: Math.min(...as), aMax: Math.max(...as) };
};
const HF = howFar((t) => t.beacon.r, (t) => t.beacon.a);
const meanR = beac.reduce((a, t) => a + t.beacon.r, 0) / beac.length;
const meanA = beac.reduce((a, t) => a + t.beacon.a, 0) / beac.length;
const HFctl = howFar(() => meanR, () => meanA);
chk(HF.ok,
  'HOW FAR — reach and intensity both fall monotonically with the distance still to walk',
  `over ${beac.length} frames spanning ${f(Math.min(...beac.map((t) => t.board)), 0)}..${f(Math.max(...beac.map((t) => t.board)), 0)} board px: ` +
  `reach ${f(HF.rMin, 1)}..${f(HF.rMax, 1)} logical px (spread ${f(HF.rSp, 1)}), alpha ${f(HF.aMin, 3)}..${f(HF.aMax, 3)} ` +
  `(spread ${f(HF.aSp, 3)}), monotone ${HF.mono} · it cannot say "nearer" while you walk away\n` +
  '           STATED AS A LIMITATION: this is an ANALOGUE channel. Two quantities move together and the ' +
  'discrete beat is ARRIVAL (the light ends as the arch enters) — but it says nearer/further, never "eleven tiles".');

const SLACK = 1;
const runaway = beac.filter((t) => {
  const PUSH = t.beacon.push + SLACK;
  return t.beacon.x < -PUSH || t.beacon.x > P.VIEW_W + PUSH ||
         t.beacon.y < -PUSH || t.beacon.y > P.VIEW_H + PUSH;
}).length;
const PUSH = Math.max(...beac.map((t) => t.beacon.push));
const missed = beac.filter((t) => t.beacon.x + t.beacon.r < 0 || t.beacon.x - t.beacon.r > P.VIEW_W ||
                                  t.beacon.y + t.beacon.r < 0 || t.beacon.y - t.beacon.r > P.VIEW_H).length;
chk(runaway === 0 && missed === 0,
  'IT STAYS IN THE FRAME — the source never runs off, and its light always reaches the canvas',
  `${runaway} of ${beac.length} sources beyond the rim + their own push (up to ${f(PUSH, 1)}px), ${missed} discs that miss the canvas entirely`);

/** THE WRAP ASSERTION, as a predicate over (before, after). */
const WR = B.wrap;
const wrapSane = (a) => !!a && !!a.beacon && isFinite(a.beacon.x) && isFinite(a.beacon.y) &&
  Math.abs(a.beacon.ux - a.trueU[0]) <= 1e-9 && Math.abs(a.beacon.uy - a.trueU[1]) <= 1e-9;
const wrapMoved = WR.before && WR.after && WR.before.beacon && WR.after.beacon
  ? Math.abs(WR.after.beacon.ux - WR.before.beacon.ux) : 0;
/* PRINTED DEFENSIVELY, FOR THE REASON THE LOCK ASSERTION BELOW ALREADY GIVES.
 * This describer read `WR.before.beacon.ux` unguarded, and on 18 Aug the pitched
 * camera made `WR.before.beacon` NULL — the +5 rows the pitch pulls into frame
 * put the GATE on screen at the wrap, so no beacon fires there and there is no
 * bearing to print. The check's VERDICT was already false and correct; the
 * describer threw while building the failure text and took the whole probe down
 * with it, so the run died at this line with every check after it unreported and
 * a mutation harness would have read the corpse as GREEN. The PREDICATE ABOVE IS
 * UNCHANGED — not one clause added, removed or loosened. Only the sentence that
 * explains it can now survive its own failure. */
const bearOf = (a) => (a && a.beacon ? `(${f(a.beacon.ux, 3)},${f(a.beacon.uy, 3)})` : 'NO BEACON — the GATE was on screen');
const wrapErrOf = (a) => (a && a.beacon
  ? Math.max(Math.abs(a.beacon.ux - a.trueU[0]), Math.abs(a.beacon.uy - a.trueU[1])).toExponential(2)
  : 'n/a — no beacon on that frame');
chk(WR.idx > 0 && wrapSane(WR.before) && wrapSane(WR.after) && wrapMoved > 0.01,
  'IT SURVIVES THE TUNNEL WRAP — it re-points from the new side on the very next frame',
  WR.idx < 0 ? 'the player never wrapped in 60 frames of walking west on a tunnel row'
  : `wrap on frame ${WR.idx} · bearing ${bearOf(WR.before)} -> ${bearOf(WR.after)} · the frame AFTER the wrap ` +
    `agrees with the true bearing from the NEW position to ${wrapErrOf(WR.after)} · ` +
    `${WR.nulls} of ${WR.n} frames carried no beacon (the GATE was on screen)` +
    (wrapSane(WR.before) && wrapSane(WR.after) ? ''
      : `\n           THE TRACE CANNOT EXERCISE THE PROPERTY ON THIS CAMERA. A re-pointing beacon can only be ` +
        `measured on a frame that HAS one, and under POV_KY ${PITCH.KY} the far rows compress enough to hold the ` +
        `GATE in frame on TUNNEL_ROWS[0], where this trace walks — and there gateBeacon() correctly returns null. ` +
        `That is a PREMISE gone, not a beacon defect, and retargeting it means choosing a different trace, which is ` +
        `a call this file does not get to make on its own.`));

/** THE LOCK ASSERTION, over what drawGateGlow PAINTED.
 *
 *  `dark` is the property. The pre-lock frame is its own POSITIVE CONTROL and is
 *  asserted the other way — one disc, at gateBeacon()'s exact geometry — so a
 *  silence can never be read as "the light went out" when it is really "the
 *  instrument went blind".
 *
 *  EVERY FIELD BELOW IS PRINTED DEFENSIVELY. A check whose failure path throws
 *  is a check that takes the whole probe down with it instead of reporting, and
 *  the mutation harness then reads the corpse as 0 FAIL lines — i.e. as GREEN.
 *  That happened, on the first run of output/lavatiles/_mutate-beacon.mjs, and
 *  it is the reason the describers below exist. */
const LK = B.lock;
const dark = (fr) => fr.painted === 0;
const drewTheBeacon = (fr) => fr.painted === 1 && fr.err !== null && fr.err <= 1e-9;
const discOf = (fr) => (fr.disc ? `at (${f(fr.disc.x, 2)},${f(fr.disc.y, 2)}) r ${f(fr.disc.r, 2)}` : 'NOTHING AT ALL');
const errOf = (fr) => (fr.err === null ? 'n/a — no single disc to compare' : fr.err.toExponential(2));
const reachOf = (fr) => (fr.data ? f(fr.data.r, 1) + 'px' : 'null');
chk(drewTheBeacon(LK.before) && dark(LK.atLock) && dark(LK.after),
  'THE LIGHT GOES OUT WHEN THE GATE IS BARRED — the beacon stops PAINTING on the lock frame',
  `counted at the context rather than inferred from a pixel threshold: one frame before DEATH_LOCK_AT ` +
  `drawGateGlow issues ${LK.before.painted} additive disc, ${discOf(LK.before)} — agreeing with ` +
  `gateBeacon()'s own answer to ${errOf(LK.before)} (bound 1e-9). ON THE LOCK FRAME ITSELF ` +
  `${LK.atLock.painted}; ${LK.late} frames later ${LK.after.painted}\n` +
  `           gateBeacon() STILL returns a source on all three (reach ${reachOf(LK.atLock)} at the lock) — the ` +
  'data function knows nothing about the lock, so reading it would not answer this and the DRAW is what is ' +
  'measured. drawGateGlow gates on runLocked(), the same predicate drawGate bars the mouth with; ' +
  'round.phase.kind stays "active" through the whole dying window because the round does not settle until ' +
  `the receipt\n` +
  `           REPORTED, NOT GATED, and it is why this is no longer a pixel count: with phase.kind toggled the ` +
  `lock frame still differs by ${LK.atLock.diff} device px` +
  (LK.atLock.box ? ` in [${LK.atLock.box.join(',')}]` : '') +
  `, around the ARCH's own stroke box [${LK.atLock.archDev.join(',')}] — drawGate reads the SAME phase.kind ` +
  `(js/game.js:2807 \`live = s.round.phase.kind === 'active'\`) and answers with its alpha, its gold fill and ` +
  `its shadowBlur bloom, which is why the differing pixels run a little wider than the stroke. That count WAS ` +
  `the assertion, at a threshold of 2000: it measures 1734 on the FLAT pool and 2044 on the TILED one — one ` +
  `either side of the line, with ZERO discs painted in both cases. THIS run reads ${LK.atLock.diff}`);

/** THE COIN ASSERTION, AS THE PROPERTY IT WAS ALWAYS PROTECTING: the beacon may
 *  not push a coin across the 3:1 legibility floor. ONE predicate, fed four
 *  ways — the hottest frame, every station on the route, and (as the control)
 *  the banner plate.
 *
 *  IT USED TO CARRY A 5% RELATIVE-LOSS BOUND, AND THAT BOUND WAS A PROXY THAT
 *  BROKE TWICE OVER.
 *
 *  ONE — it is a RATIO OF TWO RENDERS OF THE SAME BOARD, so it moves when the
 *  board's own ink moves with no light changing at all. It read 4.61% on the
 *  flat pool and 7.67% on the tiled one AT THE SAME COIN (13,4) under the SAME
 *  beacon: the texture made that coin's face brighter (L 0.262 -> 0.282), so an
 *  identical absolute lift on its ground cost a larger fraction of a larger
 *  ratio. Raising 5% to 8% would have been a bound moved because it fired, which
 *  is the habit that let the dead-coin ramp ship.
 *
 *  TWO — and this one is worse: 5% was never actually true of the shipped build.
 *  js/game.js:3038 states the constraint as "anywhere on the route", but the
 *  check only ever looked at ONE frame. Walk it, and the SHIPPED beacon costs
 *  22.8% at a station the old check never visited — four and a half times the
 *  bound, on the build the bound was written to bless. A bound the build already
 *  violated everywhere except at the one place it was measured is not protecting
 *  anything; it is reporting where it was pointed. The table under this check
 *  prints all 39 stations, so that claim is re-derived on every run.
 *
 *  SO THE BOUND IS GONE, THE PROPERTY IS GATED, AND IT IS GATED EVERYWHERE. The
 *  relative loss is still measured and still printed — as the early-warning
 *  number a human reads, not as the criterion a machine trips on.
 *
 *  AND THE RETARGET IS PROVEN, NOT ASSERTED. The defect the bound existed for is
 *  on the record at js/game.js:3029 — alpha 0.42/0.12 with the source a flat
 *  6 px outside the rim, "costing ONE coin 56.7% of its separation and pushing
 *  it under 3:1". output/lavatiles/_mutate-beacon.mjs puts that exact build back
 *  and runs this file against it: AT THE HOTTEST FRAME ALONE IT CROSSES NOTHING
 *  on today's board — 16.9% off one coin, which still stands at 3.78:1 — and
 *  this line would have gone green on the very defect it exists for. WALKED, the
 *  same build puts FOUR coins under the floor at three separate stations:
 *  12,18 goes 4.44:1 -> 2.93:1 at tile 12,33, 12,8 goes 4.08:1 -> 2.51:1 at
 *  10,23, 12,6 goes 4.28:1 -> 2.82:1 at 10,21. The route sweep is not
 *  decoration — it is the entire difference between a check with teeth and a
 *  check that agrees with whatever it is pointed at. */
const CN = B.coins;
const coinOk = (d) => d.n > 0 && d.lost === 0;
const ST = B.stations;
const crossings = ST.reduce((a, x) => a + x.lost, 0);
const loudest = ST.slice().sort((a, b) => b.worst - a.worst)[0];
const tightest = ST.filter((x) => x.nearest !== null).slice().sort((a, b) => a.nearest - b.nearest)[0];
chk(coinOk(CN.dBeacon) && ST.length >= 4 && ST.every((x) => coinOk(x)) && B.lit.n > 20000 && B.hot.drew,
  'THE BEACON DOES NOT COST THE MONEY — no coin crosses 3:1, at the hottest frame OR anywhere on the route',
  `AT THE HOTTEST BEACON (tile ${B.hot.col},${B.hot.row}, ${f(B.hot.board, 0)} board px from the GATE, ` +
  `alpha ${f(B.hot.a, 3)}, reach ${f(B.hot.r, 0)}px): ${CN.dBeacon.n} coins compared · ` +
  `${CN.dBeacon.lost} PUSHED UNDER 3:1 — THAT IS THE ASSERTION · the light reached ${CN.dBeacon.touched} of them ` +
  `at all, and the nearest coin still standing above the floor sits at ${f(CN.dBeacon.nearest)}:1` +
  `${CN.dBeacon.nearestAt ? ' (tile ' + CN.dBeacon.nearestAt + ')' : ''}
` +
  `           ALONG THE WHOLE ROUTE: the identical predicate at ${ST.length} stations — EVERY tile of the ` +
  `${B.walked}-tile walk that carries a beacon, not a sampled subset · ${crossings} crossings in total · ` +
  `the LOUDEST station is tile ` +
  `${loudest.col},${loudest.row} (alpha ${f(loudest.a, 3)}) at ${f(100 * loudest.worst, 2)}% on coin ` +
  `${loudest.worstAt} — NOT the hottest-alpha frame, which is the whole reason one frame was not enough · the ` +
  `TIGHTEST coin anywhere is ${tightest.nearestAt} at station ${tightest.col},${tightest.row}, standing at ` +
  `${f(tightest.nearest)}:1 with ${f(tightest.nearest - 3, 3)} of headroom left — it reads ` +
  `${f(tightest.nearestPlain)}:1 with the beacon OFF, so ${tightest.nearestPlain - tightest.nearest < 0.005 ? 'the light is not what put it there' : 'the light cost it ' + f(tightest.nearestPlain - tightest.nearest, 3)}
` +
  `           REPORTED, NOT GATED: worst loss at the hottest frame ${f(100 * CN.dBeacon.worst, 2)}%` +
  `${CN.dBeacon.worstAt ? ' at tile ' + CN.dBeacon.worstAt : ''} — the same coin measures 4.61% on the FLAT ` +
  `pool under the identical light, which is why it is a report and not a bound · ${CN.dBeacon.u3base} coins were ` +
  `already under 3:1 before the beacon and ${CN.dBeacon.deepened} of those got worse · ${CN.dBeacon.u3other} are ` +
  `under 3:1 after it
` +
  `           the two frames differ by ${B.lit.n} device pixels (${f(100 * B.lit.n / B.lit.total, 1)}% of the canvas, ` +
  `peak channel delta ${B.lit.worst}) — WITHOUT THIS THE CHECK WOULD BE VACUOUS: a beacon that drew nothing ` +
  `would score a perfect 0% loss, and an earlier version of this file did exactly that
` +
  `           absolute, at the pinned face-on spin cell: worst ${f(CN.beacon.worst.sep)}:1 / median ` +
  `${f(CN.beacon.median.sep)}:1 with the beacon, ${f(CN.plain.worst.sep)}:1 / ${f(CN.plain.median.sep)}:1 without`)

console.log();
console.log('  ── THE MONEY, WALKED — the 3:1 property at every station on the route ' + '-'.repeat(9));
console.log('  station  alpha  board px  coins  touched  CROSS  worst loss (coin)   tightest survivor');
for (const x of ST) {
  console.log(`  ${(x.col + ',' + x.row).padEnd(8)} ${f(x.a, 3).padStart(5)}  ${f(x.board, 0).padStart(8)}  ` +
    `${String(x.n).padStart(5)}  ${String(x.touched).padStart(7)}  ${String(x.lost).padStart(5)}  ` +
    `${(f(100 * x.worst, 2) + '% ' + (x.worstAt || '')).padEnd(19)} ${f(x.nearest)}` +
    `${x.nearestAt ? ' (' + x.nearestAt + ', off ' + f(x.nearestPlain) + ')' : ''}`);
}
console.log(`  the old check measured tile ${B.hot.col},${B.hot.row} ONLY — the highest ALPHA, which is not the ` +
  `highest damage.`);

/* ══ THE PALETTE ═════════════════════════════════════════════════════════ */
console.log();
console.log('  == WHITE-HOT EMBER — cyan retires from this game ' + '='.repeat(29));
console.log();
const PALL = B.pal, EM = PALL.player;
const boardInks = ['orb', 'orbHi', 'wall', 'wallLit', 'wallMass', 'floor', 'danger', 'orbDead']
  .map((k) => [k, PALL[k], lum(PALL[k])]).sort((a, b) => b[2] - a[2]);
/** THE PLAYER-INK ASSERTION, as one function, so the controls can be FED it. */
const inkOk = (hex) => {
  const sp = hex2rgb(hex)[0] - hex2rgb(hex)[2];
  return lum(hex) > boardInks[0][2] &&           // brightest thing on the board
         hex.toLowerCase() !== '#ffffff' &&       // BAN 5
         sp >= 16 &&                              // visibly warm, not a white
         contrast(hex, PALL.floor) >= 4.5 &&      // reads where the player lives
         ciede2000(hex, PALL.orb) >= 15;          // can never be read as money
};
chk(inkOk(EM),
  'THE PLAYER INK IS THE BRIGHTEST THING ON THE BOARD — not white, and never money',
  `${EM} L ${f(lum(EM), 4)} · beats the next brightest board ink (${boardInks[0][0]} ${boardInks[0][1]} ` +
  `L ${f(boardInks[0][2], 4)}) by ${f(lum(EM) / boardInks[0][2])}x and the GOLD MONEY (${PALL.orb} ` +
  `L ${f(lum(PALL.orb), 4)}) by ${f(lum(EM) / lum(PALL.orb))}x · R-B spread ${hex2rgb(EM)[0] - hex2rgb(EM)[2]}/255 ` +
  `so it reads warm · ${f(contrast(EM, PALL.floor))}:1 on the basalt it lives on · dE00 ${f(ciede2000(EM, PALL.orb))} from the money`);

chk(B.hues.cyan === 0,
  'CYAN DOES NOT REACH THE CANVAS — measured on the pixels of a real frame, not on a token',
  `${B.hues.opaque} opaque pixels scanned, ${B.hues.cyan} in the cyan band (165-225 deg above 0.18 chroma) · ` +
  `literal #ffffff ${B.hues.white}, literal #000000 ${B.hues.black} — REPORTED not gated: the cast atlas is ` +
  'photo-derived and owns its own pixels, so BAN 5 is a claim about authored ink, not about a bitmap');

chk(B.hues.purple === 0, 'NO PURPLE OR LILA REACHES THE CANVAS (BAN 6)',
  `${B.hues.purple} pixels in the 255-300 deg band` +
  (B.hues.purpleSample ? ` (first: rgb(${B.hues.purpleSample.join(',')}))` : ''));

console.log();
ctl(errNaive > 1e-9,
  'the BEARING assertion, fed the NAIVE beacon (clamp the GATE point to the nearest rim, per axis)',
  `the same function measures a worst error of ${f(errNaive, 4)} on the identical ${beac.length} frames where the ` +
  'real beacon measured ' + errTrue.toExponential(2) + ' — the naive form points at the wrong part of the rim ' +
  'exactly where the camera is against its clamp, which is the last stretch of every walk');

ctl(gapFarOnly > 0,
  `the NEVER-NEITHER assertion, fed a beacon that only fires beyond ${f(FAR_ONLY / P.TILE, 1)} tiles ("show it when far")`,
  `${gapFarOnly} of ${TR.length} frames would show neither the arch nor a light — the hole lands exactly where ` +
  'the player is closing in on cash-out, which is the worst place on the route to lose the cue');

ctl(!HFctl.ok,
  'the HOW-FAR assertion, fed a CONSTANT beacon (a light that was never keyed on distance)',
  `the same function reports monotone=${HFctl.mono} with a reach spread of ${f(HFctl.rSp, 1)} and an alpha spread ` +
  `of ${f(HFctl.aSp, 3)}, against ${f(HF.rSp, 1)} / ${f(HF.aSp, 3)} for the real one — a constant light passes ` +
  '"monotone" for free, which is why the spread is part of the assertion');

ctl(!(wrapMoved <= 1e-9),
  'the WRAP assertion, restated as "the bearing is UNCHANGED across the teleport"',
  `the x-bearing moved ${f(wrapMoved, 4)} across the wrap, so the unchanged-form fails — a beacon that did not ` +
  're-point would be aiming at the far side of the board, through a wall');

ctl(!coinOk(CN.dBanner),
  'the SAME difference instrument, fed the BANNER PLATE — a known, documented coin-damager',
  `the plate is 0.9-alpha black drawn AFTER the coin pass (session 9 §51 measured it damaging 44 of 509 ` +
  `coins, and it is an open complaint). Fed to the identical function on the identical frame it pushes ` +
  `${CN.dBanner.lost} coin(s) under 3:1 against ${CN.dBeacon.lost} for the beacon — so the RETARGETED assertion, ` +
  `which no longer carries a relative bound at all, still goes red on a real coin-damager. Corroborating and ` +
  `not gated: worst loss ${f(100 * CN.dBanner.worst, 1)}%${CN.dBanner.worstAt ? ' at tile ' + CN.dBanner.worstAt : ''} ` +
  `against ${f(100 * CN.dBeacon.worst, 2)}% for the beacon, and the plate darkens the coins' OWN faces (it is ` +
  'drawn after them) where the beacon is additive light drawn before them')

/* THE CYAN CONTROL, RE-ARMED AND SELF-PROVING. Three clauses, and the first two
 * are about the CONTROL rather than about the check:
 *   painted > 0    the injection reached the canvas. Without this, "0 cyan" from
 *                  a control is indistinguishable from "0 cyan" from a frame
 *                  that never carried the ink — which is the #FFFFFF defect
 *                  exactly, and is how this control went blind on 18 Aug.
 *   revert === 0   it handed the board back untouched, so nothing downstream is
 *                  measuring a tinted canvas.
 *   cyan > 0       and only then: the scan can see the band it is asserting on. */
const CY = B.huesCtl, CYP = B.huesCtlOld;
ctl(CY.painted > 0 && CY.revert === 0 && CY.cyan > 0,
  `the CYAN scan, fed the retired volt #00F0FF put back into the LIVE palette object (PAL.${CY.keys})`,
  (CY.painted === 0
    ? 'THE INJECTION PAINTED NOTHING — 0 device px changed on the frame. The cyan count below is therefore a ' +
      'statement about a frame that never carried the ink, NOT about cyan being absent, and this control is ' +
      'BLIND: the check above may not be read as green on the strength of it. '
    : `THE INJECTION PAINTED ${CY.painted} device px — asserted by the control ITSELF, because a control that ` +
      'silently paints nothing reads exactly like a subject that is not there. ') +
  `${CY.cyan} land in the cyan band` +
  (CY.cyanSample ? ` (first: rgb(${CY.cyanSample.join(',')}))` : '') +
  `, against ${B.hues.cyan} on the shipped palette` +
  (CY.painted > 0 && CY.cyan > 0
    ? ' — so the scan is looking at the right frame and can see ink\n'
    : ' — WHICH SETTLES NOTHING EITHER WAY. Re-route the injection through a paint path that renders on ' +
      'this board; do not relax what the scan asserts.\n') +
  `           AND IT GIVES THE BOARD BACK: ${CY.revert} device px differ from the shipped render after the ` +
  'restore (0 is the assertion — this control runs mid-evaluate and everything after it measures the same canvas)\n' +
  `           ROUTED THROUGH PAL.${CY.keys} ON 18 AUG, AND THIS IS THE MEASUREMENT THAT FORCED IT: fed instead to ` +
  `PAL.player + PAL.playerDim — where the volt actually used to live — the identical injection changes ` +
  `${CYP.painted} device px and puts ${CYP.cyan} of them in the band. On a POV_KY = 1 build it puts 1760 there. ` +
  `PAL.player's only OPAQUE consumer that can reach this frame is drawGate's arch stroke, and the GATE is on the ` +
  `FAR row: under POV_KY ${PITCH.KY} that row is 3.09 logical px deep, POV_WALL_TILES is 0 so the arch gets no ` +
  'extrusion to stand on, and the whole arch box sits ABOVE the canvas — 0% of it on screen. What is left is ' +
  "drawGateGlow's ADDITIVE beacon, and additive light at alpha <= 0.238 over a near-black floor never clears " +
  "hueScan's own 0.18 chroma / 0.18 value floor. PAL.pit does not depend on the GATE being framed: it is the " +
  'full-canvas cavern plate, the per-row floor darkening, and the contact shadow under the player — who is on ' +
  'screen on every frame a FOLLOW camera renders, which is the one thing this camera guarantees');

ctl(!inkOk('#ffffff'),
  'the PLAYER-INK assertion, fed #ffffff — the one ink that trivially wins on brightness',
  'it beats every board ink on luminance and the same function still returns false, on BAN 5 and on the ' +
  'warm-spread clause — "brightest" is not the whole assertion');
ctl(!inkOk(PALL.orb),
  'the PLAYER-INK assertion, fed the GOLD MONEY itself',
  `dE00 from the money is ${f(ciede2000(PALL.orb, PALL.orb))} against a floor of 15, and L ${f(lum(PALL.orb), 4)} ` +
  `does not beat ${boardInks[0][0]} — an ink you cannot tell from a coin fails even though it is a fine warm colour`);

/* ── THE FULL MEASURED PALETTE — reported, and this is the record ────────── */
console.log();
console.log('  ── EVERY PAIR THAT MATTERS (WCAG contrast + CIEDE2000, both from the hex) ' + '-'.repeat(4));
const PAIRS = [
  ['PLAYER/GATE ink vs basalt causeway', EM, PALL.floor],
  ['PLAYER/GATE ink vs LAVA POOL', EM, PALL.wall],
  ['PLAYER/GATE ink vs lava lit rim', EM, PALL.wallLit],
  ['PLAYER/GATE ink vs GOLD money', EM, PALL.orb],
  ['PLAYER/GATE ink vs blood (the Warden)', EM, PALL.danger],
  ['player DIM vs basalt causeway', PALL.playerDim, PALL.floor],
  ['GOLD money vs basalt causeway (where coins sit)', PALL.orb, PALL.floor],
  ['GOLD money vs LAVA POOL', PALL.orb, PALL.wall],
  ['GOLD money vs LAVA LIT RIM', PALL.orb, PALL.wallLit],
  ['gold shade (the coin\'s own rim) vs lava lit rim', PALL.orbLo, PALL.wallLit],
  ['DEAD coin vs basalt causeway', PALL.orbDead, PALL.floor],
  ['DEAD coin highlight vs basalt causeway', PALL.orbDeadHi, PALL.floor],
  ['DEAD coin shade vs basalt causeway', PALL.orbDeadLo, PALL.floor],
  ['#ffffff (BANNED) vs LAVA POOL — the CEILING', '#ffffff', PALL.wall],
];
console.log('  pair                                                contrast     dE00');
for (const [n, a, b] of PAIRS) {
  console.log(`  ${n.padEnd(50)} ${f(contrast(a, b)).padStart(7)}:1  ${f(ciede2000(a, b)).padStart(7)}`);
}
console.log();
console.log('  READ THE LAVA ROWS AGAINST THE LAST ONE. Against #f4671b, PURE WHITE itself only reaches');
console.log(`  ${f(contrast('#ffffff', PALL.wall))}:1 — so NO ink that obeys BAN 5 can clear the 3:1 structural floor on the pool.`);
console.log(`  The ember reaches ${f(contrast(EM, PALL.wall))}:1, which is ${f(100 * (contrast(EM, PALL.wall) - 1) / (contrast('#ffffff', PALL.wall) - 1), 0)}% of the whole available range, and it separates`);
console.log(`  by CHROMA there instead: dE00 ${f(ciede2000(EM, PALL.wall))}. The player also never STANDS on lava — a pool is a wall.`);
console.log();
console.log(`  THE GOLD COIN AGAINST THE LAVA, which was asked for by name: ${f(contrast(PALL.orb, PALL.wall))}:1 and dE00 ${f(ciede2000(PALL.orb, PALL.wall))}`);
console.log(`  on the POOL — weak on value, wide on colour, and coins never sit on a pool anyway (${f(contrast(PALL.orb, PALL.floor))}:1 on the`);
console.log(`  basalt they do sit on). The REAL problem is one row down: against the pool's LIT RIM the coin is`);
console.log(`  ${f(contrast(PALL.orb, PALL.wallLit))}:1 and dE00 ${f(ciede2000(PALL.orb, PALL.wallLit))} — about 5 JND, i.e. a gold dot beside a glowing lava edge is very nearly`);
console.log(`  the same colour as it. What saves it is the coin's own dark rim: ${PALL.orbLo} on that rim is ${f(contrast(PALL.orbLo, PALL.wallLit))}:1`);
console.log(`  and dE00 ${f(ciede2000(PALL.orbLo, PALL.wallLit))}. So: a real weakness, carried by the rim rather than by the face, and it`);
console.log(`  belongs to the coin art rather than to this change. On real pixels the LIVE field measures ${f(CN.plain.worst.sep)}:1 worst.`);
console.log();
console.log(`  THE DEAD COIN is in the table because it is a KNOWN, separately-owned defect and the only question`);
console.log(`  is whether this build moved it. PAL.floor is ${PALL.floor} and PAL.orbDead is ${PALL.orbDead}; neither is`);
console.log(`  touched. Analytically ${f(contrast(PALL.orbDead, PALL.floor))}:1 ink-on-ink; on REAL PIXELS at the pinned face-on spin`);
console.log(`  cell, ${f(B.coinsDead.worst.sep)}:1 worst / ${f(B.coinsDead.median.sep)}:1 median over ${B.coinsDead.n} coins, ${B.coinsDead.under3} of them under 3:1 —`);
console.log(`  against ${f(CN.plain.worst.sep)}:1 / ${f(CN.plain.median.sep)}:1 (${CN.plain.under3} under 3:1) for the LIVE field on the identical frame.`);
console.log('  Same instrument, same camera, same geometry: only the coin ramp differs. This build did not move it.');

console.log();
console.log('  ── THE PLAYER ON SCREEN IS NOT THIS INK, AND THAT HAS TO BE SAID ' + '-'.repeat(13));
const AP = B.atlasPlayer;
const apHex = '#' + AP.mean.map((v) => v.toString(16).padStart(2, '0')).join('');
console.log(`  In a browser castBlit wins and the figure is the ATLAS's row-0 cell: ${AP.lit} lit pixels of photo-derived`);
console.log(`  pixel art, mean ${apHex}, brightest pixel rgb(${AP.brightest.join(',')}) at L ${f(AP.brightestL, 4)} against the ember's ${f(lum(EM), 4)}.`);
console.log(`  It measures ${f(contrast(apHex, PALL.floor))}:1 on the basalt and ${f(contrast(apHex, PALL.wall))}:1 on the lava.`);
console.log(`  CAST_PAL.player (${B.castPlayer.body} / ${B.castPlayer.light} / ${B.castPlayer.shade}) paints the FALLBACK ONLY —`);
console.log('  bare node, the first frames while the atlas decodes, and the death winding. Making the SHIPPED figure');
console.log('  white-hot is a RE-BAKE of js/castsheet.js: art, not a colour token. Saying otherwise would be hollow.');
console.log(`  For the record the fallback player vs the fallback chaser (${B.chaser}) is dE00 ${f(ciede2000(B.castPlayer.body, B.chaser))} — the closest`);
console.log('  collision in the palette, and it exists only on that path.');

console.log();
console.log('  ── THE CHASSIS, where retiring cyan costs the most ' + '-'.repeat(27));
console.log(`  --player ${B.css['--player']} · --value ${B.css['--value']} · --text ${B.css['--text']} · --plaque ${B.css['--plaque']}`);
console.log(`  accent on the plaque ${f(contrast(B.css['--player'], B.css['--plaque']))}:1 · ` +
            `dE00 from --text ${f(ciede2000(B.css['--player'], B.css['--text']))} · ` +
            `dE00 from --value ${f(ciede2000(B.css['--player'], B.css['--value']))}`);
console.log(`  Volt measured dE00 ${f(ciede2000('#00f0ff', B.css['--text']))} against --text. The accent now separates by WARMTH rather than by`);
console.log('  HUE, and that is a smaller signal on a dark neutral cabinet. Contrast is fine; POP is what is lost.');
console.log('  Reported, not gated — if it reads too quiet the fix is a cooler text ladder, and that is a separate call.');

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
console.log('  right at 1.4. THAT is why CAST_SNAP is CONDITIONAL rather than a boolean: it snaps at 2x and');
console.log("  above and passes through at 1x. Tim's call, 17 Aug, off exactly this table.");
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

/* ── THE SNAP IS NOW CONDITIONAL, SO THE CONDITION IS WHAT GETS GATED ───────
 * `CAST_SNAP` ships TRUE and `CAST_SNAP_MIN_X` is the rule: land on 2x or
 * better and snap, land on 1x and pass the unsnapped height straight through.
 * Both halves are asserted on the MEASURED destination rect, per viewport, per
 * rung — and the boundary is read from the exported constant so this cannot
 * become a hardcoded 1.5 that keeps passing after someone sets it to 1. */
const CELL = A.cell;
const MINX = SNAP[0].minX;
const snapRows = [];
for (const v of SNAP) {
  for (const [z, m] of Object.entries(v.rungs)) {
    const n = Math.round(m.offDev / CELL);
    const passthrough = m.onDev === m.offDev;
    const integral = Math.abs(m.onDev / CELL - Math.round(m.onDev / CELL)) < 1e-9;
    snapRows.push({ vp: v.vp, dpr: v.dpr, z, n, passthrough, integral,
                    offDev: m.offDev, onDev: m.onDev,
                    want: n < MINX ? 'SKIP' : 'SNAP',
                    ok: n < MINX ? passthrough : (integral && Math.round(m.onDev / CELL) >= MINX) });
  }
}
const snapBad = snapRows.filter((r) => !r.ok);
chk(snapBad.length === 0 && snapRows.some((r) => r.want === 'SKIP') && snapRows.some((r) => r.want === 'SNAP'),
  'THE SNAP DECLINES AT 1x AND ONLY AT 1x — asserted on the measured rect, per surface',
  `${snapRows.length} viewport x rung combinations · ${snapRows.filter((r) => r.want === 'SNAP').length} land on ` +
  `${MINX}x or better and are snapped to an exact integer multiple of the ${CELL}px cell · ` +
  `${snapRows.filter((r) => r.want === 'SKIP').length} would land on 1x and pass the unsnapped height through ` +
  `BYTE-IDENTICALLY · ${snapBad.length} disagree` +
  (snapBad.length ? '\n           ' + snapBad.slice(0, 4).map((r) => `${r.vp} z${r.z}: ${f(r.offDev, 2)} -> ${f(r.onDev, 2)} (n=${r.n}, wanted ${r.want})`).join(' · ') : ''));

/* THE CONTROL IS THE THING TIM ASKED FOR BY NAME. The rule must be driven by
 * the ACHIEVED SCALE, not by devicePixelRatio — so the DPR-1 assertion has to
 * FAIL, and it does, at the shipped zoom. */
const dpr1 = snapRows.filter((r) => r.dpr === 1);
const dpr1Snapped = dpr1.filter((r) => !r.passthrough);
ctl(dpr1Snapped.length > 0,
  'the assertion "a DPR-1 surface never snaps" — the devicePixelRatio proxy, restated as a rule',
  `${dpr1Snapped.length} of ${dpr1.length} DPR-1 rows DO snap: ` +
  dpr1Snapped.map((r) => `${r.vp} z${r.z} ${f(r.offDev, 2)}->${f(r.onDev, 2)} (${r.n}x)`).join(' · ') +
  '\n           At CAM_Z 1 a DPR-1 board tops out at dscale 2.594 and lands on 1x, which is where "DPR 1 never ' +
  'snaps" came from. povS carries CAM_Z into the transform, so at the shipped 1.62 the same desktop lands on ' +
  '2x and snapping it is CORRECT. Keying on DPR would have got this wrong; keying on the achieved scale gets it right.');

console.log();
console.log('  THE RULE, PER SURFACE, AT EVERY RUNG — n = round(13 x scale / 24), SKIP when n < ' + MINX);
console.log('  viewport          DPR   Z      unsnapped   n     shipped     verdict');
for (const r of snapRows) {
  console.log(`  ${r.vp.padEnd(16)} ${String(r.dpr).padStart(5)}  ${r.z}   ${f(r.offDev, 2).padStart(9)}  ${String(r.n).padStart(2)}   ` +
    `${f(r.onDev, 2).padStart(9)}   ${r.want}${r.want === 'SNAP' ? ` (${f(100 * (r.onDev / r.offDev - 1), 1)}%)` : ' (unchanged)'}`);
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
