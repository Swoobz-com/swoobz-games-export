/* tilemeasure.mjs — THE measurement. Run ONCE on the final tile, and on the
 * deliberately flat control, with the identical frozen instrument and the
 * light axis frozen from the reference.
 *
 *   node output/tilemock2/tilemeasure.mjs
 */
import { openPage, loadPixels, savePixels, nnUp, crop } from './lib2.mjs';
import { measureAll, NEAR, FAR } from './metric.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const BAR = JSON.parse(readFileSync(`${HERE}/REF-BAR.json`, 'utf8'));
const out = []; const say = (s) => { out.push(s); console.log(s); };

const roiOf = (w, h) => {
  const m = new Uint8Array(w * h);
  for (let y = 6; y < h - 6; y++) for (let x = 6; x < w - 6; x++) m[y * w + x] = 1;
  return m;
};

const { browser, page } = await openPage();
say('THE MEASUREMENT — frozen instrument, light axis frozen from the reference');
say(`  L = (${BAR.L[0].toFixed(3)}, ${BAR.L[1].toFixed(3)})`);
say(`  bar: gap1 median >= ${BAR.bar.gap1.toFixed(3)}, flat <= ${(BAR.bar.flat * 100).toFixed(1)}%,` +
    `  S_Y >= ${BAR.bar.S_Y.toFixed(4)},  S_W >= ${BAR.bar.S_W.toFixed(4)}`);
say('');

const R = {};
for (const [name, file] of [['TILE', 'TILE-REFSCALE.png'], ['CONTROL', 'CONTROL-REFSCALE.png']]) {
  const img = await loadPixels(page, `${HERE}/${file}`);
  const roi = roiOf(img.w, img.h);
  const m = measureAll(img, roi, BAR.L);
  R[name] = m;
  const { gap1: G1, gap3: G3, area: A } = m;
  say(`══ ${name}  ${img.w}x${img.h} at 50 px/tile ═════════════════════════`);
  say(`  lava area: pool ${(A.pool * 100).toFixed(1)}%   dots/veins ${(A.dot * 100).toFixed(1)}%` +
      `   warm total ${(A.warm * 100).toFixed(1)}%     [reference pool 22.8%, warm 25.6%]`);
  say('');
  say(`  GAP 1  cobbles ${G1.n}   equiv width p10 ${Math.sqrt(G1.areaP10).toFixed(1)}` +
      ` / med ${Math.sqrt(G1.areaMed).toFixed(1)} / p90 ${Math.sqrt(G1.areaP90).toFixed(1)} px` +
      `   [reference 11.4 / 14.9 / 23.6]`);
  say(`         lit/shadow on the frozen axis: median ${G1.fixedMed.toFixed(3)}` +
      `   p25 ${G1.fixedP25.toFixed(3)}  p75 ${G1.fixedP75.toFixed(3)}  p90 ${G1.fixedP90.toFixed(3)}`);
  say(`         flat fraction (<1.10): ${(G1.flat * 100).toFixed(1)}%`);
  say(`         other axes:  toward-lava ${G1.towardMed.toFixed(3)}   RANDOM/null ${G1.randMed.toFixed(3)}` +
      `   fitted ${G1.fitMed.toFixed(3)}`);
  say(`         neighbour step: median ${Math.exp(G1.stepMed).toFixed(3)}x  p90 ${Math.exp(G1.stepP90).toFixed(3)}x` +
      `   over ${G1.stepN} pairs   [reference 1.182x / 1.673x]`);
  say('');
  say(`  GAP 3  d-band       n     meanY   Y/far   warmth r  W/far`);
  for (const b of G3.bins) {
    if (!b.n) continue;
    const rb = BAR.gap3.bins.find((z) => z.lo === b.lo);
    say(`        ${String(b.lo).padStart(3)}-${String(b.hi).padStart(3)} ${String(b.n).padStart(8)}  ` +
        `${b.Y.toFixed(4)}  ${(b.Y / G3.farY).toFixed(3)}   ${b.W.toFixed(4)}  ${(b.W / G3.farW).toFixed(3)}` +
        `   ref ${rb ? (rb.Y / BAR.gap3.farY).toFixed(3) : '  -  '}` +
        `  ${'#'.repeat(Math.min(40, Math.round(20 * b.Y / G3.farY)))}`);
  }
  say(`        near [${NEAR[0]},${NEAR[1]}) n=${G3.nNear} meanY ${G3.nearYm.toFixed(4)} warmth ${G3.nearWm.toFixed(4)}`);
  say(`        far  >=${FAR}      n=${G3.nFar} meanY ${G3.farY.toFixed(4)} warmth ${G3.farW.toFixed(4)}`);
  say(`        S_Y = ${G3.S_Y.toFixed(4)}    S_W = ${G3.S_W.toFixed(4)}`);
  say('');
}

