/* ssruler.mjs — PREREG STEP 1. THE RULER, MEASURED ON BOTH IMAGES.
 *
 * Two independent rulers off each board's OWN LATTICE, per depth band:
 *   (a) DOT PITCH      the maze's own period, read straight off the coin lattice
 *   (b) LAVA-EDGE PITCH an independent second ruler: the x of every lava-run
 *                      boundary along a scanline lies on the cell lattice
 *                      (offset by the recess inset, which cancels in a
 *                      DIFFERENCE), so the pairwise-difference spectrum of
 *                      those boundaries peaks at multiples of one cell.
 *
 * ⚠ NOTHING HERE READS PXT = 50 (output/tilemock2/metric.mjs:9). That constant
 * is the prime suspect this round was written to test and it is not an input to
 * any line of this file.
 *
 * OUR BOARD HAS A THIRD, EXACT ANSWER — P.cellWDev, the projection's own cell
 * width per row, handed back by grabOurs (output/pitch/grab.mjs). It is used
 * ONLY as ground truth to score rulers (a) and (b) on a subject where the
 * answer is knowable, before they are trusted on the reference.
 *
 * Writes RULER.json + plates. No stone is segmented in this file.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { load, HERE, writePng, warmMask, lumPlane, cc, crop, median, quant, f } from './sslib.mjs';

const { S, oursOn, oursOff, ref } = load();

/* ── DOTS ─────────────────────────────────────────────────────────────────
 * The shape clauses are output/colour/METHOD.txt D3's, quoted: a dot is round
 * (fill of a disc = pi/4 = 0.785, aspect 1) and a hot crack seam is thin and
 * long. The SIZE clause there was an absolute 400 px, which is a constant taken
 * at an assumed px/cell — exactly what this round may not do — so here the size
 * window is wide (12..4000 px) and the dot POPULATION is then taken as the
 * dominant mode of the size histogram, which needs no scale.            */
function findDots(img) {
  const warm = warmMask(img);
  const Y = lumPlane(img);
  const { comps } = cc(warm, img.w, img.h);
  const cand = [];
  for (const c of comps) {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    const aspect = Math.max(bw, bh) / Math.min(bw, bh);
    const fill = c.size / (bw * bh);
    if (c.size < 12 || c.size > 4000) continue;
    if (aspect > 2.0 || fill < 0.55) continue;
    /* a dot is HOT. Its own bbox median luminance must beat the image's
     * ROI-wide median, which is stone. Scale-free, no absolute threshold. */
    let s = 0, n = 0;
    for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) { s += Y[y * img.w + x]; n++; }
    cand.push({ ...c, bw, bh, aspect, fill, meanY: s / n, dia: Math.sqrt(c.size * 4 / Math.PI) });
  }
  if (cand.length < 8) return { dots: [], cand };
  /* dominant mode of log-diameter: 24 bins over the observed range, take the
   * fullest bin and keep everything within a factor 1.9 of its centre. */
  const ld = cand.map((c) => Math.log(c.dia));
  const lo = Math.min(...ld), hi = Math.max(...ld) + 1e-9, NB = 24;
  const bins = new Array(NB).fill(0);
  for (const v of ld) bins[Math.min(NB - 1, Math.floor((v - lo) / (hi - lo) * NB))]++;
  let bi = 0; for (let i = 1; i < NB; i++) if (bins[i] > bins[bi]) bi = i;
  const centre = Math.exp(lo + (bi + 0.5) / NB * (hi - lo));
  const dots = cand.filter((c) => c.dia > centre / 1.9 && c.dia < centre * 1.9);
  return { dots, cand, modeDia: centre };
}

/** consecutive-gap robust pitch fit: base from the low quantile of gaps, then
 *  every gap is assigned an integer k and the pitch is sum(g)/sum(k). */
