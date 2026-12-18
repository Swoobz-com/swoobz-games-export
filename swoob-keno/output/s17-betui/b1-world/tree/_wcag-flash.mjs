// S10 · WCAG 2.2 flash counter (SC 2.3.1 Three Flashes or Below Threshold, SC 2.3.2 Three Flashes), per pixel, streaming.
// Shared by _s9-rm-check.mjs (V61, the verdict of record) and _s10-flash-measure.mjs (measure-only, normal + QUICK path).
// Round 2 (verotty S10 r1 FAIL): red has its own chromaticity detector, window membership is by overlap, area = per-window union.
//
// Definitions (w3.org/TR/WCAG22, fetched 2026-09-26):
//  · relative luminance L = 0.2126 R + 0.7152 G + 0.0722 B on linearised sRGB (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ^ 2.4).
//  · GENERAL transitions: the change between ADJACENT peaks and valleys of L(t). Peaks/valleys use hysteresis H = 0.10: an extremum is
//    only confirmed once the signal has moved >= 0.10 away from it, so sub-0.10 wobble never splits a transition. The first sample is
//    the steady state before the effect (a plateau); the last candidate extremum is flushed at the end. A general transition has
//    |dL| >= 0.10 AND the darker of its two states < 0.80.
//  · RED transitions (Note 2 "relative luminance/color for red flashing" + Note 3), a SEPARATE detector on the chromaticity path,
//    independent of dL: the pixel's CIE 1976 u'v' track is reduced to adjacent opposing extrema (the leg's candidate = the colour
//    farthest in u'v' from the leg's start; it is confirmed once the track has come back >= 0.2 in u'v' from it, towards the start).
//    ARMING (r3): before the first leg the detector keeps the running u'v' extremes along 8 directions (45 degree steps; the 2-D
//    form of the general detector's running hi / lo) and arms as soon as the current colour is >= 0.2 in u'v' from any of them; the
//    leg's start is the LATEST such extreme (r4; the one adjacent to the current sample: r3 took the earliest, which merged a rest ->
//    flash change into the first flash leg and lost one transition). So a rest colour between the two flash states cannot hide the flash (r2 armed on
//    sample 0 only). The 8 directions under-read the path diameter by at most cos 22.5 deg for a single far point; an oscillating
//    flash arms at its second state change either way.
//    A red transition joins two adjacent extrema that are > 0.2 apart in u'v' and where one of the two states is SATURATED RED:
//    R/(R+G+B) >= 0.8 computed on the gamma-coded 8-bit values OR on the linearised values (either one suffices: the conservative
//    reading, because WCAG does not say which). Black / zero XYZ = the D65 white point u'v' (0.1978, 0.4683). No brightness floor.
//  · TIME OF A TRANSITION (window membership): a transition occupies [t_cross, t_end]. t_cross = the first sample at which the signal
//    is >= 0.10 away from the previous extremum (red: >= 0.2 in u'v'); t_end = the sample where its extremum is reached. It counts in a
//    window when any part of [t_cross, t_end] overlaps the window (conservative: a slow transition already under way counts).
//  · WINDOW CONVENTION: every half-open window [t, t + 1000 ms) (1e-6 ms float guard). A pixel FAILS when some window holds >= 7
//    general (or >= 7 red) transitions (7 transitions = more than three flashes); reported: max transitions n, max flashes floor(n/2).
//  · The strict per-pixel verdict meets 2.3.2 (and so 2.3.1) for flashes that stay on the same pixels. It does NOT see a flash that
//    moves (four large flashes per second, each on different pixels, pass per pixel); the area figure below is information only.
import { inflateSync } from 'node:zlib';

