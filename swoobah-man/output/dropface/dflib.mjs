/* dflib.mjs — loading, PNG writing, and the two ROIs. No measurement lives here.
 *
 * The PNG writer is local (node:zlib) rather than grab.mjs's savePng, because
 * every analysis file in this round reads the subjects from disk and must not
 * need a browser; a harness that has to launch Chrome to draw an overlay is a
 * harness that can accidentally re-render its subject.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url));

export function loadSubjects() {
  const S = JSON.parse(readFileSync(join(HERE, 'SUBJECTS.json'), 'utf8'));
  const ours = { w: S.ours.w, h: S.ours.h, d: new Uint8ClampedArray(readFileSync(join(HERE, 'OURS.bin'))), P: S.ours.P };
  const ref = { w: S.ref.w, h: S.ref.h, d: new Uint8ClampedArray(readFileSync(join(HERE, 'REF.bin'))) };
  return { S, ours, ref };
}

/* THE REFERENCE ROI — a VERBATIM copy of output/stones/stones.mjs:621, which is
 * also what output/cracks and output/stones/RECON.txt use ("ROI = the board
 * quad"). stones.mjs is a top-level script, not a module: importing it would run
 * the whole 1119-line measurement. Copied, cited, and re-derived nowhere else. */
export const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };

export function refRoiMask(w, h) {
  const roi = new Uint8Array(w * h);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) roi[y * w + x] = 1;
  }
  return roi;
}
/* the quad's own width — the reference's relative depth profile (stones.mjs:633) */
export const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
  ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
export const QUAD_YMID = (QUAD.yTop + QUAD.yBot) / 2;

/* OUR ROI — built from the projection's OWN ladders handed back by grabOurs, the
 * same construction as stones.mjs:537-559 (INSET 10, avatar box knocked out). */
export function oursRoi(img) {
  const P = img.P, w = img.w, h = img.h;
  const cxDev = (P.colsDev[P.COLS / 2] !== undefined)
    ? P.colsDev[Math.round(P.COLS / 2)] : (P.colsDev[0] + P.colsDev[P.colsDev.length - 1]) / 2;
  const rowOf = new Int32Array(h).fill(-1);
  for (let r = 0; r < P.ROWS; r++) {
    const y0 = Math.max(0, Math.ceil(P.rowsDev[r])), y1 = Math.min(h - 1, Math.floor(P.rowsDev[r + 1]));
    for (let y = y0; y <= y1; y++) rowOf[y] = r;
  }
  const INSET = 10;
  const roi = new Uint8Array(w * h);
  const cellPxRow = new Float64Array(h);
  for (let y = 0; y < h; y++) {
    const r = rowOf[y];
    if (r < 0) continue;
    cellPxRow[y] = P.cellWDev[r];
    const half = (P.COLS / 2) * P.cellWDev[r] - INSET;
    const x0 = Math.max(0, Math.ceil(cxDev - half)), x1 = Math.min(w - 1, Math.floor(cxDev + half));
    for (let x = x0; x <= x1; x++) roi[y * w + x] = 1;
  }
  const pxDev = cxDev + (P.midCol + 0.5 - P.COLS / 2) * P.cellWDev[P.midRow];
  const pyDev = P.centresDev[P.midRow], pc = P.cellWDev[P.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(h - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(w - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      roi[y * w + x] = 0;
  return { roi, rowOf, cellPxRow, cxDev };
}

/* ── PNG (RGBA, no filtering) ────────────────────────────────────────────── */
function crc32(buf) {
  let c, t = crc32.T;
  if (!t) {
    t = crc32.T = new Int32Array(256);
    for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  }
  c = -1;
  for (let i = 0; i < buf.length; i++) c = t[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function writePng(path, img) {
  const { w, h, d } = img;
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(d.buffer, d.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  writeFileSync(path, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}
export function blank(w, h, rgb = [12, 10, 12]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = 255; }
  return { w, h, d };
}
export function crop(img, x0, y0, w, h) {
  const o = blank(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x0 + x, sy = y0 + y;
    if (sx < 0 || sy < 0 || sx >= img.w || sy >= img.h) continue;
    const s = (sy * img.w + sx) * 4, t = (y * w + x) * 4;
    o.d[t] = img.d[s]; o.d[t + 1] = img.d[s + 1]; o.d[t + 2] = img.d[s + 2]; o.d[t + 3] = 255;
  }
  return o;
}
export function nnUp(img, k) {
  const o = blank(img.w * k, img.h * k);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const s = (((y / k) | 0) * img.w + ((x / k) | 0)) * 4, t = (y * o.w + x) * 4;
    o.d[t] = img.d[s]; o.d[t + 1] = img.d[s + 1]; o.d[t + 2] = img.d[s + 2]; o.d[t + 3] = 255;
  }
  return o;
}
export function blit(dst, src, x0, y0) {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const dx = x0 + x, dy = y0 + y;
    if (dx < 0 || dy < 0 || dx >= dst.w || dy >= dst.h) continue;
    const s = (y * src.w + x) * 4, t = (dy * dst.w + dx) * 4;
    dst.d[t] = src.d[s]; dst.d[t + 1] = src.d[s + 1]; dst.d[t + 2] = src.d[s + 2]; dst.d[t + 3] = 255;
  }
}
export const px = (img, x, y, rgb) => {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  const o = (y * img.w + x) * 4;
  img.d[o] = rgb[0]; img.d[o + 1] = rgb[1]; img.d[o + 2] = rgb[2]; img.d[o + 3] = 255;
};

export const median = (a) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
export const quant = (a, q) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); const i = Math.min(b.length - 1, Math.max(0, Math.round(q * (b.length - 1)))); return b[i]; };
export const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
export const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');
