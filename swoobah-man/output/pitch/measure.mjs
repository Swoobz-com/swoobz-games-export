/* measure.mjs — STEP 1 OF THE CAMERA-PITCH ROUND. MEASURE ONLY.
 *
 * Reads PREREG.txt's three quantities off FOUR subjects through ONE instrument
 * (lattice.mjs), and writes a detection overlay for every one of them so the
 * detection can be JUDGED BY LOOKING rather than argued about.
 *
 *   C1  SYNTH-FLAT      a ladder built with pitch ratio EXACTLY 1
 *   C2  SYNTH-PINHOLE   a ladder built from a true pinhole at KX 1.3125
 *   C3  OUR PROJECTION  povY()'s own row centres — the one subject whose true
 *                       answer is knowable exactly, on real artwork
 *   S1  REFERENCE       characterpacman/map new.jpg
 *   S2  OURS            the shipped render, mid position, CAM_Z 1.62
 *
 * C1/C2/C3 are the PROOF OF SIGHT (house law 2). If the instrument cannot
 * return a ratio it was handed, it cannot measure one it was not, and this run
 * produces NO verdict. C3 is the strongest of the three because it is the real
 * render with real bloom and a real maze full of holes.
 *
 * The two per-subject detector thresholds are NOT typed in here: they come from
 * output/pitch/calib.mjs, which picks them by how well the detected bands land
 * on rows that are known to exist — an objective independent of KY. See
 * CALIB.txt for the full sweep and the plateau.
 *
 * MODIFIES NOTHING. Serves the repo read-only on its own port; kills its own
 * server and browser in a finally.
 *
 *   node output/pitch/measure.mjs [port]
 */
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureLattice, endRatio, median } from './lattice.mjs';
import { grabOurs, grabRef, serveRepo, launch, savePng, ROOT } from './grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5435);
const SRC = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const num = (re) => Number(re.exec(SRC)[1]);

/* ── THE TWO SYNTHETIC CONTROLS ───────────────────────────────────────────── */
function synth(kx, W, H, ROWS, COLS) {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { d[i * 4] = 14; d[i * 4 + 1] = 11; d[i * 4 + 2] = 16; d[i * 4 + 3] = 255; }
  const wOf = (u) => 1 + (kx - 1) * (1 - u / ROWS);
  const s = (u) => 1 / wOf(u);
  const yTop = H * 0.06, yBot = H * 0.94;
  const y = kx === 1
    ? (u) => yTop + (yBot - yTop) * (u / ROWS)
    : (u) => { const a = s(0), b = s(ROWS); return yTop + (yBot - yTop) * (s(u) - a) / (b - a); };
  const cx = W / 2, unit = (W * 0.86) / COLS;
  const rad = Math.max(2.0, W / 220);
  for (let r = 0; r <= ROWS; r++) {
    const yy = y(r), sc = s(r);
    for (let c = 0; c <= COLS; c++) {
      const xx = cx + (c - COLS / 2) * unit * sc, rr = rad * sc;
      for (let py = Math.floor(yy - rr - 1); py <= Math.ceil(yy + rr + 1); py++)
        for (let px = Math.floor(xx - rr - 1); px <= Math.ceil(xx + rr + 1); px++) {
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const t = Math.hypot(px - xx, py - yy) / rr;
          if (t > 1) continue;
          const a = Math.min(1, 1.25 * (1 - t * t));
          const i = (py * W + px) * 4;
          d[i] = Math.max(d[i], Math.round(255 * a));
          d[i + 1] = Math.max(d[i + 1], Math.round(214 * a));
          d[i + 2] = Math.max(d[i + 2], Math.round(170 * a));
        }
    }
  }
  /* THE TRUTH IS THE STATISTIC THE INSTRUMENT REPORTS, NOT THE CAMERA'S
   * DERIVATIVE RATIO. A pinhole's end-to-end row-height ratio is kx^2 = 1.7227
   * only in the limit of infinitely fine rows; the same exact ladder read over
   * 26 finite rows through endRatio's depth window gives 1.521. An earlier run
   * called that a MISS — it was the truth constant that was wrong. The fix is
   * to hand endRatio the generator's own exact rows and let the SAME function
   * state what it should return. Widening the tolerance would have been the
   * other, wrong, way to clear that red. */
  const exact = [];
  for (let r = 1; r <= ROWS; r++) exact.push({ y: (y(r) + y(r - 1)) / 2, p: y(r) - y(r - 1), k: 1 });
  return { w: W, h: H, d, truthKY: endRatio(exact).KY, truthKX: kx, truthDeriv: kx * kx };
}

