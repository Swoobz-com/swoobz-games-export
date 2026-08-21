/* routeA.mjs — ROUTE A, BOARD SPACE. PREREG B1's first route.
 *
 * output/recess/inset.mjs's own path (PREREG F5): the LAYOUT out of js/maze.js,
 * SS = 16 samples per cell, the exact Felzenszwalb-Huttenlocher EDT out of
 * output/tilemock2/metric.mjs, and OUTSIDE THE BOARD COUNTS AS OPEN so the
 * outer ring stays a stone frame. No browser, no renderer, no device raster —
 * that independence is the whole point of B1.
 *
 * ── THE FACE, PROJECTED BACK INTO BOARD SPACE ──────────────────────────────
 * The face is the stone silhouette translated DOWN the screen by the wall's
 * height and intersected with lava (DROPMOCK's own definition, mocklib.mjs:186).
 * "Down the screen" is increasing ROW: the projection has no yaw, so a row's
 * screen order is its board order.
 *
 * THE ANISOTROPY CANCELS FOR A HORIZONTAL BAND, AND ONLY FOR ONE. In device
 * space H_dev = K * 2 * hb_dev with hb_dev an ISOTROPIC disc radius in device
 * px, and the test is a VERTICAL extent q_dev <= H_dev. For a horizontal
 * causeway the band's width is measured vertically too, so both sides carry the
 * same rowH_dev and it cancels exactly:  q_rows <= K * 2 * hb_rows.
 * For a NORTH-SOUTH band the half-width is horizontal, so the correct test
 * carries a factor cellW_dev / rowH_dev ~ 0.84 at mid depth. This file runs the
 * isotropic board-space rule as the primary and prints the 0.84-scaled arm as
 * a sensitivity, because picking one silently would be the same class of defect
 * as DROPMOCK.txt:185's lipComp/lipW trap.
 *
 * ── WHICH QUANTITY THIS ROUTE CAN AND CANNOT MEASURE ───────────────────────
 * Board space has no pixels, so it has no crust islands, no edge darkening and
 * no ember dots. It can produce a POOL-EQUIVALENT geometric area fraction and
 * nothing else. The reference's matching quantity is therefore its POOL
 * fraction (18.75%), not its WARM fraction (21.99% = the published 22.0%); the
 * difference between the two, 3.24 points, IS the reference's own dot lattice.
 * Both targets are solved and both are printed. See SOLVE.txt B3.
 *
 *   node routeA.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { edt } from '../tilemock2/metric.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const K = 0.458;
const SS = 16;
const ANISO = 0.840;             // cellW_dev / rowH_dev at the mock's own depth (DROPMOCK.txt:47: 54.2 / 64.5)

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

/* ── THE LAYOUT — inset.mjs:20-27 verbatim in form ──────────────────────────*/
const src = readFileSync(join(ROOT, 'js', 'maze.js'), 'utf8');
const mm = src.match(/var LAYOUT = \[([\s\S]*?)\n  \];/);
const LAYOUT = mm[1].split('\n').map((l) => { const q = l.match(/'([^']*)'/); return q ? q[1] : null; }).filter((s) => s !== null);
const COLS = LAYOUT[0].length, ROWS = LAYOUT.length;
const blocked = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAYOUT[r][c] === '#';

const W = COLS * SS, H = ROWS * SS, N = W * H;
const open = new Uint8Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) open[y * W + x] = blocked((x / SS) | 0, (y / SS) | 0) ? 0 : 1;
const dPx = edt(open, W, H);
const D = new Float64Array(N);
for (let i = 0; i < N; i++) D[i] = dPx[i] / SS;              // in CELLS

/* ── B2, ROUTE A: does this instrument reproduce the record? ───────────────*/
const fracAt = (m) => { let n = 0; for (let i = 0; i < N; i++) if (D[i] >= m) n++; return n / N; };
say('ROUTE A — BOARD SPACE. inset.mjs\'s path: LAYOUT, SS = 16, exact FH EDT, outside = open.');
say('='.repeat(96));
say(`LAYOUT ${COLS}x${ROWS} = ${COLS * ROWS} cells · SS ${SS} · raster ${W}x${H} = ${N} samples · K = ${K} (LOCKED)`);
say('');
say('B2 — THE INSTRUMENT ON THE SHIPPED BOARD, against the published true-EDT column');
say('  m        this file    js/game.js:2658-2661 / output/recess/inset.mjs');
for (const [m, rec] of [[0.300, '39.74%'], [0.400, '31.41%'], [0.469, '27.41%']])
  say(`  ${f(m, 3)}    ${f(100 * fracAt(m), 2).padStart(6)}%       ${rec}`);
say('');

/* ── the band half-width, board space, written here rather than imported ────
 * crackdet.bandCoord is calibrated in PIXELS (its RIDGE_MIN_PX floor) and this
 * raster is 16 samples per cell, not 50. Same construction, own constants:
 * dLava = distance from a stone sample to the nearest lava sample; the RIDGE is
 * a local maximum of dLava inside stone; hb is the ridge's own dLava propagated
 * back over the band. */