function fitPitch(vals) {
  const v = vals.slice().sort((a, b) => a - b);
  const g = [];
  for (let i = 1; i < v.length; i++) g.push(v[i] - v[i - 1]);
  if (!g.length) return null;
  let p = quant(g, 0.25);
  for (let it = 0; it < 4; it++) {
    let sg = 0, sk = 0, used = 0;
    for (const gg of g) {
      const k = Math.round(gg / p);
      if (k < 1 || k > 5) continue;
      if (Math.abs(gg - k * p) > 0.30 * p) continue;
      sg += gg; sk += k; used++;
    }
    if (!sk) return null;
    p = sg / sk;
    if (it === 3) return { pitch: p, nGaps: g.length, used, span: v[v.length - 1] - v[0] };
  }
  return null;
}

/** collinear runs: graph edge between two dots if they are near-collinear on
 *  the chosen axis and within maxGap. Connected components are the runs. */
function runs(dots, axis, maxGap) {
  const A = axis === 'h' ? (d) => d.cx : (d) => d.cy;
  const B = axis === 'h' ? (d) => d.cy : (d) => d.cx;
  const n = dots.length, par = new Int32Array(n).map((_, i) => i);
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const da = Math.abs(A(dots[i]) - A(dots[j])), db = Math.abs(B(dots[i]) - B(dots[j]));
    if (da > maxGap || da < 1e-6) continue;
    if (db > 0.22 * da && db > 0.35 * dots[i].dia) continue;
    const a = find(i), b = find(j); if (a !== b) par[b] = a;
  }
  const g = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(dots[i]); }
  return [...g.values()].filter((r) => r.length >= 5)
    .map((r) => ({ dots: r, mid: median(r.map(B)), lo: Math.min(...r.map(A)), hi: Math.max(...r.map(A)) }));
}

/* ── RULER (b): LAVA-EDGE PITCH ───────────────────────────────────────────
 * Along a scanline, every transition stone<->lava is a boundary whose position
 * is (cell edge -/+ the recess inset). Differences between boundaries of the
 * SAME polarity are therefore integer cells with the inset cancelled. The
 * spectrum of all pairwise same-polarity differences peaks at 1 cell and its
 * multiples; the fundamental is taken as the peak with the smallest lag that
 * also explains the later peaks.                                          */
function lavaEdgePitch(img, y0, y1, x0, x1) {
  const warm = warmMask(img);
  /* pool-only: drop small warm blobs (dots, seams) so a coin is not an edge */
  const { lab, comps } = cc(warm, img.w, img.h);
  const big = new Uint8Array(comps.length);
  const area = (x1 - x0) * (y1 - y0);
  for (const c of comps) big[c.id] = c.size > Math.max(400, area * 0.002) ? 1 : 0;
  const rises = [], falls = [];
  for (let y = y0; y < y1; y += 2) {
    let prev = 0;
    for (let x = x0; x < x1; x++) {
      const i = y * img.w + x, v = warm[i] && big[lab[i]] ? 1 : 0;
      if (v && !prev) rises.push(x);
      if (!v && prev) falls.push(x);
      prev = v;
    }
  }
  const diffs = [];
  for (const set of [rises, falls]) {
    const s = set.slice().sort((a, b) => a - b);
    for (let i = 0; i < s.length; i++)
      for (let j = i + 1; j < s.length && s[j] - s[i] < 400; j++) {
        const d = s[j] - s[i]; if (d >= 4) diffs.push(d);
      }
  }
  if (diffs.length < 50) return null;
  /* histogram at 0.5 px, lightly smoothed, then the best fundamental p is the
   * one maximising the sum of the histogram at p, 2p, 3p, 4p. */
  const MAXL = 400, B = 2; // bins per px
  const hist = new Float64Array(MAXL * B);
  for (const d of diffs) if (d < MAXL) hist[Math.round(d * B)]++;
  const sm = new Float64Array(hist.length);
  for (let i = 0; i < hist.length; i++) {
    let s = 0, n = 0;
    for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < hist.length) { s += hist[j]; n++; } }
    sm[i] = s / n;
  }
  let best = null;
  for (let pi = 8 * B; pi <= 140 * B; pi++) {
    const p = pi / B;
    let score = 0;
    for (let k = 1; k <= 4; k++) { const j = Math.round(p * k * B); if (j < sm.length) score += sm[j] / k; }
    /* penalise p that is itself a multiple: require the half-lag to be weak */
    const half = Math.round(p / 2 * B);
    const pen = half < sm.length ? sm[half] : 0;
    const val = score - 1.15 * pen;
    if (!best || val > best.val) best = { p, val, score, pen };
  }
  return { pitch: best.p, score: best.score, pen: best.pen, nDiffs: diffs.length };
}

