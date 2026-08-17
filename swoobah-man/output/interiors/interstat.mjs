/* INTERSTAT — chanstat §2, NORMALISED, because the raw counts are not comparable
 * across these three images and reporting them as if they were would be the same
 * class of mistake this project keeps finding.
 *
 * §2 counts dark blobs inside pool INTERIORS, where "interior" is lava of local
 * half-width >= 12 px. Both halves of the pass under test change that area:
 * bigger and more numerous cooled ROCKS are holes in the lava mask, and a rind
 * dark enough to leave the classifier is another. So a build can have a finer
 * crust and FEWER blobs at the same time, purely because there is less interior
 * left to count them in. Blobs per 10k interior px is the statistic that means
 * what the raw count was being read as meaning.
 *
 * Every primitive is IMPORTED from the same two modules chanstat imports, so
 * "the same instrument on all three images" is a property of the call graph.
 *
 *   node interstat.mjs <label>=<png|REF>[:x,y,w,h] ...
 */
import { loadPixels, openPage, isLavaPx, lumB, quant, median, REF } from '../tilemock2/lib2.mjs';
import { cc, edt } from '../tilemock2/metric.mjs';

const WIDE = 12, MINBLOB = 12;

function stats(img, ROI) {
  const W = ROI.w, H = ROI.h, N = W * H;
  const d = new Uint8ClampedArray(N * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const s = ((y + ROI.y) * img.w + (x + ROI.x)) * 4, t = (y * W + x) * 4;
      d[t] = img.d[s]; d[t + 1] = img.d[s + 1]; d[t + 2] = img.d[s + 2]; d[t + 3] = 255;
    }
  }
  const warm = new Uint8Array(N), Y = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    Y[i] = lumB(d[o], d[o + 1], d[o + 2]);
    warm[i] = isLavaPx(d[o], d[o + 1], d[o + 2]) ? 1 : 0;
  }
  const { lab, sizes } = cc(warm, W, H);
  const pool = new Uint8Array(N);
  let nPool = 0;
  for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) { pool[i] = 1; nPool++; }
  const notPool = new Uint8Array(N);
  for (let i = 0; i < N; i++) notPool[i] = pool[i] ? 0 : 1;
  const dIn = edt(notPool, W, H);
  const RW = 20, HW = new Float64Array(N);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!pool[i]) continue;
      let m = dIn[i];
      for (let j = Math.max(0, y - RW); j <= Math.min(H - 1, y + RW); j++) {
        const dy = j - y, dy2 = dy * dy;
        for (let k = Math.max(0, x - RW); k <= Math.min(W - 1, x + RW); k++) {
          const p = j * W + k; if (dIn[p] <= m) continue;
          const dx = k - x, v = dIn[p] - Math.sqrt(dx * dx + dy2);
          if (v > m) m = v;
        }
      }
      HW[i] = m;
    }
  }
  const interior = new Uint8Array(N);
  let nInt = 0;
  for (let i = 0; i < N; i++) if (pool[i] && HW[i] >= WIDE) { interior[i] = 1; nInt++; }
  const ys = [];
  for (let i = 0; i < N; i++) if (interior[i]) ys.push(Y[i]);
  ys.sort((a, b) => a - b);
  const th = quant(ys, 0.30);
  const dk = new Uint8Array(N), br = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (interior[i]) { if (Y[i] <= th) dk[i] = 1; else br[i] = 1; }
  const dsz = cc(dk, W, H).sizes.filter((s) => s >= MINBLOB).sort((a, b) => b - a);
  const bsz = cc(br, W, H).sizes.filter((s) => s >= MINBLOB).sort((a, b) => b - a);
  const tot = (a) => a.reduce((s, v) => s + v, 0);
  return {
    roiPx: N, poolPct: 100 * nPool / N, nInt,
    dark: dsz.length, darkPer10k: 10000 * dsz.length / nInt,
    darkMed: median(dsz), darkMax: dsz[0] || 0, darkMaxPct: 100 * (dsz[0] || 0) / tot(dsz),
    bright: bsz.length, ratio: dsz.length / (bsz.length || 1), th,
  };
}

const { browser, page } = await openPage();
const rows = [];
for (const arg of process.argv.slice(2)) {
  const [label, spec] = arg.split('=');
  const [file, box] = spec.split(':');
  const img = await loadPixels(page, file === 'REF' ? REF : file);
  const ROI = box
    ? (([x, y, w, h]) => ({ x: +x, y: +y, w: +w, h: +h }))(box.split(','))
    : { x: 0, y: 0, w: img.w, h: img.h };
  rows.push([label, stats(img, ROI), ROI]);
}
await browser.close();

console.log(`\n  POOL INTERIORS — dark set at the interior's OWN q30, blobs >= ${MINBLOB} px`);
console.log(`  interior = pool lava of local half-width >= ${WIDE} px, measured at 50 px/tile\n`);
console.log('  build              ROI        pool%   interior px   dark blobs  per 10k   median  largest   dark:bright');
for (const [label, s, ROI] of rows) {
  console.log(`  ${label.padEnd(17)} ${(ROI.w + 'x' + ROI.h).padEnd(10)} `
    + `${s.poolPct.toFixed(1).padStart(5)}%  ${String(s.nInt).padStart(11)}   `
    + `${String(s.dark).padStart(10)}  ${s.darkPer10k.toFixed(2).padStart(7)}   `
    + `${s.darkMed.toFixed(0).padStart(6)}   ${(s.darkMax + ' (' + s.darkMaxPct.toFixed(0) + '%)').padStart(11)}   `
    + `${s.ratio.toFixed(2).padStart(6)}`);
}
console.log('\n  dark:bright is the §2 verdict line — a SKIN the liquid breaks through is < 1,');
console.log('  blobs punched into a field is >> 1. "per 10k" is the count the raw blob');
console.log('  number was being read as: the interior AREA is not the same in these images.\n');
