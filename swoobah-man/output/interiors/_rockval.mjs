/* the VALUE of a cooled rock, on both images, by the same rule: inside a pool,
 * the pixels the lava classifier REJECTS. That is what a rock is to every
 * instrument in this project, so it is what it should be compared as. */
import { openPage, loadPixels, isLavaPx, lumB, hsv, quant, median, REF } from '../tilemock2/lib2.mjs';
import { cc, edt } from '../tilemock2/metric.mjs';
const { browser, page } = await openPage();
for (const [label, src, box] of [
  ['REFERENCE', REF, [165, 120, 950, 480]],
  ['BEFORE 0d68afb', 'INT-BEFORE-0d68afb-ROI50-dotsoff.png', null],
  ['AFTER', 'INT-AFTER-ROI50-dotsoff.png', null],
]) {
  const img = await loadPixels(page, src);
  const R = box ? { x: box[0], y: box[1], w: box[2], h: box[3] } : { x: 0, y: 0, w: img.w, h: img.h };
  const W = R.w, H = R.h, N = W * H;
  const warm = new Uint8Array(N), Y = new Float64Array(N), S = new Float64Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = ((y + R.y) * img.w + (x + R.x)) * 4, i = y * W + x;
    Y[i] = lumB(img.d[s], img.d[s + 1], img.d[s + 2]);
    S[i] = hsv(img.d[s], img.d[s + 1], img.d[s + 2]).s;
    warm[i] = isLavaPx(img.d[s], img.d[s + 1], img.d[s + 2]) ? 1 : 0;
  }
  const { lab, sizes } = cc(warm, W, H);
  const pool = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;
  /* a ROCK: non-lava, and at least 6 px INSIDE the pool's own outline, so the
   * causeway and the pool's rim can never be counted as one */
  const notPool = new Uint8Array(N);
  for (let i = 0; i < N; i++) notPool[i] = pool[i] ? 0 : 1;
  const dOut = edt(pool, W, H);          // distance from lava, on non-lava px
  const rock = new Uint8Array(N);
  /* inside-ness: a non-lava pixel whose 4 axial rays all hit pool within 40 px */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (pool[i] || dOut[i] > 12) continue;
    let hit = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let k = 1; k <= 40; k++) {
        const nx = x + dx * k, ny = y + dy * k;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) break;
        if (pool[ny * W + nx]) { hit++; break; }
      }
    }
    if (hit === 4) rock[i] = 1;
  }
  const { sizes: rs, lab: rl } = cc(rock, W, H);
  const keep = new Set();
  for (let k = 0; k < rs.length; k++) if (rs[k] >= 60) keep.add(k);
  const ys = [], ss = [], areas = [];
  for (let i = 0; i < N; i++) if (rock[i] && keep.has(rl[i])) { ys.push(Y[i]); ss.push(S[i]); }
  for (const k of keep) areas.push(rs[k]);
  areas.sort((a, b) => b - a);
  ys.sort((a, b) => a - b);
  const eq = (a) => 2 * Math.sqrt(a / Math.PI);
  console.log(`  ${label.padEnd(16)} ${keep.size} rocks >=60px · area med ${median(areas).toFixed(0)} p90 ${quant(areas, 0.9).toFixed(0)} max ${areas[0] || 0} px`
    + ` · equiv WIDTH med ${eq(median(areas)).toFixed(1)} max ${eq(areas[0] || 0).toFixed(1)} px`
    + ` · Ylin d1 ${quant(ys, 0.1).toFixed(4)} med ${median(ys).toFixed(4)} d9 ${quant(ys, 0.9).toFixed(4)}`
    + ` · sat med ${median(ss).toFixed(3)}`);
}
await browser.close();
