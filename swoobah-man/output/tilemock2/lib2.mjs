/* lib2.mjs — image IO + colour maths for the tilemock2 round.
 *
 * Chrome is used purely as a JPEG/PNG codec and a Canvas2D surface (same as
 * output/tilemock and output/lavatiles already do). Zero credits, no network.
 *
 * EVERY value number in this round is LINEAR. The sRGB OETF is applied exactly
 * once, when a buffer is encoded for writing.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';

export const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';

export async function openPage() {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text'],
    protocolTimeout: 600000,
  });
  const page = await browser.newPage();
  await page.goto('about:blank');
  return { browser, page };
}

export function asDataURI(path) {
  const p = path.toLowerCase();
  const ext = p.endsWith('.jpg') || p.endsWith('.jpeg') ? 'jpeg' : 'png';
  return `data:image/${ext};base64,` + readFileSync(path).toString('base64');
}

/** Decode any image file to raw RGBA via Chrome. */
export async function loadPixels(page, path) {
  const r = await page.evaluate(async (uri) => {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = uri;
    });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let s = '';
    const CH = 32768;
    for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
    return { w: img.width, h: img.height, b64: btoa(s) };
  }, asDataURI(path));
  return { w: r.w, h: r.h, d: new Uint8ClampedArray(Buffer.from(r.b64, 'base64')) };
}

/** Encode a raw RGBA buffer to a PNG file via Chrome. */
export async function savePixels(page, path, img) {
  const b64 = Buffer.from(img.d.buffer, img.d.byteOffset, img.d.length).toString('base64');
  const url = await page.evaluate((w, h, b) => {
    const bin = atob(b);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const im = g.createImageData(w, h);
    for (let i = 0; i < im.data.length; i++) im.data[i] = bin.charCodeAt(i);
    g.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  }, img.w, img.h, b64);
  writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
  return path;
}

/* ── colour ─────────────────────────────────────────────────────────────── */
const S2L = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  S2L[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
export const s2l = (b) => S2L[b | 0];
export const l2s = (v) => {
  v = v < 0 ? 0 : v > 1 ? 1 : v;
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(c * 255);
};
export const lumB = (r, g, b) => 0.2126 * S2L[r] + 0.7152 * S2L[g] + 0.0722 * S2L[b];
export const hsv = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 1e-9) {
    if (mx === r) h = 60 * (((g - b) / d) % 6);
    else if (mx === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: mx > 0 ? d / mx : 0, v: mx };
};

/* ── the shared classifier (identical to output/tilemock/refprofile.mjs) ─── */
export const LAVA_Y = 0.09;
export function isLavaPx(r, g, b) {
  const Y = lumB(r, g, b), t = hsv(r, g, b);
  return Y > LAVA_Y && t.h >= 0 && t.h <= 60 && t.s > 0.35;
}

export const median = (a) => {
  if (!a.length) return NaN;
  const v = Float64Array.from(a).sort();
  const i = (v.length - 1) / 2;
  return v.length % 2 ? v[i] : (v[i - 0.5] + v[i + 0.5]) / 2;
};
export const quant = (a, q) => {
  if (!a.length) return NaN;
  const v = Float64Array.from(a).sort();
  const i = q * (v.length - 1), lo = Math.floor(i), hi = Math.ceil(i);
  return v[lo] + (v[hi] - v[lo]) * (i - lo);
};
export const meanOf = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);

/** Exact fractional-coverage box downsample, IN LINEAR LIGHT. */
export function boxDown(img, f) {
  const W = Math.round(img.w / f), H = Math.round(img.h / f);
  const out = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  for (let y = 0; y < H; y++) {
    const sy0 = y * f, sy1 = (y + 1) * f;
    for (let x = 0; x < W; x++) {
      const sx0 = x * f, sx1 = (x + 1) * f;
      let ar = 0, ag = 0, ab = 0, aw = 0;
      for (let j = Math.floor(sy0); j < Math.ceil(sy1); j++) {
        if (j < 0 || j >= img.h) continue;
        const wy = Math.min(j + 1, sy1) - Math.max(j, sy0);
        if (wy <= 0) continue;
        for (let i = Math.floor(sx0); i < Math.ceil(sx1); i++) {
          if (i < 0 || i >= img.w) continue;
          const wx = Math.min(i + 1, sx1) - Math.max(i, sx0);
          if (wx <= 0) continue;
          const w = wx * wy, o = (j * img.w + i) * 4;
          ar += S2L[img.d[o]] * w; ag += S2L[img.d[o + 1]] * w; ab += S2L[img.d[o + 2]] * w;
          aw += w;
        }
      }
      const o = (y * W + x) * 4;
      out.d[o] = l2s(ar / aw); out.d[o + 1] = l2s(ag / aw); out.d[o + 2] = l2s(ab / aw);
      out.d[o + 3] = 255;
    }
  }
  return out;
}

