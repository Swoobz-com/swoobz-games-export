/* THE PLAYER-ART CAMERA — the walk sheets, on the REAL board, measured.
 *
 *   node _qa-player-art.mjs
 *
 * SESSION 31 (2026-09-03) wired assets/player/walk_{U,D,L,R}.png into
 * js/xlplay.js's drawPlayer(). This file photographs that draw and checks it
 * is the sprite the contract describes and not the volt disc, a frozen frame,
 * or a picture of a black canvas.
 *
 * Modelled on _preview-cast.mjs: the same in-process server on an ephemeral
 * port, the same Chrome, the same BOARD_XL_READY / SwoobahXLPlay waits, the
 * same "judge the FILE, not the DOM" discipline (every number below is read
 * off the PNGs this run wrote, by a python step that knows nothing about the
 * page). The differences from that camera are the point of this one:
 *
 *   - NOTHING IS OVERLAID. The player is drawn by js/xlplay.js itself, so the
 *     crops are cut straight out of the GAME canvas (getImageData/drawImage
 *     onto an offscreen canvas that never enters the document).
 *   - THE WALKER IS DRIVEN. A manual round is started (__setManual + a
 *     deterministic seed, the gate's own idiom), the walker is sent U, D, L, R
 *     along a straight lane for ~1.2s each at a fixed 16ms dt, and a 6x6-cell
 *     crop around the player is taken every 3rd tick — 25 frames a direction,
 *     4x nearest so what is in the file is what was on the canvas.
 *   - THEN IT PARKS. Six frames with no input, which must not change.
 *
 * WHAT IS ASSERTED (printed, and written to output/player-art/REPORT.json):
 *   (1) not a flat disc: >= 3 distinct luminance clusters inside the drawn
 *       box (k-means on the body's luminance; round 1 set the separation floor
 *       at 20 on the RAW sheet, and a screen light compresses every luminance
 *       difference by exactly (1 - alpha * L_light) = 0.65 at the shipped
 *       light, so the floor is 20 * that — the same texture, measured after
 *       the same arithmetic; both numbers are printed), and purple (the
 *       sunglasses: r>120, b>180, g<120) in D/L/R frames
 *   (2) moving frames differ inside the box (mean |diff| > 0.5 on 0..255);
 *       parked frames do not (< 0.2)
 *   (3) the L still and the MIRRORED R still are near-identical on the body
 *       (< 8) and the U still differs from the D still (> 8) — same square,
 *       same frame 0, so the board behind them is the same pixels
 *   (4) a darker contact shadow UNDER the ball: the ellipse is centred
 *       PLAYER_SHADOW_DROP_CELLS below the square (round 2 — on the square it
 *       was hidden behind the ball, 0 px visible), and it is measured ONLY on
 *       the pixels the ellipse covers and the body does not (the sheet's own
 *       alpha says which): a real crescent (>= 8% of the ellipse) that reads
 *       darker than the same pixels with the player two squares away AND than
 *       the bare plate
 *   (5) every shot is > 20% lit, and every PNG on disk is above a size floor
 *   (6) THE BALL CAN BE SEEN — the play gate's own 1a metric, re-derived here
 *       off the files for all four facings: WCAG contrast of the ball's ink on
 *       the 0.50..0.85 annulus of the 0.70 hit radius (around the DRAWN centre)
 *       against the bare plate at the same pixels, >= 2.0, and >= 60% of the
 *       hit disc changed by the ball. Round 2 lit the sheets with
 *       PLAYER_ART_LIGHT because the raw ball measured 1.18:1 there.
 *
 * Written per run, to output/player-art/:
 *   <U|D|L|R>-fNN.png     25 crops a direction, 4x nearest, camera on the player
 *   parked-fNN.png        6 crops, no input
 *   still-<U|D|L|R>.png   the four facings parked on ONE square, frame 0
 *   still-away.png        the same crop with the player two squares along
 *   still-plate.png       the same crop with the player far away (the plate)
 *   stills-quad.png       the four facings side by side (python, for looking)
 *   desktop.png           1600x900 DPR 1, the whole board, player parked
 *   walk.gif              U, D, L, R then parked, 4x nearest
 *   meta.json             the geometry of every crop (the python step's input)
 *   REPORT.json           the numbers and the verdicts
 *   _analyse.py           the python step, written by this file so the
 *                         folder re-analyses itself
 */

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { spawnSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/player-art/';
const PORT = 5960 + (process.pid % 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

/* ── S37g · THE MUST-FAIL CONTROLS FOR 3a ─────────────────────────────────────────────────────
 *
 *   node _qa-player-art.mjs --control-r=colour|facing|shift|character
 *
 * 3a is now a five-term assertion (see the python below) and a five-term assertion nothing can
 * drive red is decoration. Each control SWAPS THE SHEET THE PAGE LOADS -- the same way the play
 * gate's controls poison js/xlplay.js -- so the defect is in the picture, not in the arithmetic,
 * and the run is inverted: it is GREEN only when 3a goes RED.
 *
 * The four are chosen to hit DIFFERENT terms, from the cast builder's own measured table
 * (docs/COHESION-S37-build.md section 11.2, output/s37/mirror3a.py):
 *   colour     same character, same pose, different paint -- IoU 0.9855, indistinguishable from
 *              the shipped pair's 0.9852, content 35.4. ONLY the content term can catch it, which
 *              is exactly why the old shape-blind 3a had to grow one. Uses the ghost pair the cast
 *              builder measured (cyan L vs pink R) rather than a synthesised recolour, so the
 *              control reproduces a number that was measured off real shipped art.
 *   facing     the U sheet as R -- IoU 0.8887, dcx 0.72, dcy 1.31: the shape and registration terms
 *   shift      the SAME R sheet moved 3 px -- paint and shape untouched, ONLY registration
 *   character  the WARDEN as R -- IoU 0.5550, content 121.70: both halves at once */
const CONTROL_R = (process.argv.find((a) => a.startsWith('--control-r')) || '').split('=')[1] ||
                  (process.argv.includes('--control-r') ? process.argv[process.argv.indexOf('--control-r') + 1] : '') || '';
const CONTROL_R_SWAPS = {
  colour:    { 'assets/player/walk_L.png': 'assets/ghosts-small/cyan_L.png',
               'assets/player/walk_R.png': 'assets/ghosts-small/pink_R.png' },
  facing:    { 'assets/player/walk_R.png': 'assets/player/walk_U.png' },
  /* NOT a clip swap. A clip sheet's frame 0 is byte-identical to the walk's frame 0 -- that is the
   * ANCHOR LAW (docs/COHESION-S37-build.md section 10.5: "thief: every clip f0 == walk f0, all three
   * facings -- 0/255"), and 3a is measured on the frame-0 still. Serving a clip sheet therefore
   * changes nothing at all: it read IoU 0.9950 / content 16.75, identical to the shipped pair, and
   * the inverted verdict caught it as a gate defect instead of passing quietly. A wrong-clip
   * control is structurally unbuildable from a frame-0 still, which is worth knowing.
   * `shift` replaces it and isolates the term nothing else does: the SAME sheet translated 3 px,
   * so paint and shape are untouched and only registration moves. */
  shift:     { 'assets/player/walk_R.png': 'output/s37/ctrl/thief_R_shift3.png' },
  character: { 'assets/player/walk_R.png': 'assets/hunter/walk_R.png' },
};
if (CONTROL_R && !CONTROL_R_SWAPS[CONTROL_R]) {
  console.error('  unknown --control-r "' + CONTROL_R + '" · expected one of ' + Object.keys(CONTROL_R_SWAPS).join(' | '));
  process.exit(2);
}

const DT = 16;                 // ms a tick, the gate's own
const WALK_TICKS = 75;         // 1.2s a direction
const EVERY = 3;               // a crop every 3rd tick -> 25 a direction
const PARKED_FRAMES = 6;
const ZOOM = 4;
const CROP_CELLS = 6;
const MIN_RUN = 10;            // squares of straight lane a direction needs (8.64 walked + margin)
const SEEDS = [11, 12, 13, 14, 15, 16, 17, 18];   // tried in order until a round holds still for the whole walk

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    /* S37g: a control serves ANOTHER sheet's bytes under the requested name. Every swap is
     * required to resolve -- a control whose file has been renamed away must be a hard error, not
     * a quietly weaker control. */
    let src = rel;
    if (CONTROL_R) {
      const swap = CONTROL_R_SWAPS[CONTROL_R][rel.split(String.fromCharCode(92)).join('/')];
      if (swap) { if (!existsSync(swap)) throw new Error('control-r ' + CONTROL_R + ': ' + swap + ' is gone'); src = swap; }
    }
    const body = readFileSync(join(process.cwd(), src));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

/* ── PAGE SIDE ──────────────────────────────────────────────────────────── */

/** Installed once. Manual clock, drift pinned, and the gate's deterministic
 *  seed idiom (crypto.getRandomValues handed the chosen 32 bytes for the ONE
 *  server-seed call commit() makes) so a run is repeatable. */
const SETUP = `(function () {
  var P = window.SwoobahXLPlay, R = window.SwoobahXLRound, B = window.SwoobahBoardXL;
  var cv = document.getElementById('screen');
  var g = cv.getContext('2d', { willReadFrequently: true });
  var COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
  P.__setManual(true); window.pinDrift(0);

  var orig = crypto.getRandomValues.bind(crypto), next = null;
  crypto.getRandomValues = function (arr) {
    if (next !== null && arr.length === 32) {
      var s = new Uint8Array(32); s[31] = next & 255; s[30] = (next >> 8) & 255;
      arr.set(s); next = null; return arr;
    }
    if (arr.length === 8) { arr.fill(0); return arr; }
    return orig(arr);
  };

  function inked() {
    var d = g.getImageData(0, 0, cv.width, cv.height).data, lit = 0, n = 0;
    for (var i = 0; i < d.length; i += 4 * 997) { n++; if (d[i] + d[i + 1] + d[i + 2] > 40) lit++; }
    return lit / n;
  }
  /* a rectangle of the GAME canvas, blown up with smoothing OFF, via an
   * offscreen canvas that never enters the document */
  function crop(x0, y0, w, h, zoom) {
    x0 = Math.max(0, Math.min(cv.width - 1, x0)); y0 = Math.max(0, Math.min(cv.height - 1, y0));
    w = Math.max(1, Math.min(cv.width - x0, w)); h = Math.max(1, Math.min(cv.height - y0, h));
    var c = document.createElement('canvas');
    c.width = w * zoom; c.height = h * zoom;
    var k = c.getContext('2d');
    k.imageSmoothingEnabled = false;
    k.drawImage(cv, x0, y0, w, h, 0, 0, w * zoom, h * zoom);
    return { png: c.toDataURL('image/png'), origin: [x0, y0], size: [w, h] };
  }
  /* the longest straight run of lane squares in a direction; among runs of at
   * least minRun, the one on the biggest squares (lowest on the plate) */
  function findRun(dx, dy, minRun) {
    var best = null;
    for (var j = 0; j < ROWS; j++) for (var i = 0; i < COLS; i++) {
      if (!B.isWalkable(i, j)) continue;
      var k = 1;
      while (k < 40) {
        var ni = i + k * dx, nj = j + k * dy;
        if (ni < 0 || ni >= COLS || nj < 0 || nj >= ROWS || !B.isWalkable(ni, nj)) break;
        k++;
      }
      var s = P.__cellPx(i, j);
      var cand = { col: i, row: j, run: k, s: s };
      if (!best) { best = cand; continue; }
      var bOk = best.run >= minRun, cOk = k >= minRun;
      if (cOk && !bOk) best = cand;
      else if (cOk && bOk && s > best.s) best = cand;
      else if (!cOk && !bOk && k > best.run) best = cand;
    }
    return best;
  }
  function geom() {
    var pl = P.__play(), pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
    return { cell: [pl.col, pl.row], pos: pos, s: s, pose: P.__playerPose(), clockMs: pl.clockMs,
             dir: pl.dir ? pl.dir.slice() : null, prog: pl.prog, hunter: !!pl.hunter, stalled: !!pl.stalled };
  }
  async function pumpIfStalled() {
    if (P.__play().stalled) await R.pumpTapes(P.roundState());
  }
  /* a fresh MANUAL round on a named seed, fakes off */
  async function fresh(seed) {
    var st = P.roundState();
    if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
    if (st.phase.kind !== 'bet-entry') R.newRound(st);
    st.balanceLamports = R.INITIAL_BALANCE;
    R.setFakeBusts(st, false);
    next = seed;
    var okc = await P.startRound();
    P.repaint();
    return { ok: okc === true, phase: P.roundState().phase.kind, cell: P.playerCell() };
  }
  /* walk one direction from a square; a crop around the player every EVERY
   * ticks, camera on the player, crop size fixed off the START square */
  async function walk(col, row, dirName, ticks, every, zoom, cropCells) {
    P.__placeAt(col, row);
    var s0 = P.__cellPx(col, row), side = Math.round(cropCells * s0);
    P.setWant(dirName);
    var frames = [], held = null;
    for (var i = 0; i < ticks; i++) {
      P.update(DT_MS);
      await pumpIfStalled();
      P.repaint();
      var gm = geom();
      if (gm.hunter || !P.roundRunning()) { held = { at: i, hunter: gm.hunter, running: P.roundRunning() }; break; }
      if (i % every === 0) {
        var x0 = Math.round(gm.pos[0] - side / 2), y0 = Math.round(gm.pos[1] - side / 2);
        var c = crop(x0, y0, side, side, zoom);
        frames.push({ png: c.png, origin: c.origin, size: c.size, geom: gm, inked: inked() });
      }
    }
    return { frames: frames, held: held, start: [col, row], s0: s0, side: side, dirNow: P.__play().dir };
  }
  async function parked(ticks, zoom, cropCells) {
    var pl = P.__play();
    P.__placeAt(pl.col, pl.row);           // dir -> null, want -> null
    var s0 = P.__cellPx(pl.col, pl.row), side = Math.round(cropCells * s0);
    var frames = [];
    for (var i = 0; i < ticks; i++) {
      P.update(DT_MS);
      await pumpIfStalled();
      P.repaint();
      var gm = geom();
      var x0 = Math.round(gm.pos[0] - side / 2), y0 = Math.round(gm.pos[1] - side / 2);
      var c = crop(x0, y0, side, side, zoom);
      frames.push({ png: c.png, origin: c.origin, size: c.size, geom: gm, inked: inked() });
    }
    return { frames: frames, side: side };
  }
  /* one still: the player parked on (col,row) with a forced facing, cropped
   * around a FIXED square so the four facings share pixels */
  function still(col, row, facing, cropCol, cropRow, zoom, cropCells) {
    P.__placeAt(col, row);
    if (facing) P.__play().facing = facing;
    P.repaint();
    var anchor = B.cellToScreen(cropCol, cropRow), s0 = P.__cellPx(cropCol, cropRow), side = Math.round(cropCells * s0);
    var x0 = Math.round(anchor[0] - side / 2), y0 = Math.round(anchor[1] - side / 2);
    var c = crop(x0, y0, side, side, zoom);
    return { png: c.png, origin: c.origin, size: c.size, geom: geom(), inked: inked(),
             anchor: anchor, anchorCell: [cropCol, cropRow], anchorS: s0 };
  }
  var DT_MS = 16;
  window.__cam = {
    art: function () { return P.__artReady(); },
    consts: function () {
      return { PLAYER_ART_RADIUS_CELLS: P.PLAYER_ART_RADIUS_CELLS, PLAYER_ART_LIFT_CELLS: P.PLAYER_ART_LIFT_CELLS,
               PLAYER_ART_FPS: P.PLAYER_ART_FPS, PLAYER_ART_FRAMES: P.PLAYER_ART_FRAMES,
               PLAYER_WALK_HZ: P.PLAYER_WALK_HZ, PLAYER_BOB_FRAC: P.PLAYER_BOB_FRAC,
               PLAYER_RADIUS_CELLS: P.PLAYER_RADIUS_CELLS, PLAYER_FILL: P.PLAYER_FILL,
               PLAYER_ART_LIGHT: P.PLAYER_ART_LIGHT, PLAYER_ART_LIGHT_ALPHA: P.PLAYER_ART_LIGHT_ALPHA,
               PLAYER_SHADOW_DROP_CELLS: P.PLAYER_SHADOW_DROP_CELLS,
               PLAYER_SHADOW_RX_CELLS: P.PLAYER_SHADOW_RX_CELLS, PLAYER_SHADOW_RY_CELLS: P.PLAYER_SHADOW_RY_CELLS,
               PLAYER_SHADOW_RISE_SHRINK: P.PLAYER_SHADOW_RISE_SHRINK,
               canvas: [cv.width, cv.height], dpr: cv.width / cv.getBoundingClientRect().width };
    },
    findRun: findRun, fresh: fresh, walk: walk, parked: parked, still: still, inked: inked, geom: geom,
    placeFar: function (col, row) { P.__placeAt(col, row); P.repaint(); return geom(); },
    isWalkable: function (c, r) { return B.isWalkable(c, r); },
  };
  return true;
})`;

/* ── NODE SIDE ──────────────────────────────────────────────────────────── */

const files = [];
function writePng(name, dataUrl) {
  const p = OUT + name;
  writeFileSync(p, Buffer.from(dataUrl.split(',')[1], 'base64'));
  files.push(p);
  return statSync(p).size;
}
const DIRS = [['U', 'up', 0, -1], ['D', 'down', 0, 1], ['L', 'left', -1, 0], ['R', 'right', 1, 0]];

let browser, verdict = 1;
try {
  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME}`);
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  /* a failed request is judged by its URL: the page's own favicon 404 is not a
   * missing sheet, and a missing sheet must not hide behind it */
  page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(`${r.status()} ${r.url().slice(-80)}`); });
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('!!window.SwoobahXLPlay', { timeout: 30000 });
  await page.evaluate(`(${SETUP})()`);
  /* the sheets, or this is a picture of the placeholder */
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().player === true', { timeout: 30000 });
  const art = await page.evaluate('window.__cam.art()');
  const consts = await page.evaluate('window.__cam.consts()');
  console.log(`  _qa-player-art  ·  port ${PORT}  ·  art ${JSON.stringify(art)}`);
  console.log(`  draw contract: radius ${consts.PLAYER_ART_RADIUS_CELLS} cells · lift ${consts.PLAYER_ART_LIFT_CELLS} · ` +
              `${consts.PLAYER_ART_FPS}fps x ${consts.PLAYER_ART_FRAMES} frames · bob ${consts.PLAYER_BOB_FRAC} @ ${consts.PLAYER_WALK_HZ}Hz · ` +
              `light ${consts.PLAYER_ART_LIGHT} @ ${consts.PLAYER_ART_LIGHT_ALPHA} · shadow drop ${consts.PLAYER_SHADOW_DROP_CELLS} ` +
              `(rx ${consts.PLAYER_SHADOW_RX_CELLS} ry ${consts.PLAYER_SHADOW_RY_CELLS}) · ` +
              `canvas ${consts.canvas.join('x')} @ DPR ${consts.dpr.toFixed(3)}`);

  /* where each direction walks */
  const runs = {};
  for (const [key, , dx, dy] of DIRS) {
    runs[key] = await page.evaluate(`window.__cam.findRun(${dx}, ${dy}, ${MIN_RUN})`);
    console.log(`  run ${key}: from [${runs[key].col},${runs[key].row}] · ${runs[key].run} squares · ${runs[key].s.toFixed(2)}px squares` +
                (runs[key].run < MIN_RUN ? '  ⚠ SHORTER THAN THE WALK' : ''));
  }

  /* the walk, on a round that holds still for all of it */
  let walks = null, seedUsed = null, parkedRes = null;
  for (const seed of SEEDS) {
    const fr = await page.evaluate(`window.__cam.fresh(${seed})`);
    if (!fr.ok) { console.log(`  seed ${seed}: the round refused to commit (${fr.phase})`); continue; }
    const got = {};
    let held = null;
    for (const [key, name] of DIRS) {
      const w = await page.evaluate(`window.__cam.walk(${runs[key].col}, ${runs[key].row}, ${JSON.stringify(name)}, ${WALK_TICKS}, ${EVERY}, ${ZOOM}, ${CROP_CELLS})`);
      if (w.held) { held = { dir: key, ...w.held }; break; }
      got[key] = w;
    }
    if (held) { console.log(`  seed ${seed}: the walker was HELD (${JSON.stringify(held)}) — trying the next seed`); continue; }
    walks = got; seedUsed = seed;
    parkedRes = await page.evaluate(`window.__cam.parked(${PARKED_FRAMES}, ${ZOOM}, ${CROP_CELLS})`);
    break;
  }
  if (!walks) throw new Error('no seed gave a round that held still for the whole walk');
  console.log(`  seed ${seedUsed} · walked U D L R for ${WALK_TICKS} ticks each · ${Object.values(walks).map((w) => w.frames.length).join('/')} crops · parked ${parkedRes.frames.length}`);

  /* write the crops */
  const meta = { seed: seedUsed, consts, art, runs, dt: DT, every: EVERY, zoom: ZOOM, cropCells: CROP_CELLS, frames: [], stills: {} };
  for (const [key] of DIRS) {
    walks[key].frames.forEach((f, i) => {
      const name = `${key}-f${String(i + 1).padStart(2, '0')}.png`;
      const bytes = writePng(name, f.png);
      meta.frames.push({ file: name, dir: key, i, origin: f.origin, size: f.size, zoom: ZOOM, geom: f.geom, inked: f.inked, bytes });
    });
  }
  parkedRes.frames.forEach((f, i) => {
    const name = `parked-f${String(i + 1).padStart(2, '0')}.png`;
    const bytes = writePng(name, f.png);
    meta.frames.push({ file: name, dir: 'parked', i, origin: f.origin, size: f.size, zoom: ZOOM, geom: f.geom, inked: f.inked, bytes });
  });

  /* the stills: four facings on ONE square (the R run's start, a horizontal
   * lane, so two squares along is a lane too), then two squares along, then
   * the plate with the player far away */
  const C = [runs.R.col, runs.R.row];
  const away2 = [C[0] + 2, C[1]];
  let far = [0, 13];
  if (Math.abs(far[0] - C[0]) + Math.abs(far[1] - C[1]) < 8) far = [56, 13];
  const walkFar = await page.evaluate(`window.__cam.isWalkable(${far[0]}, ${far[1]})`);
  if (!walkFar) throw new Error(`the far square [${far}] is not a lane`);
  for (const [key] of DIRS) {
    const st = await page.evaluate(`window.__cam.still(${C[0]}, ${C[1]}, ${JSON.stringify(key)}, ${C[0]}, ${C[1]}, ${ZOOM}, ${CROP_CELLS})`);
    const bytes = writePng(`still-${key}.png`, st.png);
    meta.stills[key] = { file: `still-${key}.png`, origin: st.origin, size: st.size, zoom: ZOOM, geom: st.geom, anchor: st.anchor, anchorCell: st.anchorCell, anchorS: st.anchorS, inked: st.inked, bytes };
  }
  const stAway = await page.evaluate(`window.__cam.still(${away2[0]}, ${away2[1]}, null, ${C[0]}, ${C[1]}, ${ZOOM}, ${CROP_CELLS})`);
  meta.stills.away = { file: 'still-away.png', origin: stAway.origin, size: stAway.size, zoom: ZOOM, geom: stAway.geom, anchor: stAway.anchor, anchorCell: stAway.anchorCell, anchorS: stAway.anchorS, inked: stAway.inked, bytes: writePng('still-away.png', stAway.png) };
  const stPlate = await page.evaluate(`window.__cam.still(${far[0]}, ${far[1]}, null, ${C[0]}, ${C[1]}, ${ZOOM}, ${CROP_CELLS})`);
  meta.stills.plate = { file: 'still-plate.png', origin: stPlate.origin, size: stPlate.size, zoom: ZOOM, geom: stPlate.geom, anchor: stPlate.anchor, anchorCell: stPlate.anchorCell, anchorS: stPlate.anchorS, inked: stPlate.inked, bytes: writePng('still-plate.png', stPlate.png) };

  /* the whole board, player parked on C facing D, judged as a FILE */
  await page.evaluate(`window.__cam.still(${C[0]}, ${C[1]}, 'D', ${C[0]}, ${C[1]}, 1, 1)`);
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: OUT + 'desktop.png' });
  files.push(OUT + 'desktop.png');
  meta.desktop = { file: 'desktop.png', bytes: statSync(OUT + 'desktop.png').size, inked: await page.evaluate('window.__cam.inked()'), playerCell: C };
  meta.pageErrors = errs;
  writeFileSync(OUT + 'meta.json', JSON.stringify(meta, null, 2));
  files.push(OUT + 'meta.json');
  console.log(`  wrote ${files.length} files · desktop.png ${Math.round(meta.desktop.bytes / 1024)}KB · board ${(100 * meta.desktop.inked).toFixed(1)}% inked` +
              (errs.length ? `\n  PAGE ERRORS: ${errs.slice(0, 4).join(' · ')}` : ''));

  await browser.close(); browser = null;

  /* ── THE MEASUREMENT, OFF THE FILES ──────────────────────────────────── */
  writeFileSync(OUT + '_analyse.py', pyBody().replace(/^\n/, ''));
  files.push(OUT + '_analyse.py');
  const py = spawnSync('python', [OUT + '_analyse.py', OUT, CONTROL_R],
                       { encoding: 'utf8', cwd: process.cwd(), env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  process.stdout.write(py.stdout || '');
  if (py.stderr) process.stdout.write(py.stderr);
  if (py.status !== 0 && !/VERDICT/.test(py.stdout || '')) throw new Error(`the python step died (exit ${py.status})`);
  verdict = py.status === 0 ? 0 : 1;
  if (CONTROL_R) {
    /* MUST-FAIL: the control is only useful if it turns 3a red. Anything else -- green, or red
     * somewhere else while 3a survives -- is a GATE defect and exits nonzero. */
    let red3a = false;
    try { red3a = (JSON.parse(readFileSync(OUT + 'REPORT.json', 'utf8')).fails || []).indexOf('3a') >= 0; } catch { red3a = false; }
    console.log('');
    console.log('  CONTROL-R "' + CONTROL_R + '" · ' + (red3a
      ? '3a went RED as required'
      : '3a SURVIVED THE SWAP — that is a gate defect, not a control defect'));
    verdict = red3a ? 0 : 1;
  }
  console.log('\n  FILES');
  console.log('    ' + OUT + '{U,D,L,R}-f01..f25.png · parked-f01..f06.png · still-{U,D,L,R,away,plate}.png · stills-quad.png');
  console.log('    ' + OUT + 'desktop.png · walk.gif · meta.json · REPORT.json · _analyse.py');
  process.exit(verdict);
} catch (e) {
  console.error('  CAMERA ERROR:', (e && e.stack) || e);
  process.exit(1);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}

/* ── THE PYTHON STEP (written to output/player-art/_analyse.py) ─────────── */
function pyBody() { return String.raw`
# _analyse.py -- the player-art camera's measurement step. Reads ONLY the PNGs
# and meta.json in the folder it is given, plus the sheets in assets/player/.
import json, sys, os, math
import numpy as np
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'output/player-art/'
meta = json.load(open(os.path.join(OUT, 'meta.json')))
C = meta['consts']
R_CELLS, LIFT_CELLS, BOB, FRAMES, FPS = C['PLAYER_ART_RADIUS_CELLS'], C['PLAYER_ART_LIFT_CELLS'], C['PLAYER_BOB_FRAC'], C['PLAYER_ART_FRAMES'], C['PLAYER_ART_FPS']
# S35: the sheets moved from a 256 tile to a 128 one (A3, docs/MOTION-QC-S35.md). This is a READ of
# the contract, not an assertion: take the tile size from the shipped manifest instead of assuming it.
_m = json.load(open(os.path.join('assets', 'player', 'manifest.json')))
BOX, COLS = int(_m['box']), int(_m['cols'])
SHADOW_RX, SHADOW_RY = C['PLAYER_SHADOW_RX_CELLS'], C['PLAYER_SHADOW_RY_CELLS']
SHADOW_SHRINK, SHADOW_DROP = C['PLAYER_SHADOW_RISE_SHRINK'], C['PLAYER_SHADOW_DROP_CELLS']
HIT_R_CELLS = C['PLAYER_RADIUS_CELLS']
# a screen of colour L at alpha a maps every channel v -> v + a*L*(1-v), so a
# luminance DIFFERENCE d between two body pixels becomes d * (1 - a*lum(L)):
# the raw sheet's texture, compressed by one known factor
_lc = C.get('PLAYER_ART_LIGHT') or '#000000'
_lrgb = [int(_lc[1:3], 16), int(_lc[3:5], 16), int(_lc[5:7], 16)]
LIGHT_COMPRESSION = 1.0 - float(C.get('PLAYER_ART_LIGHT_ALPHA') or 0.0) * (0.2126 * _lrgb[0] + 0.7152 * _lrgb[1] + 0.0722 * _lrgb[2]) / 255.0
CLUSTER_SEP_RAW = 20.0                      # round 1's floor, on the raw sheet
CLUSTER_SEP = CLUSTER_SEP_RAW * LIGHT_COMPRESSION
def wcag_lum(rgb):
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    f = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]
def wcag_contrast(a, b):
    la, lb = wcag_lum(a), wcag_lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)

