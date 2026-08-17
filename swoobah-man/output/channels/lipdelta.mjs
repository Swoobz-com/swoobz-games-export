/* LIPDELTA — the SAME lipProfile the acceptance gate uses, run on two ROIs, so
 * a change in the lip check can be ATTRIBUTED instead of guessed at.
 *   node lipdelta.mjs <a.png> <b.png>
 */
import { openPage, loadPixels } from '../tilemock2/lib2.mjs';
import { lipProfile } from '../recess/lip.mjs';

const { browser, page } = await openPage();
const rows = [];
for (const f of process.argv.slice(2)) {
  const img = await loadPixels(page, f);
  const L = lipProfile(img);
  rows.push({ f: f.replace(/.*[\\/]/, ''), L });
}
await browser.close();

console.log('\n  file                              FARpk  NEARmin   contact FAR/NEAR/LEFT/RIGHT     n');
for (const { f, L } of rows) {
  const c = ['FAR', 'NEAR', 'LEFT', 'RIGHT'].map((d) => L.contact(d));
  const inBand = c.filter((v) => v >= 0.67 && v <= 0.78).length;
  console.log(`  ${f.padEnd(32)} ${L.at('FAR', 0).toFixed(2).padStart(5)}  ${L.nearMin().toFixed(2).padStart(6)}   `
    + c.map((v) => v.toFixed(3)).join(' / ') + `   ${inBand} of 4 in band`
    + `   [${['FAR', 'NEAR', 'LEFT', 'RIGHT'].map((d) => L.out[d].n).join('/')}]`);
}
/* the lava-side profile itself, which is what contact/plateau is a summary of */
console.log('\n  the LAVA side, t = +1 .. +14, as a fraction of each crossing\'s own stone baseline');
for (const { f, L } of rows) {
  console.log(`  ${f.replace(/.*[\\/]/, '').padEnd(32)} ` + [1, 2, 3, 4, 6, 8, 10, 12, 14]
    .map((t) => L.at('FAR', t).toFixed(2).padStart(6)).join(''));
}
console.log('  t                                ' + [1, 2, 3, 4, 6, 8, 10, 12, 14]
  .map((t) => String(t).padStart(6)).join(''));

/* ── THE SAME PROFILE, POOL CROSSINGS ONLY ────────────────────────────────
 *
 * output/recess/lip.mjs accepts any crossing with 14 px of "pool" going inward,
 * and a CHANNEL supplies that trivially at its ends — walking along the channel
 * rather than across it. So a channel's end contributes to a statistic that is
 * named for pool lips, and its contact ratio is whatever the channel's own edge
 * happens to be. This re-runs the identical profile with the crossings whose
 * boundary pixel sits on NARROW lava excluded, to separate "the pool's lip
 * changed" from "the population changed". It is a DIAGNOSTIC and not a gate:
 * lip.mjs is untouched and _qa-recess still reads it. */
{
  const { openPage: op2, loadPixels: lp2, isLavaPx, lumB } = await import('../tilemock2/lib2.mjs');
  const { cc, edt } = await import('../tilemock2/metric.mjs');
  const { browser: b3, page: p3 } = await op2();
  console.log('\n  POOL CROSSINGS ONLY — boundary pixels on lava of half-width >= 12 px');
  console.log('  file                              contact FAR/NEAR/LEFT/RIGHT        n');
  for (const f of process.argv.slice(2)) {
    const img = await lp2(p3, f);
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
    const T = 14, dirs = { FAR: [0, -1], NEAR: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
    const res = {}, ns = [];
    for (const [nm, D] of Object.entries(dirs)) {
      const step = D[1] * W + D[0];
      const acc = new Float64Array(2 * T + 1), cnt = new Int32Array(2 * T + 1);
      let n = 0;
      for (let y = T + 2; y < H - T - 2; y++) for (let x = T + 2; x < W - T - 2; x++) {
        const i = y * W + x;
        if (!pool[i] || pool[i + step]) continue;
        /* THE POOL TEST, and it is depth ACROSS the walk, not along it. A
         * channel supplies 14 px of lava at its END by running the walk down
         * its own length, but 8 px along that walk it is still only ~6 px wide,
         * so its distance-to-stone never gets big. A pool's does. */
        if (dIn[i - step * 8] < 8) continue;             // <- the only difference
        let good = true;
        for (let t = 1; t <= T; t++) { const p = i + step * t; if (pool[p] || warm[p]) { good = false; break; } }
        if (!good) continue;
        for (let t = 0; t < T; t++) { const p = i - step * t; if (!pool[p]) { good = false; break; } }
        if (!good) continue;
        let b = 0;
        for (let t = 10; t <= T; t++) b += Y[i + step * t];
        b /= (T - 10 + 1);
        if (b <= 0) continue;
        n++;
        for (let k = -T; k <= T; k++) { const p = i + step * (1 - k); if (p >= 0 && p < N) { acc[k + T] += Y[p] / b; cnt[k + T]++; } }
      }
      const prof = [];
      for (let k = 0; k <= 2 * T; k++) prof.push(cnt[k] ? acc[k] / cnt[k] : NaN);
      let s = 0, c = 0;
      for (let t = 4; t <= T; t++) if (!isNaN(prof[t + T])) { s += prof[t + T]; c++; }
      res[nm] = prof[1 + T] / (s / c); ns.push(n);
    }
    const c = ['FAR', 'NEAR', 'LEFT', 'RIGHT'].map((d) => res[d]);
    console.log(`  ${f.replace(/.*[\\/]/, '').padEnd(32)} ` + c.map((v) => v.toFixed(3)).join(' / ')
      + `   ${c.filter((v) => v >= 0.67 && v <= 0.78).length} of 4 in band   [${ns.join('/')}]`);
  }
  await b3.close();
}
console.log('');
