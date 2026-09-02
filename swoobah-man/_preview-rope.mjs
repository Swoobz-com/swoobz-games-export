/* LOOK AT A CANDIDATE ROPE ON ALL FOUR EDGES — through the game's own loader.
 *
 *   node _preview-rope.mjs <TAG> <candidateFile> [dead|live|any] [pins.json]
 *   node _preview-rope.mjs C2 output/rope-preview/rope-C2-hang-landed.png   ← the control
 *   node _preview-rope.mjs R1 output/rope-v2/rope-R1-landed.png
 *
 * A COPY of _qa-rope-edges.mjs (which is frozen) with exactly two things added:
 *
 *   1  THE SUBSTITUTION. The in-process server answers the page's request for
 *      `output/rope-preview/rope-C2-hang-landed.png` — the path baked into
 *      js/xlplay.js's ROPE_ART_SRC — with the CANDIDATE file instead. Nothing
 *      in the project tree is edited: the engine's loader, its scaling, its
 *      dead SCREEN and its live TINT all run unchanged, and what comes back is
 *      the candidate as the real game would draw it. Comparing candidates by
 *      opening the PNGs would compare the art; this compares the PICTURE.
 *
 *   2  THE OCCLUSION COUNT. Before each screenshot it asks, at the rope's own
 *      cell, how many pellets the rope's ink actually darkens — measured as a
 *      DIFFERENCE against the same frame repainted with play.ropeCell nulled,
 *      so it is a property of the sprite and not of which dots that particular
 *      round happened to have eaten.
 *
 *      IT CARRIES ITS OWN MUST-FAIL CONTROL, and the first version of it was
 *      the reason: it sampled the rope's own SQUARE, which on a hanging rope is
 *      the middle of the coil — the ring's HOLE — and read a delta of 0.0 on
 *      three of the four edges. A zero there is a zero about nothing, and had
 *      it been read as "no pellets darkened" the measurement would have agreed
 *      with the truth for the wrong reason. The control is now the whole
 *      5x5-cell FOOTPRINT: the two paints must differ by >=24 on at least 20
 *      pixels, or the count is reported as not-measured instead of as 0.
 *
 * Everything else — the outward-direction sweep, the round driving, the clip —
 * is _qa-rope-edges.mjs's, unchanged. Output goes to output/rope-v2/ so
 * output/rope-preview/ is never written to.
 */

import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/rope-v2/';
const TAG = (process.argv[2] || 'C2').replace(/[^\w-]/g, '');
const CAND = process.argv[3] || 'output/rope-preview/rope-C2-hang-landed.png';
/* WHICH LIGHT TO PHOTOGRAPH IN — 'dead' (default), 'live' or 'any'.
 *
 * _qa-rope-edges.mjs takes whatever light the round it found happens to be in,
 * and for a one-rope camera that is harmless. For a FOUR-ROPE comparison it is
 * not: the first sweep here came back with C2/R1/R2 on a dead rope and R3 on a
 * live one, and the live sprite is ROPE_LIVE_FILL painted source-atop at 0.78 —
 * four fifths gold paint, under which no braid survives. Three rows of art and
 * one row of gold is not a comparison. So the light is now a parameter and every
 * shot in a board is taken in the same one. DEAD is the default because it is
 * the state that SHOWS THE ART: the dead light is a screen, it lifts the darks
 * and leaves the braid, which is the thing being chosen between. */
const WANT = (process.argv[4] || 'dead').toLowerCase();
/* PIN THE SQUARES, so four rows of a board are four ropes and not four boards.
 *
 * argv[5] is a JSON map {up:[c,r], down:[c,r], ...} — usually the `directions`
 * of an earlier run's <TAG>-shots.json. A direction named there is only accepted
 * on THAT square, so every candidate is photographed on the same stone with the
 * same dots behind it and the only thing that differs between two rows is the
 * PNG. A square that never turns up inside the sweep is retried unpinned rather
 * than left as a hole, and the shot records which it was. */
