/* match.mjs — THE REGION MATCHER, and the controls that make it trustworthy.
 *
 * MOVED HERE, VERBATIM, from output/stones/FIXPOP/fixpop.mjs, which is a SCRIPT
 * and therefore cannot be imported. FIXPOP proved the rule on 1135 real regions
 * (100% one-to-one against an independent re-render, 0 collisions, min IoU
 * 1.000000, collapsing to 1.2% under an 8-px translation), and the map round's
 * re-baselining will want the same instrument. A second copy is how this repo
 * gets two rulers that drift apart, so it is one file from here on.
 *
 * THE RULE. Two regions of two labellings are THE SAME OBJECT iff their pixel
 * sets have Jaccard overlap STRICTLY GREATER than 0.5, mutual best.
 *
 * The 0.5 is not taste. Above 0.5 the matching is one-to-one BY ARITHMETIC: if
 * A matched B and A' matched B with IoU > 0.5 each, then |A n B| > 0.5|B| and
 * |A' n B| > 0.5|B|, so A and A' would share a pixel — impossible, the regions
 * of one labelling are disjoint. No greedy pass, no tie-break, no ordering
 * dependence. Below 0.5 that guarantee is gone and the `collisions` counter
 * starts reading non-zero, which is the arithmetic showing up in the data.
 */

/** the default threshold. Not a knob: see the header. */
export const IOU = 0.5;

/** one-to-one region correspondence by pixel Jaccard overlap > thr.
 *  `A` and `B` are arrays of objects with a `px` array of flat pixel indices;
 *  `n` is w*h. Returns the pairs [iA, jB, iou], the unmatched of each side, and
 *  the per-A overlap ledger a lost region's fate is read out of. */
export function matchSets(A, B, n, thr = IOU) {
  const ownerB = new Int32Array(n).fill(-1);
  for (let j = 0; j < B.length; j++) for (const p of B[j].px) ownerB[p] = j;
  const best = new Int32Array(A.length).fill(-1);
  const bestIoU = new Float64Array(A.length);
  const ledger = new Array(A.length);
  for (let i = 0; i < A.length; i++) {
    const cnt = new Map();
    for (const p of A[i].px) { const j = ownerB[p]; if (j >= 0) cnt.set(j, (cnt.get(j) || 0) + 1); }
    let bj = -1, bv = 0;
    for (const [j, c] of cnt) {
      const iou = c / (A[i].px.length + B[j].px.length - c);
      if (iou > bv) { bv = iou; bj = j; }
    }
    best[i] = bj; bestIoU[i] = bv; ledger[i] = cnt;
  }
  const pairs = [], usedB = new Set();
  let collisions = 0;
  for (let i = 0; i < A.length; i++) {
    if (!(bestIoU[i] > thr)) continue;
    if (usedB.has(best[i])) { collisions++; continue; }
    usedB.add(best[i]); pairs.push([i, best[i], bestIoU[i]]);
  }
  const unA = [], unB = [];
  const inPairA = new Set(pairs.map((p) => p[0]));
  for (let i = 0; i < A.length; i++) if (!inPairA.has(i)) unA.push(i);
  for (let j = 0; j < B.length; j++) if (!usedB.has(j)) unB.push(j);
  return { pairs, unA, unB, bestIoU: Array.from(bestIoU), ledger, ownerB, collisions };
}

/** THE MUST-FAIL CONTROL: the same region set translated by (d,d) px. A matcher
 *  that still reports 100% on a moved copy is not looking at position. */
export function shifted(regs, d, w, h) {
  const off = d * w + d, n = w * h;
  return regs.map((r) => ({ ...r, px: r.px.map((p) => p + off).filter((p) => p >= 0 && p < n) }))
             .filter((r) => r.px.length > 0);
}