/** Nearest-neighbour magnify by an integer factor. */
export function nnUp(img, k) {
  const W = img.w * k, H = img.h * k;
  const out = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = ((y / k | 0) * img.w + (x / k | 0)) * 4, o = (y * W + x) * 4;
    out.d[o] = img.d[s]; out.d[o + 1] = img.d[s + 1];
    out.d[o + 2] = img.d[s + 2]; out.d[o + 3] = 255;
  }
  return out;
}

export function crop(img, x0, y0, w, h) {
  const out = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = ((y0 + y) * img.w + (x0 + x)) * 4, o = (y * w + x) * 4;
    out.d[o] = img.d[s]; out.d[o + 1] = img.d[s + 1];
    out.d[o + 2] = img.d[s + 2]; out.d[o + 3] = 255;
  }
  return out;
}

export function blank(w, h, rgb = [16, 12, 16]) {
  const out = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  for (let i = 0; i < w * h; i++) {
    out.d[i * 4] = rgb[0]; out.d[i * 4 + 1] = rgb[1];
    out.d[i * 4 + 2] = rgb[2]; out.d[i * 4 + 3] = 255;
  }
  return out;
}

export function blit(dst, src, x0, y0) {
  for (let y = 0; y < src.h; y++) {
    const dy = y0 + y; if (dy < 0 || dy >= dst.h) continue;
    for (let x = 0; x < src.w; x++) {
      const dx = x0 + x; if (dx < 0 || dx >= dst.w) continue;
      const s = (y * src.w + x) * 4, o = (dy * dst.w + dx) * 4;
      dst.d[o] = src.d[s]; dst.d[o + 1] = src.d[s + 1];
      dst.d[o + 2] = src.d[s + 2]; dst.d[o + 3] = 255;
    }
  }
}

/* 5x7 bitmap font, enough for ASCII labels on the contact sheets. */
const FONT = {
  A: '01100100101001111110011001100', B: '11100101011100101011100000000',
};
export function label(img, text, x0, y0, rgb = [230, 220, 225]) {
  /* deliberately crude: 3x5 blocks, uppercase only, for image captions */
  const G = {
    A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'],
    C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'],
    G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'],
    I: ['111', '010', '010', '010', '111'], J: ['001', '001', '001', '101', '010'],
    K: ['101', '110', '100', '110', '101'], L: ['100', '100', '100', '100', '111'],
    M: ['101', '111', '111', '101', '101'], N: ['101', '111', '111', '111', '101'],
    O: ['010', '101', '101', '101', '010'], P: ['110', '101', '110', '100', '100'],
    Q: ['010', '101', '101', '111', '011'], R: ['110', '101', '110', '101', '101'],
    S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'],
    U: ['101', '101', '101', '101', '011'], V: ['101', '101', '101', '101', '010'],
    W: ['101', '101', '111', '111', '101'], X: ['101', '101', '010', '101', '101'],
    Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
    0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'],
    2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '011', '001', '111'],
    4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
    6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '001', '001', '001'],
    8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'],
    ' ': ['000', '000', '000', '000', '000'], '.': ['000', '000', '000', '000', '010'],
    '/': ['001', '001', '010', '100', '100'], '-': ['000', '000', '111', '000', '000'],
    '|': ['010', '010', '010', '010', '010'], ':': ['000', '010', '000', '010', '000'],
    '(': ['001', '010', '010', '010', '001'], ')': ['100', '010', '010', '010', '100'],
    '%': ['101', '001', '010', '100', '101'], '+': ['000', '010', '111', '010', '000'],
    '=': ['000', '111', '000', '111', '000'], 'x': ['000', '101', '010', '101', '000'],
  };
  const S = 2;
  let cx = x0;
  for (const ch of text.toUpperCase()) {
    const g = G[ch] || G[' '];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if (g[r][c] !== '1') continue;
      for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
        const X = cx + c * S + dx, Y = y0 + r * S + dy;
        if (X < 0 || X >= img.w || Y < 0 || Y >= img.h) continue;
        const o = (Y * img.w + X) * 4;
        img.d[o] = rgb[0]; img.d[o + 1] = rgb[1]; img.d[o + 2] = rgb[2]; img.d[o + 3] = 255;
      }
    }
    cx += 4 * S;
  }
}
void FONT;
