/* ruler.mjs — THE ONE TILE-SIZE DERIVATION. Nothing in the instrument tree may
 * type a px-per-tile literal again; it asks here instead.
 *
 * ── WHY THIS FILE EXISTS ───────────────────────────────────────────────────
 * `export const PXT = 50` (output/tilemock2/metric.mjs:9) had NO derivation
 * site. The trail behind it ends at an ASSUMED 46 px (output/tilemock/refscale
 * .mjs:4-5) and at a say() string ASSERTING 50 (output/tilemock2/refbar.mjs:35).
 * It spread to three independent definitions and twelve local re-declarations,
 * and it inverted a recorded stone-size verdict for months
 * (output/stonescale/CONTRADICTION.txt:84, :169).
 *
 * The measured truth, from this repo's own instruments:
 *   - the REFERENCE is a pitched photograph. Its px/cell is 21.17 at y=120 and
 *     28.19 at y=630 (output/stonescale/STONESCALE.json ruler.ref.pxPerCell).
 *     IT IS NOT A CONSTANT AT ALL, so no single number can be right.
 *   - OUR board's px/cell is likewise per-depth: 46.2 far / 52.47 mid / 58.59
 *     near (STONESCALE.json ruler.ours), and it is EXACT by construction
 *     because it comes out of the camera solve (P.cellWDev, output/pitch/
 *     grab.mjs -> output/stones/shot.mjs:87).
 *
 * ── THE THREE THINGS `50` WAS CONFLATING ───────────────────────────────────
 *   1. RENDER TARGET   "render our board so a mid-board cell is N device px".
 *                      A free choice of output resolution. NOT a ruler.
 *                      -> renderTilePx(board)   keyed by the board's geometry,
 *                         THROWS for a board it has no solve for.
 *   2. OUR RULER       px per cell of a rendered frame of OUR board, per depth.
 *                      -> ourCellPx(P)          straight off the camera solve.
 *   3. REFERENCE RULER px per cell of the reference photograph, per depth.
 *                      -> refCellPx()           quadW(y) / N, N MEASURED.
 *                      -> tilePxOf(img)         any image, from its own lattice.
 *
 * ── REUSE, NOT A SECOND RULER ──────────────────────────────────────────────
 * Two rulers is how this project got here. Nothing below re-derives anything:
 *   - the per-image lattice fit is output/stonescale/resolve/rvdots.mjs's
 *     dotsOf + pitchByDepth, imported;
 *   - the reference board quad is output/dropface/dflib.mjs's QUAD/quadW, via
 *     output/stonescale/resolve/rvlib.mjs, imported;
 *   - the reference's board width in cells N is READ from
 *     output/stonescale/RULER-FIT.json (written by output/stonescale/ssfit.mjs),
 *     never typed here.
 *
 * RULER SWEEP, 2026-08-22.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dotsOf, pitchByDepth } from '../stonescale/resolve/rvdots.mjs';
import { QUAD, quadW } from '../stonescale/resolve/rvlib.mjs';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '..', '..');

/* ═══════════════════════════════════════════════════════════════════════════
 * 0. THE GUARD — a scalar tile size may only ever arrive as an argument.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** A single scalar px-per-tile, with NO DEFAULT. An instrument that genuinely
 *  needs one scalar calls this so a caller cannot silently inherit yesterday's
 *  board by omitting the argument. */
export function requireTilePx(v, who) {
  if (v === undefined || v === null)
    throw new Error(`ruler: ${who || 'caller'} needs an explicit px-per-tile. `
      + 'There is no default: 50 px/tile was only ever true of the 25x50 board at '
      + 'the shipped camera. Derive it (ruler.ourCellPx / ruler.refCellPx / '
      + 'ruler.tilePxOf) or state it.');
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0)
    throw new Error(`ruler: ${who || 'caller'} got a non-positive/non-finite px-per-tile ${v}`);
  return v;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 1. RENDER TARGET — a CHOICE, keyed to the board it was chosen for.
 * ═══════════════════════════════════════════════════════════════════════════ */

/* Every render harness in the tree computes
 *     devW = Math.round(PXT / per * V.W)
 * where `per` is read out of the LIVE camera solve. So PXT there is not a
 * measurement of anything — it is "how big do we want a mid cell to come out".
 * That is legitimate, and the numbers those harnesses published are only
 * reproducible if it does not move. What is NOT legitimate is a NEW board
 * inheriting it: the compact ~28x31 candidate has a different px-per-tile at
 * every depth under a re-solved camera, and 50 would be an arbitrary import.
 *
 * So the choice is keyed by board geometry and an unknown key THROWS. */
