/* CHANSTAT — what a NARROW LAVA RUN and a POOL INTERIOR actually look like,
 * measured with ONE function over the reference and over the board.
 *
 * THE TWO QUESTIONS THIS PASS IS JUDGED BY, both asked of the reference first:
 *
 *  1  IS A NARROW RUN BRIGHTER THAN A POOL? The shipped build asserts it is —
 *     "the reference paints its thin walls as FISSURES: near-white hairlines,
 *     brighter than any pool interior on the board" (js/game.js, THE CRACK IS
 *     HOTTER THAN THE POOL) — and that assertion is what CRACK_A implements.
 *     It has never been measured. Here it is measured: lava is binned by its
 *     LOCAL HALF-WIDTH and the value distribution is printed per band.
 *
 *  2  IS THE CRUST FIGURE OR GROUND? Inside pool interiors, the DARK set and
 *     the BRIGHT set are both component-labelled. A skin the liquid breaks
 *     through is a dark set that is FEW and LARGE with a bright set that is a
 *     connected network; blobs punched into an orange field are a dark set that
 *     is MANY and SMALL inside one bright component.
 *
 * LOCAL HALF-WIDTH is the radius of the largest inscribed disc that covers a
 * pixel: HW(i) = max_j (dIn(j) - |i - j|) over a bounded window, where dIn is
 * the exact EDT of the lava mask. That is the morphological opening radius, and
 * it is the right statistic because a pixel in the middle of a 3 px vein and a
 * pixel 1.5 px from the edge of a big pool have the SAME dIn and are completely
 * different material.
 *
 *   node chanstat.mjs <label> <png|REF> [x y w h]
 */
import { openPage, loadPixels, isLavaPx, lumB, hsv, quant, median, REF } from '../tilemock2/lib2.mjs';
import { cc, edt } from '../tilemock2/metric.mjs';
import { requireTilePx, refCellPx, renderTilePx } from '../ruler/ruler.mjs';

const LABEL = process.argv[2] || 'REFERENCE';
const SRC = process.argv[3] === 'REF' || !process.argv[3] ? REF : process.argv[3];
/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      const PXT = 50;
 * THE SUBJECT OF THIS FILE IS A COMMAND-LINE ARGUMENT (SRC above), so a tile
 * size typed into it is a ruler for whatever image happens to be passed. It is
 * now A PARAMETER WITH NO DEFAULT, so no caller can inherit yesterday's board.
 *   REFERENCE (map new.jpg)  its px/cell is 21.17..28.19 and VARIES WITH DEPTH:
 *                            refCellPx().at(y). There is no single right number;
 *                            quote the ROI's own mid depth and say so.
 *   OUR 25x50 BOARD          renderTilePx('25x50') = 50, the RENDER TARGET the
 *                            channels round shot at (output/channels/probe.mjs).
 * usage:  node chanstat.mjs <LABEL> <SRC|REF> <pxPerTile>
 * RULER SWEEP, 2026-08-22 — output/ruler/SWEEP.txt. */
const PXT_RETIRED = 50;
const PXT = requireTilePx(process.argv[4] !== undefined ? Number(process.argv[4]) : undefined,
  'channels/chanstat.mjs (pass px-per-tile as argv[4]; REFERENCE mid-band is '
  + refCellPx().mid.toFixed(2) + ', our 25x50 render is ' + renderTilePx('25x50') + ')');

const { browser, page } = await openPage();
const img = await loadPixels(page, SRC);
await browser.close();

const ROI = process.argv[4]
  ? { x: +process.argv[4], y: +process.argv[5], w: +process.argv[6], h: +process.argv[7] }
  : { x: 0, y: 0, w: img.w, h: img.h };

/* crop to the ROI so every index below is inside it — no mask bookkeeping */
const W = ROI.w, H = ROI.h, N = W * H;
const d = new Uint8ClampedArray(N * 4);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const s = ((y + ROI.y) * img.w + (x + ROI.x)) * 4, t = (y * W + x) * 4;
    d[t] = img.d[s]; d[t + 1] = img.d[s + 1]; d[t + 2] = img.d[s + 2]; d[t + 3] = 255;
  }
}

const warm = new Uint8Array(N), Y = new Float64Array(N), V = new Float64Array(N);
for (let i = 0; i < N; i++) {
  const o = i * 4, r = d[o], g = d[o + 1], b = d[o + 2];
  Y[i] = lumB(r, g, b);
  V[i] = hsv(r, g, b).v;
  warm[i] = isLavaPx(r, g, b) ? 1 : 0;
}
/* pool = a warm component bigger than a dot. The same split metric.mjs uses. */
const { lab, sizes } = cc(warm, W, H);
const pool = new Uint8Array(N);
for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;