const { server } = serveRepo(PORT);
const browser = await launch();
const results = {};
let ours, ref;
try {
  const page = await browser.newPage();
  ours = await grabOurs(page, PORT);
  ref = await grabRef(page);
  console.log(`  OURS  ${ours.w} x ${ours.h} device px, board CSS ${ours.P.cssW.toFixed(1)}, ` +
              `mid tile (${ours.P.midCol},${ours.P.midRow})`);
  console.log(`  REF   ${ref.w} x ${ref.h}`);

  const c1 = synth(1.0, 1280, 720, 26, 26);
  const c2 = synth(1.3125, 1280, 720, 26, 26);

  /* thresholds from calib.mjs — the pick and its justification are in CALIB.txt */
  const SUBJECTS = [
    ['C1', 'SYNTH-FLAT', c1, { thr: 0.30, ringRatio: 0.25 }, { KY: c1.truthKY, KX: c1.truthKX }],
    ['C2', 'SYNTH-PINHOLE', c2, { thr: 0.30, ringRatio: 0.25 }, { KY: c2.truthKY, KX: c2.truthKX, deriv: c2.truthDeriv }],
    ['S1', 'REFERENCE', ref, { thr: 0.26, ringRatio: 0.16 }, null],
    ['S2', 'OURS', ours, { thr: 0.20, ringRatio: 0.16 }, { KY: 1.0, KX: null }],
  ];

  for (const [tag, name, img, o, truth] of SUBJECTS) {
    const R = measureLattice(img, { ...o, minArea: 8, maxArea: 4000, depths: [0, 0.5, 1] });
    results[`${tag} ${name}`] = { ...R, dotList: undefined, pooled: undefined, chainBeads: undefined,
                                  truth, size: [img.w, img.h], opt: o };
    console.log(`  ${tag} ${name}: ${R.nDots} beads, bead r ${R.beadRadius.toFixed(1)}px, ` +
      `roll ${R.roll.degrees.toFixed(3)}deg, bandTol ${R.bandTol.toFixed(1)}, ` +
      `${R.nBands} bands, ${R.pooledSamples} ladder steps over y ` +
      `${R.yRange.map((v) => v.toFixed(0)).join('..')} [far n=${R.nFar} near n=${R.nNear}]`);

    const ov = new Uint8ClampedArray(img.d);
    const ring = (cx, cy, rr, col) => {
      for (let y = Math.round(cy - rr); y <= cy + rr; y++)
        for (let x = Math.round(cx - rr); x <= cx + rr; x++) {
          if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
          const t = Math.hypot(x - cx, y - cy);
          if (t > rr || t < rr - 1.6) continue;
          const i = (y * img.w + x) * 4;
          ov[i] = col[0]; ov[i + 1] = col[1]; ov[i + 2] = col[2];
        }
    };
    for (const d of R.dotList) ring(d.cx, d.cy, Math.max(3, Math.max(d.rx, d.ry) + 2), [0, 255, 128]);
    for (const by of R.bandY) {
      const yy = Math.round(by);
      if (yy < 0 || yy >= img.h) continue;
      for (let x = 0; x < img.w; x += 2) {
        const i = (yy * img.w + x) * 4;
        ov[i] = 255; ov[i + 1] = 40; ov[i + 2] = 220;
      }
    }
    await savePng(page, join(HERE, `OVERLAY-${tag}.png`), { w: img.w, h: img.h, d: ov });
  }
} finally {
  await browser.close();
  server.close();
}

/* ── THE TABLE ────────────────────────────────────────────────────────────── */
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '  n/a ');
const K = (k) => results[Object.keys(results).find((x) => x.startsWith(k))];
console.log('\n' + '='.repeat(96));
console.log('  CAMERA PITCH — STEP 1, MEASURE. One instrument (lattice.mjs), five subjects.');
console.log('='.repeat(96));
console.log('\n  subject              beads  bands  steps    p_far   p_near       KY   per-step       KX');
console.log('  ' + '-'.repeat(92));
for (const k of Object.keys(results)) {
  const R = results[k];
  console.log(`  ${k.padEnd(20)} ${String(R.nDots).padStart(5)} ${String(R.nBands).padStart(6)} ` +
    `${f(R.steps, 0).padStart(6)} ${f(R.pFar, 2).padStart(8)} ${f(R.pNear, 2).padStart(8)} ` +
    `${f(R.KY, 4).padStart(8)} ${f(R.perStep, 4).padStart(10)} ${f(R.KX, 4).padStart(8)}`);
}

