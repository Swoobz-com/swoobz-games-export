/* XL BOARD — STEP 4: the MUST-PASS control.
 *
 * _qa-xl-fit.mjs says the plate and mapspec-xl.json disagree. That sentence has
 * two readings and only one of them is about the art:
 *   (a) the plate paints a different maze, or
 *   (b) my fit/classifier/sampler is broken and would fail on anything.
 * Reading (b) is not idle — the first version of that script really did have a
 * dead sampler.
 *
 * So run the identical pipeline against board-blueprint-XL.png, which IS
 * mapspec rendered flat, by construction. If the method scores the blueprint
 * near 100% and the plate near 73%, the difference is in the picture and not
 * in the ruler. If it cannot even score the blueprint, nothing measured so far
 * means anything.
 */
import { loadRaw, px, canvas, homography, applyH, COLS, ROWS, cellAt } from './_xl-lib.mjs';

const OUT = 'output/boardxl/';
const bp = loadRaw('blueprint');
const W = bp.w, H = bp.h;

const HOT_R = 120, HOT_RB = 55;                 // the same rule, unchanged
const isHot = (p) => p[0] >= HOT_R && p[0] - p[2] >= HOT_RB;
const isBoard = (p) => isHot(p) || p[0] + p[1] + p[2] > 150;   // lava or the lit floor

const DISC = [[0, 0]];
for (let a = 0; a < 16; a++) {
  const th = (a / 16) * 2 * Math.PI;
  for (const rr of [0.15, 0.30]) DISC.push([Math.cos(th) * rr, Math.sin(th) * rr]);
}

/* Board extent by majority, so the two tunnel spurs — 1 row of 19 — cannot
 * drag the left and right edges out to the image border. */
const rowFrac = (y) => { let n = 0; for (let x = 0; x < W; x++) if (isBoard(px(bp, x, y))) n++; return n / W; };
const colFrac = (x) => { let n = 0; for (let y = 0; y < H; y++) if (isBoard(px(bp, x, y))) n++; return n / H; };
let y0 = 0; while (y0 < H && rowFrac(y0) < 0.5) y0++;
let y1 = H - 1; while (y1 > 0 && rowFrac(y1) < 0.5) y1--;
let x0 = 0; while (x0 < W && colFrac(x0) < 0.5) x0++;
let x1 = W - 1; while (x1 > 0 && colFrac(x1) < 0.5) x1--;
console.log(`\n  blueprint ${W}x${H}, board extent x ${x0}..${x1}  y ${y0}..${y1}` +
  `  →  ${((x1 - x0 + 1) / COLS).toFixed(2)} px/col, ${((y1 - y0 + 1) / ROWS).toFixed(2)} px/row`);

const isGhost = (c, r) => c >= 13 && c <= 15 && r >= 8 && r <= 9;

function sample(k) {
  const Hm = homography([[0, 0], [COLS, 0], [COLS, ROWS], [0, ROWS]], [k.tl, k.tr, k.br, k.bl]);
  const cls = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    let hot = 0;
    for (const [dx, dy] of DISC) {
      const [X, Y] = applyH(Hm, c + 0.5 + dx, r + 0.5 + dy);
      if (X >= 0 && Y >= 0 && X < W && Y < H && isHot(px(bp, X, Y))) hot++;
    }
    cls[r * COLS + c] = hot * 2 > DISC.length ? 0 : 1;
  }
  return { cls, Hm };
}

function score(k, remap) {
  const s = sample(k);
  let ok = 0, n = 0;
  const rec = { 0: [0, 0], 1: [0, 0] };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (isGhost(c, r)) continue;
    const want = remap ? remap(c, r) : cellAt(c, r);
    n++; rec[want][1]++;
    if (s.cls[r * COLS + c] === want) { ok++; rec[want][0]++; }
  }
  return { rate: ok / n, ok, n, rec, s };
}

let best = { tl: [x0, y0], tr: [x1 + 1, y0], br: [x1 + 1, y1 + 1], bl: [x0, y1 + 1] };
let bestR = score(best).rate;
console.log(`  extent corners → ${(100 * bestR).toFixed(2)}%`);
for (const step of [40, 24, 14, 8, 5, 3, 2, 1]) {
  let improved = true, guard = 0;
  while (improved && guard++ < 40) {
    improved = false;
    for (const key of ['tl', 'tr', 'br', 'bl']) for (const axis of [0, 1]) for (const sgn of [1, -1]) {
      const cand = { tl: best.tl.slice(), tr: best.tr.slice(), br: best.br.slice(), bl: best.bl.slice() };
      cand[key][axis] += sgn * step;
      const r = score(cand).rate;
      if (r > bestR + 1e-9) { best = cand; bestR = r; improved = true; }
    }
  }
}
const fin = score(best);
const pc = (a) => (a[1] ? (100 * a[0] / a[1]).toFixed(1) + '%' : 'n/a');
console.log('\n══════════════════════════════════════════════════════════════════════');
console.log('  MUST-PASS CONTROL — the SAME method on the blueprint mapspec was drawn from');
console.log(`    agreement ${(100 * fin.rate).toFixed(2)}%   (${fin.ok}/${fin.n})` +
  `   lava recall ${pc(fin.rec[0])}   walkway recall ${pc(fin.rec[1])}`);
const c1 = score(best, (c, r) => cellAt((c + 1) % COLS, r));
const c2 = score(best, (c, r) => cellAt(c, ROWS - 1 - r));
console.log(`    shifted one right ${(100 * c1.rate).toFixed(2)}%      flipped top-to-bottom ${(100 * c2.rate).toFixed(2)}%`);
console.log(`\n  ${fin.rate >= 0.98 ? 'PASS' : 'FAIL'} — the method resolves this grid to ${(100 * fin.rate).toFixed(2)}%` +
  ` and separates it from a wrong grid by ${(100 * (fin.rate - Math.max(c1.rate, c2.rate))).toFixed(1)} points.\n`);

// visual
{
  const cv = canvas(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = px(bp, x, y); cv.set(x, y, p[0], p[1], p[2], 255);
  }
  const P = (u, v) => applyH(fin.s.Hm, u, v);
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c < COLS; c++) {
    const a = P(c, r), b = P(c + 1, r); cv.line(a[0], a[1], b[0], b[1], 60, 255, 255, 190, 1);
  }
  for (let c = 0; c <= COLS; c++) for (let r = 0; r < ROWS; r++) {
    const a = P(c, r), b = P(c, r + 1); cv.line(a[0], a[1], b[0], b[1], 60, 255, 255, 190, 1);
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (isGhost(c, r)) continue;
    const want = cellAt(c, r), got = fin.s.cls[r * COLS + c];
    const p = P(c + 0.5, r + 0.5);
    cv.disc(p[0], p[1], 7, want === got ? 40 : 255, want === got ? 220 : 40, 60);
    if (want === 0) cv.disc(p[0], p[1], 3, 255, 255, 255);
  }
  cv.save(OUT + 'DIAG-poscontrol-blueprint.png');
  console.log(`  wrote ${OUT}DIAG-poscontrol-blueprint.png\n`);
}