export const RENDER_TARGETS = Object.freeze({
  /* the shipped board. js/maze.js:32 `var W = 25, H = 50`. */
  '25x50': Object.freeze({
    tilePx: 50,
    what: 'RENDER TARGET, not a ruler: device px per MID-BOARD cell of the '
        + 'rendered frame. devW = round(tilePx / per * V.W).',
    provenance: 'as found in output/dots/measure.mjs:45, output/recess/measure.mjs:59, '
              + 'output/interiors/shoot.mjs:74, output/channels/probe.mjs:67, '
              + 'output/depthgrade/plateblind.mjs:70 — all five agreed, and the '
              + 'published numbers of those rounds are only reproducible at this '
              + 'value. HELD, not re-chosen: this sweep changes rulers, not bars.',
    board: 'js/maze.js:32 W=25 H=50',
    solvedFor: 'the shipped camera (js/game.js POV solve), device pixel ratio 3, '
             + 'viewport 393x852 (output/pitch/grab.mjs:141,226)',
  }),
});

/** The render target for a board. `board` is {COLS, ROWS} or a '25x50' key.
 *  THROWS for any board that has not had its own render scale solved. */
export function renderTilePx(board, who) {
  const key = typeof board === 'string' ? board
    : (board && board.COLS != null && board.ROWS != null) ? `${board.COLS}x${board.ROWS}`
    : null;
  if (!key) throw new Error(`ruler.renderTilePx: ${who || 'caller'} must name the board `
    + '({COLS,ROWS} or "CxR"). A render scale belongs to ONE board at ONE camera.');
  const hit = RENDER_TARGETS[key];
  if (!hit) throw new Error(`ruler.renderTilePx: no render scale has been solved for board ${key}`
    + ` (${who || 'caller'}). Solve it from THAT board's camera — do NOT inherit ${
      Object.keys(RENDER_TARGETS).map((k) => `${k}'s ${RENDER_TARGETS[k].tilePx}`).join(', ')}.`);
  return hit.tilePx;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 2. OUR RULER — off the camera solve. Per depth, never a constant.
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * @param P the projection ladder a shot carries: {ROWS, rowsDev, centresDev,
 *          cellWDev, cxDev}. output/stones/shot.mjs:85-89 builds it out of
 *          V.povX / V.povY, i.e. THE CAMERA SOLVE OF THE BOARD BEING MEASURED.
 * @returns {{atRow, atY, mid, far, near, rows, source}}
 */
export function ourCellPx(P, who) {
  if (!P || !P.cellWDev || !P.cellWDev.length)
    throw new Error(`ruler.ourCellPx: ${who || 'caller'} passed no projection ladder. `
      + 'Our tile size is READ OFF THE CAMERA SOLVE (P.cellWDev), never typed.');
  const cw = Array.from(P.cellWDev), n = cw.length;
  const rowsDev = P.rowsDev ? Array.from(P.rowsDev) : null;
  const atRow = (r) => cw[Math.max(0, Math.min(n - 1, Math.round(r)))];
  const atY = (y) => {
    if (!rowsDev) throw new Error('ruler.ourCellPx.atY needs P.rowsDev');
    for (let r = 0; r < n; r++) if (y >= rowsDev[r] && y < rowsDev[r + 1]) return cw[r];
    return y < rowsDev[0] ? cw[0] : cw[n - 1];
  };
  return { atRow, atY, rows: n, far: cw[0], mid: cw[(n / 2) | 0], near: cw[n - 1],
           min: Math.min(...cw), max: Math.max(...cw),
           source: 'P.cellWDev — the camera solve of the board being measured '
                 + '(output/stones/shot.mjs:89)' };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 3. THE REFERENCE RULER — quadW(y) / N, N MEASURED, per depth band.
 * ═══════════════════════════════════════════════════════════════════════════ */

let _refFit = null;
/** N = the reference board's width in CELLS, measured by output/stonescale/
 *  ssfit.mjs from the reference's own dot runs. READ, not typed. */
export function refBoardWidthCells() {
  if (_refFit) return _refFit;
  const p = join(ROOT, 'output', 'stonescale', 'RULER-FIT.json');
  let j;
  try { j = JSON.parse(readFileSync(p, 'utf8')); }
  catch (e) { throw new Error(`ruler.refBoardWidthCells: cannot read ${p} — run `
    + `output/stonescale/ssfit.mjs first. The reference's ruler is MEASURED, not typed. (${e.message})`); }
  if (!Number.isFinite(j.refN)) throw new Error('ruler: RULER-FIT.json has no refN');
  _refFit = { N: j.refN, spread: j.refSpread, nRuns: (j.refRuns || []).length,
              source: 'output/stonescale/RULER-FIT.json refN (ssfit.mjs, measured '
                    + 'from the reference\'s own horizontal dot runs)' };
  return _refFit;
}

/**
 * The reference photograph's px-per-cell AS A FUNCTION OF IMAGE Y.
 *   pxPerCell(y) = quadW(y) / N
 * quadW is the board quad's own width (output/dropface/dflib.mjs QUAD, re-exported
 * by output/stonescale/resolve/rvlib.mjs); N is measured (above).
 *
 * ⚠ THERE IS NO SINGLE NUMBER HERE AND THERE NEVER WAS. 21.17 px at y=120 rising
 * to 28.19 px at y=630 (STONESCALE.json). Any caller that wants one scalar must
 * say at WHICH DEPTH, and it will be wrong everywhere else.
 */
export function refCellPx() {
  const { N, spread, nRuns, source } = refBoardWidthCells();
  const at = (y) => quadW(y) / N;
  return {
    at, N, spread, nRuns,
    yTop: QUAD.yTop, yBot: QUAD.yBot,
    far: at(QUAD.yTop + 28), mid: at((QUAD.yTop + QUAD.yBot) / 2), near: at(QUAD.yBot),
    scalar(y, who) {
      if (y === undefined || y === null)
        throw new Error(`ruler.refCellPx().scalar: ${who || 'caller'} must name a DEPTH. `
          + 'The reference is a pitched photograph; its px/cell runs 21.2..28.2 and '
          + 'a single number is wrong at every depth but one.');
      return at(y);
    },
    source: `${source}; quad = output/dropface/dflib.mjs QUAD; pxPerCell(y)=quadW(y)/N`,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 4. ANY IMAGE — from its OWN lattice. The general derivation.
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * px per cell of an arbitrary board image, derived from THAT IMAGE'S OWN dot
 * lattice. This is output/stonescale/resolve/rvdots.mjs's derivation, imported —
 * not a second copy of it.
 *
 * ⚠ CARRIES rvdots.mjs's OWN UNCLOSED BINARY, unchanged and not hidden:
 * STONESCALE.txt §6 uncertainty 1 — is the REFERENCE one dot per cell or two?
 * On OUR board one dot per cell is checked against the projection's cell ladder.
 * On the reference it is not closed; if it is two, `dotsPerCell` must be 2 and
 * every reference figure in cell units is out by 2x. It is a PARAMETER here,
 * never a silent assumption.
 *
 * @returns {{at(y), mid, runs, n, dotsPerCell, source}}  or throws if the image
 *          carries too few dot runs to fit.
 */
export function tilePxOf(img, opt = {}) {
  const dotsPerCell = opt.dotsPerCell ?? 1;
  const dots = dotsOf(img, opt);
  const fit = pitchByDepth(dots, opt);
  if (!fit.runs.length || !Number.isFinite(fit.a))
    throw new Error('ruler.tilePxOf: this image has no fittable dot lattice '
      + `(${dots.length} dot candidates, ${fit.runs.length} runs). Pass the tile size `
      + 'explicitly via requireTilePx, or measure it from the camera solve.');
  const at = (y) => fit.at(y) * dotsPerCell;
  const ys = fit.runs.map((r) => r.y);
  const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
  const pitches = fit.runs.map((r) => r.pitch * dotsPerCell).sort((a, b) => a - b);
  return {
    at, mid: at(midY), midY, runs: fit.runs, n: fit.runs.length, dotsPerCell,
    pitchMedian: pitches[(pitches.length - 1) / 2 | 0],
    slope: fit.b, intercept: fit.a,
    source: 'output/stonescale/resolve/rvdots.mjs dotsOf + pitchByDepth, on this '
          + 'image alone. No repo constant is read.',
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 5. THE RETIREMENT RECORD — so a reader who finds 50 quoted elsewhere can see
 *    why it disagrees. NOTHING is deleted; the literals are struck in place.
 * ═══════════════════════════════════════════════════════════════════════════ */
export const RETIRED = Object.freeze({
  date: '2026-08-22',
  what: 'PXT = 50 px/tile, and every bare tile-size literal in the instrument tree',
  why: '50 px/tile was only ever true of THIS board at THIS camera, and only as a '
     + 'RENDER TARGET. It was never true of the reference photograph, whose px/cell '
     + 'is 21.2..28.2 and varies with depth. A compact map candidate changes '
     + 'px-per-tile everywhere, so any instrument still holding the literal would '
     + 'measure the new board with the old board\'s ruler and report confident wrong '
     + 'numbers on day one.',
  definitionSites: [
    'output/tilemock2/metric.mjs:9   export const PXT = 50   <- struck, kept exported for the must-fail control',
    'output/stones/shot.mjs:28       export const PXT = 50   <- struck',
    'output/stones/SEEDFIX/metric-8777e45.mjs:9  export const PXT = 50  <- a PINNED COPY, left alone by design',
  ],
  trail: [
    'output/tilemock/refscale.mjs:4-5   an ASSUMED 46 px — where the trail ends',
    'output/tilemock2/refbar.mjs:35     a say() string ASSERTING 50 — an assertion, not a derivation',
    'output/colour/COLOUR.txt:119       our measured mid cell 52.473 device px',
    'output/stonescale/STONESCALE.json  the reference measured 21.17..28.19 px/cell',
  ],
  control: 'output/ruler/_control-scale.mjs — one statistic, two synthetic tile sizes '
         + '2.083x apart. The as-found ruler FAILS it; the derived ruler PASSES it.',
});
