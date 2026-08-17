/* refdiag.mjs — decide the LIGHT MODEL from the reference before the gap-1
 * instrument is frozen, and calibrate the statistic's noise floor.
 *
 * The fixed-global-axis form gave a resultant of 0.148 over 297 cobbles, i.e.
 * almost no agreement on a direction. Two explanations: (a) the segmentation is
 * not following cobbles, (b) the key light is the LAVA, which is local, so the
 * lit face rotates around every pool and a single image-space axis averages it
 * to nothing. This tells them apart.
 *
 *   node output/tilemock2/refdiag.mjs
 */
import { openPage, loadPixels, savePixels, median, quant, crop, nnUp } from './lib2.mjs';
import { REF } from './lib2.mjs';
import { masks, cobbles, edt } from './metric.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const out = []; const say = (s) => { out.push(s); console.log(s); };

const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
function roiMaskOf(w, h) {
  const m = new Uint8Array(w * h);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) m[y * w + x] = 1;
  }
  return m;
}

const { browser, page } = await openPage();
const ref = await loadPixels(page, REF);
const roi = roiMaskOf(ref.w, ref.h);
const M = masks(ref);
const C = cobbles(ref, M, roi);
const w = ref.w, h = ref.h;
say(`cobbles: ${C.comps.length}`);

/* ── outline-only audit, 3x, two crops ─────────────────────────────────── */
const outline = { w, h, d: new Uint8ClampedArray(ref.d) };
for (const c of C.comps) {
  const set = new Set(c.px);
  for (const p of c.px) {
    if (set.has(p - 1) && set.has(p + 1) && set.has(p - w) && set.has(p + w)) continue;
    const o = p * 4; outline.d[o] = 60; outline.d[o + 1] = 255; outline.d[o + 2] = 90;
  }
}
await savePixels(page, `${HERE}/REF-AUDIT-OUTLINE-A.png`, nnUp(crop(outline, 430, 380, 200, 150), 3));
await savePixels(page, `${HERE}/REF-AUDIT-OUTLINE-B.png`, nnUp(crop(outline, 760, 150, 200, 150), 3));
await savePixels(page, `${HERE}/REF-PLAIN-A.png`, nnUp(crop(ref, 430, 380, 200, 150), 3));

/* ── per-cobble gradient direction, in two frames ──────────────────────── */
const dPool = edt(M.pool, w, h);
/* gradient of the distance field -> unit vector pointing AWAY from lava */
const gradD = (p) => {
  const x = p % w, y = (p / w) | 0;
  const gx = dPool[y * w + Math.min(w - 1, x + 1)] - dPool[y * w + Math.max(0, x - 1)];
  const gy = dPool[Math.min(h - 1, y + 1) * w + x] - dPool[Math.max(0, y - 1) * w + x];
  const m = Math.hypot(gx, gy);
  return m > 1e-9 ? [gx / m, gy / m] : [0, -1];
};

let sIx = 0, sIy = 0, sLx = 0, sLy = 0, n = 0;
const rec = [];
for (const c of C.comps) {
  let mx = 0, my = 0;
  for (const p of c.px) { mx += p % w; my += (p / w) | 0; }
  mx /= c.px.length; my /= c.px.length;
  let Sxx = 0, Sxy = 0, Syy = 0, Sxz = 0, Syz = 0;
  for (const p of c.px) {
    const dx = (p % w) - mx, dy = ((p / w) | 0) - my, dz = M.Y[p];
    Sxx += dx * dx; Sxy += dx * dy; Syy += dy * dy; Sxz += dx * dz; Syz += dy * dz;
  }
  const det = Sxx * Syy - Sxy * Sxy; if (Math.abs(det) < 1e-9) continue;
  const a = (Sxz * Syy - Syz * Sxy) / det, b = (Syz * Sxx - Sxz * Sxy) / det;
  const m = Math.hypot(a, b); if (m < 1e-12) continue;
  const gi = [a / m, b / m];                       // lit direction, image frame
  const cp = ((my | 0) * w + (mx | 0));
  const away = gradD(cp);                          // away from lava
  const toward = [-away[0], -away[1]];
  /* express gi in the lava frame: x' = along toward-lava, y' = perpendicular */
  const px_ = gi[0] * toward[0] + gi[1] * toward[1];
  const py_ = gi[0] * (-toward[1]) + gi[1] * toward[0];
  sIx += gi[0]; sIy += gi[1]; sLx += px_; sLy += py_; n++;
  rec.push({ c, gi, toward, d: dPool[cp], slopeMag: m });
}
const RI = Math.hypot(sIx, sIy) / n, RL = Math.hypot(sLx, sLy) / n;
say('');
say(`per-cobble luminance-gradient direction, n=${n}`);
say(`  concentration in the IMAGE frame : R = ${RI.toFixed(3)}   mean dir (${(sIx / n).toFixed(3)}, ${(sIy / n).toFixed(3)})`);
say(`  concentration in the LAVA  frame : R = ${RL.toFixed(3)}   mean dir (${(sLx / n).toFixed(3)}, ${(sLy / n).toFixed(3)})`);
say(`  (lava frame x' = toward the nearest pool, y' = 90 deg anticlockwise of it)`);
say(`  R near 0 = no agreement; R near 1 = every cobble lit from the same side.`);

