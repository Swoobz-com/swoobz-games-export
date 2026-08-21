/* _control-scale.mjs — THE SCALE-INVARIANCE CONTROL FOR THE RULER SWEEP.
 *
 * Tim: "add a control that runs one known statistic at two synthetic tile sizes
 *       and gets the same scale-invariant answer".
 *
 * ── THE STATISTIC ──────────────────────────────────────────────────────────
 * POOL AREA IN CELLS^2 — output/recess/reftarget.mjs:44
 *     poolCells = area_px / (PXT * PXT)
 * chosen because (a) the sweep touches it, (b) it is browser-free, and (c) its
 * true answer is KNOWN on synthetic input: a lava rectangle drawn k cells by m
 * cells has an area of exactly k*m cells^2 whatever the tile size in pixels.
 *
 * ── THE TWO TILE SIZES ─────────────────────────────────────────────────────
 * T = 24 px/cell and T = 50 px/cell. Factor 50/24 = 2.0833, i.e. ~2x apart, and
 * they are the two ends of the real disagreement: 50 is the cited constant
 * (output/tilemock2/metric.mjs:9) and ~24 is the reference photograph's actual
 * measured px/cell in its middle band (output/stonescale/STONESCALE.json
 * ruler.ref.pxPerCell — 21.17 at y=120, 28.19 at y=630).
 *
 * ── WHY IT IS A CONTROL AND NOT A CEREMONY ─────────────────────────────────
 * The synthetic boards are IDENTICAL IN CELLS and differ ONLY in px per cell.
 * A correctly-derived ruler must therefore return the SAME cells^2 answer on
 * both. A ruler that is a constant CANNOT: it returns answers differing by
 * (50/24)^2 = 4.34x. The failure is arithmetically forced, so this control
 * cannot be green on a tree that still holds the literal.
 *
 * ── THE TWO ARMS ───────────────────────────────────────────────────────────
 *   AS-FOUND   the ruler the tree held before the sweep: the bare `PXT` export
 *              of output/tilemock2/metric.mjs. KEPT LIVE ON PURPOSE — the
 *              literal is struck in place, not deleted, so this must-fail arm
 *              never rots. It must ALWAYS fail.
 *   TREE       whatever output/tilemock2/metric.mjs currently offers as its
 *              ruler of record. On the UN-SWEPT tree that resolves to the same
 *              constant and FAILS; on the SWEPT tree it resolves to the derived
 *              per-image ruler and PASSES. The file is byte-identical across
 *              both runs — it detects which tree it is on and says so.
 *   DERIVED    output/ruler/ruler.mjs tilePxOf(img) — the sweep's derivation,
 *              which is output/stonescale/resolve/rvdots.mjs's fit, imported.
 *
 * The derived arm reads the tile size OUT OF THE IMAGE'S OWN DOT LATTICE. It is
 * never told T. That is the point: it is a camera/lattice solve of the board
 * being measured, exactly as a map candidate's would have to be.
 *
 *   node output/ruler/_control-scale.mjs            (writes CONTROL.txt)
 *   node output/ruler/_control-scale.mjs --stdout   (print only)
 *
 * RULER SWEEP, 2026-08-22.
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as METRIC from '../tilemock2/metric.mjs';
import { isLavaPx } from '../tilemock2/lib2.mjs';
import { tilePxOf } from './ruler.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : ' n/a ');

/* ═══════════════════════════════════════════════════════════════════════════
 * THE SYNTHETIC SUBJECT. Same board in CELLS at any tile size in PIXELS.
 * ═══════════════════════════════════════════════════════════════════════════ */

/* the ground truth, in CELLS. Rectangles of lava, each k x m cells.
 * Areas: 6, 4, 9, 2, 12, 6 cells^2. */
const POOLS = [
  { c: 1,  r: 1,  w: 3, h: 2 },
  { c: 6,  r: 1,  w: 2, h: 2 },
  { c: 10, r: 1,  w: 3, h: 3 },
  { c: 15, r: 1,  w: 2, h: 1 },
  { c: 2,  r: 6,  w: 4, h: 3 },
  { c: 9,  r: 6,  w: 3, h: 2 },
];
const COLS = 20, ROWS = 11;
const TRUE_CELLS = POOLS.map((p) => p.w * p.h).sort((a, b) => b - a);

