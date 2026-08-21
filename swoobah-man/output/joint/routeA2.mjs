/* routeA2.mjs — ROUTE A, BOARD SPACE, ON THE FIELD THE RENDERER ACTUALLY HAS.
 *
 * Same space and same independence as routeA.mjs (no browser, no device raster,
 * no shared rasteriser with route B) but the field comes from field.mjs — the
 * line-for-line port of js/game.js's recessField, proved exact against the live
 * V.RECESS.lava() at eight points by portcheck.mjs. routeA.mjs is kept as the
 * PREREG-literal arm and its number is reported beside this one; the difference
 * between the two IS the domain warp plus the channel pass, and it is 5.8
 * points of board area at the shipped inset.
 *
 * WHAT IS MEASURED
 *   L(m)  the shipping geometry's lava mask over the board region, at inset m.
 *         GEOMETRIC — board space has no crust islands and no ember dots, so
 *         the matching reference quantity is its POOL fraction 18.75%, not its
 *         WARM fraction 21.99% (= the published 22.0%). The 3.24-point
 *         difference between those two IS the reference's own dot lattice.
 *   F     the face footprint: for every lava sample, q = samples UP to the
 *         nearest stone, eaten iff q <= K * 2 * hb at the boundary sample
 *         above it. DROPMOCK's morphology (dropmock.mjs:167-178), in cells.
 *   V(m)  |L(m) \ F| / |board region|
 *
 * TWO ARMS ON F FOR THE SAME REASON routeB.mjs HAS TWO: PREREG calls F "fixed
 * in area" and "not a function of m", but the band widths that set the wall's
 * height ARE a function of m. F_fix freezes them on the shipped board; F_coup
 * recomputes them. Both printed.
 *
 * AND TWO ARMS ON THE POPULATION: the whole board, and the 37 of 50 rows the
 * device frame actually shows at CAM_Z 1.62 (ROUTEB2.json's own read-back).
 * Route A weighting rows the player cannot see is a candidate cause of any
 * B1 disagreement and should be a number rather than a suspicion.
 */
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { edt } from '../tilemock2/metric.mjs';
import { recessField, lavaMask, C } from './field.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const K = 0.458;
const ANISO = 0.840;                        // cellW_dev / rowH_dev, DROPMOCK.txt:47 (54.2 / 64.5)
const T_POOL = 0.1875, T_WARM = 0.2199;

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

const F0 = recessField();
const W = F0.w, H = F0.h, PAD = F0.pad, P = F0.P, N = W * H;
const inBoard = new Uint8Array(N);
for (let y = PAD; y < H - PAD; y++) for (let x = PAD; x < W - PAD; x++) inBoard[y * W + x] = 1;
let BOARDPX = 0; for (let i = 0; i < N; i++) BOARDPX += inBoard[i];

/* which rows the device frame shows — read from ROUTEB2.json, not assumed */
let VIS = null;
if (existsSync(join(HERE, 'ROUTEB2.json'))) {
  const j = JSON.parse(readFileSync(join(HERE, 'ROUTEB2.json'), 'utf8'));
  if (j.proj) VIS = { r0: j.proj.visRow0, r1: j.proj.visRow1 };
}
const inVis = new Uint8Array(N);
let VISPX = 0;
if (VIS) {
  for (let y = PAD; y < H - PAD; y++) {
    const r = Math.floor((y - PAD) / P);
    if (r < VIS.r0 || r > VIS.r1) continue;
    for (let x = PAD; x < W - PAD; x++) { inVis[y * W + x] = 1; VISPX++; }
  }
}

/** band half-width, in SAMPLES: the medial-axis distance-to-lava of the stone,
 *  propagated over the band. Same construction as crackdet.bandCoord, own
 *  constants because that file's ridge floor is calibrated in device px. */
function bandHalf(lava) {
  const dLava = edt(lava, W, H);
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
    const push = (nb) => { if (nb >= 0 && nb < N && !lava[nb] && hb[nb] < 0) { hb[nb] = hb[p]; q[qt++] = nb; } };
    if (x > 0) push(p - 1);
    if (x < W - 1) push(p + 1);
    if (y > 0) push(p - W);
    if (y < H - 1) push(p + W);
  }
  return hb;
}

/** the face mask — ONE downward pass per column, so q is O(1) per sample */
function faceOf(lava, hb, scale) {
  const F = new Uint8Array(N);
  for (let x = 0; x < W; x++) {
    let lastStone = -1;
    for (let y = 0; y < H; y++) {
      const i = y * W + x;
      if (!lava[i]) { lastStone = y; continue; }
      if (lastStone < 0) continue;
      const qd = y - lastStone;
      const b = hb[lastStone * W + x];
      if (!(b > 0)) continue;
      if (qd <= scale * K * 2 * b) F[i] = 1;
    }
  }
  return F;
}

