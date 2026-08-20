/* bandshow.mjs — the picture a human judges BEFORE the tables: the measured face
 * band painted onto the reference, at the depths where it was measured, beside
 * the raw crop. Reads the same OURS.bin / REF.bin as the run and re-measures
 * nothing that the run did not. */
import { join } from 'node:path';
import { loadSubjects, HERE, refRoiMask, oursRoi, crop, nnUp, blank, blit, writePng, median, f } from './dflib.mjs';
import { prepare, walks, aggregate, segmentsOf, CLASS, FK } from './facedet.mjs';

function run(name, img, roi) {
  const P = prepare(img, roi);
  const bins = new Map();
  for (const b of P.beads) {
    if (!Number.isFinite(b.nn)) continue;
    const k = Math.round(b.y / 40);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(b);
  }
  const pts = [];
  for (const [, g] of bins) if (g.length >= 4) pts.push({ y: median(g.map((q) => q.y)), sp: median(g.map((q) => q.nn)) });
  pts.sort((a, b) => a.y - b.y);
  const n = pts.length;
  const sx = pts.reduce((a, q) => a + q.y, 0), sy = pts.reduce((a, q) => a + q.sp, 0);
  const sxx = pts.reduce((a, q) => a + q.y * q.y, 0), sxy = pts.reduce((a, q) => a + q.y * q.sp, 0);
  const A1 = (n * sxy - sx * sy) / (n * sxx - sx * sx), B1 = (sy - A1 * sx) / n;
  const anchorAt = (y) => Math.max(8, A1 * y + B1);
  const W = walks(img, P, anchorAt);
  const S = W.filter((v) => v.cls === CLASS.SOUTH);
  const ys = W.map((v) => v.y);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const out = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.d) };
  const info = [];
  for (let b = 0; b < 5; b++) {
    const a0 = y0 + (y1 - y0) * b / 5, a1 = y0 + (y1 - y0) * (b + 1) / 5;
    const ws = S.filter((v) => v.y >= a0 && v.y < a1);
    const nn = W.filter((v) => v.cls === CLASS.NORTH && v.y >= a0 && v.y < a1);
    const aS = aggregate(ws), aN = aggregate(nn);
    const face = aS.depth / (aN.depth || 1e-9) >= FK.PAIR_RATIO && aS.depth >= FK.TROUGH_MIN && Number.isFinite(aS.h);
    info.push({ a0, a1, h: face ? aS.h : 0, n: ws.length });
    if (!face) continue;
    /* CLAMPED TO THE WALK'S OWN LENGTH. The height is the BIN's aggregate; an
     * individual walk on a thin sliver of stone may be shorter than that, and
     * painting the bin height along it would draw the band out over the lava —
     * which is a drawing bug, not a measurement one, and it was visible on the
     * first render of this picture. */
    for (const v of ws) for (let s = 0; s <= Math.min(aS.h, v.S); s += 0.4) {
      const x = Math.round(v.x + v.n[0] * s), y = Math.round(v.y + v.n[1] * s);
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
      const o = (y * img.w + x) * 4;
      /* a translucent tint, so the art underneath stays readable */
      out.d[o] = Math.min(255, out.d[o] * 0.55 + 0.45 * 90);
      out.d[o + 1] = Math.min(255, out.d[o + 1] * 0.55 + 0.45 * 255);
      out.d[o + 2] = Math.min(255, out.d[o + 2] * 0.55 + 0.45 * 130);
    }
  }
  void segmentsOf;
  return { out, info, name };
}

const { ours, ref } = loadSubjects();
const R = run('REFERENCE', ref, refRoiMask(ref.w, ref.h));
const O = run('OURS', ours, oursRoi(ours).roi);
for (const r of [R, O]) console.log(r.name, r.info.map((i) => `${Math.round(i.a0)}-${Math.round(i.a1)}:h=${f(i.h, 1)}(n${i.n})`).join('  '));

const AT = [[560, 430, 200, 130], [180, 470, 200, 130], [860, 380, 200, 130]];
const sheet = blank(AT.length * (200 * 4 + 8), 2 * 130 * 4 + 8);
AT.forEach((a, i) => {
  blit(sheet, nnUp(crop(ref, a[0], a[1], a[2], a[3]), 4), i * (200 * 4 + 8), 0);
  blit(sheet, nnUp(crop(R.out, a[0], a[1], a[2], a[3]), 4), i * (200 * 4 + 8), 130 * 4 + 8);
});
writePng(join(HERE, 'REF-BAND.png'), sheet);
const AT2 = [[300, 1500, 300, 200], [180, 1150, 300, 200]];
const s2 = blank(AT2.length * (300 * 3 + 8), 2 * 200 * 3 + 8);
AT2.forEach((a, i) => {
  blit(s2, nnUp(crop(ours, a[0], a[1], a[2], a[3]), 3), i * (300 * 3 + 8), 0);
  blit(s2, nnUp(crop(O.out, a[0], a[1], a[2], a[3]), 3), i * (300 * 3 + 8), 200 * 3 + 8);
});
writePng(join(HERE, 'OURS-BAND.png'), s2);
console.log('wrote REF-BAND.png OURS-BAND.png');
