/* XL BOARD — STEP 1: register the TRACED image onto the PLATE.
 *
 * Tim drew his outlines on a copy of the plate that came back a different size
 * (2327x1297 vs 2752x1536) and with a slightly different aspect ratio, so
 * "just scale it" is a guess. The trace is the human-verified truth for this
 * whole stage; if it is registered a few pixels wrong, every agreement number
 * downstream is measuring the registration error and calling it map error.
 *
 * So the transform is SOLVED, not assumed: a similarity (sx, sy, tx, ty) found
 * by minimising mean absolute grayscale difference over a sample of pixels,
 * with the white trace ink itself excluded (it exists in one image and not the
 * other, so including it would pull the fit).
 *
 * Reports the residual so the next step can state what the registration is
 * worth rather than trusting it.
 */
import { loadRaw, gray, px } from './_xl-lib.mjs';

const plate = loadRaw('plate');
const traced = loadRaw('traced');

console.log(`\n  plate  ${plate.w}x${plate.h}   traced ${traced.w}x${traced.h}`);
console.log(`  naive scale  x ${(plate.w / traced.w).toFixed(5)}   y ${(plate.h / traced.h).toFixed(5)}`);

// ── is there a border on the traced copy? ──────────────────────────────────
const edgeReport = (img, label) => {
  const rowDark = (y) => {
    let n = 0;
    for (let x = 0; x < img.w; x += 4) if (gray(img, x, y) < 24) n++;
    return n / Math.ceil(img.w / 4);
  };
  const colDark = (x) => {
    let n = 0;
    for (let y = 0; y < img.h; y += 4) if (gray(img, x, y) < 24) n++;
    return n / Math.ceil(img.h / 4);
  };
  let top = 0; while (top < 40 && rowDark(top) > 0.97) top++;
  let bot = 0; while (bot < 40 && rowDark(img.h - 1 - bot) > 0.97) bot++;
  let left = 0; while (left < 40 && colDark(left) > 0.97) left++;
  let right = 0; while (right < 40 && colDark(img.w - 1 - right) > 0.97) right++;
  console.log(`  ${label} near-black border: top ${top}  bottom ${bot}  left ${left}  right ${right}`);
  return { top, bot, left, right };
};
edgeReport(plate, 'plate ');
edgeReport(traced, 'traced');

// ── the trace ink mask: near-white, low saturation ─────────────────────────
function isInk(img, x, y) {
  const [r, g, b] = px(img, x, y);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mn > 178 && mx - mn < 42;
}

/* Sample points on a coarse lattice inside the traced image, skipping ink and
 * a margin. ~12k points is plenty and keeps the search interactive. */
const SAMPLES = [];
for (let y = 30; y < traced.h - 30; y += 9) {
  for (let x = 30; x < traced.w - 30; x += 9) {
    if (isInk(traced, x, y)) continue;
    // also skip a 6px halo round the ink — it is anti-aliased into the art
    let near = false;
    for (let d = -6; d <= 6 && !near; d += 6) {
      for (let e = -6; e <= 6 && !near; e += 6) if (isInk(traced, x + d, y + e)) near = true;
    }
    if (near) continue;
    SAMPLES.push([x, y, gray(traced, x, y)]);
  }
}
console.log(`  ${SAMPLES.length} non-ink sample points`);

function cost(sx, sy, tx, ty) {
  let sum = 0, n = 0;
  for (let i = 0; i < SAMPLES.length; i++) {
    const s = SAMPLES[i];
    const X = s[0] * sx + tx, Y = s[1] * sy + ty;
    if (X < 0 || Y < 0 || X >= plate.w || Y >= plate.h) continue;
    sum += Math.abs(gray(plate, X, Y) - s[2]); n++;
  }
  return n < SAMPLES.length * 0.5 ? 1e9 : sum / n;
}

// coarse → fine coordinate descent from the naive scale
let best = {
  sx: plate.w / traced.w, sy: plate.h / traced.h, tx: 0, ty: 0,
};
best.c = cost(best.sx, best.sy, best.tx, best.ty);
console.log(`  naive fit residual  ${best.c.toFixed(3)} gray levels`);

const steps = [
  { s: 0.02, t: 24 }, { s: 0.008, t: 10 }, { s: 0.003, t: 4 },
  { s: 0.001, t: 1.5 }, { s: 0.0004, t: 0.5 },
];
for (const st of steps) {
  let improved = true, guard = 0;
  while (improved && guard++ < 60) {
    improved = false;
    const cands = [
      { sx: best.sx + st.s }, { sx: best.sx - st.s },
      { sy: best.sy + st.s }, { sy: best.sy - st.s },
      { tx: best.tx + st.t }, { tx: best.tx - st.t },
      { ty: best.ty + st.t }, { ty: best.ty - st.t },
    ];
    for (const c of cands) {
      const t = { ...best, ...c };
      t.c = cost(t.sx, t.sy, t.tx, t.ty);
      if (t.c < best.c - 1e-4) { best = t; improved = true; }
    }
  }
}

console.log('\n  ── TRACED → PLATE ──');
console.log(`    scale   x ${best.sx.toFixed(5)}   y ${best.sy.toFixed(5)}`);
console.log(`    offset  x ${best.tx.toFixed(2)}   y ${best.ty.toFixed(2)}`);
console.log(`    residual ${best.c.toFixed(3)} mean gray levels (0-255)`);
console.log(`    traced corners land at  (${(0 * best.sx + best.tx).toFixed(1)}, ${(0 * best.sy + best.ty).toFixed(1)})` +
  `  →  (${(traced.w * best.sx + best.tx).toFixed(1)}, ${(traced.h * best.sy + best.ty).toFixed(1)})`);

/* MUST-FAIL CONTROL for the registration itself: nudge the solved fit by 12 px
 * and the residual has to get materially worse. If a 12 px error costs nothing,
 * the residual is not measuring alignment and the fit above means nothing. */
const off = cost(best.sx, best.sy, best.tx + 12, best.ty);
console.log(`\n    control: +12 px in x → residual ${off.toFixed(3)}  ` +
  (off > best.c * 1.15 ? 'WORSE, as required ✓' : '⚠ NOT materially worse — residual is blind'));

console.log('\n' + JSON.stringify({ sx: best.sx, sy: best.sy, tx: best.tx, ty: best.ty, residual: best.c }));