export const WCAG = Object.freeze({ H: 0.10, DARK: 0.80, WIN: 1000, FAIL_AT: 7, RED_RATIO: 0.8, RED_DUV: 0.2, EPS: 1e-6 });
export const LIN = new Float64Array(256);
for (let i = 0; i < 256; i++) { const v = i / 255; LIN[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
export const lum = (r, g, b) => 0.2126 * LIN[r] + 0.7152 * LIN[g] + 0.0722 * LIN[b];
const WU = 0.1978, WV = 0.4683;
const DIRS = Float64Array.from([0, 1, 2, 3, 4, 5, 6, 7].flatMap(e => [Math.cos(e * Math.PI / 4), Math.sin(e * Math.PI / 4)]));   // r3: the 8 arming directions
export function uv(r, g, b) {   // CIE 1976 u'v' from 8-bit sRGB (sRGB -> XYZ D65 matrix)
  const R = LIN[r], G = LIN[g], B = LIN[b];
  const X = 0.4124 * R + 0.3576 * G + 0.1805 * B, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = 0.0193 * R + 0.1192 * G + 0.9505 * B, d = X + 15 * Y + 3 * Z;
  return d > 0 ? [4 * X / d, 9 * Y / d] : [WU, WV];
}
// saturated red: gamma-coded OR linear R/(R+G+B) >= 0.8 (black = 0)
export const satRed = (r, g, b) => (r + g + b > 0 && r / (r + g + b) >= WCAG.RED_RATIO) || (LIN[r] > 0 && LIN[r] / (LIN[r] + LIN[g] + LIN[b]) >= WCAG.RED_RATIO);

// minimal PNG decoder (8-bit RGB / RGBA, non-interlaced: what Chrome's screenshots are)
export function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let o = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (o < buf.length) { const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12] !== 0) throw new Error('PNG: only 8-bit non-interlaced'); ct = d[9]; }
    else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    o += 12 + len; }
  const ch = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!ch) throw new Error('PNG colour type ' + ct);
  const raw = inflateSync(Buffer.concat(idat)), stride = w * ch, out = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], s = y * (stride + 1) + 1, r = y * stride, p = r - stride;
    for (let x = 0; x < stride; x++) { const a = x >= ch ? out[r + x - ch] : 0, b = y ? out[p + x] : 0, c = (x >= ch && y) ? out[p + x - ch] : 0; let v = raw[s + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += (pa <= pb && pa <= pc) ? a : pb <= pc ? b : c; }
      out[r + x] = v & 255; } }
  return { w, h, ch, data: out };
}

// window ring: per pixel the last K transitions as (cross sample, end sample); the max count over windows is taken at s = t_end(j)
// (the max stabbing point of the intervals (t_cross - WIN, t_end]); failIv collects the window-start ranges where >= FAIL_AT overlap
class Ring {
  constructor(N, K) { this.K = K; this.a = new Uint16Array(N * K); this.b = new Uint16Array(N * K); this.cnt = new Uint16Array(N); this.max = new Uint8Array(N); this.cap = false; this.failIv = []; }
  add(k, ai, bi, times) {
    const K = this.K, n = this.cnt[k], base = k * K; this.a[base + (n % K)] = ai; this.b[base + (n % K)] = bi; this.cnt[k] = n + 1;
    const lo = Math.max(0, n + 1 - K), tN = times[ai];
    for (let j = lo; j <= n; j++) {                           // windows starting at t_end(j): count i = j .. n with t_cross(i) < t_end(j) + WIN
      const tj = times[this.b[base + (j % K)]]; if (!(tN < tj + WCAG.WIN - WCAG.EPS)) continue;
      let c = 0; for (let i = j; i <= n; i++) if (times[this.a[base + (i % K)]] < tj + WCAG.WIN - WCAG.EPS) c++;
      if (c > this.max[k]) this.max[k] = c;
      if (c === K && j === lo && lo > 0) this.cap = true;       // every stored transition is inside: the true count may be higher
      if (n - j === WCAG.FAIL_AT - 1) this.failIv.push([k, tN - WCAG.WIN, tj]);   // transitions j .. j+6 all overlap for s in (t_cross(j+6) - WIN, t_end(j)]
    }
  }
}

