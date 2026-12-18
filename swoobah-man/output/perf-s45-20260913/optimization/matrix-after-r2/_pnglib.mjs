/* S45 round 3 — shared pixel helpers for the visual instruments (PNG writer, diff stats, heat map, crops). */
import { deflateSync } from 'node:zlib';
const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;

/* ── PNG writer (RGBA8, filter 0) — no dependency ────────────────────────────────────────── */
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc32(buf) { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'ascii'), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
export function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/* ── pixel arithmetic ────────────────────────────────────────────────────────────────────── */
export function diffStats(a, b, W, H) {
  let diff = 0, sumAbs = 0; const maxD = [0, 0, 0, 0]; let x0 = W, y0 = H, x1 = -1, y1 = -1;
  const heat = Array.from({ length: 8 }, () => new Array(8).fill(0));
  for (let i = 0; i < a.length; i += 4) {
    let d = false;
    for (let c = 0; c < 4; c++) { const dd = Math.abs(a[i + c] - b[i + c]); if (dd) { d = true; sumAbs += dd; if (dd > maxD[c]) maxD[c] = dd; } }
    if (!d) continue;
    diff++;
    const p = i >> 2, x = p % W, y = (p / W) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    heat[Math.min(7, (y * 8 / H) | 0)][Math.min(7, (x * 8 / W) | 0)]++;
  }
  return { differing: diff, total: W * H, pct: r3(100 * diff / (W * H)), maxDelta: { R: maxD[0], G: maxD[1], B: maxD[2], A: maxD[3] }, maxAny: Math.max(...maxD),
    meanAbsOverDiffering: diff ? r2(sumAbs / diff / 4) : 0, bbox: diff ? [x0, y0, x1, y1] : null, heat8x8: heat };
}
/** full-res heat map: black = same; magnitude of the largest channel delta in a yellow->red ramp, amplified x8 */
export function heatmapPng(a, b, W, H) {
  const o = Buffer.alloc(W * H * 4);
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3]));
    const v = Math.min(255, d * 8);
    o[i] = d ? 255 : 12; o[i + 1] = d ? Math.max(0, 255 - v) : 12; o[i + 2] = d ? 0 : 12; o[i + 3] = 255;
  }
  return png(W, H, o);
}
/** crop [x,y,w,h] of an RGBA buffer, upscaled nearest x`k` */
export function crop(buf, W, H, x, y, w, h, k) {
  const o = Buffer.alloc(w * k * h * k * 4);
  for (let yy = 0; yy < h * k; yy++) for (let xx = 0; xx < w * k; xx++) {
    const sx = Math.min(W - 1, Math.max(0, x + ((xx / k) | 0))), sy = Math.min(H - 1, Math.max(0, y + ((yy / k) | 0)));
    const si = (sy * W + sx) * 4, di = (yy * w * k + xx) * 4;
    o[di] = buf[si]; o[di + 1] = buf[si + 1]; o[di + 2] = buf[si + 2]; o[di + 3] = 255;
  }
  return o;
}
/** side-by-side: HEAD | NEW | |delta| x32, each `w x h` at x`k`, 4 px gutter */
export function sideBySide(a, b, W, H, x, y, w, h, k) {
  const A = crop(a, W, H, x, y, w, h, k), B = crop(b, W, H, x, y, w, h, k);
  const cw = w * k, ch = h * k, gut = 4, TW = cw * 3 + gut * 2;
  const o = Buffer.alloc(TW * ch * 4, 0); for (let i = 3; i < o.length; i += 4) o[i] = 255;
  for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) {
    const si = (yy * cw + xx) * 4;
    let di = (yy * TW + xx) * 4; o[di] = A[si]; o[di + 1] = A[si + 1]; o[di + 2] = A[si + 2];
    di = (yy * TW + xx + cw + gut) * 4; o[di] = B[si]; o[di + 1] = B[si + 1]; o[di + 2] = B[si + 2];
    const d = Math.min(255, 32 * Math.max(Math.abs(A[si] - B[si]), Math.abs(A[si + 1] - B[si + 1]), Math.abs(A[si + 2] - B[si + 2])));
    di = (yy * TW + xx + 2 * (cw + gut)) * 4; o[di] = d; o[di + 1] = d; o[di + 2] = d;
  }
  return png(TW, ch, o);
}
/** the 4x4-block with the most differing pixels -> a crop window centred on it */
export function worstWindow(a, b, W, H, w, h) {
  const bs = 16, cols = Math.ceil(W / bs), rows = Math.ceil(H / bs), cnt = new Int32Array(cols * rows);
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2] && a[i + 3] === b[i + 3]) continue;
    const p = i >> 2, x = p % W, y = (p / W) | 0; cnt[((y / bs) | 0) * cols + ((x / bs) | 0)]++;
  }
  let best = 0, bi = -1; for (let i = 0; i < cnt.length; i++) if (cnt[i] > best) { best = cnt[i]; bi = i; }
  if (bi < 0) return null;
  const cx = (bi % cols) * bs + bs / 2, cy = ((bi / cols) | 0) * bs + bs / 2;
  return [Math.max(0, Math.min(W - w, Math.round(cx - w / 2))), Math.max(0, Math.min(H - h, Math.round(cy - h / 2))), w, h, best];
}