/* audit overlay for the tile, same drawing as the reference's */
{
  const img = await loadPixels(page, `${HERE}/TILE-REFSCALE.png`);
  const w = img.w;
  const o = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.d) };
  for (const c of R.TILE.C.comps) {
    const set = new Set(c.px);
    for (const p of c.px) {
      if (set.has(p - 1) && set.has(p + 1) && set.has(p - w) && set.has(p + w)) continue;
      const q = p * 4; o.d[q] = 60; o.d[q + 1] = 255; o.d[q + 2] = 90;
    }
  }
  await savePixels(page, `${HERE}/TILE-AUDIT-OUTLINE.png`, nnUp(crop(o, 40, 30, 200, 150), 3));
}
await browser.close();

/* ── verdict ───────────────────────────────────────────────────────────── */
const G1 = R.TILE.gap1, G3 = R.TILE.gap3;
const p1 = G1.fixedMed >= BAR.bar.gap1;
const p1b = G1.flat <= BAR.bar.flat;
const sY = G3.S_Y, sW = G3.S_W;
const refSY = BAR.gap3.S_Y, refSW = BAR.gap3.S_W;
const magY = Math.abs(sY - 1) >= 0.6 * Math.abs(refSY - 1) && Math.abs(sY - 1) >= 0.10
  && Math.sign(sY - 1) === Math.sign(refSY - 1);
const magW = Math.abs(sW - 1) >= 0.6 * Math.abs(refSW - 1) && Math.abs(sW - 1) >= 0.10
  && Math.sign(sW - 1) === Math.sign(refSW - 1);
say('══ VERDICT ═══════════════════════════════════════════════════════');
say(`  GAP 1  median ${G1.fixedMed.toFixed(3)} vs bar ${BAR.bar.gap1.toFixed(3)}` +
    `   -> ${p1 ? 'PASS' : 'FAIL'}      (reference itself: ${BAR.gap1.fixedMed.toFixed(3)}, flat control: ${R.CONTROL.gap1.fixedMed.toFixed(3)})`);
say(`         flat frac ${(G1.flat * 100).toFixed(1)}% vs bar ${(BAR.bar.flat * 100).toFixed(1)}%  -> ${p1b ? 'PASS' : 'FAIL'}`);
say(`  GAP 3  S_Y ${sY.toFixed(4)} vs bar ${BAR.bar.S_Y.toFixed(4)}   -> ${magY ? 'PASS' : 'FAIL'}` +
    `      (reference ${refSY.toFixed(4)}, flat control ${R.CONTROL.gap3.S_Y.toFixed(4)})`);
say(`         S_W ${sW.toFixed(4)} vs bar ${BAR.bar.S_W.toFixed(4)}   -> ${magW ? 'PASS' : 'FAIL'}` +
    `      (reference ${refSW.toFixed(4)}, flat control ${R.CONTROL.gap3.S_W.toFixed(4)})`);
say('');
say(`  >>> ${(p1 && p1b && magY && magW) ? 'PROCEDURAL OPEN' : 'PROCEDURAL CLOSED'} <<<`);

writeFileSync(`${HERE}/MEASUREMENT.txt`, out.join('\n') + '\n');