let CELLS = null;
if (process.argv[5]) {
  const raw = JSON.parse(readFileSync(process.argv[5], 'utf8'));
  const src = raw.directions || raw;
  CELLS = {};
  for (const k of Object.keys(src)) CELLS[k] = src[k].cell || src[k];
}
const ROPE_SRC = 'output/rope-preview/rope-C2-hang-landed.png';   // js/xlplay.js ROPE_ART_SRC
const PORT = 5890 + (process.pid % 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

if (!existsSync(CAND)) { console.error(`  candidate not found: ${CAND}`); process.exit(1); }

let served = 0;
const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const posix = rel.replace(/\\/g, '/');
    const file = posix === ROPE_SRC ? CAND : rel;      // ← THE SUBSTITUTION
    if (posix === ROPE_SRC) served++;
    const body = readFileSync(join(process.cwd(), file));
    r.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

/* Page-side: advance through rounds until a NOT-YET-SEEN outward direction turns
 * up, and stop with that round STANDING so Node can photograph it. */
const NEXT = `(async function (already, WANT, CELLS) {
 try {
  const R = window.SwoobahXLRound, P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  P.__setManual(true);
  for (let attempt = 1; attempt <= 200; attempt++) {
    const st0 = P.roundState();
    if (st0.phase.kind === 'game' || st0.phase.kind === 'runup') R.forfeitRound(st0);
    await P.startRound();
    const st = P.roundState();
    if (st.phase.kind !== 'runup') return { done: true, why: 'cannot start: ' + st.phase.kind };
    let guard = 0;
    while (st.phase.kind === 'runup' && guard++ < 4000) {
      if (R.eatDot(st) === 'stall') await R.pumpTapes(st);
    }
    if (st.phase.kind !== 'game') continue;                 // died in the run-up
    const cell = P.ropeCell(), nb = P.ropeNeighbourCell();
    if (!cell || !nb) continue;
    const out = [Math.sign(cell[0] - nb[0]), Math.sign(cell[1] - nb[1])];
    const key = out[1] < 0 ? 'up' : out[1] > 0 ? 'down' : out[0] < 0 ? 'left' : 'right';
    if (already.indexOf(key) >= 0) continue;
    /* the light the rope is actually DRAWN in — hud().ropeLive, which is what
       draw() hands drawRope(), and NOT R.ropeIsLive(): the two disagree below
       1.00x and it is the drawn one that decides which sprite is on screen. */
    const drawnLive = !!P.hud().ropeLive;
    if (WANT !== 'any' && drawnLive !== (WANT === 'live')) continue;
    const pin = CELLS && CELLS[key];
    if (pin && (cell[0] !== pin[0] || cell[1] !== pin[1])) continue;
    P.repaint();
    const xy = B.cellToScreen(cell[0], cell[1]);
    return { done: false, key: key, cell: cell, out: out,
             x: Math.round(xy[0]), y: Math.round(xy[1]),
             live: R.ropeIsLive(st), drawnLive: drawnLive, pinned: !!(CELLS && CELLS[key]),
             meter: String(P.hud().multiplierBps), attempt: attempt };
  }
  return { done: true, why: 'swept 200 rounds without a new ' + WANT + ' direction' };
 } catch (e) { return { done: true, why: 'THREW: ' + (e && e.message) }; }
})`;

/* HOW MANY PELLETS DOES THE ROPE DARKEN AT THIS CELL.
 *
 * A DIFFERENCE, not a census. The play gate's census asks whether each square's
 * pellet ink is gold, and at a rope moment most of the board has been eaten —
 * so a raw census counts the round, not the rope. This paints the same frame
 * twice, once with `play.ropeCell` set and once with it nulled, and counts the
 * squares that were lit WITHOUT the rope and are not lit WITH it. The eaten set,
 * the meter and the light are identical across the pair by construction.
 *
 * The lit test and the levitation rise are the play gate's own (its census()),
 * re-derived here rather than imported so this camera does not depend on a
 * frozen gate's internals. */
const OCCLUDE = `(async function (cell, radius) {
 try {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  const cv = document.getElementById('screen');
  const g = cv.getContext('2d', { willReadFrequently: true });
  const COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
  const raf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const paint = async () => { P.repaint(); await raf(); };

  function pelletRise(i, j, size) {
    const Rr = B.MAP.pellet_render, h = Rr.lift_cells;
    if (h <= 0) return 0;
    const bob = Rr.drift ? Rr.drift_amplitude_cells * Math.sin((i + j) * Rr.drift_phase_per_square_rad) : 0;
    return Math.max(0, h + bob) * size;
  }
  function mean(x, y, r) {
    const n = Math.ceil(2 * r) + 1;
    const x0 = Math.max(0, Math.min(cv.width - n, Math.round(x - r)));
    const y0 = Math.max(0, Math.min(cv.height - n, Math.round(y - r)));
    const d = g.getImageData(x0, y0, n, n).data;
    let R = 0, G = 0, Bl = 0, k = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const dx = x0 + i - x, dy = y0 + j - y;
      if (dx * dx + dy * dy > r * r) continue;
      const o = (j * n + i) * 4;
      R += d[o]; G += d[o + 1]; Bl += d[o + 2]; k++;
    }
    return k ? [R / k, G / k, Bl / k] : [0, 0, 0];
  }
  function pelletInk(i, j) {
    const xy = B.cellToScreen(i, j), s = P.__cellPx(i, j);
    return mean(xy[0], xy[1] - pelletRise(i, j, s), 1.6);
  }
  const lit = (m) => m[0] > 150 && m[1] > 120 && m[0] - m[2] > 55;

  const squares = [];
  for (let j = cell[1] - radius; j <= cell[1] + radius; j++)
    for (let i = cell[0] - radius; i <= cell[0] + radius; i++) {
      if (i < 0 || j < 0 || i >= COLS || j >= ROWS) continue;
      const d = B.pelletAt(i, j);
      if (d === 'o' || d === 'O') squares.push([i, j]);
    }

  /* Pin the dot drift so the ONLY difference between the two paints is the
     rope, and so sync() paints synchronously instead of on a live rAF. */
  const wasPinned = typeof window.pinDrift === 'function';
  if (wasPinned) window.pinDrift(0);

  const rc = B.cellToScreen(cell[0], cell[1]);
  const s0 = P.__cellPx(cell[0], cell[1]);
  const R = Math.round(2.5 * s0);
  const bx = Math.max(0, Math.round(rc[0] - R)), by = Math.max(0, Math.round(rc[1] - R));
  const bw = Math.min(cv.width - bx, 2 * R), bh = Math.min(cv.height - by, 2 * R);
  const grab = () => g.getImageData(bx, by, bw, bh).data;
  const pl = P.__play(), savedCell = pl.ropeCell, savedNb = pl.ropeNeighbourCell;

  await paint();
  const withInk = squares.map((c) => pelletInk(c[0], c[1]));
  const withRope = grab();

  pl.ropeCell = null; pl.ropeNeighbourCell = null;
  const nulled = pl.ropeCell === null;
  await paint();
  const bareInk = squares.map((c) => pelletInk(c[0], c[1]));
  const bare = grab();

  pl.ropeCell = savedCell; pl.ropeNeighbourCell = savedNb;
  await paint();
  if (wasPinned) window.unpinDrift();

  /* THE MUST-MOVE CONTROL: the rope's own square has to differ between the two
     paints. If it does not, the repaint never landed and every zero below is a
     zero about nothing. */
  let moved = 0, movedPx = 0;
  for (let o = 0; o < withRope.length; o += 4) {
    const d = Math.hypot(withRope[o] - bare[o], withRope[o + 1] - bare[o + 1], withRope[o + 2] - bare[o + 2]);
    if (d > moved) moved = d;
    if (d > 12) movedPx++;
  }
  if (moved < 24 || movedPx < 20) return { ok: false, why: 'repaint did not land (max delta ' + moved.toFixed(1) + ' over ' + movedPx + ' px)',
    dbg: { frozen: Object.isFrozen(pl), nulled: nulled, anim: P.animating(), savedCell: savedCell,
           cellPx: s0, rc: rc, box: [bx, by, bw, bh], cw: cv.width, ch: cv.height } };

  let litBare = 0, darkened = 0, touched = 0;
  const where = [];
  for (let k = 0; k < squares.length; k++) {
    const a = bareInk[k], b = withInk[k];
    if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 8) touched++;
    if (!lit(a)) continue;
    litBare++;
    if (!lit(b)) { darkened++; if (where.length < 8) where.push(squares[k]); }
  }
  return { ok: true, considered: squares.length, litBare, darkened, touched,
           where, ropeFootprintMaxDelta: Math.round(moved), ropeFootprintMovedPx: movedPx };
 } catch (e) { return { ok: false, why: 'THREW: ' + (e && e.message) }; }
})`;

let browser, code = 0;
const t0 = Date.now();
try {
  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME}`);
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });

  const art = await page.evaluate('window.SwoobahXLPlay.__artReady()');
  console.log(`\n  TAG ${TAG} · candidate ${CAND} · served to the page ${served}x`);
  console.log(`  art loaded: ${JSON.stringify(art)}`);
  if (!art.rope) console.log('  ⚠ THE ROPE SPRITE IS NOT LOADED — every shot below is the FALLBACK CIRCLE, not the art.');

  const canvas = await page.$('canvas');
  const box = await canvas.boundingBox();
  const seen = [], shots = {}, occ = {};
  for (let pass = 0; pass < 2; pass++) {
    const pins = pass === 0 ? CELLS : null;
    if (pass === 1 && (!CELLS || seen.length === 4)) break;
    if (pass === 1) console.log(`  retrying ${4 - seen.length} direction(s) UNPINNED`);
    while (seen.length < 4) {
    const r = await page.evaluate(`(${NEXT})(${JSON.stringify(seen)}, ${JSON.stringify(WANT)}, ${JSON.stringify(pins)})`);
    if (r.done) { console.log(`  sweep stopped: ${r.why}`); break; }
    seen.push(r.key);
    const o = await page.evaluate(`(${OCCLUDE})(${JSON.stringify(r.cell)}, 4)`);
    occ[r.key] = o;
    const W = 460, H = 400;
    const clip = {
      x: Math.max(box.x, Math.min(box.x + box.width - W, box.x + r.x - W / 2)),
      y: Math.max(box.y, Math.min(box.y + box.height - H, box.y + r.y - H / 2)),
      width: W, height: H,
    };
    await page.screenshot({ path: `${OUT}${TAG}-edge-${r.key}.png`, clip });
    await page.screenshot({ path: `${OUT}${TAG}-edge-${r.key}-full.png` });
    /* WHERE THE ROPE IS in each file, so a later crop does not have to guess:
       the clip is clamped at the board's edges and is NOT always centred. */
    shots[r.key] = {
      cell: r.cell, out: r.out, live: r.live, drawnLive: r.drawnLive, pinned: r.pinned,
      meter: r.meter, attempt: r.attempt,
      canvasXY: [r.x, r.y],
      inFull: [Math.round(box.x + r.x), Math.round(box.y + r.y)],
      inCrop: [Math.round(box.x + r.x - clip.x), Math.round(box.y + r.y - clip.y)],
      clip: { x: Math.round(clip.x), y: Math.round(clip.y), w: W, h: H },
    };
    const oc = o.ok ? `${o.darkened} of ${o.litBare} lit pellets darkened (${o.touched} touched, ${o.considered} in a 4-cell box)`
                    : `not measured — ${o.why}`;
    console.log(`  ${r.key.padEnd(5)} cell [${r.cell}]${r.pinned ? ' (pinned)' : ''} outward [${r.out}] · drawn ${r.drawnLive ? 'LIVE' : 'DEAD'} · meter ${r.meter} · round ${r.attempt}`);
    console.log(`        occlusion: ${oc}`);
    }
  }
  const ms = Date.now() - t0;
  writeFileSync(`${OUT}${TAG}-shots.json`, JSON.stringify({
    tag: TAG, candidate: CAND, want: WANT, art, servedRopeRequests: served,
    canvasBox: { x: box.x, y: box.y, w: box.width, h: box.height },
    directions: shots, occlusion: occ, runtimeMs: ms, pageErrors: errs.slice(0, 5),
  }, null, 2));
  console.log(`\n  wrote ${seen.length} of 4 directions: ${seen.join(', ') || 'none'} · ${(ms / 1000).toFixed(1)}s`);
  if (errs.length) console.log('  PAGE ERRORS: ' + errs.slice(0, 3).join(' · '));
} catch (e) {
  console.error('  SHOT ERROR:', (e && e.stack) || e);
  code = 1;
} finally {
  /* MY OWN browser and MY OWN server, and no process.exit() above them — the
     original camera exits inside the try, which skips this block entirely and
     leaves a headless Chrome behind on every run. */
  if (browser) await browser.close().catch(() => {});
  server.close();
}
process.exit(code);
