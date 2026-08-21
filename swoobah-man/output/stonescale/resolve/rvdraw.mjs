/* rvdraw.mjs — THE OVERLAYS. PREREG-RESOLVE ② calls these the deliverable, not
 * a courtesy: "the numbers in this round are worth nothing until a human can see
 * what the machine counted."
 *
 * Every COUNTED region is outlined. Every region the instrument DROPPED as lava
 * is outlined in a different colour, so a reader can see the rejections too — an
 * overlay that only shows what was kept hides exactly the failure that matters.
 * The two band edges are drawn, because "stones per channel width" is a ratio to
 * something and that something has to be visible.
 */
import { blank, blit, px, line, text, crop } from './rvlib.mjs';

export const COL = {
  keep: [90, 255, 120],       // outline of a COUNTED stone
  lava: [80, 150, 255],       // outline of a region DROPPED as lava
  edge: [255, 220, 60],       // the two channel edges
  tran: [255, 60, 200],       // a drawn transect
  dead: [255, 255, 255],
};

/** boundaries of a label plane: a pixel whose right or lower neighbour differs */
export function outline(img, lab, w, h, isLava, z, ox, oy) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, k = lab[p];
    if (k < 0) continue;
    let b = false;
    if (x + 1 < w && lab[p + 1] !== k) b = true;
    if (y + 1 < h && lab[p + w] !== k) b = true;
    if (x + 1 >= w || y + 1 >= h) b = false;
    if (!b) continue;
    const c = isLava && isLava[k] ? COL.lava : COL.keep;
    for (let a = 0; a < z; a++) for (let bb = 0; bb < z; bb++)
      px(img, ox + x * z + a, oy + y * z + bb, c);
  }
}

/**
 * One overlay panel: the strip magnified z times with every region outlined.
 * `rows` are measureStrip's transects; every `every`-th one is drawn in magenta
 * with its own count printed, so the median in the report is checkable by eye
 * against the picture rather than trusted.
 */
export function panel(strip, M, opt = {}) {
  const z = opt.z || 4, every = opt.every || 40;
  const pad = opt.pad || 30;
  const W = strip.w * z, H = strip.h * z;
  const img = blank(W, H + pad, [10, 10, 12]);
  for (let y = 0; y < strip.h; y++) for (let x = 0; x < strip.w; x++) {
    const so = (y * strip.w + x) * 4;
    for (let a = 0; a < z; a++) for (let b = 0; b < z; b++)
      px(img, x * z + a, y * z + b, [strip.d[so], strip.d[so + 1], strip.d[so + 2]]);
  }
  /* EVERYTHING OUTSIDE THE COUNTED BAND IS DARKENED, so a reader never has to
   * guess which part of the picture the count is a count of. */
  {
    const inBand = new Uint8Array(M.w * M.h);
    for (const r of M.rows) for (let y = r.y0; y <= r.y1; y++) inBand[y * M.w + r.x] = 1;
    for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
      if (inBand[y * M.w + x]) continue;
      for (let a = 0; a < z; a++) for (let b = 0; b < z; b++) {
        const o = ((y * z + b) * img.w + (x * z + a)) * 4;
        img.d[o] = img.d[o] * 0.34; img.d[o + 1] = img.d[o + 1] * 0.34; img.d[o + 2] = img.d[o + 2] * 0.34;
      }
    }
  }
  outline(img, opt.arm === 'T' ? M.labT : M.labW, M.w, M.h,
    opt.arm === 'T' ? M.lavaT : M.lavaW, z, 0, 0);
  /* the two channel edges */
  for (const r of M.rows) {
    for (let a = 0; a < z; a++) {
      px(img, r.x * z + a, r.y0 * z, COL.edge);
      px(img, r.x * z + a, r.y1 * z + z - 1, COL.edge);
    }
  }

  /* every Nth transect, drawn, with its own count */
  let k = 0;
  for (const r of M.rows) {
    if (k++ % every) continue;
    const n = opt.arm === 'T' ? r.nT : r.nW;
    line(img, r.x * z + (z >> 1), r.y0 * z, r.x * z + (z >> 1), r.y1 * z + z - 1, COL.tran);
    text(img, String(n), Math.max(0, r.x * z - 4), H + 6, COL.tran, 2);
  }
  if (opt.label) text(img, opt.label, 6, 6, [255, 255, 255], 2);
  return img;
}

/** stack panels with a caption strip above each */
export function sheet(panels, captions, gap = 14) {
  const CAPH = 24;
  const w = Math.max(...panels.map((p) => p.w));
  const h = panels.reduce((s, p) => s + p.h + CAPH + gap, gap);
  const img = blank(w + 2 * gap, h, [10, 10, 12]);
  let y = gap;
  panels.forEach((p, i) => {
    text(img, captions[i] || '', gap, y + 6, [235, 235, 240], 2);
    y += CAPH;
    blit(img, p, gap, y);
    y += p.h + gap;
  });
  return img;
}

export { crop };
