/* THE LIP PROFILE — the reference's own four crossings, as ONE function so the
 * measurement harness and the acceptance gate cannot drift apart.
 *
 * output/tilemock/REF-PROFILE.txt measured 8,680 crossings on the reference and
 * reported, at 50 px per tile:
 *
 *     FAR   stone ABOVE, lava below   peak 2.29 at t = 0, no trough
 *     NEAR  stone BELOW, lava above   peak 1.60, trough 0.74 at t = -4
 *     LEFT  stone LEFT,  lava right   peak 1.94, trough 0.85
 *     RIGHT stone RIGHT, lava left    peak 1.90, trough 0.80
 *     lava-side contact  t = +1 over the t = 4..14 plateau: 0.67 .. 0.78
 *
 * THE INDEXING IS THE REFERENCE'S AND IT IS OFF BY ONE FROM THE OBVIOUS ONE:
 * t = 0 is the LAST NON-LAVA pixel (its own #892712 at Ylin 0.0685, under the
 * classifier's 0.09 floor) and t = +1 is the first lava pixel. Reading t = 0 as
 * the first POOL pixel instead reports a FAR peak of 8.13 where the same board
 * reads 4.60 — which is how this file came to say so.
 */
import { lumB, isLavaPx } from '../tilemock2/lib2.mjs';
import { cc } from '../tilemock2/metric.mjs';

export const T = 14;

export function lipProfile(img) {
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

  const dirs = { FAR: [0, -1], NEAR: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
  const out = {};
  for (const [nm, D] of Object.entries(dirs)) {
    const step = D[1] * W + D[0];                  // one step OUT of the pool
    const acc = new Float64Array(2 * T + 1), cnt = new Int32Array(2 * T + 1);
    let n = 0;
    for (let y = T + 2; y < H - T - 2; y++) {
      for (let x = T + 2; x < W - T - 2; x++) {
        const i = y * W + x;
        if (!pool[i] || pool[i + step]) continue;   // the pool's own boundary px
        let good = true;
        for (let t = 1; t <= T; t++) {              // T clean stone px going out
          const p = i + step * t;
          if (p < 0 || p >= N || pool[p] || warm[p]) { good = false; break; }
        }
        if (!good) continue;
        for (let t = 0; t < T; t++) {               // T pool px going in
          const p = i - step * t;
          if (p < 0 || p >= N || !pool[p]) { good = false; break; }
        }
        if (!good) continue;
        let b = 0;                                  // the crossing's OWN baseline
        for (let t = 10; t <= T; t++) b += Y[i + step * t];
        b /= (T - 10 + 1);
        if (b <= 0) continue;
        n++;
        for (let k = -T; k <= T; k++) {
          const p = i + step * (1 - k);
          if (p < 0 || p >= N) continue;
          acc[k + T] += Y[p] / b; cnt[k + T]++;
        }
      }
    }
    const prof = [];
    for (let k = 0; k <= 2 * T; k++) prof.push(cnt[k] ? acc[k] / cnt[k] : NaN);
    out[nm] = { n, prof };
  }
  const at = (d, t) => out[d].prof[t + T];
  const plateau = (d) => { let s = 0, c = 0; for (let t = 4; t <= T; t++) { const v = at(d, t); if (!isNaN(v)) { s += v; c++; } } return s / c; };
  return {
    out, at, plateau,
    contact: (d) => at(d, 1) / plateau(d),
    nearMin: () => { let m = Infinity; for (let t = -12; t <= -1; t++) { const v = at('NEAR', t); if (!isNaN(v) && v < m) m = v; } return m; },
  };
}
