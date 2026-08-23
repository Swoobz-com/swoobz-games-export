/* XL BOARD — shared image + geometry helpers.
 *
 * Everything the mapping solve needs and nothing it does not. Kept out of the
 * game entirely: this is bench tooling, it never ships.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = 'output/boardxl/';

export function loadRaw(name) {
  const meta = JSON.parse(readFileSync(OUT + name + '.json', 'utf8'));
  const data = readFileSync(OUT + name + '.raw');
  return { w: meta.w, h: meta.h, data };
}

/** Nearest-neighbour RGB read, clamped. */
export function px(img, x, y) {
  const xi = x < 0 ? 0 : x >= img.w ? img.w - 1 : x | 0;
  const yi = y < 0 ? 0 : y >= img.h ? img.h - 1 : y | 0;
  const i = (yi * img.w + xi) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2]];
}

export function gray(img, x, y) {
  const c = px(img, x, y);
  return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
}

// ── PNG writer (no dependency; the project already ships zlib) ──────────────
function crc32(buf) {
  let c, t = crc32.t;
  if (!t) {
    t = crc32.t = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c;
    }
  }
  c = -1;
  for (let i = 0; i < buf.length; i++) c = t[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, body) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(body.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), body]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Write an RGBA buffer as a PNG. */
export function writePNG(path, w, h, rgba) {
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;                       // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  writeFileSync(path, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

/** A blank RGBA canvas with a tiny drawing kit (bench diagnostics only). */
export function canvas(w, h) {
  const d = Buffer.alloc(w * h * 4);
  const c = {
    w, h, data: d,
    set(x, y, r, g, b, a = 255) {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = ((y | 0) * w + (x | 0)) * 4;
      const A = a / 255, ia = 1 - A;
      d[i] = r * A + d[i] * ia; d[i + 1] = g * A + d[i + 1] * ia;
      d[i + 2] = b * A + d[i + 2] * ia; d[i + 3] = Math.max(d[i + 3], a);
    },
    blit(img, sx = 0, sy = 0, sw = img.w, sh = img.h, dx = 0, dy = 0, dw = sw, dh = sh) {
      for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
        const c2 = px(img, sx + (x * sw) / dw, sy + (y * sh) / dh);
        c.set(dx + x, dy + y, c2[0], c2[1], c2[2], 255);
      }
    },
    line(x0, y0, x1, y1, r, g, b, a = 255, wd = 1) {
      const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2 + 1;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        for (let oy = -(wd >> 1); oy <= wd >> 1; oy++) for (let ox = -(wd >> 1); ox <= wd >> 1; ox++) {
          c.set(x + ox, y + oy, r, g, b, a);
        }
      }
    },
    disc(cx, cy, rad, r, g, b, a = 255) {
      for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
        if (x * x + y * y <= rad * rad) c.set(cx + x, cy + y, r, g, b, a);
      }
    },
    save(path) { writePNG(path, w, h, d); },
  };
  return c;
}

// ── Homography ──────────────────────────────────────────────────────────────
/** Solve H (3x3, h22 = 1) mapping src[i] -> dst[i] for 4+ point pairs, least squares. */
export function homography(src, dst) {
  const n = src.length;
  const A = [], b = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solveLS(A, b, 8);
  return [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
}

export function applyH(H, x, y) {
  const d = H[2][0] * x + H[2][1] * y + H[2][2];
  return [(H[0][0] * x + H[0][1] * y + H[0][2]) / d, (H[1][0] * x + H[1][1] * y + H[1][2]) / d];
}

export function invertH(H) {
  const [a, b, c] = H[0], [d, e, f] = H[1], [g, h, i] = H[2];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  const M = [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ];
  const s = M[2][2];
  return M.map((r) => r.map((v) => v / s));
}

/** Normal-equations least squares for an over-determined system. */
function solveLS(A, b, n) {
  const N = [], r = [];
  for (let i = 0; i < n; i++) { N.push(new Float64Array(n)); r.push(0); }
  for (let k = 0; k < A.length; k++) {
    const row = A[k];
    for (let i = 0; i < n; i++) {
      r[i] += row[i] * b[k];
      for (let j = 0; j < n; j++) N[i][j] += row[i] * row[j];
    }
  }
  // Gaussian elimination with partial pivoting.
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(N[k][i]) > Math.abs(N[piv][i])) piv = k;
    [N[i], N[piv]] = [N[piv], N[i]]; [r[i], r[piv]] = [r[piv], r[i]];
    const dg = N[i][i];
    for (let j = i; j < n; j++) N[i][j] /= dg;
    r[i] /= dg;
    for (let k = 0; k < n; k++) {
      if (k === i || N[k][i] === 0) continue;
      const f = N[k][i];
      for (let j = i; j < n; j++) N[k][j] -= f * N[i][j];
      r[k] -= f * r[i];
    }
  }
  return r;
}

/** Intersection of the lines through (p0,p1) and (q0,q1). */
export function lineIntersect(p0, p1, q0, q1) {
  const a1 = p1[1] - p0[1], b1 = p0[0] - p1[0], c1 = a1 * p0[0] + b1 * p0[1];
  const a2 = q1[1] - q0[1], b2 = q0[0] - q1[0], c2 = a2 * q0[0] + b2 * q0[1];
  const det = a1 * b2 - a2 * b1;
  return [(b2 * c1 - b1 * c2) / det, (a1 * c2 - a2 * c1) / det];
}

/** Total-least-squares line fit; returns two points on the fitted line. */
export function fitLine(pts) {
  let mx = 0, my = 0;
  for (const p of pts) { mx += p[0]; my += p[1]; }
  mx /= pts.length; my /= pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of pts) {
    const dx = p[0] - mx, dy = p[1] - my;
    sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
  }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ux = Math.cos(th), uy = Math.sin(th);
  return [[mx - ux * 1000, my - uy * 1000], [mx + ux * 1000, my + uy * 1000]];
}

export const MAPSPEC = JSON.parse(readFileSync('characterpacman/mapspec-xl.json', 'utf8'));
export const COLS = MAPSPEC.cols, ROWS = MAPSPEC.rows;
export function cellAt(c, r) {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
  return MAPSPEC.grid_rows[r].charAt(c) === '1' ? 1 : 0;
}