// FlashCounter: one per pixel set. idx = Int32Array of pixel indices (y * w + x) into the frames that will be pushed.
export class FlashCounter {
  constructor(idx, { K = 16, KR = 16, track = false } = {}) {
    const N = idx.length; this.idx = idx; this.N = N; this.K = K; this.KR = KR;
    this.times = [];
    // general (luminance) state
    this.dir = new Int8Array(N); this.anc = new Float32Array(N); this.hi = new Float32Array(N); this.lo = new Float32Array(N);
    this.hiI = new Uint16Array(N); this.loI = new Uint16Array(N); this.legI = new Uint16Array(N);
    this.g = new Ring(N, K); this.all = new Uint16Array(N);
    // red (chromaticity) state
    this.rOn = new Uint8Array(N); this.rAu = new Float32Array(N); this.rAv = new Float32Array(N); this.rAs = new Uint8Array(N);
    this.rCu = new Float32Array(N); this.rCv = new Float32Array(N); this.rCs = new Uint8Array(N); this.rCd = new Float32Array(N); this.rCI = new Uint16Array(N); this.rLeg = new Uint16Array(N);
    this.r = new Ring(N, KR); this.rAll = new Uint16Array(N);
    this.eU = new Float32Array(N * 8); this.eV = new Float32Array(N * 8); this.eI = new Uint16Array(N * 8); this.eS = new Uint8Array(N * 8);   // r3: pre-arming extremes
    this.satG = new Uint8Array(N); this.satL = new Uint8Array(N);   // ever saturated red under the gamma / the linear ratio
    this.trans = track ? Array.from({ length: N }, () => []) : null;
    this.nanSamples = 0; this.badTimes = 0;   // r6: invalid measurement data is COUNTED, never silently skipped (the gate turns it into an instrument fault)
  }
  push(buf, ch, t) {
    const ti = this.times.length;
    if (!Number.isFinite(t) || (ti > 0 && !(t > this.times[ti - 1]))) this.badTimes++;   // r6: NaN or non-monotonic timestamp
    this.times.push(t);
    if (ti > 65000) throw new Error('too many samples');
    const idx = this.idx, N = this.N, H = WCAG.H, HR = WCAG.RED_DUV, dir = this.dir, anc = this.anc, hi = this.hi, lo = this.lo;
    for (let k = 0; k < N; k++) {
      const p = idx[k] * ch, r = buf[p], g = buf[p + 1], b = buf[p + 2], R = LIN[r], G = LIN[g], B = LIN[b];
      const L = Math.fround(0.2126 * R + 0.7152 * G + 0.0722 * B);   // fround: compared against Float32 state, so a plateau never reads as a new extremum
      if (L !== L) { this.nanSamples++; continue; }                 // r6: NaN sample (not a byte value): counted, the gate fails on it
      const sg = r + g + b > 0 && r / (r + g + b) >= WCAG.RED_RATIO, sl = R > 0 && R / (R + G + B) >= WCAG.RED_RATIO, sat = sg || sl ? 1 : 0;
      if (sg) this.satG[k] = 1; if (sl) this.satL[k] = 1;
      const X = 0.4124 * R + 0.3576 * G + 0.1805 * B, Z = 0.0193 * R + 0.1192 * G + 0.9505 * B, dd = X + 15 * L + 3 * Z;
      const u = Math.fround(dd > 0 ? 4 * X / dd : WU), v = Math.fround(dd > 0 ? 9 * L / dd : WV);
      if (ti === 0) { anc[k] = hi[k] = lo[k] = L; this.hiI[k] = this.loI[k] = 0; dir[k] = 0;
        this.rAu[k] = this.rCu[k] = u; this.rAv[k] = this.rCv[k] = v; this.rAs[k] = this.rCs[k] = sat; this.rCd[k] = 0; this.rCI[k] = 0; this.rOn[k] = 0;
        for (let e = 0; e < 8; e++) { this.eU[k * 8 + e] = u; this.eV[k * 8 + e] = v; this.eI[k * 8 + e] = 0; this.eS[k * 8 + e] = sat; } continue; }
      // ---- general ----
      const d = dir[k];
      if (d === 0) {
        if (L > hi[k]) { hi[k] = L; this.hiI[k] = ti; }
        if (L < lo[k]) { lo[k] = L; this.loI[k] = ti; }
        if (hi[k] - lo[k] >= H) { this.legI[k] = ti;
          if (this.hiI[k] === ti) { anc[k] = lo[k]; dir[k] = 1; }   // rose >= H from the lowest point: that valley starts the leg
          else { anc[k] = hi[k]; dir[k] = -1; } }
      } else if (d === 1) {
        if (L > hi[k]) { hi[k] = L; this.hiI[k] = ti; }
        else if (hi[k] - L >= H) { this.emitG(k, anc[k], hi[k], this.legI[k], this.hiI[k]); anc[k] = hi[k]; dir[k] = -1; lo[k] = L; this.loI[k] = ti; this.legI[k] = ti; }
      } else if (d === -1) {
        if (L < lo[k]) { lo[k] = L; this.loI[k] = ti; }
        else if (L - lo[k] >= H) { this.emitG(k, anc[k], lo[k], this.legI[k], this.loI[k]); anc[k] = lo[k]; dir[k] = 1; hi[k] = L; this.hiI[k] = ti; this.legI[k] = ti; }
      }
      // ---- red (chromaticity path) ----
      if (!this.rOn[k]) {                                       // r3: arm on the colour range seen so far (8 running directional extremes)
        let best = -1, bi = -1, bd = 0;   // r4: the LATEST qualifying extreme (adjacent to the current sample), not the earliest
        for (let e = 0; e < 8; e++) { const q = k * 8 + e, dq = Math.fround(Math.hypot(u - this.eU[q], v - this.eV[q]));
          if (dq >= HR && this.eI[q] > bi) { best = q; bi = this.eI[q]; bd = dq; } }
        if (best >= 0) { this.rAu[k] = this.eU[best]; this.rAv[k] = this.eV[best]; this.rAs[k] = this.eS[best];
          this.rCu[k] = u; this.rCv[k] = v; this.rCs[k] = sat; this.rCd[k] = bd; this.rCI[k] = ti; this.rLeg[k] = ti; this.rOn[k] = 1; continue; }
        for (let e = 0; e < 8; e++) { const q = k * 8 + e, cx = DIRS[2 * e], cy = DIRS[2 * e + 1];
          if (u * cx + v * cy > this.eU[q] * cx + this.eV[q] * cy) { this.eU[q] = u; this.eV[q] = v; this.eI[q] = ti; this.eS[q] = sat; } }
        continue;
      }
      const da = Math.fround(Math.hypot(u - this.rAu[k], v - this.rAv[k]));   // fround: compared against the Float32 candidate distance
      if (da > this.rCd[k]) { this.rCu[k] = u; this.rCv[k] = v; this.rCs[k] = sat; this.rCd[k] = da; this.rCI[k] = ti; }
      else if (this.rOn[k] && Math.hypot(u - this.rCu[k], v - this.rCv[k]) >= HR) {   // came back >= 0.2 from the far extremum: confirmed
        this.emitR(k);
        this.rAu[k] = this.rCu[k]; this.rAv[k] = this.rCv[k]; this.rAs[k] = this.rCs[k];
        this.rCu[k] = u; this.rCv[k] = v; this.rCs[k] = sat; this.rCd[k] = Math.hypot(u - this.rAu[k], v - this.rAv[k]); this.rCI[k] = ti; this.rLeg[k] = ti;
      }
    }
  }
  finish() {
    for (let k = 0; k < this.N; k++) {
      if (this.dir[k] === 1 && this.hi[k] - this.anc[k] >= WCAG.H) this.emitG(k, this.anc[k], this.hi[k], this.legI[k], this.hiI[k]);
      else if (this.dir[k] === -1 && this.anc[k] - this.lo[k] >= WCAG.H) this.emitG(k, this.anc[k], this.lo[k], this.legI[k], this.loI[k]);
      this.dir[k] = 2;
      if (this.rOn[k]) this.emitR(k); this.rOn[k] = 0;
    }
  }
  emitG(k, a, c, ai, bi) {
    this.all[k]++;
    const gen = Math.abs(c - a) >= WCAG.H && Math.min(a, c) < WCAG.DARK;
    if (this.trans) this.trans[k].push({ kind: 'L', cross: this.times[ai], t: this.times[bi], from: +a.toFixed(4), to: +c.toFixed(4), gen });
    if (gen) this.g.add(k, ai, bi, this.times);
  }
  emitR(k) {
    this.rAll[k]++;
    const red = this.rCd[k] > WCAG.RED_DUV && (this.rAs[k] || this.rCs[k]);
    if (this.trans) this.trans[k].push({ kind: 'uv', cross: this.times[this.rLeg[k]], t: this.times[this.rCI[k]], duv: +this.rCd[k].toFixed(4), red: !!red });
    if (red) this.r.add(k, this.rLeg[k], this.rCI[k], this.times);
  }
  get failIv() { return this.g.failIv; }
  get rFailIv() { return this.r.failIv; }
  get gMax() { return this.g.max; }
  get gCnt() { return this.g.cnt; }
  stats() {
    let gMax = 0, gArg = -1, rMax = 0, rArg = -1, gFail = 0, rFail = 0, gAny = 0, allAny = 0, rAny = 0, sG = 0, sL = 0;
    for (let k = 0; k < this.N; k++) { const gm = this.g.max[k], rm = this.r.max[k];
      if (gm > gMax) { gMax = gm; gArg = k; } if (rm > rMax) { rMax = rm; rArg = k; }
      if (gm >= WCAG.FAIL_AT) gFail++; if (rm >= WCAG.FAIL_AT) rFail++; if (this.g.cnt[k]) gAny++; if (this.all[k]) allAny++; if (this.r.cnt[k]) rAny++; sG += this.satG[k]; sL += this.satL[k]; }
    return { px: this.N, frames: this.times.length, maxTrans: gMax, maxFlashes: gMax >> 1, capped: this.g.cap, argPx: gArg >= 0 ? this.idx[gArg] : -1,
      maxRedTrans: rMax, maxRedFlashes: rMax >> 1, redCapped: this.r.cap, argRedPx: rArg >= 0 ? this.idx[rArg] : -1, pxFail: gFail, pxRedFail: rFail,
      pxWithGeneral: gAny, pxWithAnyTransition: allAny, pxWithRed: rAny, pxSatRedGamma: sG, pxSatRedLinear: sL, pxSaturatedRedSeen: Math.max(sG, sL),
      nanSamples: this.nanSamples, badTimes: this.badTimes,
      pass: gMax < WCAG.FAIL_AT && rMax < WCAG.FAIL_AT };
  }
}

