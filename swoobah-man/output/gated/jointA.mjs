/* jointA.mjs — B3, ROUTE A: THE RECESS_M SOLVE RE-RUN AGAINST THE GATED FACE.
 *
 * output/joint/routeA2.mjs with TWO changes and nothing else, both forced by
 * the round and both stated:
 *   K      0.458 -> 0.367   (Tim's eye verdict; the anchor stays on the record)
 *   faceOf gains THE GATE   (the whole point of the round)
 * Every other line — the field, bandHalf, the arms, the targets, the roots, the
 * anisotropy arm, the device-visible-rows arm — is that file's, imported or
 * reproduced with its line cited. output/joint is not this round's to write, so
 * this is a sibling rather than an edit; field.mjs is IMPORTED, not copied.
 *
 * ── THE GATE, IN BOARD SPACE, OFF THE SAME FIELD THE SHADER READS ───────────
 * js/game.js:4219
 *     FC_gate[px] = 1 - smooth01((ck - FACE_CK0) / (FACE_CK1 - FACE_CK0));
 * with ck = 1 - smooth01((th - CRACK_T0) / (CRACK_T1 - CRACK_T0)) taken AT THE
 * CROSSING (js/game.js:4118 + :4215). `th` is field.mjs's own array, so this is
 * the same quantity and not a second definition of it; the constants are read
 * out of js/game.js by glib.sourceConsts() rather than written down here, so
 * this file cannot solve against a gate the build does not have.
 *
 * AND IT SCALES THE HEIGHT, NOT THE MEMBERSHIP, exactly as the shader does:
 * routeA2's test `qd <= scale * K * 2 * b` gains a `* g` on the right, where g
 * is the gate at the crossing sample. A gate of 0 gives a face of height 0 and
 * therefore no face, which is what a full channel gets.
 *
 *   node output/gated/jointA.mjs
 */
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { edt } from '../tilemock2/metric.mjs';
import { recessField, lavaMask, smooth01, C } from '../joint/field.mjs';
import { sourceConsts, HERE, ROOT } from './glib.mjs';

const SRC = sourceConsts();
const K = SRC.FACE_K;
const ANISO = 0.840;                        // routeA2.mjs:40, DROPMOCK.txt:47 (54.2 / 64.5)
const T_POOL = 0.1875, T_WARM = 0.2200;     // PREREG output/gated/PREREG.txt B3

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

const F0 = recessField();
const W = F0.w, H = F0.h, PAD = F0.pad, P = F0.P, N = W * H;
const inBoard = new Uint8Array(N);
for (let y = PAD; y < H - PAD; y++) for (let x = PAD; x < W - PAD; x++) inBoard[y * W + x] = 1;
let BOARDPX = 0; for (let i = 0; i < N; i++) BOARDPX += inBoard[i];

/* the gate at every sample — a pure function of `th` and the two constants */
const GATE = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const ck = 1 - smooth01((F0.th[i] - SRC.CRACK_T0) / (SRC.CRACK_T1 - SRC.CRACK_T0));
  GATE[i] = 1 - smooth01((ck - SRC.FACE_CK0) / (SRC.FACE_CK1 - SRC.FACE_CK0));
}

/* which rows the device frame shows — routeA2.mjs:53-67, read not assumed */
let VIS = null;
const rbj = join(ROOT, 'output', 'joint', 'ROUTEB2.json');
if (existsSync(rbj)) { const j = JSON.parse(readFileSync(rbj, 'utf8')); if (j.proj) VIS = { r0: j.proj.visRow0, r1: j.proj.visRow1 }; }
const inVis = new Uint8Array(N);
let VISPX = 0;
if (VIS) for (let y = PAD; y < H - PAD; y++) {
  const r = Math.floor((y - PAD) / P);
  if (r < VIS.r0 || r > VIS.r1) continue;
  for (let x = PAD; x < W - PAD; x++) { inVis[y * W + x] = 1; VISPX++; }
}

/* routeA2.mjs:72-97, verbatim */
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

/** routeA2.mjs:100-115 plus THE GATE. `gated=false` is the ungated control —
 *  the same arm sweep.mjs serves in the browser, so the two spaces can be asked
 *  the same question. */
function faceOf(lava, hb, scale, gated) {
  const F = new Uint8Array(N);
  let edgeN = 0, edgeOn = 0;
  for (let x = 0; x < W; x++) {
    let lastStone = -1;
    for (let y = 0; y < H; y++) {
      const i = y * W + x;
      if (!lava[i]) { lastStone = y; continue; }
      if (lastStone < 0) continue;
      const qd = y - lastStone;
      const b = hb[lastStone * W + x];
      if (!(b > 0)) continue;
      /* the crossing sample is the FIRST lava row below the stone run, which is
       * where the shader freezes both the band width and the gate */
      const g = gated ? GATE[(lastStone + 1) * W + x] : 1;
      if (qd === 1 && inBoard[i]) { edgeN++; if (g > 0) edgeOn++; }
      if (qd <= scale * K * 2 * b * g) F[i] = 1;
    }
  }
  return { F, edgeN, edgeOn };
}

