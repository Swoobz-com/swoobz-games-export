/* pack-tiles.mjs — THE TWO WIRED TILES, AS ONE DATA-URI MODULE.
 *
 * WHY A DATA URI AND NOT A LINKED PNG. This game is opened by double-clicking
 * `index.html`. Under `file://` an <img> from disk TAINTS the canvas, and a
 * tainted canvas makes every `getImageData` in the QA suite throw — a linked
 * PNG would silently disable the whole measuring apparatus while the board
 * still looked right. `js/coinsheet.js` and `js/castsheet.js` are data URIs for
 * exactly that reason and this follows them byte for byte.
 *
 * WHAT IT DOES TO THE BYTES, AND WHY THAT IS LOSSLESS. The generated tiles are
 * colour-type 6 (RGBA) with an alpha channel that is 255 everywhere — 16,384
 * bytes per tile of pure waste, and base64 inflates every wasted byte by 4/3.
 * This re-encodes them as colour-type 2 (RGB) and ASSERTS, per pixel, that the
 * alpha it dropped was opaque and that every RGB triple survived the round
 * trip. If either assertion fails it writes the ORIGINAL bytes instead and says
 * so, because stage 1's seam and legibility numbers were measured on these
 * exact pixels and a "smaller" tile that is a different picture would silently
 * invalidate all of them.
 *
 * Usage: node output/lavatiles/pack-tiles.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');

const CRC_T = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Decode a non-interlaced 8-bit PNG to {w,h,ct,px} where px is w*h*channels. */
function decode(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let p = 8, ihdr = null;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      ihdr = { w: data.readUInt32BE(0), h: data.readUInt32BE(4), bd: data[8],
               ct: data[9], comp: data[10], filt: data[11], il: data[12] };
    } else if (type === 'IDAT') idat.push(Buffer.from(data));
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (!ihdr) throw new Error('no IHDR');
  if (ihdr.bd !== 8 || ihdr.il !== 0) throw new Error(`unsupported PNG: bd ${ihdr.bd} interlace ${ihdr.il}`);
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[ihdr.ct];
  if (!ch) throw new Error(`unsupported colour type ${ihdr.ct}`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = ihdr.w * ch;
  const px = Buffer.alloc(ihdr.h * stride);
  let q = 0;
  for (let y = 0; y < ihdr.h; y++) {
    const f = raw[q++];
    const line = raw.subarray(q, q + stride); q += stride;
    const out = px.subarray(y * stride, (y + 1) * stride);
    const prev = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? out[i - ch] : 0;
      const b = prev ? prev[i] : 0;
      const c = (prev && i >= ch) ? prev[i - ch] : 0;
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      } else if (f !== 0) throw new Error(`bad filter ${f} on row ${y}`);
      out[i] = v & 255;
    }
  }
  return { w: ihdr.w, h: ihdr.h, ct: ihdr.ct, ch, px };
}

/** Encode 8-bit RGB (colour type 2), picking the cheapest filter per scanline. */
function encode(w, h, px) {
  const ch = 3, stride = w * ch;
  const raw = Buffer.alloc(h * (stride + 1));
  const cand = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const line = px.subarray(y * stride, (y + 1) * stride);
    const prev = y ? px.subarray((y - 1) * stride, y * stride) : null;
    let bestF = 0, bestSum = Infinity, best = null;
    for (let f = 0; f <= 4; f++) {
      let sum = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= ch ? line[i - ch] : 0;
        const b = prev ? prev[i] : 0;
        const c = (prev && i >= ch) ? prev[i - ch] : 0;
        let v;
        if (f === 0) v = line[i];
        else if (f === 1) v = line[i] - a;
        else if (f === 2) v = line[i] - b;
        else if (f === 3) v = line[i] - ((a + b) >> 1);
        else {
          const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
          v = line[i] - ((pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c));
        }
        v &= 255;
        cand[i] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < bestSum) { bestSum = sum; bestF = f; best = Buffer.from(cand); }
    }
    raw[y * (stride + 1)] = bestF;
    best.copy(raw, y * (stride + 1) + 1);
  }
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const SRC = [
  ['floor', 'TILE-TL-floor-128.png', 'the basalt causeway — the WALKABLE surface, and what the money sits on'],
  ['lava',  'TILE-BL-lava-128.png',  'the molten pool with its cooled-crust islands — the WALL'],
];

