/* rvseg.mjs — THE SEGMENTER. Two of them, deliberately, because the DIFFERENCE
 * between them is the test of Tim's pre-registered hypothesis.
 *
 *   W  MARKER WATERSHED on the morphological gradient of LOG luminance.
 *      Cannot merge two stones across a seam that has a ridge, however thin the
 *      seam is, because a watershed line is placed wherever two basins meet —
 *      there is no threshold for the seam to fall under.
 *   T  THRESHOLD-CC: seam = gradient above a threshold, stone = connected
 *      component of what is left. THIS IS THE CLASSIC MERGE-PRONE SHAPE: a seam
 *      one pixel too faint anywhere along its length leaks, and two stones
 *      become one blob.
 *
 * PREREG-RESOLVE ③ pre-registers the hypothesis that "a segmenter that merges
 * adjacent pebbles across thin mortar produces BOTH recorded numbers from ONE
 * defect". W - T IS THE MEASUREMENT OF THAT MERGE RATE. Running only one of them
 * would leave the hypothesis untested, which is why both are here.
 *
 * WHY LOG LUMINANCE: the reference's glowing cracks reach ~20x the luminance of
 * the stone beside them while its dark cracks are a factor of 3 below it. In
 * linear light one glowing crack sets the scale for the whole strip and the dark
 * cracks vanish under any threshold that survives it. In log light both are
 * excursions of comparable size — MEASURED on the two real transects in
 * rvprofile.mjs's output: ln(0.033/0.012) = 1.01 across our brightest mortar,
 * ln(0.036/0.012) = 1.10 across the reference's darkest crack.
 *
 * WHY THE MORPHOLOGICAL GRADIENT AND NOT A SIGNED FILTER: the two boards' seams
 * have OPPOSITE POLARITY and the reference carries BOTH polarities in one image
 * (dark cracks on the causeway tops, glowing cracks on the wall blocks — see
 * POOL-REF-T400.png). max-min over a disk is large at an edge of EITHER sign and
 * small inside a smoothly-shaded stone, so it is the one statistic that does not
 * have to be told which board it is looking at.
 *
 * EVERY PARAMETER IN THIS FILE IS FROZEN BY THE SYNTHETIC CONTROL (rvctrl.mjs)
 * AND NONE OF THEM IS EVER TOUCHED AFTER A REAL SUBJECT HAS BEEN LOOKED AT.
 */

/* ── the frozen parameters ────────────────────────────────────────────────── */
export const PARAMS = Object.freeze({
  BANDPX: 144,    // every channel is resampled so its width is this many px, so
                  // the two subjects are segmented at ONE spatial scale and the
                  // count below is scale-free by construction (PREREG ①).
                  // 144 beat 96 (which was not monotone) and 192/240 (whose worst
                  // absolute error rose to 2-3 stones) on the synthetic ladder.
  RG: 5,          // px, morphological-gradient disk radius, at BANDPX.
                  // ⚠ RG MUST BE AT LEAST HALF THE SEAM WIDTH or a wide seam has
                  // a FLAT MIDDLE, becomes a basin of its own, and the instrument
                  // counts the mortar as well as the cobbles. At RG 2-3 the
                  // control showed exactly that as a POLARITY BIAS — dark-crack
                  // strips over-read by up to +67% while warm-mortar strips
                  // under-read by up to -44%. At RG 5 the bias is gone and the
                  // two styles score the same, which is the property the whole
                  // comparison depends on: our board's seams are WARM and the
                  // reference's are DARK, and an instrument with a polarity bias
                  // would have decided this contradiction by itself.
  SMOOTH: 1,      // px, box blur of log-luminance before the gradient
  H: 0.16,        // basin dynamics (log-luminance units) below which a basin is
                  // not a stone of its own — the ONE knob, set on the control
  GLOWQ: 0.12,    // A BASIN IS A STONE ONLY IF ITS FLOOR IS A GENUINE LOW OF THE
                  // GRADIENT FIELD: its minimum must sit below this quantile of
                  // the gradient over the surface. WITHOUT THIS THE INSTRUMENT
                  // COUNTS THE SEAMS AS WELL AS THE STONES and reads about twice
                  // the truth — MEASURED on the control before any real subject
                  // was segmented (_dbg2.mjs): on a REFLIKE strip with 69
                  // authored cells the raw h-minima watershed returned 349
                  // regions, and the spurious ones separate cleanly — true
                  // stones bottomed out at gradient 0.02-0.04 and thickness
                  // 5.9-6.6 px, seam slivers at 0.44-1.53 and thickness 1.0-2.5.
                  // A crack that is flat along its own middle IS a basin of the
                  // gradient; it is just not a basin whose floor is flat ground.
  TQ: 0.62,       // quantile of the in-band gradient used as segmenter T's seam
                  // threshold — the merge-prone arm
  MINAREA: 12,    // px at BANDPX; a region smaller than this is not a stone
});

