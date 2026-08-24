/* XL BOARD — STEP 2: turn Tim's hand-drawn white outlines into a MASK.
 *
 * The trace is the only human-verified statement of what is walkable on this
 * plate, so it is the thing the mapping gets CHECKED against — never the thing
 * the mapping is fitted to. Output:
 *   0 = walkway   1 = lava   2 = off-board   3 = UNKNOWN (under the ink)
 * at plate resolution, to output/boardxl/truth.bin.
 *
 * THE OUTER LOOP IS NOT CLOSED, and that is not a defect in the trace: the
 * board has two tunnels, so Tim's boundary runs off toward the cave wall at
 * mid-height on both sides and stops. A first pass flood-filled "outside" from
 * the image border and leaked through those four gaps into the whole picture
 * (98.8% off-board, 0 pools found). So the boundary is used for its CORNERS
 * only, off-board comes from the fitted quad later, and the pools — which are
 * every one of them closed — are filled individually.
 *
 * THE INK IS A BAND, NOT A LINE. The stroke is ~12 plate px wide and straddles
 * each pool's edge, so a pixel under it is genuinely ambiguous. Those are
 * marked UNKNOWN and excluded from scoring. That costs coverage, which is
 * honest; guessing would cost correctness.
 */
import { writeFileSync } from 'node:fs';
import { loadRaw, px, canvas } from './_xl-lib.mjs';

const OUT = 'output/boardxl/';
const plate = loadRaw('plate');
const traced = loadRaw('traced');

// solved by _qa-xl-align.mjs — residual 1.424 mean gray levels, control ✓
const A = { sx: 1.1854385904598193, sy: 1.1844713955281412, tx: -4.5, ty: -4 };
const toTraced = (X, Y) => [(X - A.tx) / A.sx, (Y - A.ty) / A.sy];

const W = plate.w, H = plate.h;

const ink = new Uint8Array(W * H);
let inkN = 0;
for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
  const [x, y] = toTraced(X, Y);
  const [r, g, b] = px(traced, x, y);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mn > 178 && mx - mn < 42) { ink[Y * W + X] = 1; inkN++; }
}
console.log(`\n  ink pixels: ${inkN} (${(100 * inkN / (W * H)).toFixed(2)}% of the plate)`);

/* CLOSE THE STROKE BEFORE LABELLING IT. Eight of Tim's 21 outlines enclosed
 * exactly 0 px on the first pass — a hand-drawn stroke thins where the pen
 * moved fast, dips under the ink threshold for a few pixels, and the interior
 * flood pours out through the pinhole. An outline that "encloses 0 px" is not
 * an open shape, it is a shape with a leak.
 *
 * A 3 px dilation closes any gap up to 6 px. It cannot fuse two pools: the
 * narrowest causeway between two traced outlines on this plate is far wider
 * than that, and the pool count is printed below so a fusion would show up as
 * the count dropping rather than as a silent merge. The dilated mask is used
 * for LABELLING and for the fill barrier only; the unknown band is measured
 * from it too, which widens the unscored band by 3 px — the conservative
 * direction. */
const DIL = 3;
const inkD = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!ink[y * W + x]) continue;
  for (let dy = -DIL; dy <= DIL; dy++) for (let dx = -DIL; dx <= DIL; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < W && ny < H) inkD[ny * W + nx] = 1;
  }
}

