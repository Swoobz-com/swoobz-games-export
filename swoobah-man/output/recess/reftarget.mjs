/* THE TARGETS, read off the REFERENCE with the SAME classifier the instrument
 * uses, so every number this build is aimed at is the reference's own.
 *
 * Nothing here is new methodology: isLavaPx and the ROI are tilemock's.
 *   node reftarget.mjs
 */
import { openPage, loadPixels, isLavaPx, lumB, hsv, s2l, quant, median, REF } from '../tilemock2/lib2.mjs';
import { cc, edt } from '../tilemock2/metric.mjs';
import { refCellPx } from '../ruler/ruler.mjs';

const { browser, page } = await openPage();
const img = await loadPixels(page, REF);
await browser.close();

/* tilemock's ROI, and its measured scale: 22.0% lava inside it */
const ROI = { x: 110, y: 80, w: 1060 - 110, h: 560 - 80 };
/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      const PXT = 50;      // the reference's own px/tile
 * It is not the reference's px/tile. The reference is a pitched photograph and
 * its px/cell runs 21.17 at y=120 to 28.19 at y=630, MEASURED — quadW(y)/N with
 * N = 37.5327 cells over 11 of its own dot runs (output/stonescale/ssfit.mjs ->
 * RULER-FIT.json). At this ROI's depths the retired constant was ~2.0-2.3x too
 * large, so every pool area below was ~4.2-5.6x TOO SMALL IN CELLS^2.
 * ⚠ THE POOL NUMBERS THIS FILE PRINTS MOVE. That is the finding, not a bug —
 * output/ruler/SWEEP.txt. RULER SWEEP, 2026-08-22. */
const PXT_RETIRED = 50;
const REF_CELL = refCellPx();                    // MEASURED, per depth
const W = img.w, H = img.h, N = W * H;
const roi = new Uint8Array(N);
for (let y = ROI.y; y < ROI.y + ROI.h; y++) for (let x = ROI.x; x < ROI.x + ROI.w; x++) roi[y * W + x] = 1;

const warm = new Uint8Array(N), Y = new Float64Array(N), V = new Float64Array(N), S = new Float64Array(N);
for (let i = 0; i < N; i++) {
  const o = i * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
  Y[i] = lumB(r, g, b);
  const t = hsv(r, g, b);
  V[i] = t.v; S[i] = t.s;
  warm[i] = isLavaPx(r, g, b) ? 1 : 0;
}
const { lab, sizes } = cc(warm, W, H);
const pool = new Uint8Array(N);
for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;

let nRoi = 0, nPool = 0, nWarm = 0;
for (let i = 0; i < N; i++) { if (!roi[i]) continue; nRoi++; if (pool[i]) nPool++; if (warm[i]) nWarm++; }
/* the ROI's area in CELLS, integrated over depth — a constant divisor cannot
 * do this on a pitched photograph. RULER SWEEP 2026-08-22. */
let roiCells = 0;
for (let y = ROI.y; y < ROI.y + ROI.h; y++) { const c = REF_CELL.at(y); roiCells += ROI.w / (c * c); }
console.log(`REFERENCE ${W}x${H} · ROI ${ROI.w}x${ROI.h} = ${nRoi} px = ${roiCells.toFixed(1)} cells`);
console.log(`  ruler: pxPerCell(y) = quadW(y)/N, N = ${REF_CELL.N.toFixed(4)} MEASURED (${REF_CELL.nRuns} runs) — `
  + `${REF_CELL.at(ROI.y).toFixed(2)} px at the ROI top, ${REF_CELL.at(ROI.y + ROI.h).toFixed(2)} px at its bottom.`);
console.log(`  ✗ the RETIRED constant ${PXT_RETIRED} px would have said ${(nRoi / (PXT_RETIRED * PXT_RETIRED)).toFixed(1)} cells.`);
console.log(`  pool lava ${(100 * nPool / nRoi).toFixed(2)}% · warm total ${(100 * nWarm / nRoi).toFixed(2)}%`);

/* ── POOL SIZE DISTRIBUTION, in CELLS^2 (a cell is PXT x PXT px) ─────────── */
/* each pool pixel contributes 1/cell(y)^2 CELLS^2 at ITS OWN depth, so a pool
 * spanning depths is not measured with one row's ruler. RULER SWEEP 2026-08-22. */
const inRoi = new Map(), inRoiPx = new Map();
for (let i = 0; i < N; i++) {
  if (!pool[i] || !roi[i]) continue;
  const c = REF_CELL.at((i / W) | 0);
  inRoi.set(lab[i], (inRoi.get(lab[i]) || 0) + 1 / (c * c));
  inRoiPx.set(lab[i], (inRoiPx.get(lab[i]) || 0) + 1);
}
const poolCells = [...inRoi.values()].sort((a, b) => b - a);
console.log(`\n  POOLS: ${poolCells.length} connected pools inside the ROI`);
console.log(`   largest 12 (cells^2): ${poolCells.slice(0, 12).map((v) => v.toFixed(2)).join(' · ')}`);
console.log(`   median ${median(poolCells).toFixed(3)} · p90 ${quant(poolCells, 0.9).toFixed(2)} · >=1 cell^2: ${poolCells.filter((v) => v >= 1).length}`);
console.log(`   the >=1 pools hold ${(100 * poolCells.filter((v) => v >= 1).reduce((a, b) => a + b, 0) / roiCells).toFixed(2)}% of the ROI`);
{
  const old = [...inRoiPx.values()].map((v) => v / (PXT_RETIRED * PXT_RETIRED)).sort((a, b) => b - a);
  console.log(`   ✗ under the RETIRED ${PXT_RETIRED} px/tile the same pools read: ${old.slice(0, 12).map((v) => v.toFixed(2)).join(' · ')}`);
  console.log(`     median ${median(old).toFixed(3)} · p90 ${quant(old, 0.9).toFixed(2)} · >=1 cell^2: ${old.filter((v) => v >= 1).length}   (RULER SWEEP 2026-08-22)`);
}

