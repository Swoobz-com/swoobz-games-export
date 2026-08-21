/* rvmeasure.mjs — one subject -> its channels -> their counts -> their overlays.
 * Shared by the driver so the reference, our board and the dock go through one
 * function. Reads only the .bin subjects. Opens no browser.
 */
import { join } from 'node:path';
import { findChannels, channelRect, centresFor, transpose, transposeMask } from './rvchan.mjs';
import { measureStrip, resample, stat } from './rvcount.mjs';
import { PARAMS } from './rvseg.mjs';

/* the fewest surviving transects a channel may be reported on. The reference's
 * dot beads sit ON its causeways and a transect that touches one is DROPPED, so
 * on the reference this is the binding constraint and on our board (dots off) it
 * never binds. Stated because it is an asymmetry in COVERAGE, not in rule. */
export const MINTRANSECT = 20;
import { crop, writePng, HERE, median } from './rvlib.mjs';
import { panel, sheet } from './rvdraw.mjs';

/** resample a full-image mask the same way rvcount resamples the image */
function maskResample(m, w, h, rect, k, W, H) {
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const sy = Math.min(h - 1, Math.max(0, Math.round(rect.y0 + y / k)));
    for (let x = 0; x < W; x++) {
      const sx = Math.min(w - 1, Math.max(0, Math.round(rect.x0 + x / k)));
      out[y * W + x] = m[sy * w + sx];
    }
  }
  return out;
}

/**
 * @param S  {img,pool,roi,dead} from rvsubj
 * @param orient 'H' (transects are columns) or 'V' (transects are rows)
 * @param take how many channels to keep
 */
export function measureSubject(S, orient, take, tag) {
  let img = S.img, pool = S.pool, roi = S.roi, dead = S.dead, stone = S.stone;
  let w = img.w, h = img.h;
  if (orient === 'V') {
    img = transpose(img);
    const nw = img.w, nh = img.h;
    pool = transposeMask(pool, nw, nh); roi = transposeMask(roi, nw, nh); dead = transposeMask(dead, nw, nh); stone = transposeMask(stone, nw, nh);
    w = nw; h = nh;
  }
  const F = findChannels(pool, roi, w, h, stone);
  const out = [];
  const rejected = [];
  for (const c of F.ok) {
    if (out.length >= take) break;
    const rect = channelRect(c, w, h);
    const sub = crop(img, rect.x0, rect.y0, rect.x1, rect.y1, 1);
    const k = PARAMS.BANDPX / c.medW;
    const rs = resample(sub, k);
    const dsub = maskResample(dead, w, h, rect, k, rs.w, rs.h);
    const centres = centresFor(c, rect, k, rs.w);
    const M = measureStrip(rs, { minPool: Math.max(60, Math.round(400 * k * k / 4)), centres, dead: dsub });
    const nW = M.rows.map((r) => r.nW), nT = M.rows.map((r) => r.nT);
    if (M.rows.length < MINTRANSECT) { rejected.push({ len: c.len, medW: c.medW, n: M.rows.length }); continue; }
    out.push({
      tag: `${tag}-${orient}${out.length + 1}`,
      orient, rect, srcLen: c.len, srcMedW: c.medW, cv: c.cv, stoneFrac: c.stoneFrac, k,
      nTransect: M.rows.length,
      W: stat(nW), T: stat(nT),
      bandPx: median(M.rows.map((r) => r.width)),
      strip: rs, M,
    });
  }
  return { channels: out, nFound: F.ok.length, nAll: F.all.length, rejected };
}

export function writeOverlays(chans, file, opt = {}) {
  const z = opt.z || 2;
  const ps = [], cs = [];
  for (const c of chans) {
    ps.push(panel(c.strip, c.M, { z, every: opt.every || 60, arm: opt.arm || 'W' }));
    cs.push(`${c.tag}  src band ${c.srcMedW.toFixed(1)}px x${c.k.toFixed(2)} -> ${c.bandPx.toFixed(0)}px   `
      + `n=${c.nTransect}  STONES ACROSS: median ${(opt.arm === 'T' ? c.T.med : c.W.med).toFixed(2)} `
      + `[${(opt.arm === 'T' ? c.T.p25 : c.W.p25).toFixed(1)},${(opt.arm === 'T' ? c.T.p75 : c.W.p75).toFixed(1)}]`);
  }
  const sh = sheet(ps, cs);
  writePng(join(HERE, file), sh);
  return { file, w: sh.w, h: sh.h };
}
