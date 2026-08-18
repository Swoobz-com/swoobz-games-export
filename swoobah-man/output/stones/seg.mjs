/* seg.mjs — THE ONE COPY of "what is a stone" and "how hard is it shaded".
 *
 * WHY THIS FILE EXISTS. These functions were defined inside stones.mjs, which
 * is a SCRIPT: it serves the repo and runs its whole measurement at import
 * time, so nothing can import from it. The base-shadow round (basegrad.mjs)
 * needs the identical region set and the identical amplitude statistics, and
 * the alternative was a second copy — which is this repo's exact recurring
 * defect (two copies of a gradient; see js/game.js's own note on `lipProfile`).
 * So the code is MOVED here verbatim, not re-written, and stones.mjs imports
 * it. Nothing in the moved code changed except:
 *
 *   - `downUp` was factored OUT of `amplitude`'s shell block, because the
 *     arbitration measurement (PREREG-REAUTHOR AMENDMENT 1 §E) has to run the
 *     SAME split on the CORE and on the SHELL with ONE frac through ONE
 *     function. `amplitude` now calls it with the same frac (0.40) and the same
 *     floor (3) it always used, so `baseMed` is unchanged by construction.
 *
 * The proof that the move is faithful is not this comment: basegrad.mjs's
 * C-G1 clause (ii) re-derives the PUBLISHED shell value 1.018 on the shipped
 * board through this file. If the move had changed anything, that would miss.
 */
import { edt } from '../tilemock2/metric.mjs';
import { median, quant, meanOf, LAVA_Y } from '../tilemock2/lib2.mjs';

export const REJ_RW = 0.85;      // r-chromaticity, region-level lava rejection
export const MIN_COMPACT = 0.55; // inscribed thickness / sqrt(area); below this a
                                 // region is a SHORE STRIP, not a stone. 0.55 is a
                                 // 3.3:1 rectangle; a disc is 1.13, a square 1.00.

/** the diameter of the largest disc that fits inside a region. A STONE is a
 *  compact object, so this is close to sqrt(area); a SHORE STRIP — the ribbon
 *  of stone along a lava edge that the watershed leaves unseeded and dumps into
 *  one long region — has a thickness far below its sqrt(area). Computed with
 *  the same exact EDT the rest of the file uses, on the region's own bounding
 *  box padded by one pixel so the box edge counts as outside. */