/* split by distance from lava */
for (const [lo, hi] of [[0, 8], [8, 16], [16, 60]]) {
  let ax = 0, ay = 0, bx = 0, by = 0, k = 0;
  for (const r of rec) {
    if (r.d < lo || r.d >= hi) continue;
    ax += r.gi[0]; ay += r.gi[1];
    bx += r.gi[0] * r.toward[0] + r.gi[1] * r.toward[1];
    by += r.gi[0] * (-r.toward[1]) + r.gi[1] * r.toward[0];
    k++;
  }
  if (!k) continue;
  say(`   d ${lo}-${hi}px  n=${String(k).padStart(4)}   R_image ${(Math.hypot(ax, ay) / k).toFixed(3)}` +
      `   R_lava ${(Math.hypot(bx, by) / k).toFixed(3)}  along-lava component ${(bx / k).toFixed(3)}`);
}

/* ── the ratio computed four ways ──────────────────────────────────────── */
function ratioAlong(c, L) {
  const t = c.px.map((p) => ({ t: (p % w) * L[0] + (((p / w) | 0)) * L[1], y: M.Y[p] }));
  t.sort((a, b) => a.t - b.t);
  const k = Math.max(4, Math.floor(t.length * 0.35));
  let lo = 0, hi = 0;
  for (let i = 0; i < k; i++) lo += t[i].y;
  for (let i = t.length - k; i < t.length; i++) hi += t[i].y;
  return (hi / k) / (lo / k);
}
let rng = 12345;
const rnd = () => (rng = (rng * 1664525 + 1013904223) >>> 0) / 4294967296;
const ways = {
  'fixed global axis (0.216,-0.976)': (r) => ratioAlong(r.c, [0.216, -0.976]),
  'per-cobble TOWARD-LAVA axis': (r) => ratioAlong(r.c, r.toward),
  'per-cobble RANDOM axis (null)': (r) => { const a = rnd() * 6.2832; return ratioAlong(r.c, [Math.cos(a), Math.sin(a)]); },
  'per-cobble FITTED axis (upper bound, null-unsafe)': (r) => ratioAlong(r.c, r.gi),
};
say('');
say('median lit/shadow ratio, same cobbles, four choices of axis:');
for (const [k, f] of Object.entries(ways)) {
  const v = rec.map(f);
  say(`  ${k.padEnd(50)} median ${median(v).toFixed(3)}   p75 ${quant(v, 0.75).toFixed(3)}  p90 ${quant(v, 0.9).toFixed(3)}` +
      `   flat<1.10 ${(100 * v.filter((x) => x < 1.10).length / v.length).toFixed(0)}%`);
}

/* ── neighbour STEP: confound-free evidence of facets ───────────────────── */
/* mean Y of each cobble; for adjacent cobble pairs, |log(Ya/Yb)|.
 * A smooth field (spill only, no per-stone shading) gives ~0 whatever the
 * gradient is, because neighbouring regions sit at almost the same field value.
 */
const meanY = new Map();
for (const c of C.comps) {
  let s = 0; for (const p of c.px) s += M.Y[p];
  meanY.set(c.id, s / c.px.length);
}
const seen = new Set(); const steps = [];
/* adjacency must be read off the UN-eroded watershed labels: the kept pixel
 * sets are eroded 2 px, so no two of them ever touch. */
const live = new Set(C.comps.map((c) => c.id));
const own = new Map();
for (let p = 0; p < w * h; p++) if (C.lab[p] >= 0 && live.has(C.lab[p])) own.set(p, C.lab[p]);
for (const [p, id] of own) {
  for (const q of [p + 1, p + w]) {
    const j = own.get(q); if (j === undefined || j === id) continue;
    const key = id < j ? `${id},${j}` : `${j},${id}`;
    if (seen.has(key)) continue; seen.add(key);
    steps.push(Math.abs(Math.log(meanY.get(id) / meanY.get(j))));
  }
}
say('');
say(`NEIGHBOUR STEP  |ln(Ya/Yb)| over ${steps.length} adjacent cobble pairs`);
say(`  median ${median(steps).toFixed(4)}   p25 ${quant(steps, 0.25).toFixed(4)}  p75 ${quant(steps, 0.75).toFixed(4)}  p90 ${quant(steps, 0.9).toFixed(4)}`);
say(`  as a value ratio: median ${Math.exp(median(steps)).toFixed(3)}x  p90 ${Math.exp(quant(steps, 0.9)).toFixed(3)}x`);

writeFileSync(`${HERE}/REF-DIAG.txt`, out.join('\n') + '\n');
await browser.close();