// AREA (information only; computed when strict fails): WCAG's "combined area of flashes occurring concurrently". For every window
// position s, the pixels that are over the count IN THAT SAME WINDOW (>= 7 transitions overlapping [s, s + 1000)) form a mask; the
// share of that mask inside a field rectangle, max over field positions AND window positions. The field = the smaller (by area) of
// 341 x 256 CSS px (WCAG note 1 at 1024 x 768) and 1/3 x 1/3 of the viewport, given in DEVICE px as [fw, fh]. It is still per-pixel
// based (pixels with < 7 transitions each never count), so it can under-read a flash that moves across pixels.
export function fieldFor(cssW, cssH, dpr) { const a = [341, 256], b = [cssW / 3, cssH / 3]; const f = a[0] * a[1] <= b[0] * b[1] ? a : b; return { css: f.map(Math.round), dev: f.map(x => Math.max(1, Math.round(x * dpr))), which: f === a ? '341x256 CSS' : '1/3 x 1/3 viewport' }; }
export function areaEscape(failIv, idxMap, W, H, field) {
  const fw = Math.min(W, field[0]), fh = Math.min(H, field[1]), area = fw * fh;
  if (!failIv.length) return { worst: 0, field: [fw, fh], at: null, atWindowStart: null, windows: 0 };
  const I = new Float64Array((W + 1) * (H + 1)), best = mask => {
    for (let y = 0; y < H; y++) { let s = 0; const r0 = y * (W + 1), r1 = (y + 1) * (W + 1); for (let x = 0; x < W; x++) { s += mask[y * W + x]; I[r1 + x + 1] = I[r0 + x + 1] + s; } }
    let m = 0, at = null;
    for (let y = 0; y + fh <= H; y++) for (let x = 0; x + fw <= W; x++) { const v = I[(y + fh) * (W + 1) + x + fw] - I[y * (W + 1) + x + fw] - I[(y + fh) * (W + 1) + x] + I[y * (W + 1) + x]; if (v > m) { m = v; at = { x, y }; } }
    return { f: m / area, at }; };
  const starts = [...new Set(failIv.map(v => v[2]))].sort((a, b) => a - b), m = new Uint8Array(W * H); let worst = 0, at = null, atS = null;
  for (const s of starts) { m.fill(0); for (const [k, lo, hi] of failIv) if (s > lo && s <= hi) m[idxMap[k]] = 1; const b = best(m); if (b.f > worst) { worst = b.f; at = b.at; atS = s; } }
  return { worst, field: [fw, fh], at, atWindowStart: atS, windows: starts.length };
}

