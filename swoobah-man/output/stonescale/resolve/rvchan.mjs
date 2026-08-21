/* rvchan.mjs — FINDING THE CHANNELS. Automatic and declared, so nobody picked
 * them by eye and nobody could have picked the ones that agree with them.
 *
 * PREREG-RESOLVE ① requires THREE OR MORE CHANNELS PER IMAGE, reported
 * separately as well as pooled, "a single channel cannot distinguish a scale gap
 * from a local accident of the art". The rule below is the same rule on both
 * subjects and it never looks at a stone:
 *
 *   1. Along every transect, a RUN is a maximal stretch of not-pool bounded by
 *      pool at BOTH ends. (PREREG ①'s "bounded on both sides by lava".)
 *   2. Two runs on neighbouring transects belong to the same CHANNEL if their
 *      intervals overlap by more than half the shorter one.
 *   3. A channel is admissible if it is at least MINLEN transects long and its
 *      width varies by less than WCV — a band whose width wanders is a junction
 *      or a lava shore, not a causeway.
 *   4. The admissible channels are ranked by LENGTH and the longest are taken.
 *      Length is chosen because it is the one property that has nothing to do
 *      with the stones on the channel.
 */
import { crop } from './rvlib.mjs';

/* A CHANNEL MUST BE AT LEAST THIS MANY TIMES LONGER THAN IT IS WIDE. Chosen in
 * preference to a fixed pixel length because it is SCALE-FREE, which is the one
 * property PREREG ① rests on: a fixed length in px would admit long channels on
 * whichever board happens to be rendered bigger. */
export const MINASPECT = 0.6;
export const MINLENPX = 40;   // px, and it is NOT scale-free — see the caveat in
                              // RESOLVE.txt. Both images' bands are within 2.3x
                              // of each other in px (reference 58-90, ours
                              // 100-133) so this cut is not what decides which
                              // channels either subject offers; it is there to
                              // refuse 15-px slivers, which MINASPECT alone
                              // admits because a sliver can be long and thin.
export const WCV = 0.30;      // coefficient of variation of the band width — a
                              // causeway's width is near-constant along it; a band
                              // whose width wanders by more than this is a junction,
                              // a lava shore or an island, and the reference has
                              // several. MEASURED consequence: at 0.22 the
                              // reference's second-longest "channel" was a strip of
                              // shadowed lava, which the overlay showed at once.
export const WMIN = 10, WMAX = 260;   // px, sane band widths at full image scale
export const STONEMIN = 0.65;         // median share of the band that must be stone

/** transpose an RGBA image (so a vertical channel can use the horizontal path) */
export function transpose(img) {
  const w = img.h, h = img.w;
  const out = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const so = (x * img.w + y) * 4, o = (y * w + x) * 4;
    out.d[o] = img.d[so]; out.d[o + 1] = img.d[so + 1]; out.d[o + 2] = img.d[so + 2]; out.d[o + 3] = 255;
  }
  return out;
}
export function transposeMask(m, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = m[x * h + y];
  return out;
}

const med = (a) => { const v = [...a].sort((p, q) => p - q); return v[v.length >> 1]; };

/**
 * @param pool  Uint8Array over w*h, 1 where lava/water
 * @param roi   Uint8Array over w*h, 1 where the board is (channels must stay inside)
 * Transects are COLUMNS; the channel's long axis is X. Transpose first for the
 * other orientation.
 */
export function findChannels(pool, roi, w, h, stone, opt = {}) {
  const runs = [];                      // per column, list of [y0,y1]
  for (let x = 0; x < w; x++) {
    const list = [];
    let i = 0;
    while (i < h && !pool[i * w + x]) i++;
    while (i < h) {
      while (i < h && pool[i * w + x]) i++;
      if (i >= h) break;
      const s = i;
      while (i < h && !pool[i * w + x]) i++;
      if (i >= h) break;
      /* the whole run must lie inside the ROI, else it is off the board */
      let ok = true;
      for (let y = s; y <= i - 1; y++) if (!roi[y * w + x]) { ok = false; break; }
      const wd = i - s;
      if (ok && wd >= WMIN && wd <= WMAX) list.push([s, i - 1]);
    }
    runs.push(list);
  }
  /* link */
  const id = runs.map((l) => l.map(() => -1));
  const chans = [];
  for (let x = 0; x < w; x++) for (let j = 0; j < runs[x].length; j++) {
    if (id[x][j] >= 0) continue;
    const k = chans.length;
    const members = [];
    let cx = x, cj = j;
    for (;;) {
      id[cx][cj] = k; members.push({ x: cx, y0: runs[cx][cj][0], y1: runs[cx][cj][1] });
      if (cx + 1 >= w) break;
      const [a0, a1] = runs[cx][cj];
      let best = -1, bov = 0;
      for (let t = 0; t < runs[cx + 1].length; t++) {
        if (id[cx + 1][t] >= 0) continue;
        const [b0, b1] = runs[cx + 1][t];
        const ov = Math.min(a1, b1) - Math.max(a0, b0) + 1;
        const shorter = Math.min(a1 - a0 + 1, b1 - b0 + 1);
        if (ov > 0.5 * shorter && ov > bov) { bov = ov; best = t; }
      }
      if (best < 0) break;
      cx += 1; cj = best;
    }
    const fr = members.map((m) => {
      let st = 0, tot = 0;
      for (let y = m.y0; y <= m.y1; y++) { tot++; if (stone[y * w + m.x]) st++; }
      return st / tot;
    });
    const stoneFrac = med(fr);
    const wds = members.map((m) => m.y1 - m.y0 + 1);
    const mw = med(wds);
    const mean = wds.reduce((s, v) => s + v, 0) / wds.length;
    const sd = Math.sqrt(wds.reduce((s, v) => s + (v - mean) ** 2, 0) / wds.length);
    chans.push({ id: k, members, len: members.length, medW: mw, cv: sd / mean, stoneFrac });
  }
  const ok = chans.filter((c) => c.len >= Math.max(MINLENPX, MINASPECT * c.medW) && c.cv <= WCV && c.stoneFrac >= STONEMIN);
  ok.sort((a, b) => b.len - a.len);
  return { all: chans, ok };
}

/** cut the ROI rectangle for one channel, with a margin of 0.6 band widths */
export function channelRect(c, w, h) {
  const x0 = c.members[0].x, x1 = c.members[c.members.length - 1].x;
  let ymin = 1e9, ymax = -1;
  for (const m of c.members) { if (m.y0 < ymin) ymin = m.y0; if (m.y1 > ymax) ymax = m.y1; }
  const pad = Math.round(0.6 * c.medW);
  return {
    x0: Math.max(0, x0), x1: Math.min(w, x1 + 1),
    y0: Math.max(0, ymin - pad), y1: Math.min(h, ymax + 1 + pad),
  };
}

/** the per-transect centre line of a channel, in the RESAMPLED roi's x index */
export function centresFor(c, rect, k, roiW) {
  const out = new Float64Array(roiW).fill(-1);
  for (const m of c.members) {
    const xr = Math.round((m.x - rect.x0) * k);
    if (xr < 0 || xr >= roiW) continue;
    out[xr] = ((m.y0 + m.y1) / 2 - rect.y0) * k;
  }
  /* fill gaps left by rounding */
  let last = -1;
  for (let i = 0; i < roiW; i++) { if (out[i] >= 0) last = out[i]; else if (last >= 0) out[i] = last; }
  last = -1;
  for (let i = roiW - 1; i >= 0; i--) { if (out[i] >= 0) last = out[i]; else if (last >= 0) out[i] = last; }
  return out;
}

export { crop };