/* ── CONTROLS ─────────────────────────────────────────────────────────────── */
console.log('\n  CONTROLS — the proof of sight. A run whose controls miss produces NO verdict.');
let controlsOK = true;
for (const [k, tol] of [['C1', 0.02], ['C2', 0.05]]) {
  const R = K(k);
  const ok = Math.abs(R.KY - R.truth.KY) <= tol;
  if (!ok) controlsOK = false;
  console.log(`    ${k} truth ${f(R.truth.KY)}  measured ${f(R.KY)}  (tol ${tol})  ${ok ? 'OK' : 'MISS'}` +
    (R.truth.deriv ? `   [the camera's derivative ratio kx^2 is ${f(R.truth.deriv)}, a different number by construction]` : ''));
}
const P = ours.P;
const trueCentres = P.centresDev.filter((y) => y >= 0 && y <= ours.h);
const truePitchList = [];
for (let i = 1; i < trueCentres.length; i++)
  truePitchList.push({ y: (trueCentres[i] + trueCentres[i - 1]) / 2, p: trueCentres[i] - trueCentres[i - 1], k: 1 });
const trueER = endRatio(truePitchList);
const S2 = K('S2');
{
  let sum = 0, worst = 0;
  for (const by of S2.bandY) {
    let best = 1e9;
    for (const v of trueCentres) best = Math.min(best, Math.abs(v - by));
    sum += best; if (best > worst) worst = best;
  }
  const mean = sum / S2.bandY.length, rowPx = truePitchList[0].p;
  const ok = Math.abs(S2.KY - trueER.KY) <= 0.05 && worst < rowPx / 4;
  if (!ok) controlsOK = false;
  console.log(`    C3 OUR PROJECTION — source constants POV_KX ${num(/var POV_KX\s*=\s*([\d.]+);/)} ` +
    `POV_KY ${num(/var POV_KY\s*=\s*([\d.]+);/)} POV_SQUASH ${num(/var POV_SQUASH\s*=\s*([\d.]+);/)}`);
  console.log(`       true ladder: ${trueCentres.length} row centres in frame of ${P.ROWS}, ` +
    `pitch ${rowPx.toFixed(2)} px CONSTANT, true KY ${f(trueER.KY)}`);
  console.log(`       instrument read KY ${f(S2.KY)} and p ${f(S2.pFar, 2)} -> ${f(S2.pNear, 2)}; ` +
    `bands land mean ${mean.toFixed(2)} px / worst ${worst.toFixed(2)} px off a real row (a row is ${rowPx.toFixed(1)} px)`);
  console.log(`       ==> C3 ${ok ? 'OK' : 'MISS'}`);
  results._c3 = { trueKY: trueER.KY, truePitch: rowPx, rows: trueCentres.length, mean, worst, ok };
}
console.log(`\n    ==> CONTROLS ${controlsOK
  ? 'PASS — the instrument returns ladders it was handed AND recovers our own known one.'
  : 'FAIL — NO VERDICT.'}`);

/* ── Q2 ───────────────────────────────────────────────────────────────────── */
console.log('\n  Q2 — CELL ASPECT (bead-to-bead width : row pitch) at three depths');
console.log('  subject                far      mid     near   far/near    [width px / pitch px]');
console.log('  ' + '-'.repeat(92));
for (const k of Object.keys(results)) {
  if (k.startsWith('_')) continue;
  const C = results[k].cols, a = C.map((c) => c.aspect);
  console.log(`  ${k.padEnd(20)} ${f(a[0], 3).padStart(7)} ${f(a[1], 3).padStart(8)} ${f(a[2], 3).padStart(8)}` +
    `  ${f(a[0] / a[2], 3).padStart(8)}    ` + C.map((c) => `${f(c.w, 1)}/${f(c.rowPitch, 1)}`).join('  '));
}
/* S2's own row, taken from the projection instead of inferred from bead gaps */
{
  const vis = [];
  for (let r = 0; r < P.ROWS; r++) {
    const y = P.centresDev[r];
    if (y >= 0 && y <= ours.h) vis.push({ r, y, w: P.cellWDev[r], p: P.rowsDev[r + 1] - P.rowsDev[r] });
  }
  const pick = [vis[0], vis[Math.floor((vis.length - 1) / 2)], vis[vis.length - 1]];
  const a = pick.map((v) => v.w / v.p);
  console.log(`  ${'S2 OURS (exact)'.padEnd(20)} ${f(a[0], 3).padStart(7)} ${f(a[1], 3).padStart(8)} ${f(a[2], 3).padStart(8)}` +
    `  ${f(a[0] / a[2], 3).padStart(8)}    ` + pick.map((v) => `${f(v.w, 1)}/${f(v.p, 1)}`).join('  ') +
    `   rows ${pick.map((v) => v.r).join('/')}`);
  console.log(`  ${' '.repeat(20)} exact KX across the ${vis.length} rows in frame: ` +
    `${f(pick[2].w / pick[0].w)}   (full 50-row board: POV_KX ${num(/var POV_KX\s*=\s*([\d.]+);/)})`);
  results._s2exact = { aspect: a, rows: pick.map((v) => v.r), KXframe: pick[2].w / pick[0].w,
                       widths: pick.map((v) => v.w), pitches: pick.map((v) => v.p) };
}