const STONE = [58, 57, 62];        // cool grey, HSV s ~0.08 -> NOT warm
const LAVA  = [232, 116, 30];      // h ~26, s ~0.87, bright -> isLavaPx yes
const DOT   = [255, 196, 96];      // the cell lattice: one warm bead per cell

/** a board of COLS x ROWS cells at T px per cell. Orthographic on purpose: the
 *  control tests the RULER, not the camera solve, so the truth is exact. */
function synth(T) {
  const w = COLS * T, h = ROWS * T, d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    /* a little stone noise so nothing depends on a flat field */
    const n = ((i * 2654435761) >>> 0) % 9 - 4;
    d[i * 4] = STONE[0] + n; d[i * 4 + 1] = STONE[1] + n; d[i * 4 + 2] = STONE[2] + n; d[i * 4 + 3] = 255;
  }
  const put = (x, y, rgb) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const o = (y * w + x) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
  };
  /* the lava pools, exactly k x m cells */
  const inPool = (cx, cy) => POOLS.some((p) => cx >= p.c && cx < p.c + p.w && cy >= p.r && cy < p.r + p.h);
  for (const p of POOLS)
    for (let y = p.r * T; y < (p.r + p.h) * T; y++)
      for (let x = p.c * T; x < (p.c + p.w) * T; x++) put(x, y, LAVA);
  /* the dot lattice — one bead at the centre of every NON-pool cell, radius
   * 0.15*T so its area stays inside rvdots' [minSize, maxSize] at both T */
  const rad = Math.max(2.2, 0.15 * T);
  for (let cy = 0; cy < ROWS; cy++) for (let cx = 0; cx < COLS; cx++) {
    if (inPool(cx, cy)) continue;
    const ox = (cx + 0.5) * T, oy = (cy + 0.5) * T;
    for (let y = Math.floor(oy - rad); y <= Math.ceil(oy + rad); y++)
      for (let x = Math.floor(ox - rad); x <= Math.ceil(ox + rad); x++)
        if ((x - ox) ** 2 + (y - oy) ** 2 <= rad * rad) put(x, y, DOT);
  }
  return { w, h, d, T };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * THE STATISTIC. reftarget.mjs:29-44's classifier and arithmetic, one function,
 * with the ruler INJECTED so the same code runs under every arm.
 * ═══════════════════════════════════════════════════════════════════════════ */
function cc4(mask, w, h) {
  const lab = new Int32Array(w * h).fill(-1), sizes = [], st = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || lab[s] >= 0) continue;
    const id = sizes.length; let sz = 0, sp = 0;
    st[sp++] = s; lab[s] = id;
    while (sp) {
      const p = st[--sp]; sz++;
      const x = p % w, y = (p / w) | 0;
      if (x > 0 && mask[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; st[sp++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; st[sp++] = p + 1; }
      if (y > 0 && mask[p - w] && lab[p - w] < 0) { lab[p - w] = id; st[sp++] = p - w; }
      if (y < h - 1 && mask[p + w] && lab[p + w] < 0) { lab[p + w] = id; st[sp++] = p + w; }
    }
    sizes.push(sz);
  }
  return { lab, sizes };
}

/** @param tilePx px per cell for THIS image, however the arm obtained it */
function poolCells(img, tilePx) {
  const n = img.w * img.h, warm = new Uint8Array(n);
  for (let i = 0; i < n; i++)
    warm[i] = isLavaPx(img.d[i * 4], img.d[i * 4 + 1], img.d[i * 4 + 2]) ? 1 : 0;
  const { lab, sizes } = cc4(warm, img.w, img.h);
  const area = new Map();
  for (let i = 0; i < n; i++) { if (!warm[i]) continue; if (sizes[lab[i]] <= 400) continue;
    area.set(lab[i], (area.get(lab[i]) || 0) + 1); }
  return [...area.values()].map((v) => v / (tilePx * tilePx)).sort((a, b) => b - a);
}