say('ROUTE A (A2) — BOARD SPACE, on js/game.js\'s OWN field (field.mjs, proved exact by portcheck.mjs).');
say('='.repeat(112));
say(`raster ${W}x${H} = ${N} samples · pad ${PAD} · P ${P} · board region ${BOARDPX} samples · K = ${K} (LOCKED)`);
say(`targets: POOL ${T_POOL} (the reference's pool fraction — board space has no dots) · WARM ${T_WARM} (the published 22.0%)`);
if (VIS) say(`device-visible rows ${VIS.r0}..${VIS.r1} = ${VISPX} samples (${f(100 * VISPX / BOARDPX, 1)}% of the board region)`);
say('');

/* THE FROZEN FACE, built once on the shipped board */
const SHIP = lavaMask(F0, C.RECESS_M, false);
const SHIPHB = bandHalf(SHIP.mask);
const FFIX = faceOf(SHIP.mask, SHIPHB, 1);
{
  let n = 0; for (let i = 0; i < N; i++) if (FFIX[i] && inBoard[i]) n++;
  say(`B2 — the shipped board through this instrument: lava ${f(100 * SHIP.frac, 4)}%  (HANDOFF.md:902 records 24.38%; the page returned 24.3778%)`);
  say(`     |F_fix| = ${n} samples = ${f(100 * n / BOARDPX, 2)}% of the board, i.e. the face eats ${f(100 * n / SHIP.n, 1)}% of the shipped lava area`);
  say(`     DROPMOCK.txt:85 measured 38.0% in DEVICE space over its own ROI.`);
  say('');
}

const MS = [];
for (let m = 0.300; m <= 0.5001; m += 0.010) MS.push(Math.round(m * 1000) / 1000);
const rows = [];
say('  m       |L(m)|    |F_fix|  |L∩F_fix|   V_fix      |F_c|   |L∩F_c|   V_coup    V_coup_aniso   lava');
for (const m of MS) {
  const LM = lavaMask(F0, m, false);
  const hb = bandHalf(LM.mask);
  const Fc = faceOf(LM.mask, hb, 1);
  const Fa = faceOf(LM.mask, hb, ANISO);
  let nL = 0, nFf = 0, nLFf = 0, nFc = 0, nLFc = 0, nLFa = 0, nLv = 0, nLFcv = 0;
  for (let i = 0; i < N; i++) {
    if (!inBoard[i]) continue;
    if (LM.mask[i]) nL++;
    if (FFIX[i]) nFf++;
    if (LM.mask[i] && FFIX[i]) nLFf++;
    if (Fc[i]) nFc++;
    if (LM.mask[i] && Fc[i]) nLFc++;
    if (LM.mask[i] && Fa[i]) nLFa++;
    if (inVis[i]) { if (LM.mask[i]) nLv++; if (LM.mask[i] && Fc[i]) nLFcv++; }
  }
  const row = { m, L: nL, Ffix: nFf, LFfix: nLFf, Fc: nFc, LFc: nLFc, LFa: nLFa,
    Vfix: (nL - nLFf) / BOARDPX, Vcoup: (nL - nLFc) / BOARDPX, Vaniso: (nL - nLFa) / BOARDPX,
    lava: nL / BOARDPX, Vvis: VISPX ? (nLv - nLFcv) / VISPX : NaN, lavaVis: VISPX ? nLv / VISPX : NaN };
  rows.push(row);
  say(`  ${f(m, 3)}  ${String(nL).padStart(8)}  ${String(nFf).padStart(7)}  ${String(nLFf).padStart(9)}   ${f(row.Vfix, 5)}   ${String(nFc).padStart(7)}  ${String(nLFc).padStart(8)}   ${f(row.Vcoup, 5)}   ${f(row.Vaniso, 5)}        ${f(row.lava, 5)}`);
}

const interp = (key, target) => {
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    if ((a[key] - target) * (b[key] - target) <= 0)
      return a.m + (b.m - a.m) * (a[key] - target) / (a[key] - b[key]);
  }
  return NaN;
};
say('');
say('THE ROOTS');
const out = {};
for (const [k, lab] of [['Vfix', 'F frozen on the shipped board'], ['Vcoup', 'F recomputed at each m'],
                        ['Vaniso', 'F recomputed, x0.84 anisotropy arm'], ['Vvis', 'F recomputed, device-visible rows only']]) {
  out[k] = { pool: interp(k, T_POOL), warm: interp(k, T_WARM) };
  say(`  ${lab.padEnd(40)}  vs POOL ${T_POOL}: m* = ${f(out[k].pool, 4)}   vs WARM ${T_WARM}: m* = ${f(out[k].warm, 4)}`);
}
say(`  face OFF, for scale                       lava(m) = ${T_POOL} at m = ${f(interp('lava', T_POOL), 4)}`);

writeFileSync(join(HERE, 'ROUTEA2.json'), JSON.stringify({ K, ANISO, T_POOL, T_WARM, BOARDPX, VIS, VISPX, rows, roots: out }, null, 1));
writeFileSync(join(HERE, 'ROUTEA2.txt'), L.join('\n') + '\n');
say('');
say('wrote ROUTEA2.json / ROUTEA2.txt');