export function thickness(px, w) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of px) {
    const x = p % w, y = (p / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const bw = x1 - x0 + 3, bh = y1 - y0 + 3;
  const outside = new Uint8Array(bw * bh).fill(1);
  for (const p of px) outside[((p / w | 0) - y0 + 1) * bw + ((p % w) - x0 + 1)] = 0;
  const D = edt(outside, bw, bh);
  let m = 0;
  for (const p of px) {
    const v = D[((p / w | 0) - y0 + 1) * bw + ((p % w) - x0 + 1)];
    if (v > m) m = v;
  }
  return 2 * m;
}

/** every region of the watershed labelling, with its shape statistics.
 *  `lab` is the FULL labelling (un-eroded, unfiltered) `cobbles` returns; `keep`
 *  is its 2-px erosion. A region is dropped if any pixel lies outside `roi` — it
 *  is clipped and its size is not its size — or if it is LAVA (S3). */
export function regionsOf(lab, keep, roi, M, w, h, minArea, maxArea) {
  const bucket = new Map(), touched = new Set();
  for (let i = 0; i < w * h; i++) {
    const id = lab[i];
    if (id < 0) continue;
    if (!roi[i]) { touched.add(id); continue; }
    let a = bucket.get(id);
    if (!a) { a = []; bucket.set(id, a); }
    a.push(i);
  }
  const regs = [], rejected = [], strips = [];
  for (const [id, px] of bucket) {
    if (touched.has(id)) continue;
    if (px.length < minArea || px.length > maxArea) continue;
    const mY = median(px.map((p) => M.Y[p]));
    const mRW = median(px.map((p) => M.rw[p]));
    let mx = 0, my = 0;
    for (const p of px) { mx += p % w; my += (p / w) | 0; }
    mx /= px.length; my /= px.length;
    if (mY >= LAVA_Y || mRW >= REJ_RW) { rejected.push({ id, px, area: px.length, cx: mx, cy: my, mY, mRW }); continue; }
    const th = thickness(px, w), comp = th / Math.sqrt(px.length);
    if (comp < MIN_COMPACT) { strips.push({ id, px, area: px.length, cx: mx, cy: my, thick: th, comp }); continue; }
    let sxx = 0, sxy = 0, syy = 0;
    for (const p of px) {
      const dx = (p % w) - mx, dy = ((p / w) | 0) - my;
      sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
    }
    sxx /= px.length; sxy /= px.length; syy /= px.length;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy;
    const disc = Math.max(0, tr * tr / 4 - det);
    const l1 = tr / 2 + Math.sqrt(disc), l2 = Math.max(1e-9, tr / 2 - Math.sqrt(disc));
    const set = new Set(px);
    let per = 0;
    for (const p of px) {
      const x = p % w, y = (p / w) | 0;
      if (x === 0 || !set.has(p - 1)) per++;
      if (x === w - 1 || !set.has(p + 1)) per++;
      if (y === 0 || !set.has(p - w)) per++;
      if (y === h - 1 || !set.has(p + w)) per++;
    }
    regs.push({
      id, px, eroded: px.filter((p) => keep[p]), shell: px.filter((p) => !keep[p]),
      area: px.length, cx: mx, cy: my, thick: th, comp,
      major: 4 * Math.sqrt(l1), minor: 4 * Math.sqrt(l2),
      aspect: Math.sqrt(l1 / l2), per, irreg: (per * per) / (4 * Math.PI * px.length),
    });
  }
  return { regs, rejected, strips };
}

/* ══════════════════════════════════════════════════════════════════════════
 * S7 — amplitude
 * ═════════════════════════════════════════════════════════════════════════ */
let rngS = 987654321;
const rnd = () => (rngS = (rngS * 1664525 + 1013904223) >>> 0) / 4294967296;

export function planeRamp(px, Y, w, values) {
  let mx = 0, my = 0;
  for (const p of px) { mx += p % w; my += (p / w) | 0; }
  mx /= px.length; my /= px.length;
  let sxx = 0, sxy = 0, syy = 0, sxz = 0, syz = 0;
  for (let k = 0; k < px.length; k++) {
    const p = px[k], dx = (p % w) - mx, dy = ((p / w) | 0) - my, dz = values ? values[k] : Y[p];
    sxx += dx * dx; sxy += dx * dy; syy += dy * dy; sxz += dx * dz; syz += dy * dz;
  }
  const det = sxx * syy - sxy * sxy;
  if (Math.abs(det) < 1e-9) return null;
  const a = (sxz * syy - syz * sxy) / det, b = (syz * sxx - sxz * sxy) / det;
  let lo = Infinity, hi = -Infinity, sum = 0;
  for (let k = 0; k < px.length; k++) {
    const p = px[k], dx = (p % w) - mx, dy = ((p / w) | 0) - my;
    const v = a * dx + b * dy;
    if (v < lo) lo = v; if (v > hi) hi = v;
    sum += values ? values[k] : Y[p];
  }
  const mean = sum / px.length, m = Math.hypot(a, b);
  return { rel: mean > 0 ? (hi - lo) / mean : NaN, dir: m > 1e-12 ? [a / m, b / m] : null };
}

export function splitRatio(px, Y, w, L, frac = 0.35) {
  const t = px.map((p) => ({ t: (p % w) * L[0] + (((p / w) | 0)) * L[1], y: Y[p] }));
  t.sort((a, b) => a.t - b.t);
  const k = Math.max(4, Math.floor(t.length * frac));
  let lo = 0, hi = 0;
  for (let i = 0; i < k; i++) lo += t[i].y;
  for (let i = t.length - k; i < t.length; i++) hi += t[i].y;
  return (lo / k) > 0 ? (hi / k) / (lo / k) : NaN;
}

/** DOWN over UP on the frozen axis, for ANY pixel set of a region.
 *  t = p·L and L points at the LIT side (up the screen), so the LOWEST t
 *  pixels are the ones nearest the ground. Returns (mean of the `frac` lowest
 *  t) / (mean of the `frac` highest t): < 1 means the set is darker at its
 *  base. This is the shell statistic `baseMed` verbatim — it was inline in
 *  `amplitude` and is factored out so the CORE can be measured with the SAME
 *  function and the SAME frac, which is what AMENDMENT 1 §E asks for. */
export function downUp(px, Y, w, L, frac, kMin) {
  const st = px.map((p) => ({ t: (p % w) * L[0] + (((p / w) | 0)) * L[1], y: Y[p] }))
    .sort((a, b) => a.t - b.t);
  const k = Math.max(kMin, Math.floor(st.length * frac));
  if (k > st.length) return NaN;
  let dn = 0, up = 0;
  for (let i = 0; i < k; i++) dn += st[i].y;
  for (let i = st.length - k; i < st.length; i++) up += st[i].y;
  return up > 0 ? (dn / k) / (up / k) : NaN;
}

export function amplitude(regs, Y, w, L) {
  const ramp = [], rampNull = [], fixed = [], rand = [], contact = [], baseDir = [], dirs = [];
  for (const r of regs) {
    const px = r.eroded;
    if (px.length < 30) continue;
    const P = planeRamp(px, Y, w, null);
    if (!P) continue;
    ramp.push(P.rel);
    if (P.dir) dirs.push(P.dir);
    const vals = px.map((p) => Y[p]);
    for (let i = vals.length - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      const t = vals[i]; vals[i] = vals[j]; vals[j] = t;
    }
    const PN = planeRamp(px, Y, w, vals);
    if (PN) rampNull.push(PN.rel);
    fixed.push(splitRatio(px, Y, w, L));
    const ang = rnd() * 6.2831853;
    rand.push(splitRatio(px, Y, w, [Math.cos(ang), Math.sin(ang)]));
    if (r.shell.length >= 12) {
      const sm = meanOf(r.shell.map((p) => Y[p]));
      const rm = meanOf(px.map((p) => Y[p]));
      if (sm > 0) contact.push(rm / sm);
      const bd = downUp(r.shell, Y, w, L, 0.4, 3);
      if (Number.isFinite(bd)) baseDir.push(bd);
    }
  }
  let sx = 0, sy = 0;
  for (const d of dirs) { sx += d[0]; sy += d[1]; }
  const m = Math.hypot(sx, sy);
  return {
    n: ramp.length,
    rampMed: median(ramp), rampP90: quant(ramp, 0.9),
    nullMed: median(rampNull), nullP90: quant(rampNull, 0.9),
    fixedMed: median(fixed), fixedP25: quant(fixed, 0.25), fixedP75: quant(fixed, 0.75),
    fixedP90: quant(fixed, 0.9),
    flat: fixed.filter((v) => v < 1.10).length / (fixed.length || 1),
    randMed: median(rand), randP75: quant(rand, 0.75),
    contactMed: median(contact), contactP90: quant(contact, 0.9), contactN: contact.length,
    baseMed: median(baseDir),
    lightDir: m > 1e-9 ? [sx / m, sy / m] : null, lightR: dirs.length ? m / dirs.length : 0,
  };
}
