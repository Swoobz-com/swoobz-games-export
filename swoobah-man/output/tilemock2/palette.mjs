/* palette.mjs — value + purity check. Deliberately NOT the pass condition:
 * every number here is a level or a hue, and both gap statistics are RATIOS,
 * so nothing measured here can move the verdict either way.
 *
 *   node output/tilemock2/palette.mjs
 */
import { openPage, loadPixels, lumB, hsv, l2s, s2l, REF } from './lib2.mjs';
import { masks } from './metric.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const out = []; const say = (s) => { out.push(s); console.log(s); };

const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
const roiRef = (w, h) => {
  const m = new Uint8Array(w * h);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) m[y * w + x] = 1;
  }
  return m;
};

const dec = (v) => {
  const a = Float64Array.from(v).sort();
  const b = [];
  for (let k = 0; k < 10; k++) {
    const i0 = Math.floor(k * a.length / 10), i1 = Math.floor((k + 1) * a.length / 10);
    let s = 0, n = 0; for (let i = i0; i < i1; i++) { s += a[i]; n++; }
    b.push(n ? s / n : 0);
  }
  return b;
};

const { browser, page } = await openPage();
for (const [name, path, roiFn] of [
  ['REFERENCE', REF, roiRef],
  ['TILE     ', `${HERE}/TILE-REFSCALE.png`, (w, h) => {
    const m = new Uint8Array(w * h);
    for (let y = 6; y < h - 6; y++) for (let x = 6; x < w - 6; x++) m[y * w + x] = 1;
    return m;
  }],
]) {
  const img = await loadPixels(page, path);
  const roi = roiFn(img.w, img.h);
  const M = masks(img);
  const stoneY = [], lavaY = [], stoneSat = [];
  let cyan = 0, pureBlack = 0, pureWhite = 0, n = 0, maxY = 0, maxHex = '';
  for (let i = 0; i < img.w * img.h; i++) {
    if (!roi[i]) continue;
    const o = i * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    n++;
    const Y = lumB(r, g, b), t = hsv(r, g, b);
    if (Y > maxY) { maxY = Y; maxHex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''); }
    if (t.h >= 165 && t.h <= 195 && t.s > 0.25 && t.v > 0.12) cyan++;
    if (r === 0 && g === 0 && b === 0) pureBlack++;
    if (r === 255 && g === 255 && b === 255) pureWhite++;
    if (M.pool[i]) lavaY.push(Y);
    else if (!M.warm[i]) { stoneY.push(Y); stoneSat.push(t.s); }
  }
  const sd = dec(stoneY), ld = dec(lavaY);
  say(`── ${name} ─────────────────────────────────────────────`);
  say(`  stone deciles (sRGB byte of the linear mean): ${sd.map((v) => String(l2s(v)).padStart(4)).join('')}`);
  say(`  lava  deciles                               : ${ld.map((v) => String(l2s(v)).padStart(4)).join('')}`);
  say(`  stone meanY ${(stoneY.reduce((a, b) => a + b, 0) / stoneY.length).toFixed(4)}` +
      `   lava meanY ${(lavaY.reduce((a, b) => a + b, 0) / lavaY.length).toFixed(4)}`);
  say(`  stone HSV saturation: mean ${(stoneSat.reduce((a, b) => a + b, 0) / stoneSat.length).toFixed(3)}` +
      `   (the cool purple-grey shadow, a desaturated neutral)`);
  say(`  brightest pixel ${maxHex} at Y ${maxY.toFixed(4)}`);
  say(`  PURITY  cyan px ${cyan}   pure #000000 ${pureBlack}   pure #FFFFFF ${pureWhite}   of ${n}`);
  say('');
}
await browser.close();
writeFileSync(`${HERE}/PALETTE.txt`, out.join('\n') + '\n');
void s2l;