/* ── planes ───────────────────────────────────────────────────────────────── */

export function boxBlur(P, w, h, r) {
  if (r <= 0) return P;
  const a = new Float64Array(w * h), b = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s += P[y * w + xx]; n++; } }
    a[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += a[yy * w + x]; n++; } }
    b[y * w + x] = s / n;
  }
  return b;
}

/** morphological gradient: max - min over a square of radius r (separable) */
export function morphGrad(P, w, h, r) {
  const mx = new Float64Array(w * h), mn = new Float64Array(w * h);
  const mx2 = new Float64Array(w * h), mn2 = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = -1e30, b = 1e30;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { const v = P[y * w + xx]; if (v > a) a = v; if (v < b) b = v; } }
    mx[y * w + x] = a; mn[y * w + x] = b;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = -1e30, b = 1e30;
    for (let k = -r; k <= r; k++) {
      const yy = y + k; if (yy < 0 || yy >= h) continue;
      const va = mx[yy * w + x], vb = mn[yy * w + x];
      if (va > a) a = va; if (vb < b) b = vb;
    }
    mx2[y * w + x] = a; mn2[y * w + x] = b;
  }
  const G = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) G[i] = mx2[i] - mn2[i];
  return G;
}

/* ── segmenter W: marker watershed by basin dynamics ──────────────────────── */

/** Pass 1. Flood the gradient from below with union-find and record, for every
 *  basin, its DYNAMICS: the climb from its own minimum to the level at which it
 *  first merges into a deeper basin. A basin whose dynamics is below H is a
 *  ripple inside one stone; a basin whose dynamics is above H is a stone. This
 *  is the standard h-minima criterion and it is what makes the seed count a
 *  property of the picture rather than of a threshold on the seam. */
function basins(G, w, h, mask, H, glowQ) {
  const n = w * h;
  const idx = [];
  for (let i = 0; i < n; i++) if (mask[i]) idx.push(i);
  idx.sort((a, b) => G[a] - G[b]);
  /* the gradient level below which a basin floor counts as flat ground */
  const GLOW = G[idx[Math.min(idx.length - 1, Math.floor(glowQ * (idx.length - 1)))]];
  const parent = new Int32Array(n).fill(-1);   // union-find over basin ids
  const bmin = [];        // basin id -> its minimum G
  const bpix = [];        // basin id -> the pixel where it was created
  const dyn = [];         // basin id -> dynamics (Infinity while still deepest)
  const lab = new Int32Array(n).fill(-1);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const P = [];           // union-find parent array over basin ids
  const findB = (x) => { while (P[x] !== x) { P[x] = P[P[x]]; x = P[x]; } return x; };
  const done = new Uint8Array(n);
  for (const p of idx) {
    const px = p % w, py = (p / w) | 0;
    const roots = new Set();
    if (px > 0 && done[p - 1]) roots.add(findB(lab[p - 1]));
    if (px < w - 1 && done[p + 1]) roots.add(findB(lab[p + 1]));
    if (py > 0 && done[p - w]) roots.add(findB(lab[p - w]));
    if (py < h - 1 && done[p + w]) roots.add(findB(lab[p + w]));
    if (roots.size === 0) {
      const id = bmin.length;
      bmin.push(G[p]); bpix.push(p); dyn.push(Infinity); P.push(id);
      lab[p] = id;
    } else {
      let best = -1;
      for (const r of roots) if (best < 0 || bmin[r] < bmin[best]) best = r;
      for (const r of roots) if (r !== best) { dyn[r] = Math.min(dyn[r], G[p] - bmin[r]); P[r] = best; }
      lab[p] = best;
    }
    done[p] = 1;
  }
  void parent; void find;
  const seeds = [];
  for (let b = 0; b < bmin.length; b++) if (dyn[b] >= H && bmin[b] <= GLOW) seeds.push(bpix[b]);
  return { seeds, nBasins: bmin.length, GLOW };
}

/** Pass 2. Priority flood from the seeds — the watershed itself. */
export function watershed(G, w, h, mask, H, glowQ) {
  const { seeds, nBasins } = basins(G, w, h, mask, H, glowQ);
  const n = w * h;
  const lab = new Int32Array(n).fill(-1);
  const LEV = 2048;
  let gmax = 0; for (let i = 0; i < n; i++) if (mask[i] && G[i] > gmax) gmax = G[i];
  const q = Array.from({ length: LEV }, () => []);
  const qlev = (v) => Math.max(0, Math.min(LEV - 1, Math.round(v / (gmax || 1) * (LEV - 1))));
  seeds.forEach((p, k) => { lab[p] = k; q[qlev(G[p])].push(p); });
  let cur = 0;
  for (;;) {
    while (cur < LEV && q[cur].length === 0) cur++;
    if (cur >= LEV) break;
    const p = q[cur].pop();
    const px = p % w, py = (p / w) | 0;
    const nb = [];
    if (px > 0) nb.push(p - 1);
    if (px < w - 1) nb.push(p + 1);
    if (py > 0) nb.push(p - w);
    if (py < h - 1) nb.push(p + w);
    for (const t of nb) {
      if (!mask[t] || lab[t] >= 0) continue;
      lab[t] = lab[p];
      const l = Math.max(cur, qlev(G[t]));
      q[l].push(t);
      if (l < cur) cur = l;
    }
  }
  return { lab, nRegions: seeds.length, nBasins };
}