/* ── LAVA VALUE RANGE — deciles, on the 0..255 V channel of pool pixels ──── */
const lv = [];
for (let i = 0; i < N; i++) if (pool[i] && roi[i]) lv.push(V[i] * 255);
lv.sort((a, b) => a - b);
const dec = [];
for (let k = 1; k <= 9; k++) dec.push(quant(lv, k / 10).toFixed(0));
console.log(`\n  LAVA VALUE (V*255) deciles: ${dec.join(' ')}`);
console.log(`   d1 ${quant(lv, 0.1).toFixed(0)} .. d9 ${quant(lv, 0.9).toFixed(0)}  <- the brief's "89-164"`);
const lY = [];
for (let i = 0; i < N; i++) if (pool[i] && roi[i]) lY.push(Y[i]);
lY.sort((a, b) => a - b);
console.log(`   lava Ylin: d1 ${quant(lY, 0.1).toFixed(4)} med ${median(lY).toFixed(4)} d9 ${quant(lY, 0.9).toFixed(4)} max ${lY[lY.length - 1].toFixed(4)}`);

/* ── THE CEILING — the brightest pixel anywhere in the ROI ───────────────── */
let bi = -1, bY = -1;
for (let i = 0; i < N; i++) { if (roi[i] && Y[i] > bY) { bY = Y[i]; bi = i; } }
const hx = (i) => '#' + [0, 1, 2].map((k) => img.d[i * 4 + k].toString(16).padStart(2, '0')).join('');
console.log(`  CEILING: brightest ROI pixel ${hx(bi)} at Ylin ${bY.toFixed(4)}`);
{
  const s = [...lY]; console.log(`   lava p99.9 Ylin ${quant(s, 0.999).toFixed(4)} · p99 ${quant(s, 0.99).toFixed(4)}`);
}

/* ── THE STONE'S SHADOW SATURATION — the "cool purple-grey" number ───────── */
{
  const stone = [];
  for (let i = 0; i < N; i++) if (roi[i] && !warm[i]) stone.push(i);
  stone.sort((a, b) => Y[a] - Y[b]);
  const dark = stone.slice(0, Math.floor(stone.length * 0.25));   // the shadow quartile
  let sat = 0;
  for (const i of dark) sat += S[i];
  console.log(`\n  SHADOW: darkest stone quartile n=${dark.length} · mean HSV saturation ${(sat / dark.length).toFixed(3)}  <- the 0.527 the brief names`);
  const stoneY = stone.map((i) => Y[i]);
  console.log(`  STONE Ylin: d1 ${quant(stoneY, 0.1).toFixed(4)} med ${median(stoneY).toFixed(4)} d9 ${quant(stoneY, 0.9).toFixed(4)}`);
  let rs = 0, gs = 0, bs = 0;
  for (const i of dark) { rs += s2l(img.d[i * 4]); gs += s2l(img.d[i * 4 + 1]); bs += s2l(img.d[i * 4 + 2]); }
  const n = dark.length;
  console.log(`  SHADOW mean linear rgb ${(rs / n).toFixed(4)} ${(gs / n).toFixed(4)} ${(bs / n).toFixed(4)}`);
}

/* ── THE SPILL CURVE the tile was judged against, re-printed as the aim ──── */
{
  const dPool = edt(pool, W, H);
  const dotM = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (warm[i] && !pool[i]) dotM[i] = 1;
  const dDot = edt(dotM, W, H);
  const bins = [];
  for (let b = 0; b < 15; b++) bins.push([]);
  for (let i = 0; i < N; i++) {
    if (!roi[i] || warm[i] || dDot[i] < 8) continue;
    const d = dPool[i];
    if (d < 1 || d > 60) continue;
    bins[Math.min(14, Math.floor(d / 2))].push(Y[i]);
  }
  const far = [];
  for (let i = 0; i < N; i++) {
    if (!roi[i] || warm[i] || dDot[i] < 8) continue;
    if (dPool[i] >= 18 && dPool[i] <= 60) far.push(Y[i]);
  }
  const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const fY = mean(far);
  console.log('\n  REFERENCE SPILL CURVE — the shape to reproduce (Y / far)');
  bins.forEach((b, k) => {
    if (!b.length) return;
    console.log(`   ${String(k * 2).padStart(2)}-${String(k * 2 + 2).padStart(2)} px  n=${String(b.length).padStart(6)}  ${(mean(b) / fY).toFixed(3)}`);
  });
}