/* ── MODEL CHECK ──────────────────────────────────────────────────────────── */
console.log('\n  MODEL CHECK — reported, never used to produce KY.');
console.log('  A pinhole puts rows at y = yV + C/(k+k0); "linear" is the same ladder forced straight.');
for (const k of Object.keys(results)) {
  if (k.startsWith('_')) continue;
  const p = results[k].pinhole;
  console.log(`  ${k.padEnd(20)} pinhole rms ${f(p.rms, 2).padStart(6)} px    linear rms ${f(p.linRms, 2).padStart(6)} px` +
    `    horizon yV ${f(p.yV, 0).padStart(7)}    KX^2 ${f(results[k].KX ** 2, 4)}`);
}

/* ── THE PRE-REGISTERED BAR ───────────────────────────────────────────────── */
/* PREREG: build the row ladder the reference's KY implies, normalised to the
 * SAME total depth our visible window already has, so the comparison isolates
 * PITCH DISTRIBUTION and nothing else. D is the largest distance any row
 * boundary moves, in CSS px at ATSIZE377. AGREE iff D < 1.0 CSS px. */
const S1 = K('S1');
{
  const n = trueCentres.length, y0 = trueCentres[0], y1 = trueCentres[n - 1], span = y1 - y0;
  const ladderFor = (R) => {
    const w = [];
    for (let i = 0; i < n - 1; i++) w.push(1 + (R - 1) * i / (n - 2));
    const tot = w.reduce((a, b) => a + b, 0);
    const ys = [y0];
    for (let i = 0; i < n - 1; i++) ys.push(ys[i] + span * w[i] / tot);
    return ys;
  };
  const statOf = (ys) => {
    const ps = [];
    for (let i = 1; i < ys.length; i++) ps.push({ y: (ys[i] + ys[i - 1]) / 2, p: ys[i] - ys[i - 1], k: 1 });
    return endRatio(ps).KY;
  };
  /* solve the FULL-RANGE ratio whose endRatio statistic equals the reference's */
  let lo = 1, hi = 12;
  for (let it = 0; it < 60; it++) {
    const m = (lo + hi) / 2;
    if (statOf(ladderFor(m)) < S1.KY) lo = m; else hi = m;
  }
  const Rfull = (lo + hi) / 2;
  const alt = ladderFor(Rfull);
  let D = 0, at = 0;
  for (let i = 0; i < n; i++) { const d = Math.abs(alt[i] - trueCentres[i]); if (d > D) { D = d; at = i; } }
  const devPerCss = ours.w / P.cssW;
  const Dcss = D / devPerCss;
  console.log('\n' + '='.repeat(96));
  console.log('  THE PRE-REGISTERED BAR — PREREG.txt, written before any pixel was read');
  console.log('='.repeat(96));
  console.log(`\n  Reference KY (frame-edge to frame-edge)        ${f(S1.KY)}`);
  console.log(`  Ours      KY (same statistic, same instrument)  ${f(S2.KY)}   [true value 1.0000]`);
  console.log(`\n  The reference's KY, expressed as OUR ladder over the ${n} rows now in frame,`);
  console.log(`  normalised to the same total depth: full-range pitch ratio ${f(Rfull)}.`);
  console.log(`  Largest row-boundary displacement D = ${D.toFixed(1)} device px at row ${at} of ${n}`);
  console.log(`                                     = ${Dcss.toFixed(1)} CSS px at ATSIZE377 (${devPerCss.toFixed(3)} device px per CSS px)`);
  console.log(`\n  BAR: AGREE if D < 1.0 CSS px.   D = ${Dcss.toFixed(1)} CSS px.`);
  console.log(`  ==> ${Dcss < 1.0 ? 'AGREE — report it and change nothing.'
                                  : `DIFFER by ${(Dcss).toFixed(0)}x the bar. Step 2 is justified.`}`);
  results._prereg = { KYref: S1.KY, KYours: S2.KY, Rfull, Ddev: D, Dcss, rows: n, bar: 1.0,
                      verdict: Dcss < 1.0 ? 'AGREE' : 'DIFFER' };
}
results._ours = P;
writeFileSync(join(HERE, 'MEASURE.json'), JSON.stringify(results, null, 2));
console.log('\n  wrote MEASURE.json + OVERLAY-{C1,C2,S1,S2}.png\n');