def load_native(name, zoom):
    im = np.asarray(Image.open(os.path.join(OUT, name)).convert('RGB')).astype(np.float64)
    return im[::zoom, ::zoom, :]
def lum(rgb):   # relative luminance, 0..255 scale (Rec.709 weights on linear-ish values is overkill here; plain weights)
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]

# ── S43 · OPEN MAGMA IS NOT A LANE ───────────────────────────────────────────
# 6a asks "can the character be seen against what it is standing on", and it answers with a WCAG
# ratio against the plate. Where the plate is open magma that question has no useful answer: magma
# is a self-lit rgb(230,45,10) field at Y far above any character, so the ratio it produces is a
# statement about the lava, not about whether the thief reads on the LANE. Measured on the live
# board it dragged the s41 figure to 1.05:1 on 25 of 90 frames while the same figure on ordinary
# lane stone read 2.09-2.20 (output/live-s41/measure*.json).
# So magma pixels are excluded from the denominator, by the PLATE's OWN colour. The threshold is
# in Lab on the plate still: a* >= MAGMA_A and b* >= MAGMA_B. It is defended, not guessed - the run
# prints the coverage and the mean colour on each side of the cut, and the two populations are far
# apart: open magma sits near a* +60 / b* +60 and even lava-LIT stone stays under a* +30 / b* +30.
MAGMA_A, MAGMA_B = 40.0, 35.0
def to_lab(rgb):
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    X = (0.4124 * c[..., 0] + 0.3576 * c[..., 1] + 0.1805 * c[..., 2]) / 0.95047
    Y = (0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2])
    Z = (0.0193 * c[..., 0] + 0.1192 * c[..., 1] + 0.9505 * c[..., 2]) / 1.08883
    f = lambda v: np.where(v > 0.008856, np.cbrt(np.maximum(v, 1e-12)), 7.787 * v + 16.0 / 116.0)
    X, Y, Z = f(X), f(Y), f(Z)
    return np.stack([116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)], axis=-1)
