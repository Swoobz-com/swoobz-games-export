/* lib.mjs — shared page harness + colour maths for the ONE TILE MOCK.
 *
 * Nothing here generates anything. Chrome is used as a Canvas2D + PNG codec,
 * which is exactly how the rest of this repo already renders (see
 * output/lavatiles/make-tiles.mjs). Zero credits.
 *
 * ALL VALUE MATHS IS IN LINEAR LIGHT. An 8-bit multiply on sRGB-encoded bytes
 * compresses the mid-tones and flattens cracked basalt into mud — the exact
 * failure the brief names. Encode/decode is the sRGB EOTF, not a 2.2 gamma
 * approximation, because the darkest decile of this reference lives in the
 * linear toe where the two differ most (at 8/255 the pure-power form is 22%
 * low).
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';

export const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

export async function openPage() {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text'],
  });
  const page = await browser.newPage();
  await page.goto('about:blank');
  return { browser, page };
}

/** Read an image file off disk into the page as a base64 data URI. */
export function asDataURI(path) {
  const ext = path.toLowerCase().endsWith('.jpg') || path.toLowerCase().endsWith('.jpeg')
    ? 'jpeg' : 'png';
  return `data:image/${ext};base64,` + readFileSync(path).toString('base64');
}

export function writeDataURL(path, dataURL) {
  writeFileSync(path, Buffer.from(dataURL.split(',')[1], 'base64'));
  return path;
}

/* ── colour maths, node side (mirrored in-page where needed) ─────────────── */

export const s2l = (c) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
export const l2s = (v) => {
  v = Math.min(1, Math.max(0, v));
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(c * 255);
};
/** Relative luminance, LINEAR. Rec.709 primaries (what sRGB uses). */
export const lum = (r, g, b) => 0.2126 * s2l(r) + 0.7152 * s2l(g) + 0.0722 * s2l(b);

/** Deciles of a numeric array: returns P0,P10..P90,P100 plus per-bucket means. */
export function deciles(vals) {
  const v = Float64Array.from(vals).sort();
  const at = (q) => {
    if (!v.length) return 0;
    const i = q * (v.length - 1), lo = Math.floor(i), hi = Math.ceil(i);
    return v[lo] + (v[hi] - v[lo]) * (i - lo);
  };
  const P = []; for (let k = 0; k <= 10; k++) P.push(at(k / 10));
  const bucket = [];
  for (let k = 0; k < 10; k++) {
    const a = Math.floor(k * v.length / 10), b = Math.floor((k + 1) * v.length / 10);
    let s = 0, n = 0; for (let i = a; i < b; i++) { s += v[i]; n++; }
    bucket.push(n ? s / n : 0);
  }
  return { P, bucket, n: v.length };
}

/** Mean of an array. */
export const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);

/** sRGB -> HSV-ish: returns {h (deg), s (0..1), v (0..1)} on ENCODED bytes.
 *  Hue/sat are perceptual bookkeeping only; every VALUE number is linear. */
export function hsv(r, g, b) {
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
}

/** Format a decile row for the report. */
export function fmtDeciles(name, d) {
  return name.padEnd(22) + d.bucket.map((y) => String(l2s(y)).padStart(4)).join('');
}
