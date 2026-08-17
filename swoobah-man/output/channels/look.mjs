/* LOOK — find the free-standing channels in an ROI and crop them, magnified,
 * so the thing being argued about can be SEEN rather than remembered.
 *   node look.mjs <label> <png|REF> <k> [x y w h]
 */
import { openPage, loadPixels, savePixels, isLavaPx, lumB, crop, nnUp, blank, blit, label, REF }
  from '../tilemock2/lib2.mjs';
import { cc, edt } from '../tilemock2/metric.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const LABEL = process.argv[2], SRC = process.argv[3] === 'REF' ? REF : process.argv[3];
const K = Number(process.argv[4] || 4);

const { browser, page } = await openPage();
const img0 = await loadPixels(page, SRC);
const R = process.argv[5] ? { x: +process.argv[5], y: +process.argv[6], w: +process.argv[7], h: +process.argv[8] }
                          : { x: 0, y: 0, w: img0.w, h: img0.h };
const img = crop(img0, R.x, R.y, R.w, R.h);
const W = img.w, H = img.h, N = W * H;

const warm = new Uint8Array(N), Y = new Float64Array(N);
for (let i = 0; i < N; i++) {
  const o = i * 4;
  Y[i] = lumB(img.d[o], img.d[o + 1], img.d[o + 2]);
  warm[i] = isLavaPx(img.d[o], img.d[o + 1], img.d[o + 2]) ? 1 : 0;
}
const { lab, sizes } = cc(warm, W, H);
const pool = new Uint8Array(N);
for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;
const notPool = new Uint8Array(N);
for (let i = 0; i < N; i++) notPool[i] = pool[i] ? 0 : 1;
const dIn = edt(notPool, W, H);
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
const wide = new Uint8Array(N);
for (let i = 0; i < N; i++) if (pool[i] && HW[i] >= 8) wide[i] = 1;
const dWide = edt(wide, W, H);
const chan = new Uint8Array(N);
for (let i = 0; i < N; i++) if (pool[i] && HW[i] < 3.2 && dWide[i] > 22) chan[i] = 1;
const CH = cc(chan, W, H);

/* rank channel components by pixel count, crop a window round the biggest */
const order = CH.sizes.map((s, k) => [s, k]).sort((a, b) => b[0] - a[0]).slice(0, 6);
const boxes = [];
for (const [sz, id] of order) {
  if (sz < 120) continue;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < N; i++) if (CH.lab[i] === id) {
    const x = i % W, y = (i / W) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  boxes.push({ sz, x0, y0, x1, y1 });
}
console.log(`${LABEL}: ${boxes.length} free-standing channel components`);
boxes.forEach((b, k) => console.log(`   #${k} ${b.sz} px  bbox ${b.x0},${b.y0} .. ${b.x1},${b.y1}`
  + `  (${b.x1 - b.x0 + 1} x ${b.y1 - b.y0 + 1})`));

/* one strip per component: the channel plus 22 px of stone either side */
const CW = 74, tiles = [];
for (const b of boxes.slice(0, 4)) {
  const cx = ((b.x0 + b.x1) / 2) | 0, cy = ((b.y0 + b.y1) / 2) | 0;
  const vert = (b.y1 - b.y0) > (b.x1 - b.x0);
  const w = vert ? CW : 200, h = vert ? 200 : CW;
  const x = Math.max(0, Math.min(W - w, cx - (w >> 1)));
  const y = Math.max(0, Math.min(H - h, cy - (h >> 1)));
  tiles.push(nnUp(crop(img, x, y, w, h), K));
}
if (tiles.length) {
  const pad = 10;
  const tw = tiles.reduce((s, t) => s + t.w + pad, pad);
  const th = Math.max(...tiles.map((t) => t.h)) + 34;
  const sheet = blank(tw, th, [10, 8, 11]);
  let ox = pad;
  for (const t of tiles) { blit(sheet, t, ox, 26); ox += t.w + pad; }
  label(sheet, `${LABEL}  FREE-STANDING CHANNELS  ${K}X`, pad, 8);
  await savePixels(page, join(HERE, `LOOK-${LABEL}.png`), sheet);
  console.log(`wrote LOOK-${LABEL}.png`);
}
await browser.close();