/* ── LOCAL HALF-WIDTH ─────────────────────────────────────────────────────
 * dIn is the EDT of the COMPLEMENT of pool, so dIn(i) is the distance from a
 * pool pixel to the nearest non-pool pixel. HW is its opening-radius map. */
const notPool = new Uint8Array(N);
for (let i = 0; i < N; i++) notPool[i] = pool[i] ? 0 : 1;
const dIn = edt(notPool, W, H);

const RW = 20;                                    // window radius, px
const HW = new Float64Array(N);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!pool[i]) continue;
    let m = dIn[i];
    const y0 = Math.max(0, y - RW), y1 = Math.min(H - 1, y + RW);
    const x0 = Math.max(0, x - RW), x1 = Math.min(W - 1, x + RW);
    for (let j = y0; j <= y1; j++) {
      const dy = j - y, dy2 = dy * dy;
      for (let k = x0; k <= x1; k++) {
        const p = j * W + k;
        if (dIn[p] <= m) continue;                // cannot beat m even at zero cost
        const dx = k - x;
        const v = dIn[p] - Math.sqrt(dx * dx + dy2);
        if (v > m) m = v;
      }
    }
    HW[i] = m;
  }
}

console.log(`\n╔══ CHANSTAT · ${LABEL} · ${W}x${H} px at ${PXT} px/tile `
  + `= ${(W / PXT).toFixed(1)}x${(H / PXT).toFixed(1)} cells ══`);
let nPool = 0; for (let i = 0; i < N; i++) if (pool[i]) nPool++;
console.log(`   pool lava ${(100 * nPool / N).toFixed(2)}% of the ROI`);

/* ── 1 · THE VALUE OF LAVA, BINNED BY LOCAL HALF-WIDTH ───────────────────── */
const BANDS = [[0, 3], [3, 5], [5, 8], [8, 12], [12, 18], [18, 999]];
console.log(`\n   ── 1 · IS A NARROW RUN BRIGHTER THAN A POOL? ─────────────────`);
console.log(`   half-width      share    Ylin d1     med     d9     max    V*255 med   CV`);
const bandMed = [];
for (const [lo, hi] of BANDS) {
  const ys = [], vs = [];
  for (let i = 0; i < N; i++) if (pool[i] && HW[i] >= lo && HW[i] < hi) { ys.push(Y[i]); vs.push(V[i] * 255); }
  if (!ys.length) { console.log(`   ${String(lo).padStart(3)}-${String(hi === 999 ? '+' : hi).padStart(3)} px      (none)`); bandMed.push(NaN); continue; }
  ys.sort((a, b) => a - b); vs.sort((a, b) => a - b);
  const mu = ys.reduce((s, v) => s + v, 0) / ys.length;
  const sd = Math.sqrt(ys.reduce((s, v) => s + (v - mu) * (v - mu), 0) / ys.length);
  bandMed.push(median(ys));
  console.log(`   ${String(lo).padStart(3)}-${String(hi === 999 ? '+' : hi).padStart(3)} px   ${(100 * ys.length / nPool).toFixed(1).padStart(6)}%`
    + `  ${quant(ys, 0.1).toFixed(4)}  ${median(ys).toFixed(4)}  ${quant(ys, 0.9).toFixed(4)}  ${ys[ys.length - 1].toFixed(4)}`
    + `      ${median(vs).toFixed(0).padStart(3)}     ${(sd / mu).toFixed(3)}`);
}
const NARROW = 5, WIDE = 12;
{
  const nar = [], wid = [];
  for (let i = 0; i < N; i++) { if (!pool[i]) continue; if (HW[i] < NARROW) nar.push(Y[i]); else if (HW[i] >= WIDE) wid.push(Y[i]); }
  nar.sort((a, b) => a - b); wid.sort((a, b) => a - b);
  const rat = nar.length && wid.length ? median(nar) / median(wid) : NaN;
  console.log(`\n   NARROW (<${NARROW}px) median Ylin ${nar.length ? median(nar).toFixed(4) : '  -  '}`
    + `  ·  WIDE (>=${WIDE}px) ${wid.length ? median(wid).toFixed(4) : '  -  '}`
    + `  ·  RATIO ${rat.toFixed(3)}`);
  console.log(`   a fissure hotter than a pool would put this ratio ABOVE 1.`);
}

