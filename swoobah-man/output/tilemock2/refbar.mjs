/* refbar.mjs — run THE instrument on the reference. This produces the BAR.
 *
 *   node output/tilemock2/refbar.mjs
 *
 * Products: REF-BAR.txt, REF-BAR.json (consumed by tilemeasure.mjs),
 *           REF-AUDIT-*.png
 */
import { openPage, loadPixels, savePixels, crop, nnUp } from './lib2.mjs';
import { REF } from './lib2.mjs';
import { measureAll, edt, NEAR, FAR } from './metric.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const out = []; const say = (s) => { out.push(s); console.log(s); };

/* the board is a perspective quad; a rectangle would sample cavern wall at the
 * top corners. Interpolated per row between the top and bottom dot rings. */
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
export function roiMaskOf(w, h) {
  const m = new Uint8Array(w * h);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) m[y * w + x] = 1;
  }
  return m;
}

const { browser, page } = await openPage();
const ref = await loadPixels(page, REF);
const w = ref.w, h = ref.h;
say(`reference ${w}x${h}  native, NOT resampled. Its own scale is 50 px/tile.`);
const roi = roiMaskOf(w, h);
let roiN = 0; for (let i = 0; i < roi.length; i++) roiN += roi[i];
say(`board-quad ROI ${roiN} px`);

const R = measureAll(ref, roi, null);       // light axis fitted here, then frozen
const { gap1: G1, gap3: G3, area: A, L } = R;

say('');
say('AREA FRACTION inside the ROI');
say(`  warm-classified (pools + dots) : ${(A.warm * 100).toFixed(1)}%`);
say(`  POOL lava only (comp > 400 px) : ${(A.pool * 100).toFixed(1)}%`);
say(`  dots                           : ${(A.dot * 100).toFixed(1)}%`);

say('');
say('GAP 1 — per-stone shading');
say(`  cobbles segmented: ${G1.n}`);
say(`  cobble area px: p10 ${G1.areaP10.toFixed(0)}  median ${G1.areaMed.toFixed(0)}  p90 ${G1.areaP90.toFixed(0)}` +
    `   (equiv width ${Math.sqrt(G1.areaP10).toFixed(1)} / ${Math.sqrt(G1.areaMed).toFixed(1)} / ${Math.sqrt(G1.areaP90).toFixed(1)} px)`);
say(`  FROZEN LIGHT AXIS  L = (${L[0].toFixed(3)}, ${L[1].toFixed(3)})   resultant ${R.LA.R.toFixed(3)}`);
say(`     image coords, +x right +y down; L points toward the LIT side.`);
say(`     so the reference is lit from ABOVE and very slightly from the right.`);
say('');
say(`  lit/shadow ratio on the FROZEN axis  (THE pre-registered statistic)`);
say(`     median ${G1.fixedMed.toFixed(3)}   p10 ${G1.fixedP10.toFixed(3)}  p25 ${G1.fixedP25.toFixed(3)}` +
    `  p75 ${G1.fixedP75.toFixed(3)}  p90 ${G1.fixedP90.toFixed(3)}`);
say(`     flat fraction (ratio < 1.10): ${(G1.flat * 100).toFixed(1)}%`);
say('     distribution:');
for (let i = 0; i < 12; i++) {
  const lo = (1 + i * 0.1).toFixed(1), hi = i === 11 ? '  +' : (1 + (i + 1) * 0.1).toFixed(1);
  say(`       ${lo}-${hi}  ${String(G1.hist[i]).padStart(4)}  ${'#'.repeat(Math.round(60 * G1.hist[i] / G1.n))}`);
}
say('');
say('  supporting numbers, same cobbles, other axes:');
say(`     per-cobble TOWARD-LAVA axis        median ${G1.towardMed.toFixed(3)}`);
say(`     per-cobble RANDOM axis (the NULL)  median ${G1.randMed.toFixed(3)}   p75 ${G1.randP75.toFixed(3)}`);
say(`     per-cobble FITTED axis (max)       median ${G1.fitMed.toFixed(3)}   p75 ${G1.fitP75.toFixed(3)}`);
say(`  NEIGHBOUR STEP |ln(Ya/Yb)| over ${G1.stepN} adjacent cobble pairs:`);
say(`     median ${G1.stepMed.toFixed(4)} = ${Math.exp(G1.stepMed).toFixed(3)}x   p90 ${G1.stepP90.toFixed(4)} = ${Math.exp(G1.stepP90).toFixed(3)}x`);