def magma_mask(plate):
    L = to_lab(plate)
    return (L[..., 1] >= MAGMA_A) & (L[..., 2] >= MAGMA_B)
# S37g - THE ANALYSIS READS THE SAME SHEETS THE PAGE WAS SERVED.
# The --control-r swaps happen in the gate's HTTP server, so the page draws the poisoned sheet; but
# 3a's geometry terms are measured off the sheet on DISK, and on the first cut that meant IoU,
# centroid and area came back byte-identical under every control while only the canvas-measured
# content term moved. Three of the five terms could not fail. The swap table is mirrored here so
# every term responds to the same picture.
_CTRL = sys.argv[2] if len(sys.argv) > 2 else ''
_SWAP = {
    'colour':    {'L': ('assets', 'ghosts-small', 'cyan_L.png'), 'R': ('assets', 'ghosts-small', 'pink_R.png')},
    'facing':    {'R': ('assets', 'player', 'walk_U.png')},
    'shift':     {'R': ('output', 's37', 'ctrl', 'thief_R_shift3.png')},
    'character': {'R': ('assets', 'hunter', 'walk_R.png')},
}.get(_CTRL, {})
def _sheet_path(k):
    return os.path.join(*_SWAP[k]) if k in _SWAP else os.path.join('assets', 'player', 'walk_' + k + '.png')
