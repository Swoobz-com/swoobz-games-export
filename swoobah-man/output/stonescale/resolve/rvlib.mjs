/* rvlib.mjs — RESOLUTION round: loading, masks, crops, overlay drawing.
 * NO VERDICT LIVES HERE. Every analysis file reads the .bin subjects rvgrab.mjs
 * wrote, so no analysis file opens a browser and no rerun can silently measure a
 * different frame. The PNG writer is imported from ../../dropface/dflib.mjs for
 * exactly the reason it is local there (node:zlib, no browser).
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writePng, QUAD, quadW, refRoiMask, oursRoi } from '../../dropface/dflib.mjs';
import { lumB, hsv, isLavaPx, median, quant } from '../../tilemock2/lib2.mjs';

export const HERE = dirname(fileURLToPath(import.meta.url));
export { writePng, lumB, hsv, isLavaPx, median, quant, QUAD, quadW, refRoiMask, oursRoi };

export function load() {
  const S = JSON.parse(readFileSync(join(HERE, 'SUBJECTS.json'), 'utf8'));
  const mk = (m, f) => ({ w: m.w, h: m.h, d: new Uint8ClampedArray(readFileSync(join(HERE, f))), P: m.P || null });
  return {
    S,
    oursOn: mk(S.oursOn, 'OURS-DOTSON.bin'),
    oursOff: { ...mk(S.oursOff, 'OURS-DOTSOFF.bin'), P: S.oursOn.P },
    ref: mk(S.ref, 'REF.bin'),
    dock: mk(S.dock, 'DOCK.bin'),
  };
}

export const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

/* ── planes ─────────────────────────────────────────────────────────────── */

/** linear luminance plane */
export function lumPlane(img) {
  const n = img.w * img.h, Y = new Float64Array(n);
  for (let i = 0; i < n; i++) { const o = i * 4; Y[i] = lumB(img.d[o], img.d[o + 1], img.d[o + 2]); }
  return Y;
}

/** the project's ONE warm ruler (../../tilemock2/lib2.mjs isLavaPx), per pixel */
export function warmMask(img) {
  const n = img.w * img.h, m = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const o = i * 4; m[i] = isLavaPx(img.d[o], img.d[o + 1], img.d[o + 2]) ? 1 : 0; }
  return m;
}

/** binary dilation by a square of radius r */
export function dilate(m, w, h, r) {
  if (r <= 0) return m;
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w && m[y * w + xx]) { v = 1; break; } }
    a[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h && a[yy * w + x]) { v = 1; break; } }
    b[y * w + x] = v;
  }
  return b;
}

/** 4-connected components of a binary mask */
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

/* ── pictures ───────────────────────────────────────────────────────────── */

/** nearest-neighbour zoom of a rect, for LOOKING at */
export function crop(img, x0, y0, x1, y1, z = 1) {
  const w = Math.round((x1 - x0) * z), h = Math.round((y1 - y0) * z);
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

/** box-average downsample by an arbitrary real factor k > 1 (k = src/dst) */
export function boxDown(img, k) {
  const w = Math.max(1, Math.round(img.w / k)), h = Math.max(1, Math.round(img.h / k));
  const out = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) {
    const sy0 = Math.floor(y * k), sy1 = Math.min(img.h, Math.max(sy0 + 1, Math.floor((y + 1) * k)));
    for (let x = 0; x < w; x++) {
      const sx0 = Math.floor(x * k), sx1 = Math.min(img.w, Math.max(sx0 + 1, Math.floor((x + 1) * k)));
      let r = 0, g = 0, b = 0, n = 0;
      for (let sy = sy0; sy < sy1; sy++) for (let sx = sx0; sx < sx1; sx++) {
        const so = (sy * img.w + sx) * 4; r += img.d[so]; g += img.d[so + 1]; b += img.d[so + 2]; n++;
      }
      const o = (y * w + x) * 4;
      out.d[o] = r / n; out.d[o + 1] = g / n; out.d[o + 2] = b / n; out.d[o + 3] = 255;
    }
  }
  return out;
}

export function blank(w, h, rgb = [12, 12, 14]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = 255; }
  return { w, h, d };
}

export function blit(dst, src, ox, oy) {
  for (let y = 0; y < src.h; y++) {
    const dy = oy + y; if (dy < 0 || dy >= dst.h) continue;
    for (let x = 0; x < src.w; x++) {
      const dx = ox + x; if (dx < 0 || dx >= dst.w) continue;
      const so = (y * src.w + x) * 4, dofs = (dy * dst.w + dx) * 4;
      dst.d[dofs] = src.d[so]; dst.d[dofs + 1] = src.d[so + 1];
      dst.d[dofs + 2] = src.d[so + 2]; dst.d[dofs + 3] = 255;
    }
  }
}

export function px(img, x, y, rgb) {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  const o = (y * img.w + x) * 4;
  img.d[o] = rgb[0]; img.d[o + 1] = rgb[1]; img.d[o + 2] = rgb[2]; img.d[o + 3] = 255;
}

export function line(img, x0, y0, x1, y1, rgb) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) px(img, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), rgb);
}

export function rect(img, x0, y0, x1, y1, rgb) {
  line(img, x0, y0, x1, y0, rgb); line(img, x0, y1, x1, y1, rgb);
  line(img, x0, y0, x0, y1, rgb); line(img, x1, y0, x1, y1, rgb);
}

/* a 5x7 bitmap font, so a plate can label itself without a browser */
const GLYPH = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '01100', '11000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  'x': ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  'C': ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  'G': ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  'I': ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  'J': ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  'W': ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  'Z': ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
};
export function text(img, s, x0, y0, rgb, sc = 2) {
  let x = x0;
  for (const ch of String(s).toUpperCase()) {
    const g = GLYPH[ch] || GLYPH[' '];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++)
      if (g[r][c] === '1') for (let a = 0; a < sc; a++) for (let b = 0; b < sc; b++)
        px(img, x + c * sc + a, y0 + r * sc + b, rgb);
    x += 6 * sc;
  }
  return x;
}
