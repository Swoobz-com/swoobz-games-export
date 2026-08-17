/* DIFFMAP — WHERE two ROIs differ, and by how much, split by what the pixel IS.
 *
 * The channel pass claims its reach is confined to thin mass: a pool INTERIOR
 * should be untouched and a pool's outermost fringe should move by about a
 * quarter of a raster pixel. That is a claim about pixels and it is testable, so
 * it is tested here rather than asserted in a comment — the alternative reading
 * of the lip check going red is that pools DID change, and these two readings
 * make different predictions about this image.
 *
 *   node diffmap.mjs <before.png> <after.png>
 */
import { openPage, loadPixels, savePixels, isLavaPx, lumB, quant, median } from '../tilemock2/lib2.mjs';
import { cc, edt } from '../tilemock2/metric.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const { browser, page } = await openPage();
const A = await loadPixels(page, process.argv[2]);
const B = await loadPixels(page, process.argv[3]);
const W = A.w, H = A.h, N = W * H;

/* classify off the BEFORE image, so the buckets are the old build's own idea of
 * what each pixel was — a pixel is judged where it started, not where it ended */
const warm = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const o = i * 4;
  warm[i] = isLavaPx(A.d[o], A.d[o + 1], A.d[o + 2]) ? 1 : 0;
}
const { lab, sizes } = cc(warm, W, H);
const pool = new Uint8Array(N);
for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;
const notPool = new Uint8Array(N);
for (let i = 0; i < N; i++) notPool[i] = pool[i] ? 0 : 1;
const dIn = edt(notPool, W, H);        // depth INTO lava
const dOut = edt(pool, W, H);          // distance from lava, for stone

const RW = 20, HW = new Float64Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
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

const dY = new Float64Array(N);
let changed = 0;
for (let i = 0; i < N; i++) {
  const o = i * 4;
  const a = lumB(A.d[o], A.d[o + 1], A.d[o + 2]), b = lumB(B.d[o], B.d[o + 1], B.d[o + 2]);
  dY[i] = Math.abs(a - b);
  if (A.d[o] !== B.d[o] || A.d[o + 1] !== B.d[o + 1] || A.d[o + 2] !== B.d[o + 2]) changed++;
}

const BUCKETS = [
  ['POOL INTERIOR   (HW >= 12 px, >8 px in)', (i) => pool[i] && HW[i] >= 12 && dIn[i] > 8],
  ['POOL FRINGE     (HW >= 12 px, <=8 px in)', (i) => pool[i] && HW[i] >= 12 && dIn[i] <= 8],
  ['NARROW LAVA     (HW < 6 px)             ', (i) => pool[i] && HW[i] < 6],
  ['MID LAVA        (6 <= HW < 12 px)       ', (i) => pool[i] && HW[i] >= 6 && HW[i] < 12],
  ['STONE, <= 6 px from lava                ', (i) => !pool[i] && dOut[i] <= 6],
  ['STONE, 6-20 px from lava                ', (i) => !pool[i] && dOut[i] > 6 && dOut[i] <= 20],
  ['STONE, > 20 px from lava                ', (i) => !pool[i] && dOut[i] > 20],
];
console.log(`\n  DIFFMAP  ${process.argv[2].replace(/.*[\\/]/, '')}  ->  ${process.argv[3].replace(/.*[\\/]/, '')}`);
console.log(`  ${changed} of ${N} px differ by at least one byte (${(100 * changed / N).toFixed(1)}%)\n`);
console.log('  bucket                                     share   px changed   median |dY|      p99 |dY|');
for (const [nm, f] of BUCKETS) {
  const idx = [];
  for (let i = 0; i < N; i++) if (f(i)) idx.push(i);
  if (!idx.length) { console.log(`  ${nm}    (none)`); continue; }
  let ch = 0;
  const ds = [];
  for (const i of idx) {
    const o = i * 4;
    if (A.d[o] !== B.d[o] || A.d[o + 1] !== B.d[o + 1] || A.d[o + 2] !== B.d[o + 2]) ch++;
    ds.push(dY[i]);
  }
  ds.sort((a, b) => a - b);
  console.log(`  ${nm}  ${(100 * idx.length / N).toFixed(1).padStart(5)}%  `
    + `${(100 * ch / idx.length).toFixed(1).padStart(7)}%     ${median(ds).toFixed(5)}      ${quant(ds, 0.99).toFixed(5)}`);
}

/* a picture of it: red where the build changed, scaled by |dY| */
const out = { w: W, h: H, d: new Uint8ClampedArray(N * 4) };
let mx = 0; for (let i = 0; i < N; i++) if (dY[i] > mx) mx = dY[i];
for (let i = 0; i < N; i++) {
  const o = i * 4;
  const g = Math.round(lumB(A.d[o], A.d[o + 1], A.d[o + 2]) * 255 * 0.55);
  const k = Math.min(1, dY[i] / (mx * 0.35));
  out.d[o] = Math.round(g + (255 - g) * k);
  out.d[o + 1] = Math.round(g * (1 - k * 0.7));
  out.d[o + 2] = Math.round(g * (1 - k * 0.9));
  out.d[o + 3] = 255;
}
await savePixels(page, join(HERE, 'DIFFMAP.png'), out);
await browser.close();
console.log(`\n  wrote DIFFMAP.png — red is where the build changed, over the BEFORE board in grey\n`);
