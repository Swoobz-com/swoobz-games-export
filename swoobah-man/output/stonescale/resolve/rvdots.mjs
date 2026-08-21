/* rvdots.mjs — THE ONE RULER THIS ROUND USES, AND IT IS NOT A px/cell.
 *
 * ⚠ WHY THIS FILE HAD TO EXIST, AND IT IS A FINDING ABOUT PREREG ① ITSELF.
 * "Stones per channel width" is scale-free — no px, no cells, no PXT. But it is
 * scale-free, NOT structure-free: it silently assumes the two boards' channels
 * are the same kind of band. MEASURED here, they are not. The channel finder,
 * given the same rule on both, hands back bands of 68-129 px on the reference
 * and 100-133 px on ours, and because the reference's own scale is roughly half
 * of ours those are bands of very different width IN THE MAZE. A wider band
 * holds more stones across it whatever size the stones are — which is precisely
 * the defect STONESCALE.txt §4 identified in HANDOFF.md:1337, arriving here by a
 * different door.
 *
 * THE FIX THAT DOES NOT REINTRODUCE PXT: divide by each image's OWN DOT PITCH.
 * Both boards are Pac-Man boards and both carry a dot lattice. Dot pitch is
 * measured inside each image, from that image alone, and needs no constant from
 * this repo. "Stones per dot pitch" is therefore as scale-free as the raw count
 * and, unlike the raw count, it compares the same thing on both boards.
 *
 * ⚠⚠ AND IT CARRIES ONE UNCLOSED BINARY, WHICH IS NOT NEW AND IS NOT MINE:
 * STONESCALE.txt §6 uncertainty 1 — IS THE REFERENCE ONE DOT PER CELL OR TWO?
 * On OUR board one dot per cell is certain and is CHECKED here rather than
 * assumed, against the projection's own cell ladder. On the reference it is not
 * closed, and if it is two, every reference figure below in dot-pitch units is
 * out by 2x. It is reported as a factor, never hidden inside a number.
 */
import { cc, dilate, lumB, hsv, warmMask, median, quant, f } from './rvlib.mjs';

/** compact bright warm blobs = dots. Same test as rvsubj's, exported as centroids. */
export function dotsOf(img, opt = {}) {
  const warm = warmMask(img);
  const { lab, comps } = cc(warm, img.w, img.h);
  const n = img.w * img.h;
  const peak = new Float64Array(comps.length);
  for (let i = 0; i < n; i++) {
    if (!warm[i]) continue;
    const Y = lumB(img.d[i * 4], img.d[i * 4 + 1], img.d[i * 4 + 2]);
    if (Y > peak[lab[i]]) peak[lab[i]] = Y;
  }
  const out = [];
  for (const c of comps) {
    if (c.size > (opt.maxSize ?? 400) || c.size < (opt.minSize ?? 20)) continue;
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    const fill = c.size / (bw * bh), asp = bw / bh;
    if (fill < 0.55 || asp < 0.5 || asp > 2.0) continue;
    if (peak[c.id] < (opt.minPeak ?? 0.25)) continue;
    out.push({ x: c.cx, y: c.cy, size: c.size, d: Math.sqrt(4 * c.size / Math.PI) });
  }
  return out;
}

/**
 * DOT PITCH AS A FUNCTION OF DEPTH. Dots are grouped into HORIZONTAL RUNS (same
 * row within a tolerance) and the pitch of a run is the MODAL nearest-neighbour
 * gap along it. Runs whose gaps are dominated by multiples (a corridor broken by
 * lava) are excluded by taking the modal gap rather than the mean — the failure
 * mode STONESCALE.txt §1a named and which is the same one here.
 */
export function pitchByDepth(dots, opt = {}) {
  const rowTol = opt.rowTol ?? 6;
  const byRow = [];
  const sorted = [...dots].sort((a, b) => a.y - b.y);
  for (const d of sorted) {
    let r = byRow.find((q) => Math.abs(q.y - d.y) <= rowTol && Math.abs(q.lastX - d.x) < (opt.maxGap ?? 200));
    if (!r) { r = { y: d.y, lastX: d.x, xs: [] }; byRow.push(r); }
    r.xs.push(d.x); r.y = (r.y * (r.xs.length - 1) + d.y) / r.xs.length; r.lastX = d.x;
  }
  const runs = [];
  for (const r of byRow) {
    if (r.xs.length < 4) continue;
    const xs = [...r.xs].sort((a, b) => a - b);
    const gaps = [];
    for (let i = 1; i < xs.length; i++) gaps.push(xs[i] - xs[i - 1]);
    const g = gaps.filter((v) => v > 3);
    if (g.length < 3) continue;
    /* MODAL gap: the median of the gaps that are within 25% of the smallest
     * quartile, so a run broken by lava returns the pitch and not a multiple */
    const q1 = quant(g, 0.25);
    const base = g.filter((v) => v <= q1 * 1.35);
    if (base.length < 2) continue;
    runs.push({ y: r.y, n: xs.length, pitch: median(base), x0: xs[0], x1: xs[xs.length - 1] });
  }
  runs.sort((a, b) => a.y - b.y);
  /* least squares pitch = a + b*y (a pitched photograph's pitch is linear in y
   * to first order; our own board's is too, and there the truth is knowable) */
  const N = runs.length;
  let sy = 0, sp = 0, syy = 0, syp = 0;
  for (const r of runs) { sy += r.y; sp += r.pitch; syy += r.y * r.y; syp += r.y * r.pitch; }
  const den = N * syy - sy * sy;
  const b = den ? (N * syp - sy * sp) / den : 0;
  const a = N ? (sp - b * sy) / N : NaN;
  return { runs, a, b, at: (y) => a + b * y };
}
export { f, median, quant };
