/* refscale.mjs — how big is ONE CELL in the reference, in pixels?
 *
 * Every tile-unit constant in mock.mjs (lip tau, dot sigma, cobble pitch) was
 * derived by dividing a measurement in reference pixels by an ASSUMED cell size
 * of 46px. If that assumption is wrong every one of them is wrong by the same
 * ratio, so it gets measured: run-lengths of stone and of lava along scanlines
 * through the maze, and the dot pitch, which together pin the scale.
 *
 *   node output/tilemock/refscale.mjs
 */
import { openPage, asDataURI, lum, hsv } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';

const { browser, page } = await openPage();
const D = await page.evaluate(async (uri) => {
  const img = await new Promise((r, j) => {
    const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = uri;
  });
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  return { d: Array.from(c.getImageData(0, 0, img.width, img.height).data),
           w: img.width, h: img.height };
}, asDataURI(REF));
await browser.close();

const { d, w, h } = D;
const at = (x, y) => { const o = (y * w + x) * 4; return [d[o], d[o + 1], d[o + 2]]; };
const isLava = (x, y) => {
  const [r, g, b] = at(x, y);
  const Y = lum(r, g, b), t = hsv(r, g, b);
  return Y > 0.09 && t.h >= 0 && t.h <= 60 && t.s > 0.35;
};

const out = [];
const say = (s) => { out.push(s); console.log(s); };

/* runs along horizontal scanlines through the maze interior */
const runs = { lava: [], stone: [] };
for (let y = 140; y <= 520; y += 10) {
  let cur = isLava(260, y) ? 'lava' : 'stone', len = 0;
  for (let x = 260; x < 940; x++) {
    const k = isLava(x, y) ? 'lava' : 'stone';
    if (k === cur) len++;
    else { if (len >= 4) runs[cur].push(len); cur = k; len = 1; }
  }
}
for (let x = 300; x <= 900; x += 12) {
  let cur = isLava(x, 140) ? 'lava' : 'stone', len = 0;
  for (let y = 140; y < 520; y++) {
    const k = isLava(x, y) ? 'lava' : 'stone';
    if (k === cur) len++;
    else { if (len >= 4) runs[cur].push(len); cur = k; len = 1; }
  }
}
const hist = (a, lo, hi, bw) => {
  const bins = {};
  for (const v of a) { const b = Math.floor(v / bw) * bw; bins[b] = (bins[b] || 0) + 1; }
  return Object.entries(bins).map(([k, v]) => [+k, v]).sort((p, q) => p[0] - q[0])
    .filter(([k]) => k >= lo && k <= hi);
};
for (const k of ['lava', 'stone']) {
  say(`${k.toUpperCase()} run-lengths (px), n=${runs[k].length}, histogram bin 8:`);
  for (const [b, n] of hist(runs[k], 0, 260, 8)) {
    say(`  ${String(b).padStart(4)}-${String(b + 7).padStart(3)}  ${String(n).padStart(4)}  ${'#'.repeat(Math.min(90, n))}`);
  }
  const s = runs[k].slice().sort((a, b) => a - b);
  say(`  median ${s[Math.floor(s.length / 2)]}   p25 ${s[Math.floor(s.length * 0.25)]}   p75 ${s[Math.floor(s.length * 0.75)]}`);
  say('');
}

/* dot pitch: peaks along a known dot corridor */
const peaks = [];
for (let y = 90; y < 640; y++) for (let x = 130; x < 1150; x++) {
  const [r, g, b] = at(x, y); const Y = lum(r, g, b);
  if (Y < 0.30) continue;
  let mx = true;
  for (let j = -3; j <= 3 && mx; j++) for (let i = -3; i <= 3; i++) {
    if ((i || j)) { const p = at(x + i, y + j); if (lum(p[0], p[1], p[2]) > Y) { mx = false; break; } }
  }
  if (mx) peaks.push([x, y]);
}
const merged = [];
for (const p of peaks) if (!merged.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 6)) merged.push(p);
const nn = merged.map(p => {
  let b = 1e9;
  for (const q of merged) if (q !== p) b = Math.min(b, Math.hypot(q[0] - p[0], q[1] - p[1]));
  return b;
}).filter(v => v < 60).sort((a, b) => a - b);
say(`DOT-LIKE PEAKS (Y>0.30, local max): ${merged.length}`);
say(`  nearest-neighbour pitch  median ${nn[Math.floor(nn.length / 2)].toFixed(1)}px`
  + `   p25 ${nn[Math.floor(nn.length * 0.25)].toFixed(1)}   p75 ${nn[Math.floor(nn.length * 0.75)].toFixed(1)}`);

writeFileSync(`${HERE}/REF-SCALE.txt`, out.join('\n') + '\n');