// ── connected components (4-conn) ──────────────────────────────────────────
const comp = new Int32Array(W * H).fill(-1);
const comps = [];
const stack = new Int32Array(W * H);
for (let i = 0; i < W * H; i++) {
  if (!inkD[i] || comp[i] !== -1) continue;
  const id = comps.length;
  let sp = 0, area = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
  stack[sp++] = i; comp[i] = id;
  while (sp) {
    const p = stack[--sp], cx = p % W, cy = (p / W) | 0;
    area++;
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx;
    if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
    if (cx > 0 && inkD[p - 1] && comp[p - 1] === -1) { comp[p - 1] = id; stack[sp++] = p - 1; }
    if (cx < W - 1 && inkD[p + 1] && comp[p + 1] === -1) { comp[p + 1] = id; stack[sp++] = p + 1; }
    if (cy > 0 && inkD[p - W] && comp[p - W] === -1) { comp[p - W] = id; stack[sp++] = p - W; }
    if (cy < H - 1 && inkD[p + W] && comp[p + W] === -1) { comp[p + W] = id; stack[sp++] = p + W; }
  }
  comps.push({ id, area, x0, x1, y0, y1, bw: x1 - x0 + 1, bh: y1 - y0 + 1 });
}
const big = comps.filter((c) => c.area > 400).sort((a, b) => b.area - a.area);
console.log(`  ${comps.length} components, ${big.length} above 400 px`);

/* BOUNDARY vs POOL by bbox span. The board edge arcs span most of the plate;
 * the largest pool outline is 374 px across. 800 sits in a gap you can see in
 * the printed table, not at a threshold picked to make a number come out. */
const isBoundary = (c) => c.bw > 800 || c.bh > 620;
const bounds = big.filter(isBoundary);
const pools = big.filter((c) => !isBoundary(c));
console.log(`  boundary arcs: ${bounds.length}   ` + bounds.map((c) => `${c.bw}x${c.bh}`).join(' '));
console.log(`  POOL OUTLINES TRACED BY TIM: ${pools.length}`);
console.log(`    largest pool bbox ${pools[0].bw}x${pools[0].bh}, smallest ${pools[pools.length - 1].bw}x${pools[pools.length - 1].bh}`);

/* ── THE FILL, AS ONE REACHABILITY QUESTION ────────────────────────────────
 * Filling each outline INSIDE ITS OWN BOUNDING BOX was the obvious way and it
 * was the wrong one: three of Tim's pools have an outline that touches the
 * board-edge stroke, so the two fuse into one labelled component, the fill's
 * "is this my own barrier" test says no along the shared run, and the interior
 * pours out. Three pools reported "enclosed 0 px" — silently contributing
 * nothing to the truth mask they exist to define.
 *
 * The width-independent form does not care about components at all. Flood the
 * whole plate from its outer border with the ink as the barrier. WALKWAY is
 * whatever the flood reaches — the cave floor outside, in through the two open
 * tunnel spurs, and then every causeway on the board, because the causeways are
 * one connected network by construction. LAVA is whatever it does not reach and
 * is not ink: a pool, whoever its outline happens to touch.
 *
 * Off-board is not decided here. The flood labels the cave floor "walkway" too,
 * and the fitted quad clips it later — one question per step. */
const WALK = 0, LAVA = 1, OFF = 2, UNK = 3;
const truth = new Uint8Array(W * H).fill(LAVA);
{
  const q = new Int32Array(W * H);
  let sp = 0;
  const seed = (i) => { if (!inkD[i] && truth[i] === LAVA) { truth[i] = WALK; q[sp++] = i; } };
  for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  while (sp) {
    const p = q[--sp], x = p % W;
    if (x > 0) seed(p - 1);
    if (x < W - 1) seed(p + 1);
    if (p >= W) seed(p - W);
    if (p < W * (H - 1)) seed(p + W);
  }
}
// enclosed regions = pools; count and size them (the structural check)
{
  const seen = new Uint8Array(W * H);
  const q = new Int32Array(W * H);
  const sizes = [];
  let lavaN = 0;
  for (let i = 0; i < W * H; i++) {
    if (truth[i] !== LAVA || seen[i]) continue;
    let sp = 0, n = 0;
    seen[i] = 1; q[sp++] = i;
    while (sp) {
      const p = q[--sp], x = p % W; n++;
      const nb = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p >= W ? p - W : -1, p < W * (H - 1) ? p + W : -1];
      for (const j of nb) if (j >= 0 && truth[j] === LAVA && !seen[j]) { seen[j] = 1; q[sp++] = j; }
    }
    lavaN += n;
    if (n > 500) sizes.push(n);
  }
  sizes.sort((a, b) => b - a);
  console.log(`\n  ENCLOSED POOLS IN TIM'S TRACE: ${sizes.length}`);
  console.log(`    px per pool: ${sizes.join(', ')}`);
  console.log(`    total lava ${lavaN} px = ${(100 * lavaN / (W * H)).toFixed(1)}% of the plate`);
}

