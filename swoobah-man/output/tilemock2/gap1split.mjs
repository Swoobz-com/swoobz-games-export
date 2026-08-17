/* gap1split.mjs — an ADVERSARIAL split of the gap-1 result. No parameter is
 * touched and no threshold moves; this can only weaken the tile's claim.
 *
 * The worry: a cobble sitting 3 px from lava has a steep spill gradient across
 * it, so it would score a high lit/shadow ratio even if it were perfectly flat.
 * If gap 1 passes only because of cobbles near the lava, then the tile has
 * spill and NOT per-stone shading, and the honest verdict is CLOSED.
 *
 * So: the same single measurement, split by each cobble's distance from the
 * lava, and again with every lava-touching region thrown away.
 *
 *   node output/tilemock2/gap1split.mjs
 */
import { openPage, loadPixels, median, quant, REF } from './lib2.mjs';
import { masks, cobbles, edt, median as med } from './metric.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const BAR = JSON.parse(readFileSync(`${HERE}/REF-BAR.json`, 'utf8'));
const L = BAR.L;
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
const roiBox = (w, h) => {
  const m = new Uint8Array(w * h);
  for (let y = 6; y < h - 6; y++) for (let x = 6; x < w - 6; x++) m[y * w + x] = 1;
  return m;
};

say('GAP 1 SPLIT BY DISTANCE FROM LAVA — same frozen axis, same regions,');
say('no parameter touched. The question: is the shading a property of the');
say('STONES, or only of the spill gradient near the pools?');
say('');
say(`  frozen axis L = (${L[0].toFixed(3)}, ${L[1].toFixed(3)})   bar = 1.100`);
say('');

const { browser, page } = await openPage();
for (const [name, path, roiFn] of [
  ['REFERENCE', REF, roiRef],
  ['TILE', `${HERE}/TILE-REFSCALE.png`, roiBox],
  ['CONTROL (flat)', `${HERE}/CONTROL-REFSCALE.png`, roiBox],
]) {
  const img = await loadPixels(page, path);
  const w = img.w;
  const roi = roiFn(img.w, img.h);
  const M = masks(img);
  const C = cobbles(img, M, roi);
  const dP = edt(M.pool, img.w, img.h);
  const ratioAlong = (c) => {
    const t = c.px.map((p) => ({ t: (p % w) * L[0] + (((p / w) | 0)) * L[1], y: M.Y[p] }));
    t.sort((a, b) => a.t - b.t);
    const k = Math.max(4, Math.floor(t.length * 0.35));
    let lo = 0, hi = 0;
    for (let i = 0; i < k; i++) lo += t[i].y;
    for (let i = t.length - k; i < t.length; i++) hi += t[i].y;
    return (hi / k) / (lo / k);
  };
  const rows = C.comps.map((c) => {
    let dmin = 1e9, s = 0;
    for (const p of c.px) { if (dP[p] < dmin) dmin = dP[p]; s += dP[p]; }
    return { r: ratioAlong(c), dmin, dmean: s / c.px.length, n: c.px.length };
  });
  const band = (lo, hi) => rows.filter((z) => z.dmean >= lo && z.dmean < hi).map((z) => z.r);
  const fmt = (v) => (v.length
    ? `n=${String(v.length).padStart(4)}  median ${median(v).toFixed(3)}   p75 ${quant(v, 0.75).toFixed(3)}` +
      `   flat<1.10 ${(100 * v.filter((x) => x < 1.10).length / v.length).toFixed(0)}%`
    : 'n=   0');
  say(`── ${name} ──`);
  say(`   all cobbles                       ${fmt(rows.map((z) => z.r))}`);
  say(`   cobble mean d  0-8 px             ${fmt(band(0, 8))}`);
  say(`   cobble mean d  8-18 px            ${fmt(band(8, 18))}`);
  say(`   cobble mean d >=18 px  NO SPILL   ${fmt(band(18, 1e9))}`);
  const noTouch = rows.filter((z) => z.dmin >= 4).map((z) => z.r);
  say(`   every lava-TOUCHING region cut    ${fmt(noTouch)}`);
  say('');
}
await browser.close();
writeFileSync(`${HERE}/GAP1-SPLIT.txt`, out.join('\n') + '\n');
void med;