function bandHalf(lava) {
  const notL = new Uint8Array(N);
  for (let i = 0; i < N; i++) notL[i] = lava[i] ? 0 : 1;
  const dLava = edt(lava, W, H);                 // distance to the nearest LAVA sample
  const hb = new Float32Array(N).fill(-1);
  const q = new Int32Array(N);
  let qh = 0, qt = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (lava[i] || dLava[i] < 1) continue;
    const d = dLava[i];
    let mx = true;
    for (let dy = -1; dy <= 1 && mx; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (dLava[(y + dy) * W + x + dx] > d) { mx = false; break; }
    }
    if (mx) { hb[i] = d; q[qt++] = i; }
  }
  while (qh < qt) {
    const p = q[qh++], x = p % W, y = (p / W) | 0;
    const push = (nb) => { if (nb >= 0 && nb < N && notL[nb] && hb[nb] < 0) { hb[nb] = hb[p]; q[qt++] = nb; } };
    if (x > 0) push(p - 1);
    if (x < W - 1) push(p + 1);
    if (y > 0) push(p - W);
    if (y < H - 1) push(p + W);
  }
  return hb;                                     // in SAMPLES
}

/** the face mask: for every lava sample, q = samples UP to the nearest stone;
 *  eaten iff q <= scale * K * 2 * hb(boundary). Same morphology as
 *  output/dropface/dropmock.mjs:167-178, in cells instead of device px. */
function faceOf(lava, hb, scale) {
  const F = new Uint8Array(N);
  const CAP = Math.ceil(4 * SS);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      const i = y * W + x;
      if (!lava[i]) continue;
      let qd = 0;
      for (let t = 1; t <= CAP; t++) { if (y - t < 0) break; if (!lava[(y - t) * W + x]) { qd = t; break; } }
      if (!qd) continue;
      const b = hb[(y - qd) * W + x];
      if (!(b > 0)) continue;
      if (qd <= scale * K * 2 * b) F[i] = 1;
    }
  }
  return F;
}

const rows = [];
const MS = [0.280, 0.320, 0.360, 0.400, 0.440, 0.469, 0.500, 0.540, 0.580];
say('THE SWEEP — |L(m)|, |F|, |L∩F| and V(m), all as fractions of the board raster');
say('  m        |L(m)|      |F|      |L∩F|     V(m)        V_aniso(x0.84)   lava frac');
for (const m of MS) {
  const lava = new Uint8Array(N);
  let nL = 0;
  for (let i = 0; i < N; i++) if (D[i] >= m) { lava[i] = 1; nL++; }
  const hb = bandHalf(lava);
  const F = faceOf(lava, hb, 1);
  const Fa = faceOf(lava, hb, ANISO);
  let nF = 0, nLF = 0, nFa = 0, nLFa = 0;
  for (let i = 0; i < N; i++) { if (F[i]) { nF++; if (lava[i]) nLF++; } if (Fa[i]) { nFa++; if (lava[i]) nLFa++; } }
  const V = (nL - nLF) / N, Va = (nL - nLFa) / N;
  rows.push({ m, N, L: nL, F: nF, LF: nLF, V, Fa: nFa, LFa: nLFa, Va, lava: nL / N });
  say(`  ${f(m, 3)}   ${String(nL).padStart(8)}  ${String(nF).padStart(7)}  ${String(nLF).padStart(8)}   ${f(V, 5)}      ${f(Va, 5)}        ${f(nL / N, 5)}`);
}

const interp = (key, target) => {
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    if ((a[key] - target) * (b[key] - target) <= 0)
      return a.m + (b.m - a.m) * (a[key] - target) / (a[key] - b[key]);
  }
  return NaN;
};
const T_POOL = 0.1875, T_WARM = 0.2199;
say('');
say('THE ROOTS — linear interpolation between the bracketing rows');
say(`  V(m*) = ${T_POOL}  (the reference's POOL fraction — board space has no dots)   m* = ${f(interp('V', T_POOL), 4)}   aniso arm ${f(interp('Va', T_POOL), 4)}`);
say(`  V(m*) = ${T_WARM}  (the reference's WARM fraction, the published 22.0%)        m* = ${f(interp('V', T_WARM), 4)}   aniso arm ${f(interp('Va', T_WARM), 4)}`);
say(`  face OFF, for scale: lava(m) = ${T_POOL} at m = ${f(interp('lava', T_POOL), 4)} · = ${T_WARM} at m = ${f(interp('lava', T_WARM), 4)}`);

writeFileSync(join(HERE, 'ROUTEA.json'), JSON.stringify({ K, SS, COLS, ROWS, ANISO, T_POOL, T_WARM, rows,
  root_pool: interp('V', T_POOL), root_pool_aniso: interp('Va', T_POOL),
  root_warm: interp('V', T_WARM), root_warm_aniso: interp('Va', T_WARM) }, null, 1));
writeFileSync(join(HERE, 'ROUTEA.txt'), L.join('\n') + '\n');
say('');
say('wrote ROUTEA.json / ROUTEA.txt');