// synthetic controls: one pixel, 1 ms samples, colour(t) -> [r, g, b]; returns the counter's stats + its transition log
export function synth(colourAt, ms = 4000) {
  const c = new FlashCounter(Int32Array.of(0), { track: true }), px = new Uint8Array(4);
  for (let t = 0; t <= ms; t++) { const [r, g, b] = colourAt(t); px[0] = r; px[1] = g; px[2] = b; px[3] = 255; c.push(px, 4, t); }
  c.finish(); return { ...c.stats(), trans: c.trans[0] };
}
export const square = (hz, A, B) => t => (Math.floor(t * 2 * hz / 1000) % 2 ? B : A);
const greyOf = L => { let best = 0; for (let v = 0; v < 256; v++) if (Math.abs(lum(v, v, v) - L) < Math.abs(lum(best, best, best) - L)) best = v; return [best, best, best]; };
// the synthetic controls (S10 brief §2.4 + fix round r2); expect = the verdict the counter must give on the named count
export function controls() {
  const K = [0, 0, 0], W = [255, 255, 255], RED = [255, 0, 0], G128 = [128, 128, 128], G20 = [20, 20, 20];
  let g20 = greyOf(0.20), g29 = g20; for (let v = g20[0] + 1; v < 256; v++) if (Math.abs(lum(v, v, v) - lum(...g20) - 0.09) < Math.abs(lum(...g29) - lum(...g20) - 0.09)) g29 = [v, v, v];
  const g85 = greyOf(0.85), g97 = greyOf(0.97);
  // slow 7th: six instant transitions 0 .. 750 ms (black/white), then a 150 ms ramp 900 -> 1050 ms to white (verotty stamp-edge)
  const ramp7 = t => { if (t < 900) return (Math.floor(t / 150) % 2) ? K : W; if (t >= 1050) return W; return greyOf((t - 900) / 150); };
  const ramp7T = t => ramp7(t - 100);   // 100 ms of steady white first (the before-effect plateau)
  const du = (A, B) => { const a = uv(...A), b = uv(...B); return Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(3); };
  const rows = [
    { name: '4 Hz full-swing square (black <-> white)', f: square(4, K, W), expect: 'FAIL', kind: 'general' },
    { name: '3 Hz full-swing square (black <-> white)', f: square(3, K, W), expect: 'PASS', kind: 'general' },
    { name: '3.5 Hz full-swing square (7 transitions per window)', f: square(3.5, K, W), expect: 'FAIL', kind: 'general' },
    { name: `10 Hz, amplitude ${(lum(...g29) - lum(...g20)).toFixed(4)} (grey ${g20[0]} <-> ${g29[0]}, below 0.10)`, f: square(10, g20, g29), expect: 'PASS', kind: 'general' },
    { name: `10 Hz, ${lum(...g85).toFixed(4)} <-> ${lum(...g97).toFixed(4)} (grey ${g85[0]} <-> ${g97[0]}, darker >= 0.80)`, f: square(10, g85, g97), expect: 'PASS', kind: 'general' },
    { name: 'slow 7th transition: 6 instant (100 .. 850 ms) + a 150 ms ramp starting at 1000 ms, under way inside [100, 1100)', f: ramp7T, expect: 'FAIL', kind: 'general' },
    { name: '5 Hz saturated red (255,0,0) <-> black', f: square(5, RED, K), expect: 'FAIL', kind: 'red' },
    { name: `5 Hz isoluminant red (255,0,0) <-> grey 128 (dL ${(lum(...G128) - lum(...RED)).toFixed(4)}, du'v' ${du(RED, G128)})`, f: square(5, RED, G128), expect: 'FAIL', kind: 'red' },
    { name: `5 Hz (160,0,0) <-> grey 20 (dL ${(lum(160, 0, 0) - lum(...G20)).toFixed(4)}, du'v' ${du([160, 0, 0], G20)})`, f: square(5, [160, 0, 0], G20), expect: 'FAIL', kind: 'red' },
    { name: `5 Hz (140,30,30) <-> grey 20 (gamma ratio ${(140 / 200).toFixed(2)}, linear ratio ${(LIN[140] / (LIN[140] + 2 * LIN[30])).toFixed(2)}, du'v' ${du([140, 30, 30], G20)})`, f: square(5, [140, 30, 30], G20), expect: 'FAIL', kind: 'red' },
    { name: '2 Hz saturated red (255,0,0) <-> black', f: square(2, RED, K), expect: 'PASS', kind: 'red' },
    { name: `equal-brightness series (verotty r3): rest (255,150,60) 200 ms, then exactly 7 changes (255,0,0) <-> (100,100,255) starting on red (dL ${Math.abs(lum(255, 0, 0) - lum(100, 100, 255)).toFixed(3)}), then hold`, f: t => t < 200 ? [255, 150, 60] : t >= 1200 ? [100, 100, 255] : (Math.floor((t - 200) * 7 / 1000) % 2 ? [100, 100, 255] : RED), expect: 'FAIL', kind: 'red' },
    { name: `mid-colour rest (200,70,70) for 100 ms, then a 5 Hz (255,0,0) <-> grey 128 pulse (rest is ${du([200, 70, 70], RED)} / ${du([200, 70, 70], G128)} u'v' from the two states)`, f: t => t < 100 ? [200, 70, 70] : square(5, RED, G128)(t - 100), expect: 'FAIL', kind: 'red' }];
  return rows.map(r => { const s = synth(r.f); const n = r.kind === 'red' ? s.maxRedTrans : s.maxTrans, got = n >= WCAG.FAIL_AT ? 'FAIL' : 'PASS';
    return { ...r, s, n, got, ok: got === r.expect, allTrans: s.trans.length }; });
}