/* ── segmenter T: threshold + connected components (the merge-prone arm) ──── */
export function threshCC(G, w, h, mask, tq) {
  const vals = [];
  for (let i = 0; i < w * h; i++) if (mask[i]) vals.push(G[i]);
  vals.sort((a, b) => a - b);
  const t = vals[Math.min(vals.length - 1, Math.floor(tq * (vals.length - 1)))];
  const core = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) core[i] = mask[i] && G[i] <= t ? 1 : 0;
  const lab = new Int32Array(w * h).fill(-1);
  const stack = new Int32Array(w * h);
  let k = 0;
  for (let s = 0; s < w * h; s++) {
    if (!core[s] || lab[s] >= 0) continue;
    let sp = 0; stack[sp++] = s; lab[s] = k;
    while (sp) {
      const p = stack[--sp], px = p % w, py = (p / w) | 0;
      if (px > 0 && core[p - 1] && lab[p - 1] < 0) { lab[p - 1] = k; stack[sp++] = p - 1; }
      if (px < w - 1 && core[p + 1] && lab[p + 1] < 0) { lab[p + 1] = k; stack[sp++] = p + 1; }
      if (py > 0 && core[p - w] && lab[p - w] < 0) { lab[p - w] = k; stack[sp++] = p - w; }
      if (py < h - 1 && core[p + w] && lab[p + w] < 0) { lab[p + w] = k; stack[sp++] = p + w; }
    }
    k++;
  }
  return { lab, nRegions: k, t };
}

/** Both segmenters off one image. `Y` is LINEAR luminance; `mask` is where the
 *  surface is. Returns the two label planes and the gradient, at the caller's
 *  resolution — which the caller has already normalised to PARAMS.BANDPX. */
export function segment(Y, w, h, mask, over = null) {
  /* `over` EXISTS ONLY FOR THE SYNTHETIC SWEEP (_sweep.mjs) that chose H before
   * any real subject was segmented. Every call on a real subject passes null and
   * therefore reads PARAMS, so a reader can tell from the call site alone that
   * no parameter was fitted to a board. */
  const p = over ? { ...PARAMS, ...over } : PARAMS;
  const L = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = Math.log(Math.max(Y[i], 1e-4));
  const Ls = boxBlur(L, w, h, p.SMOOTH);
  const G = morphGrad(Ls, w, h, p.RG);
  const W = watershed(G, w, h, mask, p.H, p.GLOWQ);
  const T = threshCC(G, w, h, mask, p.TQ);
  return { L, Ls, G, W, T, p };
}

/** Drop regions below MINAREA by merging them into the neighbour they share the
 *  most boundary with. Applied to both arms identically. */
export function pruneSmall(lab, w, h, mask, minArea) {
  const n = w * h;
  let K = 0; for (let i = 0; i < n; i++) if (lab[i] + 1 > K) K = lab[i] + 1;
  const area = new Int32Array(K);
  for (let i = 0; i < n; i++) if (lab[i] >= 0) area[lab[i]]++;
  const remap = new Int32Array(K); for (let k = 0; k < K; k++) remap[k] = k;
  const find = (x) => { while (remap[x] !== x) { remap[x] = remap[remap[x]]; x = remap[x]; } return x; };
  for (let pass = 0; pass < 3; pass++) {
    const cnt = new Map();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x; if (lab[p] < 0) continue;
      const a = find(lab[p]); if (area[a] >= minArea) continue;
      for (const t of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (t < 0 || lab[t] < 0) continue;
        const b = find(lab[t]); if (b === a) continue;
        const key = a * K + b; cnt.set(key, (cnt.get(key) || 0) + 1);
      }
    }
    let changed = false;
    const bestFor = new Map();
    for (const [key, c] of cnt) {
      const a = Math.floor(key / K), b = key % K;
      const cur = bestFor.get(a);
      if (!cur || c > cur.c) bestFor.set(a, { b, c });
    }
    for (const [a, { b }] of bestFor) {
      const ra = find(a), rb = find(b); if (ra === rb) continue;
      const keep = area[ra] >= area[rb] ? ra : rb, drop = keep === ra ? rb : ra;
      remap[drop] = keep; area[keep] += area[drop]; area[drop] = 0; changed = true;
    }
    if (!changed) break;
  }
  const out = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (lab[i] >= 0) out[i] = find(lab[i]);
  return out;
}