/* ── 2 · CRUST: FIGURE OR GROUND, inside pool interiors ──────────────────── */
console.log(`\n   ── 2 · IS THE CRUST FIGURE OR GROUND? (interior = HW >= ${WIDE} px) ──`);
{
  const interior = new Uint8Array(N);
  let nInt = 0;
  for (let i = 0; i < N; i++) if (pool[i] && HW[i] >= WIDE) { interior[i] = 1; nInt++; }
  if (!nInt) { console.log('   (no interior at this width)'); }
  else {
    /* the split is the interior's OWN median, so it is scale-free and cannot be
     * tuned: "dark half" vs "bright half" of this pool's own value range */
    const ys = [];
    for (let i = 0; i < N; i++) if (interior[i]) ys.push(Y[i]);
    ys.sort((a, b) => a - b);
    for (const q of [0.30, 0.50]) {
      const th = quant(ys, q);
      const dk = new Uint8Array(N), br = new Uint8Array(N);
      for (let i = 0; i < N; i++) if (interior[i]) { if (Y[i] <= th) dk[i] = 1; else br[i] = 1; }
      const D2 = cc(dk, W, H), B2 = cc(br, W, H);
      const dsz = D2.sizes.filter((s) => s >= 12).sort((a, b) => b - a);
      const bsz = B2.sizes.filter((s) => s >= 12).sort((a, b) => b - a);
      const tot = (a) => a.reduce((s, v) => s + v, 0);
      console.log(`   at the interior's own q${(100 * q).toFixed(0)} (Ylin ${th.toFixed(4)}):`);
      console.log(`      DARK   ${String(dsz.length).padStart(4)} blobs >=12px · largest ${(dsz[0] || 0)} px`
        + ` = ${((dsz[0] || 0) / tot(dsz) * 100).toFixed(1)}% of all dark · median blob ${median(dsz).toFixed(0)} px`);
      console.log(`      BRIGHT ${String(bsz.length).padStart(4)} blobs >=12px · largest ${(bsz[0] || 0)} px`
        + ` = ${((bsz[0] || 0) / tot(bsz) * 100).toFixed(1)}% of all bright · median blob ${median(bsz).toFixed(0)} px`);
      console.log(`      -> dark:bright component count ${(dsz.length / (bsz.length || 1)).toFixed(2)}`
        + `   (a SKIN the liquid breaks through is < 1; blobs punched into a field is >> 1)`);
    }
    /* how much of the interior is genuinely COOLED — below the whole ROI's own
     * lava d1, i.e. as dark as the darkest tenth of all lava */
    const allY = []; for (let i = 0; i < N; i++) if (pool[i]) allY.push(Y[i]);
    allY.sort((a, b) => a - b);
    const cool = quant(allY, 0.15);
    let nc = 0; for (let i = 0; i < N; i++) if (interior[i] && Y[i] <= cool) nc++;
    console.log(`   interior pixels at or below the lava's own p15 (${cool.toFixed(4)}): ${(100 * nc / nInt).toFixed(1)}%`);
  }
}

/* ── 3 · THE CROSS-PROFILE OF A NARROW RUN ───────────────────────────────── */
console.log(`\n   ── 3 · THE CROSS-PROFILE — Y vs distance from the run's edge ───`);
{
  for (const [lo, hi, nm] of [[2.5, 6, 'NARROW'], [12, 999, 'WIDE  ']]) {
    const bins = [], cnts = [];
    for (let k = 0; k < 14; k++) { bins.push(0); cnts.push(0); }
    let base = 0, nb = 0;
    for (let i = 0; i < N; i++) {
      if (!pool[i] || HW[i] < lo || HW[i] >= hi) continue;
      const k = Math.min(13, Math.floor(dIn[i]));
      bins[k] += Y[i]; cnts[k]++;
      base += Y[i]; nb++;
    }
    if (!nb) continue;
    base /= nb;
    const row = bins.map((s, k) => (cnts[k] ? (s / cnts[k] / base).toFixed(2).padStart(5) : '  -  ')).slice(0, 10);
    console.log(`   ${nm}  d=0..9 px from edge, Y / this band's own mean: ${row.join('')}`);
  }
  console.log(`   a channel with COOLED EDGES rises from the edge inward; a bright STROKE is flat.`);
}