say('B3 ROUTE A — BOARD SPACE, THE GATED FACE. output/joint/routeA2.mjs with K and the gate moved.');
say('='.repeat(116));
say(`raster ${W}x${H} · pad ${PAD} · P ${P} · board region ${BOARDPX} samples`);
say(`K = ${K} (eye verdict; the measured anchor was ${SRC.FACE_K_ANCH})   gate = [${SRC.FACE_CK0}, ${SRC.FACE_CK1}]  — all four read out of js/game.js`);
say(`targets: dots OUT ${T_POOL} · dots IN ${T_WARM}`);
if (VIS) say(`device-visible rows ${VIS.r0}..${VIS.r1} = ${VISPX} samples (${f(100 * VISPX / BOARDPX, 1)}% of the board region)`);
say('');

const SHIP = lavaMask(F0, SRC.RECESS_M, false);
const SHIPHB = bandHalf(SHIP.mask);
const FFIXG = faceOf(SHIP.mask, SHIPHB, 1, true);
const FFIXU = faceOf(SHIP.mask, SHIPHB, 1, false);
const FFIX = FFIXG.F;
{
  let ng = 0, nu = 0;
  for (let i = 0; i < N; i++) { if (inBoard[i]) { if (FFIXG.F[i]) ng++; if (FFIXU.F[i]) nu++; } }
  say('THE FACE ON THE SHIPPED BOARD, THIS INSTRUMENT — gated against ungated, the round\'s whole variable:');
  say(`  ungated  |F| = ${nu} samples = ${f(100 * nu / BOARDPX, 2)}% of the board, ${f(100 * nu / SHIP.n, 1)}% of the lava area`);
  say(`  GATED    |F| = ${ng} samples = ${f(100 * ng / BOARDPX, 2)}% of the board, ${f(100 * ng / SHIP.n, 1)}% of the lava area`);
  say(`  the gate keeps ${f(100 * ng / nu, 1)}% of the face, on ${FFIXG.edgeOn} of ${FFIXG.edgeN} camera-facing crossings (${f(100 * FFIXG.edgeOn / FFIXG.edgeN, 1)}%)`);
  say('');
}

/* THE RANGE IS WIDER THAN routeA2's 0.300..0.500 AND THAT IS A FINDING, NOT A
 * CONVENIENCE. The gated face is a QUARTER of the ungated one, so it eats a
 * quarter as much lava, so V(m) sits HIGHER at every m and both roots move UP.
 * Run over routeA2's own range the dots-out root is simply not bracketed —
 * `n/a`, which is indistinguishable from a broken instrument. It is carried to
 * 0.600 so the number exists and can be judged, and the judgement is in the
 * report: js/game.js:2682 says RECESS_M "must be < 0.5", so a root above 0.5 is
 * OUT OF THE CONSTANT'S OWN RANGE and is reported as such rather than rounded
 * into it. */
const MS = [];
for (let m = 0.300; m <= 0.6001; m += 0.010) MS.push(Math.round(m * 1000) / 1000);
const rows = [];
say('  m       |L(m)|    |F_fix|  |L∩F_fix|   V_fix      |F_c|   |L∩F_c|   V_coup    V_coup_aniso   lava');
for (const m of MS) {
  const LM = lavaMask(F0, m, false);
  const hb = bandHalf(LM.mask);
  const Fc = faceOf(LM.mask, hb, 1, true).F;
  const Fa = faceOf(LM.mask, hb, ANISO, true).F;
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
    lava: nL / BOARDPX, Vvis: VISPX ? (nLv - nLFcv) / VISPX : NaN };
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
  say(`  ${lab.padEnd(40)}  vs dots-OUT ${T_POOL}: m* = ${f(out[k].pool)}   vs dots-IN ${T_WARM}: m* = ${f(out[k].warm)}`);
}
say(`  face OFF, for scale                       lava(m) = ${T_POOL} at m = ${f(interp('lava', T_POOL))}`);
say('');
say('ROUTE A\'s ANSWER (the F-recomputed arm, as in output/joint/VERDICT.txt §3):');
say(`  dots IN  ${T_WARM}  ->  m*_A = ${f(out.Vcoup.warm)}`);
say(`  dots OUT ${T_POOL}  ->  m*_A = ${f(out.Vcoup.pool)}`);
writeFileSync(join(HERE, 'JOINTA.json'), JSON.stringify({ K, gate: [SRC.FACE_CK0, SRC.FACE_CK1], ANISO, T_POOL, T_WARM, BOARDPX, VIS, VISPX, rows, roots: out,
  faceShipped: { gated: FFIXG.edgeOn, edges: FFIXG.edgeN } }, null, 1));
writeFileSync(join(HERE, 'JOINTA.txt'), L.join('\n') + '\n');
say('');
say('wrote JOINTA.json / JOINTA.txt');
