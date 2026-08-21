/* ssprofile.mjs — LOOK AT THE SIGNAL BEFORE DESIGNING THE DETECTOR.
 *
 * Prints real luminance transects across real causeways from both subjects, as
 * ASCII, in CELL units, and writes an 8x crop of each with the transect drawn.
 * The one question it exists to answer: is a seam a DARK dip, a BRIGHT ridge,
 * or both — and does our bevel crown put a second extremum inside one stone.
 * Exploratory. Nothing here votes.
 */
import { join } from 'node:path';
import { load, HERE, writePng, warmMask, lumPlane, cc, crop, median, f } from './sslib.mjs';

const { oursOff, oursOn, ref } = load();

function poolMask(img) {
  const warm = warmMask(img);
  const { lab, comps } = cc(warm, img.w, img.h);
  const big = new Uint8Array(comps.length);
  for (const c of comps) big[c.id] = c.size > img.w * img.h * 0.0015 ? 1 : 0;
  const m = new Uint8Array(img.w * img.h);
  for (let i = 0; i < m.length; i++) m[i] = warm[i] && big[lab[i]] ? 1 : 0;
  return m;
}

function transects(img, pool, y0, y1, pxc, lo, hi) {
  const out = [];
  for (let y = y0; y < y1; y++) {
    let x = 0;
    while (x < img.w) {
      if (pool[y * img.w + x]) { x++; continue; }
      let s = x; while (x < img.w && !pool[y * img.w + x]) x++;
      const e = x - 1;
      if (s === 0 || e === img.w - 1) continue;
      const wc = (e - s + 1) / pxc;
      if (wc >= lo && wc <= hi) out.push({ y, s, e, w: e - s + 1, wc });
    }
  }
  return out;
}

const BAR = ' .:-=+*#%@';
function show(prof) {
  const mn = Math.min(...prof), mx = Math.max(...prof);
  return prof.map((v) => BAR[Math.min(9, Math.floor((v - mn) / (mx - mn + 1e-12) * 10))]).join('');
}

for (const [name, img, pxc, band] of [
  ['REF-NEAR', ref, 28.0, [470, 620]],
  ['REF-FAR', ref, 20.9, [100, 260]],
  ['OURS-MID', oursOff, 52.3, [700, 1300]],
  ['OURS-FAR', oursOff, 45.7, [60, 650]],
]) {
  const pool = poolMask(img);
  const Y = lumPlane(img);
  const ALL = transects(img, pool, band[0], band[1], pxc, 0.3, 8);
  const hist = new Array(32).fill(0);
  for (const t of ALL) hist[Math.min(31, Math.floor(t.wc / 0.25))]++;
  console.log(`\n=== ${name}  pxPerCell ${pxc}  ALL stone runs ${ALL.length}`);
  console.log('  width histogram, 0.25-cell bins 0..8: ' + hist.map((v, i) => v ? `${(i * 0.25).toFixed(2)}:${v}` : '').filter(Boolean).join(' '));
  const T = transects(img, pool, band[0], band[1], pxc, 1.2, 2.6);
  const ws = T.map((t) => t.wc).sort((a, b) => a - b);
  console.log(`  transects in [1.2,2.6] cells: ${T.length}  width p50 ${f(median(ws), 2)} cells`);
  const pick = [];
  for (let k = 0; k < 6 && T.length; k++) pick.push(T[Math.floor((k + 0.5) / 6 * T.length)]);
  for (const t of pick) {
    const N = 90, prof = [], TRIM = 0.16;   // trim the lit lava lip off both ends
    const s2 = t.s + TRIM * t.w, w2 = t.w * (1 - 2 * TRIM);
    for (let i = 0; i < N; i++) prof.push(Y[t.y * img.w + Math.round(s2 + (i + 0.5) / N * w2)]);
    console.log(`  y=${String(t.y).padStart(4)} x ${String(t.s).padStart(4)}..${String(t.e).padStart(4)}  w ${f(t.wc, 2)} cells  ` +
                `Yp5..p95 ${f(quantA(prof, 0.05), 4)}..${f(quantA(prof, 0.95), 4)}  |${show(prof)}|`);
  }
  function quantA(a, q) { const v = a.slice().sort((x, y2) => x - y2); return v[Math.round(q * (v.length - 1))]; }
  if (pick.length) {
    const t = pick[3];
    const c = crop(img, t.s - 10, t.y - 40, t.e + 10, t.y + 40, 8);
    for (let x = 0; x < c.w; x++) { const q = ((40 * 8) * c.w + x) * 4; c.d[q] = 0; c.d[q + 1] = 255; c.d[q + 2] = 0; }
    writePng(join(HERE, `PROF-${name}.png`), c);
  }
}