/* ── 4 · ALONG-THE-RUN VARIATION — is a narrow channel banded or uniform? ── */
console.log(`\n   ── 4 · BANDING ALONG A NARROW RUN ──────────────────────────────`);
{
  /* the run's spine: pool pixels whose dIn is a local max across the run.
   * Sampled as columns (vertical runs) and rows (horizontal runs). */
  const spineY = [];
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!pool[i] || HW[i] >= NARROW || HW[i] < 1.2) continue;
      if (dIn[i] >= dIn[i - 1] && dIn[i] >= dIn[i + 1]) spineY.push({ x, y, Y: Y[i] });
      else if (dIn[i] >= dIn[i - W] && dIn[i] >= dIn[i + W]) spineY.push({ x, y, Y: Y[i] });
    }
  }
  if (!spineY.length) console.log('   (no narrow spine found)');
  else {
    const ys = spineY.map((q) => q.Y);
    const mu = ys.reduce((s, v) => s + v, 0) / ys.length;
    const sd = Math.sqrt(ys.reduce((s, v) => s + (v - mu) * (v - mu), 0) / ys.length);
    const so = [...ys].sort((a, b) => a - b);
    console.log(`   ${spineY.length} spine px · mean Ylin ${mu.toFixed(4)} · CV ${(sd / mu).toFixed(3)}`
      + ` · d1 ${quant(so, 0.1).toFixed(4)} d9 ${quant(so, 0.9).toFixed(4)} · d9/d1 ${(quant(so, 0.9) / quant(so, 0.1)).toFixed(2)}`);
    /* how much of the spine is COOLED — below the whole lava's p15 */
    const allY = []; for (let i = 0; i < N; i++) if (pool[i]) allY.push(Y[i]);
    allY.sort((a, b) => a - b);
    const cool = quant(allY, 0.15);
    console.log(`   spine px at or below the lava's own p15 (${cool.toFixed(4)}): `
      + `${(100 * ys.filter((v) => v <= cool).length / ys.length).toFixed(1)}%`);
    console.log(`   a uniform bright bar has a LOW CV and 0% cooled; a banded channel does not.`);
  }
}

/* ── 5 · THE FREE-STANDING CHANNEL — the object Tim is pointing at ────────
 *
 * Sections 1-4 pool ALL narrow structure, and most of that is the NECKS AND
 * FRINGES of big pools, which carry the pool's own crust and so hide the thing
 * being asked about. A 1-cell wall's channel is narrow AND far from any pool.
 * This cut is what separates them. */
console.log(`\n   ── 5 · THE FREE-STANDING CHANNEL (HW < 3 px, >25 px from any HW>=8 lava) ──`);
{
  const wide = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (pool[i] && HW[i] >= 8) wide[i] = 1;
  const dWide = edt(wide, W, H);
  const chan = new Uint8Array(N);
  let nch = 0;
  for (let i = 0; i < N; i++) if (pool[i] && HW[i] < 3 && dWide[i] > 25) { chan[i] = 1; nch++; }
  if (nch < 200) { console.log(`   only ${nch} px — no free-standing channel in this ROI`); }
  else {
    const ys = [];
    for (let i = 0; i < N; i++) if (chan[i]) ys.push(Y[i]);
    const mu = ys.reduce((s, v) => s + v, 0) / ys.length;
    const sd = Math.sqrt(ys.reduce((s, v) => s + (v - mu) * (v - mu), 0) / ys.length);
    ys.sort((a, b) => a - b);
    const allY = []; for (let i = 0; i < N; i++) if (pool[i]) allY.push(Y[i]);
    allY.sort((a, b) => a - b);
    const cool = quant(allY, 0.15);
    const widY = []; for (let i = 0; i < N; i++) if (pool[i] && HW[i] >= 12) widY.push(Y[i]);
    widY.sort((a, b) => a - b);
    console.log(`   ${nch} px = ${(100 * nch / nPool).toFixed(1)}% of the lava`);
    console.log(`   Ylin  d1 ${quant(ys, 0.1).toFixed(4)}  med ${median(ys).toFixed(4)}  d9 ${quant(ys, 0.9).toFixed(4)}`
      + `  max ${ys[ys.length - 1].toFixed(4)}  ·  CV ${(sd / mu).toFixed(3)}  ·  d9/d1 ${(quant(ys, 0.9) / quant(ys, 0.1)).toFixed(2)}`);
    console.log(`   CHANNEL / POOL median ratio        ${(median(ys) / median(widY)).toFixed(3)}   [reference 0.704 — a channel is COOLER than a pool]`);
    console.log(`   channel px at or below lava p15    ${(100 * ys.filter((v) => v <= cool).length / ys.length).toFixed(1)}%   [reference 41.2% — two fifths of it is crust]`);
    /* how much of the channel's LENGTH is interrupted by crust: run-length of
     * cooled stretches along the channel's own principal direction */
    const { lab: cl, sizes: cs } = cc(chan, W, H);
    const big = [];
    for (let k = 0; k < cs.length; k++) if (cs[k] >= 200) big.push(k);
    console.log(`   ${big.length} channel components >=200 px · largest ${Math.max(...cs.filter((s) => s >= 200), 0)} px`);
    void cl;
  }
}
console.log('');