/* ═══════════════════════════════════════════════════════════════════════════
 * RUN
 * ═══════════════════════════════════════════════════════════════════════════ */
const T_A = 24, T_B = 50;
const A = synth(T_A), B = synth(T_B);
const TOL = 0.01;                          // 1% — the answers must AGREE, not be close-ish

/* which tree are we on? The file is byte-identical across both runs. */
const SWEPT = typeof METRIC.tilePxOf === 'function';
const treeRuler = SWEPT ? (img) => METRIC.tilePxOf(img).mid : () => METRIC.PXT;

const ARMS = [
  { tag: 'AS-FOUND', how: 'output/tilemock2/metric.mjs PXT — the bare literal, struck but kept live',
    ruler: () => METRIC.PXT, mustFail: true },
  { tag: 'TREE    ', how: SWEPT ? 'output/tilemock2/metric.mjs tilePxOf(img) — DERIVED (tree is SWEPT)'
                                : 'output/tilemock2/metric.mjs PXT — a constant (tree is UN-SWEPT)',
    ruler: treeRuler, mustFail: false },
  { tag: 'DERIVED ', how: 'output/ruler/ruler.mjs tilePxOf(img).mid — from the image\'s own lattice',
    ruler: (img) => tilePxOf(img).mid, mustFail: false },
];

say('THE RULER SWEEP\'S SCALE-INVARIANCE CONTROL');
say('='.repeat(112));
say(`tree state          ${SWEPT ? 'SWEPT — metric.mjs offers a DERIVED ruler (tilePxOf)'
                                 : 'UN-SWEPT — metric.mjs\'s ruler of record is the bare literal PXT'}`);
say(`statistic           POOL AREA IN CELLS^2   (output/recess/reftarget.mjs:44  area_px / (PXT*PXT))`);
say(`synthetic subject   ${COLS}x${ROWS} cells, ${POOLS.length} lava rectangles, one dot per non-pool cell`);
say(`two tile sizes      T = ${T_A} px/cell and T = ${T_B} px/cell   -> factor ${f(T_B / T_A, 4)}x`);
say(`                    ${A.w}x${A.h} px and ${B.w}x${B.h} px — THE SAME BOARD IN CELLS`);
say(`ground truth        ${TRUE_CELLS.map((v) => v.toFixed(3)).join(' · ')}  cells^2`);
say(`tolerance           ${(TOL * 100).toFixed(0)}%  (a scale-invariant answer must AGREE across the two sizes)`);
say('');

const RES = [];
for (const arm of ARMS) {
  let rA, rB, cA, cB, err = null;
  try {
    rA = arm.ruler(A); rB = arm.ruler(B);
    cA = poolCells(A, rA); cB = poolCells(B, rB);
  } catch (e) { err = e.message; }
  say(`── ARM ${arm.tag} ${'─'.repeat(Math.max(0, 96 - arm.tag.length))}`);
  say(`   ruler: ${arm.how}`);
  if (err) { say(`   *** THREW: ${err}`); RES.push({ arm: arm.tag.trim(), threw: err, pass: false }); say(''); continue; }
  say(`   px per cell read back            T=${T_A}: ${f(rA, 3)}      T=${T_B}: ${f(rB, 3)}`);
  say(`   pool areas at T=${T_A} (cells^2)      ${cA.map((v) => f(v, 3)).join(' · ')}`);
  say(`   pool areas at T=${T_B} (cells^2)      ${cB.map((v) => f(v, 3)).join(' · ')}`);
  const nSame = cA.length === cB.length && cA.length === TRUE_CELLS.length;
  let worst = 0, worstI = -1;
  if (nSame) for (let i = 0; i < cA.length; i++) {
    const rel = Math.abs(cA[i] - cB[i]) / Math.max(1e-12, cB[i]);
    if (rel > worst) { worst = rel; worstI = i; }
  }
  /* and the answer must be RIGHT, not merely consistent */
  let worstTruth = 0;
  if (nSame) for (let i = 0; i < cA.length; i++)
    for (const v of [cA[i], cB[i]])
      worstTruth = Math.max(worstTruth, Math.abs(v - TRUE_CELLS[i]) / TRUE_CELLS[i]);
  const invariant = nSame && worst <= TOL;
  const correct = nSame && worstTruth <= TOL;
  const pass = invariant && correct;
  say(`   pools found                      ${cA.length} at T=${T_A}, ${cB.length} at T=${T_B} `
    + `(truth ${TRUE_CELLS.length}) ${nSame ? 'OK' : '*** COUNT MISMATCH ***'}`);
  say(`   worst DISAGREEMENT across sizes  ${nSame ? f(worst * 100, 2) + '%' : 'n/a'}`
    + `${nSame && worstI >= 0 ? `  (pool ${worstI + 1}: ${f(cA[worstI], 3)} vs ${f(cB[worstI], 3)} cells^2)` : ''}`);
  say(`   worst error vs GROUND TRUTH      ${nSame ? f(worstTruth * 100, 2) + '%' : 'n/a'}`);
  say(`   -> ${pass ? 'PASS — scale-invariant AND correct.'
                    : `*** FAIL *** ${!invariant ? 'the answer CHANGES with the tile size' : ''}`
                      + `${!correct ? (invariant ? '' : ' and ') + 'the answer is WRONG' : ''}`
                      + ` — a ${f(T_B / T_A, 4)}x ruler error becomes a ${f((T_B / T_A) ** 2, 3)}x area error.`}`);
  say('');
  RES.push({ arm: arm.tag.trim(), how: arm.how.trim(), rulerA: rA, rulerB: rB,
             cellsA: cA, cellsB: cB, worstDisagreement: worst, worstVsTruth: worstTruth,
             invariant, correct, pass, mustFail: !!arm.mustFail });
}

