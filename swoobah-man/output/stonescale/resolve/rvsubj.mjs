/* rvsubj.mjs — the three real subjects, each reduced to the SAME four things the
 * channel finder needs: an image, a POOL mask, an ROI, and a DEAD mask.
 * Everything subject-specific lives here and nothing subject-specific lives in
 * rvchan.mjs / rvcount.mjs / rvseg.mjs, so "one definition applied to both
 * sides" is a property of the call graph rather than a claim in a report.
 */
import { warmMask, cc, dilate, lumB, hsv, refRoiMask, oursRoi, QUAD } from './rvlib.mjs';
import { LAVA_HUE, LAVA_SAT } from './rvcount.mjs';

/* STONE = not warm-hued. Both lava boards' stone is purple-grey (hue 293-357 on
 * every sample in rvprofile.mjs) and both boards' LAVA and lava shore are warm
 * (hue 1-12). The channel finder uses this to refuse a "band" that is actually a
 * strip of shadowed lava between two brighter pools — WITHOUT it, three of the
 * reference's six admissible channels were lava, which the overlays showed at
 * once and no number would have. */
function stoneFromHue(img) {
  const n = img.w * img.h, st = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4, t = hsv(img.d[o], img.d[o + 1], img.d[o + 2]);
    st[i] = (t.h <= LAVA_HUE && t.s > LAVA_SAT) ? 0 : 1;
  }
  return st;
}

const MINPOOL = 400;    // px; the same floor rvpool.mjs measured on all three

function poolFromWarm(img, minPool = MINPOOL) {
  const warm = warmMask(img);
  const { lab, comps } = cc(warm, img.w, img.h);
  const big = new Uint8Array(comps.length);
  for (const c of comps) big[c.id] = c.size > minPool ? 1 : 0;
  const pool = new Uint8Array(img.w * img.h);
  for (let i = 0; i < img.w * img.h; i++) if (warm[i] && big[lab[i]]) pool[i] = 1;
  return { pool, warm, lab, comps, big };
}

/** THE REFERENCE. Pool = big warm components. Dead = the dot beads, which sit on
 *  the causeways and are bright blobs any seam segmenter would outline as a
 *  stone. They are NOT inpainted — a transect that touches one is DROPPED, which
 *  costs coverage and invents nothing. */
export function refSubject(ref) {
  const { pool, warm, lab, comps, big } = poolFromWarm(ref);
  const n = ref.w * ref.h;
  /* a DOT is a warm component that is not pool, is compact, and has a bright
   * core. The reference's honeycomb crack glow is also warm-and-not-pool, and it
   * is NOT compact — which is what separates them. */
  const peak = new Float64Array(comps.length);
  for (let i = 0; i < n; i++) {
    if (!warm[i]) continue;
    const Y = lumB(ref.d[i * 4], ref.d[i * 4 + 1], ref.d[i * 4 + 2]);
    if (Y > peak[lab[i]]) peak[lab[i]] = Y;
  }
  const isDot = new Uint8Array(comps.length);
  for (const c of comps) {
    if (big[c.id]) continue;
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    const fill = c.size / (bw * bh), asp = bw / bh;
    isDot[c.id] = (c.size >= 20 && fill >= 0.55 && asp >= 0.5 && asp <= 2.0 && peak[c.id] > 0.25) ? 1 : 0;
  }
  const dot = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (warm[i] && isDot[lab[i]]) dot[i] = 1;
  const dead = dilate(dot, ref.w, ref.h, 3);
  const roi = refRoiMask(ref.w, ref.h);
  return { img: ref, pool, roi, dead, stone: stoneFromHue(ref), meta: { QUAD, nDots: isDot.reduce((s, v) => s + v, 0) } };
}

/** OUR BOARD, dots-off. Pool = big warm components — MEASURED in rvpool.mjs to
 *  leave the cobble mortar alone (78 warm components on the whole render, every
 *  one of them a pool). Dead = the avatar box, knocked out exactly as
 *  ../../dropface/dflib.mjs:66 does it, plus the watermark strike. */
export function oursSubject(ours) {
  const { pool } = poolFromWarm(ours);
  const R = oursRoi(ours);           // dflib's own ROI + avatar knockout
  const n = ours.w * ours.h;
  const dead = new Uint8Array(n);
  /* dflib's oursRoi ZEROES the avatar box in its roi; recover it as `dead` so a
   * transect through the avatar is dropped rather than the board being trimmed */
  const P = ours.P;
  const cxDev = R.cxDev;
  const pc = P.cellWDev[P.midRow];
  const pxDev = cxDev + (P.midCol + 0.5 - P.COLS / 2) * pc;
  const pyDev = P.centresDev[P.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(ours.h - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(ours.w - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      dead[y * ours.w + x] = 1;
  /* the SWOOBZ watermark is struck into the top face of the centre monolith at
   * js/game.js:6279. It is text on stone and a segmenter would outline its
   * letters, so the centre monolith's own footprint is marked dead too. */
  const c0 = Math.round(cxDev - 3.0 * pc), c1 = Math.round(cxDev + 3.0 * pc);
  const r0 = Math.round(P.centresDev[Math.round(P.ROWS * 0.5) - 3]), r1 = Math.round(P.centresDev[Math.round(P.ROWS * 0.5) + 3]);
  for (let y = Math.max(0, r0); y <= Math.min(ours.h - 1, r1); y++)
    for (let x = Math.max(0, c0); x <= Math.min(ours.w - 1, c1); x++) dead[y * ours.w + x] = 1;
  return { img: ours, pool: pool, roi: R.roi, dead, stone: stoneFromHue(ours), meta: { cellWDev: P.cellWDev } };
}

/** THE DOCK. Its pool is WATER, not lava, so the project's warm ruler is exactly
 *  inverted here and is not used. Water is the only strongly CYAN thing in the
 *  frame; the planks, the palms and the sky are not. Stated plainly because this
 *  is the ONE place in this round where the two subjects do not share a rule —
 *  and the dock is a SECOND reference, never pooled with the first. */
export function dockSubject(dock) {
  const n = dock.w * dock.h;
  const wet = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4, t = hsv(dock.d[o], dock.d[o + 1], dock.d[o + 2]);
    wet[i] = (t.h >= 150 && t.h <= 205 && t.s > 0.22) ? 1 : 0;
  }
  const { lab, comps } = cc(wet, dock.w, dock.h);
  const big = new Uint8Array(comps.length);
  for (const c of comps) big[c.id] = c.size > 2000 ? 1 : 0;
  const pool = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (wet[i] && big[lab[i]]) pool[i] = 1;
  /* the dock's ROI: the maze occupies the middle of the frame; the palms and the
   * far islands are not board. Taken as a plain rectangle, declared here. */
  const roi = new Uint8Array(n);
  for (let y = 150; y < 700; y++) for (let x = 60; x < 1230; x++) roi[y * dock.w + x] = 1;
  /* the glowing pellets are the brightest thing on the planks */
  const bright = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    bright[i] = lumB(dock.d[o], dock.d[o + 1], dock.d[o + 2]) > 0.55 ? 1 : 0;
  }
  const dead = dilate(bright, dock.w, dock.h, 4);
  /* the dock's "stone" is the PLANK, and a plank is warm-brown — so the hue rule
   * used on the two lava boards is exactly inverted here and is not reused. */
  const stone = new Uint8Array(n);
  for (let i = 0; i < n; i++) stone[i] = wet[i] ? 0 : 1;
  return { img: dock, pool, roi, dead, stone, meta: {} };
}
