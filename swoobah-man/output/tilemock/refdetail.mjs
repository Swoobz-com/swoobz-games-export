/* refdetail.mjs — the three numbers the mock actually has to hit:
 *   1. the DOT: core value, falloff radius, and how far its spill carries.
 *   2. the RIM: the bright line where lava meets cold rock (crust island rim,
 *      which is the same lighting event as the causeway lip).
 *   3. the CEILING: the brightest pixel in the whole reference, because
 *      "white-hot" in this image is emphatically not 255.
 *
 * Dot centres are FOUND by local maximum, not typed from memory.
 *
 *   node output/tilemock/refdetail.mjs
 */
import { openPage, asDataURI, lum, l2s, hsv, mean } from './lib.mjs';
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
  const d = c.getImageData(0, 0, img.width, img.height).data;
  return { d: Array.from(d), w: img.width, h: img.height };
}, asDataURI(REF));
await browser.close();

const { d, w, h } = D;
const at = (x, y) => { const o = (y * w + x) * 4; return [d[o], d[o + 1], d[o + 2]]; };
const Y = (x, y) => { const p = at(x, y); return lum(p[0], p[1], p[2]); };

const out = [];
const say = (s) => { out.push(s); console.log(s); };

/* ── 1. global ceiling ──────────────────────────────────────────────────── */
let best = [0, 0, -1];
const hist = new Array(11).fill(0);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const v = Y(x, y);
  if (v > best[2]) best = [x, y, v];
  hist[Math.min(10, Math.floor(v * 10))]++;
}
const bp = at(best[0], best[1]);
say(`CEILING: brightest pixel of the whole reference = #${bp.map(v=>v.toString(16).padStart(2,'0')).join('')}`
  + `  at (${best[0]},${best[1]})  Ylin=${best[2].toFixed(4)}  -> sRGB byte ${l2s(best[2])}`);
say('');
say('WHOLE-IMAGE luminance histogram (linear Y bins of 0.1):');
hist.forEach((n, i) => say(`  Y ${(i/10).toFixed(1)}-${((i+1)/10).toFixed(1)}  ${(100*n/(w*h)).toFixed(2)}%`
  + '  ' + '#'.repeat(Math.round(200 * n / (w * h)))));

/* ── 2. the dot ─────────────────────────────────────────────────────────── */
/* Search a causeway known to carry dots, find local maxima > 0.12 that are
 * separated by >= 8px, then take a radial profile around the strongest. */
const [SX, SY, SW, SH] = [300, 380, 120, 120];
const peaks = [];
for (let y = SY + 3; y < SY + SH - 3; y++) for (let x = SX + 3; x < SX + SW - 3; x++) {
  const v = Y(x, y);
  if (v < 0.12) continue;
  let isMax = true;
  for (let j = -3; j <= 3 && isMax; j++) for (let i = -3; i <= 3; i++) {
    if ((i || j) && Y(x + i, y + j) > v) { isMax = false; break; }
  }
  if (isMax) peaks.push([x, y, v]);
}
peaks.sort((a, b) => b[2] - a[2]);
const merged = [];
for (const p of peaks) {
  if (!merged.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 8)) merged.push(p);
}
say('');
say(`DOT PEAKS found in (${SX},${SY},${SW},${SH}): ${merged.length}`);
merged.slice(0, 6).forEach(p => {
  const c = at(p[0], p[1]);
  say(`  (${p[0]},${p[1]})  #${c.map(v=>v.toString(16).padStart(2,'0')).join('')}  Ylin ${p[2].toFixed(4)}`);
});
if (merged.length >= 2) {
  const sp = [];
  for (let i = 0; i < merged.length; i++) for (let j = i + 1; j < merged.length; j++) {
    sp.push(Math.hypot(merged[i][0] - merged[j][0], merged[i][1] - merged[j][1]));
  }
  sp.sort((a, b) => a - b);
  say(`  nearest-neighbour spacings (px): ${sp.slice(0, 6).map(v => v.toFixed(1)).join(', ')}`);
}
if (merged.length) {
  const [cx, cy] = merged[0];
  say('');
  say(`DOT RADIAL PROFILE about (${cx},${cy}) — mean over the ring at each radius:`);
  say('   r   rgb        Ylin    sat    bar');
  for (let r = 0; r <= 16; r++) {
    const acc = [0, 0, 0]; let n = 0;
    const steps = Math.max(1, Math.round(2 * Math.PI * r));
    for (let s = 0; s < steps; s++) {
      const a = 2 * Math.PI * s / steps;
      const x = Math.round(cx + r * Math.cos(a)), y = Math.round(cy + r * Math.sin(a));
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const p = at(x, y); acc[0] += p[0]; acc[1] += p[1]; acc[2] += p[2]; n++;
    }
    const p = acc.map(v => v / n), yv = lum(p[0], p[1], p[2]);
    say(`  ${String(r).padStart(2)}   #${p.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')}`
      + `  ${yv.toFixed(4)}  ${hsv(p[0],p[1],p[2]).s.toFixed(3)}  ${'#'.repeat(Math.round(yv*60))}`);
  }
}

/* ── 3. the rim: horizontal cut across a crust island in the centre pool ── */
say('');
say('CRUST-ISLAND RIM — horizontal cut at y=358, x 596..688 (3px column average):');
say('   x    rgb        Ylin    bar');
for (let x = 596; x <= 688; x += 1) {
  let r = 0, g = 0, b = 0;
  for (let dy = -1; dy <= 1; dy++) { const p = at(x, 358 + dy); r += p[0]; g += p[1]; b += p[2]; }
  r /= 3; g /= 3; b /= 3;
  const yv = lum(r, g, b);
  say(`  ${String(x).padStart(3)}   #${[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')}`
    + `  ${yv.toFixed(4)}  ${'#'.repeat(Math.round(yv * 60))}`);
}

writeFileSync(`${HERE}/REF-DETAIL.txt`, out.join('\n') + '\n');