say('');
say('GAP 3 — stone luminance vs distance from POOL lava (px @ 50 px/tile)');
say('   d-band       n     meanY   Y/far   warmth r   W/far');
for (const b of G3.bins) {
  if (!b.n) continue;
  say(`  ${String(b.lo).padStart(3)}-${String(b.hi).padStart(3)} ${String(b.n).padStart(8)}  ` +
      `${b.Y.toFixed(4)}  ${(b.Y / G3.farY).toFixed(3)}   ${b.W.toFixed(4)}   ${(b.W / G3.farW).toFixed(3)}  ` +
      `${'#'.repeat(Math.round(20 * b.Y / G3.farY))}`);
}
say(`  near d in [${NEAR[0]},${NEAR[1]}) n=${G3.nNear} meanY ${G3.nearYm.toFixed(4)} warmth ${G3.nearWm.toFixed(4)}`);
say(`  far  d >= ${FAR}        n=${G3.nFar} meanY ${G3.farY.toFixed(4)} warmth ${G3.farW.toFixed(4)}`);
say(`  S_Y = ${G3.S_Y.toFixed(4)}    S_W = ${G3.S_W.toFixed(4)}`);

const bar1 = Math.max(1 + 0.6 * (G1.fixedMed - 1), 1.10);
const barFlat = G1.flat + 0.15;
const bar3Y = 1 + 0.6 * Math.abs(G3.S_Y - 1);
const bar3W = 1 + 0.6 * Math.abs(G3.S_W - 1);
say('');
say('THE BAR — pre-registered formula, reference numbers substituted');
say(`  GAP 1  median must be >= ${bar1.toFixed(3)}`);
say(`         [1 + 0.60*(${G1.fixedMed.toFixed(3)}-1) = ${(1 + 0.6 * (G1.fixedMed - 1)).toFixed(3)}, hard floor 1.100 -> the floor binds]`);
say(`         flat fraction must be <= ${(barFlat * 100).toFixed(1)}%`);
say(`  GAP 3  S_Y must be >= ${bar3Y.toFixed(4)}   (60% of the reference's +${(G3.S_Y - 1).toFixed(4)}, floor 0.10)`);
say(`         S_W must be >= ${bar3W.toFixed(4)}   (60% of the reference's +${(G3.S_W - 1).toFixed(4)}, floor 0.10)`);
say('');
say('NOTE, stated before the tile is measured: the blind hard floor of 1.100 on');
say('gap 1 came out ABOVE the reference\'s own measured median. The tile therefore');
say('has to be MORE per-stone-shaded than the reference measures. That threshold');
say('is not being softened.');

writeFileSync(`${HERE}/REF-BAR.txt`, out.join('\n') + '\n');
writeFileSync(`${HERE}/REF-BAR.json`, JSON.stringify({
  L, gap1: { ...G1, fixedAll: undefined }, gap3: { ...G3, bins: G3.bins }, area: A,
  bar: { gap1: bar1, flat: barFlat, S_Y: bar3Y, S_W: bar3W },
}, null, 1));

/* ── audit images ──────────────────────────────────────────────────────── */
const outline = { w, h, d: new Uint8ClampedArray(ref.d) };
for (const c of R.C.comps) {
  const set = new Set(c.px);
  for (const p of c.px) {
    if (set.has(p - 1) && set.has(p + 1) && set.has(p - w) && set.has(p + w)) continue;
    const o = p * 4; outline.d[o] = 60; outline.d[o + 1] = 255; outline.d[o + 2] = 90;
  }
}
await savePixels(page, `${HERE}/REF-AUDIT-OUTLINE-A.png`, nnUp(crop(outline, 430, 380, 200, 150), 3));
await savePixels(page, `${HERE}/REF-AUDIT-OUTLINE-B.png`, nnUp(crop(outline, 760, 150, 200, 150), 3));
await savePixels(page, `${HERE}/REF-PLAIN-A.png`, nnUp(crop(ref, 430, 380, 200, 150), 3));

const dm = { w, h, d: new Uint8ClampedArray(ref.d) };
const dL = edt(R.M.pool, w, h), dD = edt(R.M.dot, w, h);
for (let i = 0; i < w * h; i++) {
  const o = i * 4;
  if (!roi[i]) { dm.d[o] *= 0.3; dm.d[o + 1] *= 0.3; dm.d[o + 2] *= 0.3; continue; }
  if (R.M.warm[i]) continue;
  if (dD[i] < 8) { dm.d[o] = 130; dm.d[o + 1] = 0; dm.d[o + 2] = 130; continue; }
  if (dL[i] >= NEAR[0] && dL[i] < NEAR[1]) { dm.d[o] = 255; dm.d[o + 1] = 200; dm.d[o + 2] = 0; }
  else if (dL[i] >= FAR) { dm.d[o] = 0; dm.d[o + 1] = 160; dm.d[o + 2] = 255; }
}
await savePixels(page, `${HERE}/REF-AUDIT-BANDS.png`, dm);
await browser.close();