sheets = {k: np.asarray(Image.open(_sheet_path(k)).convert('RGBA')) for k in 'UDLR'}
def tile(facing, frame):
    sx, sy = (frame % COLS) * BOX, (frame // COLS) * BOX
    return sheets[facing][sy:sy + BOX, sx:sx + BOX, :]

def box_of(fr):
    """the drawn box of the sprite in NATIVE crop pixels: centre, radius, plus the square's centre"""
    g, o = fr['geom'], fr['origin']
    s, r = g['s'], R_CELLS * g['s']
    lift = LIFT_CELLS * s + g['pose']['rise'] * BOB * r
    cx, cy = g['pos'][0] - o[0], g['pos'][1] - lift - o[1]
    return cx, cy, r, s, (g['pos'][0] - o[0], g['pos'][1] - o[1])
def body_mask(fr, shape):
    """which native crop pixels the SHEET says are body (alpha > 128), for this frame's facing/frame"""
    cx, cy, r, s, _ = box_of(fr)
    t = tile(fr['geom']['pose']['facing'], fr['geom']['pose']['frame'])
    h, w = shape
    ys, xs = np.mgrid[0:h, 0:w]
    u = ((xs + 0.5 - (cx - r)) / (2 * r) * BOX).astype(int)
    v = ((ys + 0.5 - (cy - r)) / (2 * r) * BOX).astype(int)
    inside = (u >= 0) & (u < BOX) & (v >= 0) & (v < BOX)
    m = np.zeros((h, w), bool)
    m[inside] = t[v[inside], u[inside], 3] > 128
    return m
def box_slice(fr, shape):
    cx, cy, r, s, _ = box_of(fr)
    h, w = shape
    x0, x1 = max(0, int(math.floor(cx - r))), min(w, int(math.ceil(cx + r)))
    y0, y1 = max(0, int(math.floor(cy - r))), min(h, int(math.ceil(cy + r)))
    return (slice(y0, y1), slice(x0, x1)), (x0, x1, y0, y1)
def kmeans1d(v, k=3, it=30):
    c = np.quantile(v, np.linspace(0.1, 0.9, k))
    for _ in range(it):
        lab = np.argmin(np.abs(v[:, None] - c[None, :]), axis=1)
        for j in range(k):
            if np.any(lab == j): c[j] = v[lab == j].mean()
    c = np.sort(c)
    lab = np.argmin(np.abs(v[:, None] - c[None, :]), axis=1)
    mass = [float(np.mean(lab == j)) for j in range(k)]
    return c.tolist(), mass

report = {'seed': meta['seed'], 'consts': C, 'runs': meta['runs'], 'assertions': [], 'frames': {}}
fails = []
def ok(id_, name, passed, detail):
    report['assertions'].append({'id': id_, 'name': name, 'pass': bool(passed), 'detail': detail})
    print('  %s  %-4s %s   %s' % ('PASS' if passed else 'FAIL', id_, name, detail))
    if not passed: fails.append(id_)

frames = meta['frames']
by_dir = {}
for fr in frames: by_dir.setdefault(fr['dir'], []).append(fr)

# ── (1) not a flat disc ─────────────────────────────────────────────────────
clusters, purple = {}, {}
for d in 'UDLR':
    cl_min_sep, cl_min_mass, pur = 999.0, 1.0, []
    for fr in by_dir[d]:
        im = load_native(fr['file'], fr['zoom'])
        m = body_mask(fr, im.shape[:2])
        L = lum(im)[m]
        cs, mass = kmeans1d(L)
        sep = min(cs[1] - cs[0], cs[2] - cs[1])
        cl_min_sep = min(cl_min_sep, sep); cl_min_mass = min(cl_min_mass, min(mass))
        (sl, _) = box_slice(fr, im.shape[:2])
        bx = im[sl]
        pur.append(int(np.sum((bx[..., 0] < 120) & (bx[..., 1] > 160) & (bx[..., 2] > 160))))
        report['frames'][fr['file']] = {'clusters': [round(x, 1) for x in cs], 'mass': [round(x, 3) for x in mass], 'purplePx': pur[-1], 'bodyPx': int(m.sum())}
    clusters[d] = {'minSep': round(cl_min_sep, 1), 'minMass': round(cl_min_mass, 3)}
    purple[d] = {'min': min(pur), 'median': float(np.median(pur)), 'framesWith': sum(1 for p in pur if p >= 3), 'frames': len(pur)}
ok('1a', 'not a flat disc: 3 luminance clusters on the body, every frame, every direction (separation >= %.1f lit = %.0f raw, the light compresses by %.3f)' % (CLUSTER_SEP, CLUSTER_SEP_RAW, LIGHT_COMPRESSION),
   all(clusters[d]['minSep'] >= CLUSTER_SEP and clusters[d]['minMass'] >= 0.05 for d in 'UDLR'),
   ' · '.join('%s sep>=%.1f (%.1f raw-equivalent) mass>=%.3f' % (d, clusters[d]['minSep'], clusters[d]['minSep'] / LIGHT_COMPRESSION, clusters[d]['minMass']) for d in 'UDLR'))
report['clusterFloor'] = {'lit': round(CLUSTER_SEP, 2), 'raw': CLUSTER_SEP_RAW, 'lightCompression': round(LIGHT_COMPRESSION, 4)}
ok('1b', 'the cyan visor-smile, STRICT (r<120,g>160,b>160), is in the D/L/R frames',
   all(purple[d]['framesWith'] >= 0.9 * purple[d]['frames'] and purple[d]['min'] >= 1 for d in 'DLR'),
   ' · '.join('%s %d/%d frames, min %d px, median %.0f' % (d, purple[d]['framesWith'], purple[d]['frames'], purple[d]['min'], purple[d]['median']) for d in 'UDLR'))
# the same question one shade looser (r>100,b>150,g<120): the D sheet's own glasses are
# painted 120,38,172 in the source PNG, under the strict blue line before any downscale
loose = {}
for d in 'UDLR':
    cnt = []
    for fr in by_dir[d]:
        im = load_native(fr['file'], fr['zoom'])
        (sl, _) = box_slice(fr, im.shape[:2]); bx = im[sl]
        cnt.append(int(np.sum((bx[..., 0] < 150) & (bx[..., 1] > 140) & (bx[..., 2] > 140))))
    loose[d] = {'min': min(cnt), 'median': float(np.median(cnt)), 'framesWith': sum(1 for c in cnt if c >= 3), 'frames': len(cnt)}
sheet_purple = {}
for d in 'UDLR':
    t = tile(d, 0); op = t[..., 3] > 128
    strict = int(np.sum((t[..., 0] < 120) & (t[..., 1] > 160) & (t[..., 2] > 160) & op))
    lo = (t[..., 0] < 150) & (t[..., 1] > 140) & (t[..., 2] > 140) & op
    sheet_purple[d] = {'strictPx': strict, 'loosePx': int(lo.sum()), 'looseMedianRGB': [int(x) for x in np.median(t[lo][:, :3], axis=0)] if lo.any() else None}
ok('1c', 'the visor, LOOSE (r<150,g>140,b>140), is in the D/L/R frames',
   all(loose[d]['framesWith'] >= 0.9 * loose[d]['frames'] and loose[d]['min'] >= 1 for d in 'DLR'),
   ' · '.join('%s %d/%d frames, min %d px, median %.0f' % (d, loose[d]['framesWith'], loose[d]['frames'], loose[d]['min'], loose[d]['median']) for d in 'UDLR')
   + ' · SHEET frame 0 strict/loose px: ' + ' '.join('%s %d/%d %s' % (d, sheet_purple[d]['strictPx'], sheet_purple[d]['loosePx'], sheet_purple[d]['looseMedianRGB']) for d in 'UDLR'))
report['clusters'], report['purple'], report['purpleLoose'], report['sheetPurple'] = clusters, purple, loose, sheet_purple

# ── (2) moving frames differ, parked frames do not ──────────────────────────
def pair_diffs(frs):
    out = []
    for a, b in zip(frs, frs[1:]):
        ia, ib = load_native(a['file'], a['zoom']), load_native(b['file'], b['zoom'])
        (sl, _) = box_slice(a, ia.shape[:2])
        h = min(ia.shape[0], ib.shape[0]); w = min(ia.shape[1], ib.shape[1])
        sl = (slice(sl[0].start, min(sl[0].stop, h)), slice(sl[1].start, min(sl[1].stop, w)))
        out.append(float(np.mean(np.abs(ia[sl] - ib[sl]))))
    return out
moving = {d: pair_diffs(by_dir[d]) for d in 'UDLR'}
parked = pair_diffs(by_dir['parked'])
sheet_frames = {d: [fr['geom']['pose']['frame'] for fr in by_dir[d]] for d in 'UDLR'}
ok('2a', 'while walking, every consecutive pair of crops differs inside the box (mean |diff| > 0.5)',
   all(min(moving[d]) > 0.5 for d in 'UDLR'),
   ' · '.join('%s min %.2f mean %.2f (sheet frames %s..)' % (d, min(moving[d]), np.mean(moving[d]), sheet_frames[d][:6]) for d in 'UDLR'))
# S32 (docs/ALIVENESS-MARIO-PARTY.md #1): a parked character BREATHES (a 0.9 Hz, 3 % squash on the draw), so consecutive
# parked crops may differ a little — but the walk cycle must not run: frame stays 0, moving stays false, and the parked
# difference stays well under the walking one (breath is small; a walk cycle is > 5).
ok('2b', 'parked, no input: the walk cycle does not run (sheet frame 0, not moving); only the breath moves the crops (mean |diff| < 5.0)',
   max(parked) < 5.0 and all(not fr['geom']['pose']['moving'] and fr['geom']['pose']['frame'] == 0 for fr in by_dir['parked']),
   'max %.3f over %d pairs · frame %s · moving %s' % (max(parked), len(parked), sorted(set(fr['geom']['pose']['frame'] for fr in by_dir['parked'])), sorted(set(fr['geom']['pose']['moving'] for fr in by_dir['parked']))))
report['moving'], report['parked'] = {d: [round(x, 3) for x in moving[d]] for d in 'UDLR'}, [round(x, 4) for x in parked]

# ── (3) L is the mirror of R; U is not D ────────────────────────────────────
S = meta['stills']
def still_native(k): return load_native(S[k]['file'], S[k]['zoom'])
iL, iR, iU, iD = still_native('L'), still_native('R'), still_native('U'), still_native('D')
mL = body_mask(S['L'], iL.shape[:2]); mR = body_mask(S['R'], iR.shape[:2])
(_, (x0, x1, y0, y1)) = box_slice(S['L'], iL.shape[:2])
# mirror R about the box's TRUE vertical axis (cx is fractional: the sprite is drawn at the
# square's sub-pixel x), resampling linearly so a half-pixel phase does not masquerade as a
# difference between the two sheets
cxL = box_of(S['L'])[0]
def mirror_about(im, cx):
    h_, w_ = im.shape[:2]
    j = np.arange(w_)
    p = 2 * cx - j - 1                      # source column (float) for each destination column
    p0 = np.floor(p).astype(int); f = (p - p0)[None, :, None] if im.ndim == 3 else (p - p0)[None, :]
    p0c = np.clip(p0, 0, w_ - 1); p1c = np.clip(p0 + 1, 0, w_ - 1)
    return im[:, p0c] * (1 - f) + im[:, p1c] * f
iRm = mirror_about(iR, cxL)
mRm = mirror_about(mR.astype(np.float64), cxL) > 0.5
both = mL & mRm
lr = float(np.mean(np.abs(iL[both] - iRm[both]))) if both.any() else 999.0
mU = body_mask(S['U'], iU.shape[:2]); mD = body_mask(S['D'], iD.shape[:2])
ud_mask = mU | mD
ud = float(np.mean(np.abs(iU[ud_mask] - iD[ud_mask])))
# ── 3a, REWRITTEN S37g ──────────────────────────────────────────────────────
# R IS NO LONGER A MIRROR OF L, AND THE OLD ASSERTION COULD NOT HAVE NOTICED.
# Every set now ships a RENDERED R (docs/COHESION-S37-build.md section 11.1; every
# assets/*/manifest.json names a real "...s37R" tag, not "(mirrored)"). The ember rim is a Fresnel
# term lit by a rig whose key, spec and fill all sit OFF the mirror plane, so a left-lit body must
# NOT mirror onto a right-lit one -- under the old sheets it did, which is why "mean |diff| < 8"
# sat at 0.00 for four sessions. An assertion that reads 0.00 by construction is not measuring.
# Rendered R now reads 11.8-15.0 BY DESIGN.
#
# The replacement separates the two things that were conflated: the shading may differ, the
# CHARACTER may not. Four geometric terms pin identity, size and registration; one content term
# keeps the paint honest. The load-bearing case is a same-character wrong-COLOUR sheet, which the
# cast builder measured at IoU 0.9855 -- indistinguishable from the shipped pair's 0.9852 -- so a
# shape-only assertion cannot catch it and the content term is not optional.
# Bands (cast builder's measured table, worst shipped pair vs tightest control):
#   IoU      >= 0.97   shipped 0.9852-0.9950   tightest control 0.8887
#   |dcx|    <= 1.0px  shipped <= 0.01         controls 0.72-2.13
#   |dcy|    <= 2.0px  shipped <= 0.71         controls 1.31-21.09
#   area     <= 3 %
#   content  <= 24     shipped 11.83-15.04     tightest control 35.40
# WALK STILL ONLY. sprint is excluded exactly as the anchor law excludes it: a held run pose with
# a signed 26 deg lean and a +-6 deg yaw is not a mirror image by design (26.7-38.7, IoU 0.883).
# THE GEOMETRY IS MEASURED IN TILE SPACE, THE CONTENT ON THE CANVAS.
# Two different questions want two different instruments. "Is it the same character, size and
# place" is a property of the SHEETS, and output/s37/mirror3a.py measures it by mirroring the R
# tile about the tile's own centre -- an exact column reverse, no resampling, and its own control
# reads IoU 1.0000 on a mirrored R. Measuring it on the drawn crop instead put a nearest-neighbour
# resample and a >0.5 threshold between the art and the number: the shipped pair read IoU 0.9309
# against the same pair's 0.9950 in tile space, i.e. the instrument was eating 6 points and the
# 0.97 band the cast builder measured could not be applied to it. "Is it still the same paint" is
# a property of what was DRAWN, so the content term stays on the canvas crop, where it is also the
# only term the server-side swap can reach on its own.
def _centroid(m):
    ys, xs = np.nonzero(m)
    return (float(xs.mean()), float(ys.mean())) if len(xs) else (0.0, 0.0)
# THE MIRROR AXIS IS ox + tw/2, NOT THE TILE CENTRE, and the half pixel between them is the whole
# measurement. build-sheets.py pastes every tile at ox = (BOX - tw)//2, so the drawn sprite's axis is
# ox + tw/2 -- for the thief 22 + 41.5 = 63.5, against a tile centre of 64.0. Reversing the columns
# instead (an implicit axis of 64.0) shifted the mirror by one whole pixel and read IoU 0.9497 with
# dcx 1.04 px on sheets output/s37/mirror3a.py scores 0.9950 and 0.01. Same axis, same alpha > 200
# body threshold, same linear resample as his script: this is his instrument, not a second one.
_man_tw = json.load(open(os.path.join('assets', 'player', 'manifest.json')))['source']['L']['tile_wh'][0]
_ox = (BOX - _man_tw) // 2
_cxT = _ox + _man_tw / 2.0
_tL = tile(S['L']['geom']['pose']['facing'], S['L']['geom']['pose']['frame'])[..., 3] > 200
_tRa = tile(S['R']['geom']['pose']['facing'], S['R']['geom']['pose']['frame'])[..., 3].astype(np.float64)
_tRm = mirror_about((_tRa > 200).astype(np.float64), _cxT) > 0.5
_inter = _tL & _tRm
_union = _tL | _tRm
iou = float(_inter.sum()) / float(_union.sum()) if _union.any() else 0.0
_cLx, _cLy = _centroid(_tL); _cRx, _cRy = _centroid(_tRm)
dcx, dcy = abs(_cLx - _cRx), abs(_cLy - _cRy)
areaL, areaR = float(_tL.sum()), float(_tRm.sum())
dArea = abs(areaL - areaR) / areaL if areaL else 1.0
_terms = [iou >= 0.97, dcx <= 1.0, dcy <= 2.0, dArea <= 0.03, lr <= 24]
ok('3a', 'the R still is the SAME CHARACTER, SIZE and PLACE as the L still (the rim may differ, the sun is on one side)',
   all(_terms),
   'IoU %.4f (>=0.97) · dcx %.2f px (<=1.0) · dcy %.2f px (<=2.0) · area %+.2f%% (<=3%%) · '
   'content mean |diff| %.2f on %d shared canvas px (<=24) · geometry in TILE space, content on the canvas · box x %d..%d · facings %s/%s frame %d/%d'
   % (iou, dcx, dcy, 100.0 * (areaR - areaL) / areaL if areaL else 0.0, lr, int(both.sum()),
      x0, x1, S['L']['geom']['pose']['facing'], S['R']['geom']['pose']['facing'],
      S['L']['geom']['pose']['frame'], S['R']['geom']['pose']['frame']))
report['mirror3a'] = {'iou': round(iou, 4), 'dcx': round(dcx, 3), 'dcy': round(dcy, 3),
                      'dArea': round(dArea, 4), 'content': round(lr, 3),
                      'terms': {'iou': bool(_terms[0]), 'dcx': bool(_terms[1]), 'dcy': bool(_terms[2]),
                                'area': bool(_terms[3]), 'content': bool(_terms[4])}}
ok('3b', 'and the U still differs from the D still (mean |diff| > 8)', ud > 8, 'mean |diff| %.2f over %d px' % (ud, int(ud_mask.sum())))
report['mirrorLR'], report['diffUD'] = round(lr, 3), round(ud, 3)

# ── (4) the contact shadow, UNDER the ball ──────────────────────────────────
# The ellipse is centred SHADOW_DROP squares below the square (the page's own
# constant, re-derived here; round 1 drew it ON the square and the ball hid all
# of it). Measured only where the ellipse is and the body is NOT — the sheet's
# alpha, mapped into the crop, says which pixels are body — against the SAME
# pixels with the player two squares along (away) and far off (plate).
iA, iP = still_native('away'), still_native('plate')
cxs, cys = S['D']['anchor'][0] - S['D']['origin'][0], S['D']['anchor'][1] - S['D']['origin'][1]
s = S['D']['anchorS']
h, w = iD.shape[:2]
ys, xs = np.mgrid[0:h, 0:w]
band = (np.abs(xs + 0.5 - cxs) <= 0.5 * s) & (np.abs(ys + 0.5 - cys) <= 0.15 * s)
bandD, bandA, bandP = float(lum(iD)[band].mean()), float(lum(iA)[band].mean()), float(lum(iP)[band].mean())
# The body is drawn with a 'high' downscale filter, so its edge bleeds ~1px of
# lit ball into the crescent; the shadow's own darkening is measured on the
# crescent pixels at least 2px clear of the body (the mask grown by 2), and it
# is judged against the plate's OWN luminance there: a 0.42 black ellipse takes
# 42% of whatever the stone reads, so the floor is a fraction (0.25) of that
# stone, not a count of units on a plate that is itself only ~30 bright.
SHADOW_ALPHA_NOMINAL = 0.42
SHADOW_MIN_FRACTION = 0.25
def grow(mask, px):
    out = mask.copy()
    for dy in range(-px, px + 1):
        for dx in range(-px, px + 1):
            sh = np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
            out |= sh
    return out
shadow_only = {}
for k in 'UDLR':
    im = still_native(k); m = body_mask(S[k], im.shape[:2])
    scy = cys + SHADOW_DROP * s
    ell = (((xs + 0.5 - cxs) / (SHADOW_RX * s)) ** 2 + ((ys + 0.5 - scy) / (SHADOW_RY * s)) ** 2) <= 1.0
    vis = ell & ~m
    clear = ell & ~grow(m, 2)
    n, nc = int(vis.sum()), int(clear.sum())
    onSq = float(lum(im)[clear].mean()) if nc else 0.0
    awayL = float(lum(iA)[clear].mean()) if nc else 0.0
    plateL = float(lum(iP)[clear].mean()) if nc else 0.0
    shadow_only[k] = {'px': n, 'clearPx': nc, 'ellipsePx': int(ell.sum()), 'visibleFrac': round(n / max(1, int(ell.sum())), 3),
                      'lumOnSquare': round(onSq, 2), 'lumAway': round(awayL, 2), 'lumPlate': round(plateL, 2),
                      'darkerThanAway': round(awayL - onSq, 2), 'darkerThanPlate': round(plateL - onSq, 2),
                      'fractionOfAway': round((awayL - onSq) / awayL, 3) if awayL > 0 else 0.0,
                      'fractionOfPlate': round((plateL - onSq) / plateL, 3) if plateL > 0 else 0.0}
ok('4a', 'the contact shadow SHOWS under the ball: >= 8%% of the dropped ellipse (drop %.2f) is outside the body in every facing, and 2px clear of the body it takes >= %.0f%% of the stone\'s luminance (nominal %.0f%%) against the same pixels with the player two squares away' % (SHADOW_DROP, 100 * SHADOW_MIN_FRACTION, 100 * SHADOW_ALPHA_NOMINAL),
   all(shadow_only[k]['visibleFrac'] >= 0.08 and shadow_only[k]['clearPx'] >= 12 and shadow_only[k]['fractionOfAway'] >= SHADOW_MIN_FRACTION for k in 'UDLR'),
   ' · '.join('%s %d of %d ellipse px outside the body (%.0f%%), %d clear px read %.1f vs %.1f away = %.0f%% darker' % (k, shadow_only[k]['px'], shadow_only[k]['ellipsePx'], 100 * shadow_only[k]['visibleFrac'], shadow_only[k]['clearPx'], shadow_only[k]['lumOnSquare'], shadow_only[k]['lumAway'], 100 * shadow_only[k]['fractionOfAway']) for k in 'UDLR'))
ok('4b', 'and the same against the bare plate (player far off), every facing',
   all(shadow_only[k]['fractionOfPlate'] >= SHADOW_MIN_FRACTION for k in 'UDLR'),
   ' · '.join('%s %.1f vs %.1f plate = %.0f%% darker' % (k, shadow_only[k]['lumOnSquare'], shadow_only[k]['lumPlate'], 100 * shadow_only[k]['fractionOfPlate']) for k in 'UDLR'))
report['shadow'] = {'drop': SHADOW_DROP, 'band': {'onSquare': round(bandD, 2), 'twoAway': round(bandA, 2), 'plate': round(bandP, 2), 'px': int(band.sum())}, 'shadowOnly': shadow_only}

# ── (6) THE BALL CAN BE SEEN — the play gate's 1a, re-derived off the files ───
# ink = the still's mean RGB on the annulus 0.50..0.85 of the HIT radius (0.70
# squares) around the DRAWN centre (the square lifted by LIFT); bg = the plate
# still's mean on the same pixels; WCAG ratio, floor 2.0, the gate's number.
visib = {}
MAG = magma_mask(iP)
for k in 'UDLR':
    im = still_native(k)
    dcy = cys - LIFT_CELLS * s
    pr = HIT_R_CELLS * s
    rr = np.hypot(xs + 0.5 - cxs, ys + 0.5 - dcy)
    ann = (rr >= 0.5 * pr) & (rr <= 0.85 * pr)
    lane = ann & ~MAG                      # S43: the LANE, with open magma taken out
    if not lane.any():
        lane = ann                         # a square that is ALL magma: nothing to fall back to
    ink = im[lane].mean(axis=0); bg = iP[lane].mean(axis=0)
    disc = rr <= pr
    changed = np.sqrt(((im - iP) ** 2).sum(axis=2))[disc]
    visib[k] = {'ink': [round(float(v), 1) for v in ink], 'bg': [round(float(v), 1) for v in bg],
                'contrast': round(wcag_contrast(ink, bg), 3), 'coverage': round(float(np.mean(changed > 20)), 3),
                'discPx': int(disc.sum()), 'annPx': int(ann.sum()), 'lanePx': int(lane.sum()),
                'magmaPx': int((ann & MAG).sum())}
# the cut, defended on the plate's own pixels
_mag_n = int(MAG.sum()); _tot = int(MAG.size)
_magc = iP[MAG].mean(axis=0) if _mag_n else np.zeros(3)
_lanec = iP[~MAG].mean(axis=0)
_magl = to_lab(_magc); _lanel = to_lab(_lanec)
report['magma_cut'] = {'a_min': MAGMA_A, 'b_min': MAGMA_B,
                       'plate_magma_px': _mag_n, 'plate_px': _tot,
                       'magma_mean_rgb': [round(float(v), 1) for v in _magc],
                       'lane_mean_rgb': [round(float(v), 1) for v in _lanec],
                       'magma_lab': [round(float(v), 1) for v in _magl],
                       'lane_lab': [round(float(v), 1) for v in _lanel]}
ok('6a', 'the ball can be SEEN: the gate\'s 1a metric off the files, WCAG contrast of the annulus ink vs the bare LANE (open magma excluded, a* >= %.0f and b* >= %.0f on the plate) >= 2.0 in every facing, and >= 60%% of the hit disc changed' % (MAGMA_A, MAGMA_B),
   all(visib[k]['contrast'] >= 2.0 and visib[k]['coverage'] >= 0.60 for k in 'UDLR'),
   ' · '.join('%s ink rgb(%d,%d,%d) vs lane rgb(%d,%d,%d) %.2f:1, covers %.0f%% of %dpx (%d of %d annulus px were magma)' % (k, visib[k]['ink'][0], visib[k]['ink'][1], visib[k]['ink'][2], visib[k]['bg'][0], visib[k]['bg'][1], visib[k]['bg'][2], visib[k]['contrast'], 100 * visib[k]['coverage'], visib[k]['discPx'], visib[k]['magmaPx'], visib[k]['annPx']) for k in 'UDLR') +
   '\n        the cut, on the plate: %d of %d px are magma, mean rgb(%d,%d,%d) Lab a* %+.0f b* %+.0f · lane mean rgb(%d,%d,%d) Lab a* %+.0f b* %+.0f' % (
       report['magma_cut']['plate_magma_px'], report['magma_cut']['plate_px'],
       _magc[0], _magc[1], _magc[2], _magl[1], _magl[2],
       _lanec[0], _lanec[1], _lanec[2], _lanel[1], _lanel[2]))
report['visibility'] = visib
report['light'] = {'colour': C.get('PLAYER_ART_LIGHT'), 'alpha': C.get('PLAYER_ART_LIGHT_ALPHA')}

# ── (5) inked, and the files are not blanks ─────────────────────────────────
inks = [fr['inked'] for fr in frames] + [S[k]['inked'] for k in S] + [meta['desktop']['inked']]
crop_bytes = [fr['bytes'] for fr in frames] + [S[k]['bytes'] for k in S]
ok('5a', 'every shot is > 20% lit on the game canvas', min(inks) > 0.20, 'min %.1f%% over %d shots' % (100 * min(inks), len(inks)))
ok('5b', 'every PNG on disk is above its size floor (crops >= 12KB, desktop >= 700KB)',
   min(crop_bytes) >= 12 * 1024 and meta['desktop']['bytes'] >= 700 * 1024,
   'smallest crop %dKB · desktop %dKB' % (min(crop_bytes) // 1024, meta['desktop']['bytes'] // 1024))
ok('5c', 'no page errors', len(meta.get('pageErrors', [])) == 0, ' | '.join(meta.get('pageErrors', [])[:3]) or 'clean')
report['inked'] = {'min': round(min(inks), 4), 'shots': len(inks)}
report['bytes'] = {'smallestCrop': min(crop_bytes), 'desktop': meta['desktop']['bytes']}

# ── the gif and the quad ────────────────────────────────────────────────────
seq = [fr for d in 'UDLR' for fr in by_dir[d]] + by_dir['parked']
ims = [Image.open(os.path.join(OUT, fr['file'])).convert('RGB') for fr in seq]
W = max(i.width for i in ims); H = max(i.height for i in ims)
canvas = []
for im in ims:
    c = Image.new('RGB', (W, H), (0, 0, 0)); c.paste(im, ((W - im.width) // 2, (H - im.height) // 2)); canvas.append(c)
durs = [meta['dt'] * meta['every']] * (len(seq) - len(by_dir['parked'])) + [meta['dt'] * 6] * len(by_dir['parked'])
canvas[0].save(os.path.join(OUT, 'walk.gif'), save_all=True, append_images=canvas[1:], duration=durs, loop=0, optimize=False)
qs = [Image.open(os.path.join(OUT, S[k]['file'])).convert('RGB') for k in 'UDLR']
quad = Image.new('RGB', (sum(q.width for q in qs) + 3 * 8, max(q.height for q in qs)), (16, 16, 16))
x = 0
for q in qs: quad.paste(q, (x, 0)); x += q.width + 8
quad.save(os.path.join(OUT, 'stills-quad.png'))

report['fails'] = fails
json.dump(report, open(os.path.join(OUT, 'REPORT.json'), 'w'), indent=2)
print('')
print('  VERDICT  %d of %d passed · %s' % (len(report['assertions']) - len(fails), len(report['assertions']), ('RED: ' + ','.join(fails)) if fails else 'GREEN'))
sys.exit(1 if fails else 0)
`; }
