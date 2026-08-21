/* _bench2.mjs — DEBUG BENCH. Sweeps the ONE remaining free parameter (the
 * pixel-scale smoothing floor) against the synthetic, at the reference's own
 * measured px/cell, to find whether the instrument's compression at that scale
 * is a resolution limit or a tuning artefact. Votes on nothing.
 */
import { detrend, K, med } from './ssdet.mjs';

function gauss1d(a, sigma) {
  if (sigma <= 0) return Float64Array.from(a);
  const r = Math.max(1, Math.ceil(sigma * 3)), k = new Float64Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-i * i / (2 * sigma * sigma)); s += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const o = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) { let v = 0;
    for (let j = -r; j <= r; j++) v += a[Math.min(a.length - 1, Math.max(0, i + j))] * k[j + r]; o[i] = v; }
  return o;
}
const ROB = process.env.ROB === '1';
function med2(a){const v=Float64Array.from(a).sort();const i=(v.length-1)/2;return v.length%2?v[i]:(v[i-0.5]+v[i+0.5])/2;}
function alt(b, hyst, winSamp) {
  const n = b.length;
  const sig = new Float64Array(n);
  if (ROB) { const m = med2(b); const g = 1.4826 * med2(Array.from(b, (v) => Math.abs(v - m))); sig.fill(g || 1e-12); }
  else if (winSamp && winSamp < n) {
    const r = Math.round(winSamp / 2);
    for (let i = 0; i < n; i++) { let s = 0, c = 0;
      for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += b[j] * b[j]; c++; }
      sig[i] = Math.sqrt(s / c); }
  } else { let s = 0; for (let i = 0; i < n; i++) s += b[i] * b[i];
    const g = Math.sqrt(s / n); sig.fill(g); }
  let st = 0, cnt = 0;
  for (let i = 0; i < n; i++) { const h = hyst * sig[i], v = b[i];
    if (v > h) { if (st === -1) cnt++; st = 1; } else if (v < -h) { if (st === 1) cnt++; st = -1; } }
  return cnt;
}
function hp(a, winSamp) {   // subtract a running mean of width winSamp
  const n = a.length, o = new Float64Array(n), r = Math.round(winSamp / 2);
  for (let i = 0; i < n; i++) { let s = 0, c = 0;
    for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += a[j]; c++; }
    o[i] = a[i] - s / c; }
  return o;
}
function countA(prof0, widthCells, floorPx, ppc, hyst) {
  const prof = process.env.LOGY === '1' ? Float64Array.from(prof0, (v) => Math.log(Math.max(1e-7, v))) : prof0;
  const a = gauss1d(prof, Math.max(K.SIG_SMOOTH, floorPx / ppc) / K.SAMP);
  /* PASS 1: no length scale at all — a quadratic detrend, global sigma. */
  const b1 = detrend(a);
  const n1 = alt(b1, hyst, 0);
  const stones1 = n1 / 2 + 0.5;
  const per1 = widthCells / Math.max(0.5, stones1);        // cells per stone, pass 1
  /* PASS 2: high-pass and local sigma at 2.5x the period pass 1 found. The
   * window is DERIVED FROM THE DATA, not declared, so it cannot be the thing
   * being measured; 2.5x is far enough above the period to pass it through. */
  const W = Math.max(4, Math.round(2.5 * per1 / K.SAMP));
  const b2 = detrend(hp(a, W));
  const n2 = alt(b2, hyst, W);
  return (n2 / 2 + 0.5) / widthCells;
}
const VJIT = +(process.env.VJIT||0.30), CRW = +(process.env.CRW||0.55), AOA = +(process.env.AOA||0.60);
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function render(L, ppc, style, wCells, seed, HC = 9) {
  const w = Math.round(wCells * ppc), h = Math.round(HC * ppc), R = rng(seed);
  const nx = Math.ceil(wCells / L) + 4, ny = Math.ceil(HC / L) + 4;
  const sx = new Float64Array(nx * ny), sy = new Float64Array(nx * ny), sv = new Float64Array(nx * ny), sg = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i;
    sx[k] = (i - 2 + 0.5 + (R() - 0.5) * 0.8) * L; sy[k] = (j - 2 + 0.5 + (R() - 0.5) * 0.8) * L;
    sv[k] = 1 + (R() - 0.5) * VJIT; sg[k] = R() < 0.30 ? 1 : 0; }
  const BODY = 0.02, HOT = 0.40, SEAMW = Math.min(0.09, 0.30 * L), Y = new Float64Array(w * h);
  const SS = 2;  // 2x2 supersample so a sub-pixel seam is not simply missed
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    let acc = 0;
    for (let oy = 0; oy < SS; oy++) for (let ox = 0; ox < SS; ox++) {
      const u = (px + (ox + 0.5) / SS) / ppc, v = (py + (oy + 0.5) / SS) / ppc;
      const ci = Math.floor(u / L) + 2, cj = Math.floor(v / L) + 2;
      let d1 = 1e9, d2 = 1e9, k1 = -1, k2 = -1;
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const k = j * nx + i, d = Math.hypot(u - sx[k], v - sy[k]);
        if (d < d1) { d2 = d1; k2 = k1; d1 = d; k1 = k; } else if (d < d2) { d2 = d; k2 = k; } }
      const gap = d2 - d1; let y;
      if (style === 'REFLIKE') { y = BODY * sv[k1];
        if (gap < SEAMW) { const t = 1 - gap / SEAMW; y = y * (1 - t) + HOT * t * t; } }
      else { const dy = (v - sy[k1]) / L;
        y = BODY * sv[k1] * (1 + CRW * Math.max(0, 1 - d1 / (0.55 * L))) * (1 - AOA * Math.min(1, Math.max(0, (dy + 0.15) / 0.55)));
        if (gap < SEAMW) { const t = 1 - gap / SEAMW, kk = k1 < k2 ? k1 : k2;
          y = sg[kk] ? y * (1 - t) + HOT * t * t : y * (1 - 0.75 * t); } }
      acc += y;
    }
    Y[py * w + px] = Math.max(1e-6, acc / (SS * SS) * (1 + (R() - 0.5) * 0.06));
  }
  return { Y, w, h, ppc, wCells };
}
const SIZES = [0.16, 0.22, 0.32, 0.48, 0.72, 1.00];
for (const ppc of [24, 52]) for (const bw of [2.36, 6.0]) for (const floorPx of [0.0]) {
  for (const hyst of [0.40]) {
    const row = [];
    for (const st of ['REFLIKE', 'OURSLIKE']) for (const L of SIZES) {
      const P = render(L, ppc, st, bw, 999 + Math.round(L * 1000) + ppc);
      const N = Math.round(bw * (1 - 2 * K.TRIM) / K.SAMP);
      const x0 = bw * K.TRIM * ppc, wpx = bw * (1 - 2 * K.TRIM) * ppc, out = [];
      for (let py = 2; py < P.h - 2; py += 3) {
        const prof = new Float64Array(N);
        for (let i = 0; i < N; i++) { const x = x0 + (i + 0.5) / N * wpx, xi = Math.floor(x), fx = x - xi;
          prof[i] = P.Y[py * P.w + xi] * (1 - fx) + P.Y[py * P.w + xi + 1] * fx; }
        out.push(countA(prof, bw * (1 - 2 * K.TRIM), floorPx, ppc, hyst));
      }
      row.push(`${st[0]}${L.toFixed(2)}:${med(out).toFixed(2)}/${(1 / L).toFixed(2)}(${((med(out) * L - 1) * 100).toFixed(0)}%)`);
    }
    console.log(`ppc${ppc} bw${bw} floor${floorPx} h${hyst}  ` + row.join(' '));
  }
}