const asFound = RES.find((r) => r.arm === 'AS-FOUND');
const tree = RES.find((r) => r.arm === 'TREE');
const derived = RES.find((r) => r.arm === 'DERIVED');

say('VERDICT');
say('='.repeat(112));
say(`  the must-fail arm (AS-FOUND) ${asFound.pass ? '*** PASSED — THIS IS NOT A CONTROL. It cannot see the defect. ***'
                                                   : 'FAILED, as it must. The control can see the defect.'}`);
say(`  the TREE arm                 ${tree.pass ? 'PASSED — the tree\'s ruler of record is scale-invariant.'
                                                : 'FAILED — the tree\'s ruler of record is NOT scale-invariant.'}`);
say(`  the DERIVED arm              ${derived.pass ? 'PASSED — ruler.mjs\'s derivation is scale-invariant.'
                                                   : 'FAILED — the derivation is broken.'}`);
say('');
const CONTROL_VALID = !asFound.pass;
const SWEEP_OK = CONTROL_VALID && tree.pass && derived.pass;
say(`  CONTROL VALID   ${CONTROL_VALID ? 'YES' : 'NO — REPORT THE ROUND AS HAVING NO CONTROL'}`);
say(`  TREE STATE      ${SWEPT ? 'SWEPT' : 'UN-SWEPT'}`);
say(`  SWEEP VERIFIED  ${SWEEP_OK ? 'YES' : 'NO'}${SWEPT ? '' : '   (expected on the un-swept tree — this is the pre-sweep FAIL)'}`);
say('');

const OUT = { date: new Date().toISOString().slice(0, 10), swept: SWEPT,
              statistic: 'pool area in cells^2 (output/recess/reftarget.mjs:44)',
              tileSizes: [T_A, T_B], factor: T_B / T_A, tolerance: TOL,
              groundTruthCells: TRUE_CELLS, arms: RES,
              controlValid: CONTROL_VALID, sweepVerified: SWEEP_OK };

if (!process.argv.includes('--stdout')) {
  const stamp = SWEPT ? 'AFTER' : 'BEFORE';
  writeFileSync(join(HERE, `CONTROL-${stamp}.txt`), L.join('\n') + '\n');
  writeFileSync(join(HERE, `CONTROL-${stamp}.json`), JSON.stringify(OUT, null, 1));
  console.log(`wrote output/ruler/CONTROL-${stamp}.txt · CONTROL-${stamp}.json`);
}
process.exitCode = 0;    /* a FAIL here is DATA, not a crash — both runs are kept */