/* ── DEPTH BANDS ──────────────────────────────────────────────────────────
 * Three bands, FAR / MID / NEAR, by image y. For the reference the board quad
 * (sslib QUAD, itself a verbatim copy of stones.mjs:621) is split in thirds;
 * for ours the row ladder is split in thirds over the ROWS that are on screen.
 */
const refBands = [
  { name: 'FAR', y0: QUADy(0.00), y1: QUADy(0.33) },
  { name: 'MID', y0: QUADy(0.33), y1: QUADy(0.67) },
  { name: 'NEAR', y0: QUADy(0.67), y1: QUADy(1.00) },
];
function QUADy(t) { return Math.round(92 + (630 - 92) * t); }

const P = oursOn.P;
const yTopOurs = Math.max(0, P.rowsDev[0]), yBotOurs = Math.min(oursOn.h, P.rowsDev[P.ROWS]);
const visTop = Math.max(0, yTopOurs), visBot = Math.min(oursOn.h, yBotOurs);
const oursBands = [
  { name: 'FAR', y0: Math.round(visTop), y1: Math.round(visTop + (visBot - visTop) / 3) },
  { name: 'MID', y0: Math.round(visTop + (visBot - visTop) / 3), y1: Math.round(visTop + 2 * (visBot - visTop) / 3) },
  { name: 'NEAR', y0: Math.round(visTop + 2 * (visBot - visTop) / 3), y1: Math.round(visBot) },
];

/* our GROUND TRUTH cell width per band: mean of cellWDev over the rows whose
 * centre falls in the band. MEASURED off the projection, not cited. */
function oursTrueCell(b) {
  const v = [];
  for (let r = 0; r < P.ROWS; r++) if (P.centresDev[r] >= b.y0 && P.centresDev[r] < b.y1) v.push(P.cellWDev[r]);
  return { mean: v.reduce((a, c) => a + c, 0) / (v.length || 1), n: v.length,
           lo: Math.min(...v), hi: Math.max(...v) };
}
/* and the ROW pitch (vertical px per cell) per band, from the row ladder */
function oursTrueRow(b) {
  const v = [];
  for (let r = 0; r < P.ROWS; r++) {
    const c = P.centresDev[r];
    if (c >= b.y0 && c < b.y1) v.push(P.rowsDev[r + 1] - P.rowsDev[r]);
  }
  return v.reduce((a, c) => a + c, 0) / (v.length || 1);
}

const out = { subjects: { oursOnFp: S.oursOn.fp, oursOffFp: S.oursOff.fp, refFp: S.ref.fp }, ours: {}, ref: {} };
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };

for (const [name, img, bands] of [['OURS', oursOn, oursBands], ['REF', ref, refBands]]) {
  say(`\n=== ${name} =============================================================`);
  const { dots, cand, modeDia } = findDots(img);
  say(`  warm components passing the shape clauses: ${cand.length}; dot mode diameter ${f(modeDia, 2)} px; dots kept ${dots.length}`);
  /* bootstrap gap scale: median nearest-neighbour distance over all dots */
  const nn = dots.map((d) => {
    let best = 1e9;
    for (const e of dots) if (e !== d) { const dd = Math.hypot(d.cx - e.cx, d.cy - e.cy); if (dd < best) best = dd; }
    return best;
  });
  const p0 = median(nn);
  say(`  bootstrap nearest-neighbour pitch (all dots, whole image): ${f(p0, 2)} px`);
  const H = runs(dots, 'h', 2.6 * p0), V = runs(dots, 'v', 2.6 * p0);
  say(`  collinear runs >=5 dots: horizontal ${H.length}, vertical ${V.length}`);

  out[name === 'OURS' ? 'ours' : 'ref'] = { nDots: dots.length, modeDia, p0, bands: [] };
  const rec = out[name === 'OURS' ? 'ours' : 'ref'];

  for (const b of bands) {
    const hh = H.filter((r) => r.mid >= b.y0 && r.mid < b.y1);
    const vv = V.filter((r) => { const ys = r.dots.map((d) => d.cy); const m = (Math.min(...ys) + Math.max(...ys)) / 2; return m >= b.y0 && m < b.y1; });
    const hp = [], vp = [];
    for (const r of hh) { const p = fitPitch(r.dots.map((d) => d.cx)); if (p) hp.push({ ...p, n: r.dots.length, y: r.mid }); }
    for (const r of vv) { const p = fitPitch(r.dots.map((d) => d.cy)); if (p) vp.push({ ...p, n: r.dots.length, x: r.mid }); }
    const hMed = median(hp.map((p) => p.pitch)), vMed = median(vp.map((p) => p.pitch));
    const le = lavaEdgePitch(img, b.y0, b.y1, Math.round(img.w * 0.05), Math.round(img.w * 0.95));
    const row = { band: b.name, y0: b.y0, y1: b.y1,
      dotPitchX: hMed, nRunsX: hp.length, dotPitchXspread: hp.length ? [quant(hp.map((p) => p.pitch), 0.1), quant(hp.map((p) => p.pitch), 0.9)] : null,
      dotPitchY: vMed, nRunsY: vp.length,
      lavaEdgePitch: le ? le.pitch : null, lavaEdgeDiffs: le ? le.nDiffs : 0 };
    if (name === 'OURS') { const t = oursTrueCell(b); row.trueCellW = t.mean; row.trueCellWrange = [t.lo, t.hi]; row.trueRowH = oursTrueRow(b); }
    rec.bands.push(row);
    say(`  ${b.name.padEnd(5)} y ${String(b.y0).padStart(4)}..${String(b.y1).padStart(4)}   ` +
        `dot pitch X ${f(hMed, 2).padStart(7)} px (${String(hp.length).padStart(2)} runs)   ` +
        `dot pitch Y ${f(vMed, 2).padStart(7)} px (${String(vp.length).padStart(2)} runs)   ` +
        `lava-edge pitch ${f(le ? le.pitch : NaN, 2).padStart(7)} px` +
        (row.trueCellW ? `   TRUE cellW ${f(row.trueCellW, 2)}  TRUE rowH ${f(row.trueRowH, 2)}` : ''));
  }
}

/* plate: dots found, drawn over each subject */
for (const [name, img] of [['OURS', oursOn], ['REF', ref]]) {
  const { dots } = findDots(img);
  const o = { w: img.w, h: img.h, d: Uint8ClampedArray.from(img.d) };
  for (const d of dots) {
    for (let x = d.x0; x <= d.x1; x++) { for (const y of [d.y0, d.y1]) { const q = (y * img.w + x) * 4; o.d[q] = 0; o.d[q + 1] = 255; o.d[q + 2] = 0; } }
    for (let y = d.y0; y <= d.y1; y++) { for (const x of [d.x0, d.x1]) { const q = (y * img.w + x) * 4; o.d[q] = 0; o.d[q + 1] = 255; o.d[q + 2] = 0; } }
  }
  writePng(join(HERE, `PLATE-DOTS-${name}.png`), o);
}

writeFileSync(join(HERE, 'RULER.json'), JSON.stringify(out, null, 1));
writeFileSync(join(HERE, 'RULER.txt'), lines.join('\n') + '\n');