const parts = [], report = [];
for (const [key, file] of SRC) {
  const orig = readFileSync(join(HERE, file));
  const a = decode(orig);
  if (a.ct !== 6) throw new Error(`${file}: expected RGBA source, got colour type ${a.ct}`);
  let opaque = true, minA = 255;
  const rgb = Buffer.alloc(a.w * a.h * 3);
  for (let i = 0, j = 0; i < a.px.length; i += 4, j += 3) {
    rgb[j] = a.px[i]; rgb[j + 1] = a.px[i + 1]; rgb[j + 2] = a.px[i + 2];
    if (a.px[i + 3] !== 255) { opaque = false; minA = Math.min(minA, a.px[i + 3]); }
  }
  let out = orig, why = 'ORIGINAL (alpha is not uniform — nothing dropped)';
  if (opaque) {
    const cand = encode(a.w, a.h, rgb);
    const b = decode(cand);
    let same = b.w === a.w && b.h === a.h && b.ct === 2;
    if (same) for (let i = 0; i < rgb.length; i++) if (b.px[i] !== rgb[i]) { same = false; break; }
    if (same && cand.length < orig.length) { out = cand; why = 'RGB re-encode, round-trip verified per pixel'; }
    else if (!same) why = 'ORIGINAL (round trip did not reproduce every pixel)';
    else why = 'ORIGINAL (the RGB re-encode was not smaller)';
  }
  const b64 = out.toString('base64');
  parts.push({ key, b64, file });
  report.push({ file, w: a.w, h: a.h, opaque, minA, origB: orig.length, outB: out.length,
                b64: b64.length, why });
}

const head = `/* lavatiles.js — THE BOARD'S TWO SURFACES, as tiles. Generated; do not hand-edit.
 * Rebuild with: node output/lavatiles/pack-tiles.mjs
 *
 * ${SRC[0][2]}
 * ${SRC[1][2]}
 *
 * Both are 128px and are laid down at a TWO-CELL repeat, which is the one
 * decision in this file: one tile per cell makes every wall block carry an
 * identical crust blob and the pool reads as wallpaper. Two cells is also 1:1
 * with the device on a Pixel 7 (2 cells = 48.4 CSS = 127 device px), so the
 * tile is never upscaled on the phone the board is judged on.
 *
 * A DATA URI, NOT A LINKED FILE, and that is not a preference. This game is
 * opened by double-clicking index.html; under file:// a linked <img> TAINTS the
 * canvas, and a tainted canvas makes every getImageData in the QA suite throw.
 * A linked PNG would look fine and silently switch off the whole measuring
 * apparatus. js/coinsheet.js and js/castsheet.js are data URIs for exactly this
 * reason.
 *
 * BYTES: ${report.map((r) => `${r.file} ${r.origB} -> ${r.outB} (${r.b64} base64)`).join(', ')}.
 */
(function (root) {
  'use strict';
  root.SwoobahLavaTiles = {
    /** the authored tile size, in px — read by nobody, stated for the record */
    SIZE: ${report[0].w},
`;
const body = parts.map((p) => `    ${p.key}: '${'data:image/png;base64,' + p.b64}',`).join('\n');
const tail = `
  };
})(typeof window !== 'undefined' ? window : globalThis);
`;
writeFileSync(join(ROOT, 'js', 'lavatiles.js'), head + body + tail);

for (const r of report) {
  console.log(`${r.file.padEnd(26)} ${r.w}x${r.h}  alpha ${r.opaque ? 'ALL 255' : 'min ' + r.minA}  ` +
              `${r.origB} -> ${r.outB} B  base64 ${r.b64}  ${r.why}`);
}
const total = report.reduce((a, r) => a + r.b64, 0);
console.log(`wrote js/lavatiles.js — ${total} base64 chars, file ${head.length + body.length + tail.length} bytes`);