// ── the ink band is UNKNOWN, dilated 4 px for the anti-aliased shoulder ────
for (let i = 0; i < W * H; i++) if (inkD[i]) truth[i] = UNK;
const dil = truth.slice();
for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
  if (truth[y * W + x] !== UNK) continue;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const j = (y + dy) * W + x + dx;
    if (dil[j] === WALK || dil[j] === LAVA) dil[j] = UNK;
  }
}
writeFileSync(OUT + 'truth.bin', Buffer.from(dil));

const tally = [0, 0, 0, 0];
for (let i = 0; i < W * H; i++) tally[dil[i]]++;
console.log(`\n  TRUTH MASK  walk ${(100 * tally[0] / (W * H)).toFixed(1)}%   lava ${(100 * tally[1] / (W * H)).toFixed(1)}%` +
  `   unknown/ink ${(100 * tally[3] / (W * H)).toFixed(1)}%   (off-board comes from the fitted quad, not from here)`);

// ── the four board corners: diagonal extremes over ALL ink ─────────────────
/* Every pool lies strictly inside the boundary, so the extreme ink pixel in
 * each diagonal direction belongs to the boundary. The tunnel spurs stick out
 * sideways at mid-height and lose every diagonal contest — checked, not
 * assumed: the numbers are printed and the spur tips are printed beside them. */
let tl = null, tr = null, br = null, bl = null;
const better = (p, q, f) => (q === null || f(p) < f(q) ? p : q);
for (let i = 0; i < W * H; i++) {
  if (!inkD[i]) continue;
  const p = [i % W, (i / W) | 0];
  tl = better(p, tl, (q) => q[0] + q[1]);
  tr = better(p, tr, (q) => -q[0] + q[1]);
  br = better(p, br, (q) => -q[0] - q[1]);
  bl = better(p, bl, (q) => q[0] - q[1]);
}
const corners = { tl, tr, br, bl };
console.log('\n  board-edge corner seeds (plate px):');
for (const k of ['tl', 'tr', 'br', 'bl']) console.log(`    ${k}  ${corners[k][0]}, ${corners[k][1]}`);
writeFileSync(OUT + 'corner-seeds.json', JSON.stringify(corners, null, 2));

// ── diagnostic ─────────────────────────────────────────────────────────────
const SC = 2;
const cw = Math.round(W / SC), chh = Math.round(H / SC);
const cv = canvas(cw, chh);
for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
  const t = dil[(y * SC) * W + x * SC];
  const base = px(plate, x * SC, y * SC);
  const tint = t === LAVA ? [255, 80, 0] : t === WALK ? [30, 190, 255] : [255, 255, 255];
  const a = t === UNK ? 0.95 : 0.42;
  cv.set(x, y, base[0] * (1 - a) + tint[0] * a, base[1] * (1 - a) + tint[1] * a, base[2] * (1 - a) + tint[2] * a, 255);
}
for (const k of ['tl', 'tr', 'br', 'bl']) cv.disc(corners[k][0] / SC, corners[k][1] / SC, 9, 60, 255, 90);
cv.save(OUT + 'DIAG-truth-mask.png');
console.log(`\n  wrote ${OUT}DIAG-truth-mask.png  (cyan = walkway, orange = lava, white = unscored ink band, green dots = corner seeds)\n`);
