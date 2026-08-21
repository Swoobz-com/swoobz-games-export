/* sslib.mjs — STONE SCALE round: loading, masks, crops. No verdict lives here.
 *
 * Reads the .bin subjects ssgrab.mjs wrote, so no analysis file in this round
 * ever opens a browser and no rerun can silently measure a different frame.
 * The PNG writer is imported from ../dropface/dflib.mjs for the same reason it
 * is local there (node:zlib, no browser).
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writePng } from '../dropface/dflib.mjs';
import { lumB, hsv, isLavaPx, median, quant } from '../tilemock2/lib2.mjs';

export const HERE = dirname(fileURLToPath(import.meta.url));
export { writePng, lumB, hsv, isLavaPx, median, quant };

export function load() {
  const S = JSON.parse(readFileSync(join(HERE, 'SUBJECTS.json'), 'utf8'));
  const mk = (m, f) => ({ w: m.w, h: m.h, d: new Uint8ClampedArray(readFileSync(join(HERE, f))), P: m.P || null });
  return {
    S,
    oursOn: mk(S.oursOn, 'OURS-DOTSON.bin'),
    oursOff: { ...mk(S.oursOff, 'OURS-DOTSOFF.bin'), P: S.oursOn.P },
    ref: mk(S.ref, 'REF.bin'),
  };
}

/* ── THE REFERENCE ROI — verbatim from ../dropface/dflib.mjs:27 (which is itself
 * a verbatim copy of output/stones/stones.mjs:621). Re-cited, not re-derived. */
export const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };

/** linear luminance plane */
export function lumPlane(img) {
  const n = img.w * img.h, Y = new Float64Array(n);
  for (let i = 0; i < n; i++) { const o = i * 4; Y[i] = lumB(img.d[o], img.d[o + 1], img.d[o + 2]); }
  return Y;
}

/** the project's ONE warm ruler, lib2.mjs:96 — applied per pixel */
export function warmMask(img) {
  const n = img.w * img.h, m = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const o = i * 4; m[i] = isLavaPx(img.d[o], img.d[o + 1], img.d[o + 2]) ? 1 : 0; }
  return m;
}

/** 4-connected components of a binary mask; returns {lab, comps:[{size,x0,y0,x1,y1,cx,cy}]} */
export function cc(mask, w, h) {
  const lab = new Int32Array(w * h).fill(-1);
  const comps = [];
  const stack = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || lab[s] >= 0) continue;
    const id = comps.length;
    let sp = 0; stack[sp++] = s; lab[s] = id;
    let size = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, sx = 0, sy = 0;
    while (sp) {
      const p = stack[--sp], px = p % w, py = (p / w) | 0;
      size++; sx += px; sy += py;
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (py < y0) y0 = py; if (py > y1) y1 = py;
      if (px > 0 && mask[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; stack[sp++] = p - 1; }
      if (px < w - 1 && mask[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; stack[sp++] = p + 1; }
      if (py > 0 && mask[p - w] && lab[p - w] < 0) { lab[p - w] = id; stack[sp++] = p - w; }
      if (py < h - 1 && mask[p + w] && lab[p + w] < 0) { lab[p + w] = id; stack[sp++] = p + w; }
    }
    comps.push({ id, size, x0, y0, x1, y1, cx: sx / size, cy: sy / size });
  }
  return { lab, comps };
}

/** nearest-neighbour zoom of a rect, for LOOKING at */
export function crop(img, x0, y0, x1, y1, z = 1) {
  const w = (x1 - x0) * z, h = (y1 - y0) * z;
  const out = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) {
    const sy = y0 + Math.floor(y / z);
    for (let x = 0; x < w; x++) {
      const sx = x0 + Math.floor(x / z);
      const so = (Math.min(img.h - 1, Math.max(0, sy)) * img.w + Math.min(img.w - 1, Math.max(0, sx))) * 4;
      const o = (y * w + x) * 4;
      out.d[o] = img.d[so]; out.d[o + 1] = img.d[so + 1]; out.d[o + 2] = img.d[so + 2]; out.d[o + 3] = 255;
    }
  }
  return out;
}

/** bilinear sample of a Float64Array plane */
export function samp(P, w, h, x, y) {
  x = Math.min(w - 1.001, Math.max(0, x)); y = Math.min(h - 1.001, Math.max(0, y));
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const a = P[yi * w + xi], b = P[yi * w + xi + 1], c = P[(yi + 1) * w + xi], d = P[(yi + 1) * w + xi + 1];
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
}

export const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');
