/* fixpop.mjs — THE FIXED-POPULATION TEST.
 *
 *   node output/stones/FIXPOP/fixpop.mjs
 *
 * THE QUESTION. The crack term moved SHELL by ~+0.0184 AND collapsed the counted
 * stone population 1135 -> 488. SHELL is a p50 over that population, so the two
 * numbers may not be measurements of the same subject. This file holds the
 * SAMPLE constant and re-reads the statistic.
 *
 * IT CHANGES NOTHING, SOLVES NOTHING, PROPOSES NOTHING. It writes only into
 * output/stones/FIXPOP/.
 *
 * ONE PROCESS, ONE VARIABLE. Both states come from the SAME browser process and
 * the SAME page load through `V.RECESS.crackA()`, which invalidates recRaster
 * and texBake UNCONDITIONALLY. Two git mirrors were rejected: the camera is not
 * reproducible across a page load (basegrad.mjs's own note), and a matcher that
 * compares regions by position cannot survive the follow-cam having eased a
 * different number of frames. Both frames of a pair therefore carry the SAME
 * projection-ladder hash, and that is asserted per pair, not assumed.
 *
 * WHAT IS COPIED AND WHY. The IO is output/pitch/grab.mjs — serveRepo, launch,
 * warmup, grabOurs, grabRef, fp256, blackCount, savePng — the one pinned path.
 * The stone definition, the erosion, the lava rejection, the shore-strip cut and
 * every amplitude statistic are IMPORTED from output/stones/seg.mjs and
 * output/tilemock2/metric.mjs, so nothing about the subject is written twice.
 * What IS copied, from basegrad.mjs, is its `shoot()` pose and its `roiOf()`
 * ladder arithmetic — ~60 lines that cannot be imported because basegrad.mjs is
 * a SCRIPT that runs its whole measurement at import time. The copy is validated
 * END TO END and not by inspection: V1 below requires this file to reproduce the
 * crack-ON and crack-OFF SHELL/G1/G2/G3/band-n to full double precision. If the
 * pose, the ROI or the band had drifted, those would not come back.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef, savePng, fp256, blackCount }
  from '../../pitch/grab.mjs';
import { masks, cobbles, edt, SEG } from '../../tilemock2/metric.mjs';
import { median, quant, meanOf, LAVA_Y, crop, nnUp } from '../../tilemock2/lib2.mjs';
import { regionsOf, amplitude, planeRamp, splitRatio, downUp, thickness,
         REJ_RW, MIN_COMPACT } from '../seg.mjs';
import { warmClasses, bandCoord, beadRadius } from '../../cracks/crackdet.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5947;

/* ── the subject's constants, the same literals stones.mjs / basegrad.mjs use ── */
import { renderTilePx } from '../../ruler/ruler.mjs';
/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      const PXT = 50;
 * A RENDER TARGET, not a ruler: "render our board so a MID-BOARD cell comes
 * out 50 device px", devW = round(PXT / per * V.W), with `per` read out of the
 * LIVE camera solve. A free choice of output resolution, and this round's
 * published numbers are only reproducible at it — SO THE VALUE DOES NOT MOVE,
 * only its provenance. It now comes from output/ruler/ruler.mjs's board-keyed
 * registry, so the compact ~28x31 map candidate THROWS here instead of
 * silently inheriting the 25x50 board's number.
 * ⚠ WHERE THIS SAME NAME IS USED AS THE ANCHOR OF THE "AT A MATCHED SCALE"
 * BAND (P.cellWDev[r] within BAND x PXT) it is still asking a question about
 * OUR OWN RENDER, which is legitimate and unchanged. The anchor that WAS
 * wrong is REF_ANCHOR — see the block at its declaration.
 * RULER SWEEP, 2026-08-22 — output/ruler/SWEEP.txt. */
const PXT = renderTilePx('25x50', 'stones/FIXPOP/fixpop.mjs');   // = 50, DERIVED from the registry
const BAND = [0.95, 1.05];
const MIN_RAW = 40;
const MAX_RAW = 12000;
import { refCellPx } from '../../ruler/ruler.mjs';
/* ── ✗ STRUCK 2026-08-22 — THE RULER WAS WRONG, AND THIS IS THE ONE THAT BIT ──
 *      const REF_ANCHOR = 50;
 *
 * REF_ANCHOR is the REFERENCE PHOTOGRAPH'S px per tile at mid-board, and every
 * reference size quoted in TILES or CELLS below divides by it. 50 was ASSERTED,
 * never derived — output/stones/stones.mjs:669-675 says so in its own words.
 *
 * MEASURED, it is 24.485 px at mid-board (y 361), running 21.17 at y=120 to
 * 28.19 at y=630 — output/stonescale/ssfit.mjs, pxPerCell(y) = quadW(y)/N with
 * N = 37.5327 cells measured over 11 of the reference's own dot runs
 * (output/stonescale/RULER-FIT.json). So the anchor was 2.042x TOO LARGE, which
 * makes every reference LENGTH in tiles 2.042x too SMALL and every reference
 * AREA in tiles^2 4.170x too small. That is the inverted stone-size verdict of
 * output/stonescale/CONTRADICTION.txt, at its source.
 *
 * The SHAPE of refTileAt was already right (it carries the anchor across depth
 * on the quad-width profile); only the anchor was wrong, and quadW(y)/N is
 * exactly what that shape collapses to once the anchor is measured.
 *
 * ⚠ NUMBERS IN output/stones/FIXPOP/fixpop.mjs MOVE. That is the point — see output/ruler/SWEEP.txt.
 * RULER SWEEP, 2026-08-22. */
const REF_ANCHOR_RETIRED = 50;                 // ✗ what was typed here, for the sensitivity rows
const REF_CELL = refCellPx();                  // MEASURED, per depth
const INSET = 10;
const L_PREREG = [0.257, -0.967];
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };

/* ── THIS ROUND'S OWN CONSTANTS, FIXED HERE BEFORE ANY NUMBER ──────────────── */
/** THE MATCHING RULE. Two regions of the two states are THE SAME STONE iff their
 *  pixel sets have Jaccard overlap STRICTLY GREATER than 0.5. The threshold is
 *  not a taste choice: above 0.5 a one-to-one matching is guaranteed by
 *  arithmetic. If A matched B and A' matched B with IoU > 0.5 each, then
 *  |A n B| > 0.5|B| and |A' n B| > 0.5|B|, so A and A' would share a pixel —
 *  impossible, the regions of one labelling are disjoint. So no greedy pass, no
 *  tie-break, no ordering dependence. Sensitivity at 0.3 / 0.4 / 0.6 / 0.7 is
 *  reported so the reader can see the answer is not a function of the 0.5. */
const IOU = 0.5;
const IOU_SENS = [0.3, 0.4, 0.6, 0.7];
/** PART C. A destination taking at least this share of a lost region's pixels
 *  counts as one of its heirs; two or more heirs is a SPLIT. */
const SPLIT_SHARE = 0.20;
/** PART C. If this share of a lost region's pixels are no longer STONE at the
 *  mask stage (isLavaPx fired on them), the region left through the mask. */
const WARM_SHARE = 0.50;
/** the must-fail control for the matcher: the same regions translated by these
 *  pixel offsets. A matcher that still reports 100% has not looked. */
const SHIFTS = [1, 2, 3, 4, 6, 8];

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '   -   ');
const F = (v, n = 16) => (Number.isFinite(v) ? v.toPrecision(n) : '   -   ');
const pad = (s, n) => String(s).padStart(n);

const { server } = serveRepo(PORT);
server.on('error', (e) => { console.error('SERVER ERROR', e.message); process.exit(2); });
let browser = null;
const J = { rows: [], controls: {}, addendum: {} };

/* ══════════════════════════════════════════════════════════════════════════
 * THE SHOT — copied from output/stones/basegrad.mjs `shoot`, with the ONE
 * variable changed from V.RECESS.baseAO to V.RECESS.crackA. Everything else,
 * including the clock pin at S.frame = 0 and the ladder read-back AFTER the
 * render, is that file's.
 * ═════════════════════════════════════════════════════════════════════════ */
async function shoot(page, grab, crack) {
  const o = await page.evaluate((midCol, midRow, ck) => {
    const G = window.SwoobahGame, V = G.VIEW;
    const cv = document.querySelector('canvas');
    const S = G.state();
    S.paused = true;
    S.round.phase = { kind: 'active' };
    S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
    S.warden = null; S.idleFrames = 0; S.phase = 'play';
    S.player.x = midCol * V.TILE + V.TILE / 2;
    S.player.y = midRow * V.TILE + V.TILE / 2;
    S.player.col = midCol; S.player.row = midRow;
    S.player.dir = 'up'; S.player.wantDir = null; S.player.acc = 0; S.player.cornerPx = 0;
    S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
    S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    let crackNow = null, hook = false;
    if (V.RECESS && typeof V.RECESS.crackA === 'function') {
      hook = true;
      if (ck === 'RESTORE') V.RECESS.crackA(null);
      else if (ck !== null) V.RECESS.crackA(ck);
      crackNow = V.RECESS.crackA();
    }
    V.CAM.zoom(1.62);
    S.frame = 0;                      /* the animation clock, pinned. */
    G.render(S);
    const x = cv.getContext('2d', { willReadFrequently: true });
    const im = x.getImageData(0, 0, cv.width, cv.height);
    let s2 = ''; const CH = 32768;
    for (let i = 0; i < im.data.length; i += CH) s2 += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
    const k = cv.width / V.W;
    const rowsDev = [], centresDev = [], cellWDev = [];
    for (let r = 0; r <= V.ROWS; r++) rowsDev.push(V.povY(r) * k);
    for (let r = 0; r < V.ROWS; r++) centresDev.push(V.povY(r + 0.5) * k);
    for (let r = 0; r < V.ROWS; r++) cellWDev.push((V.povX(1, r + 0.5) - V.povX(0, r + 0.5)) * k);
    const cxDev = V.povX(V.COLS / 2, V.ROWS / 2) * k;
    let ch = 2166136261 >>> 0;
    const mixc = (q) => { ch = (ch ^ (Math.round(q * 4096) | 0)) >>> 0; ch = Math.imul(ch, 16777619) >>> 0; };
    for (const v of rowsDev) mixc(v);
    for (const v of cellWDev) mixc(v);
    mixc(cxDev); mixc(V.CAM.zoom() * 1000); mixc(cv.width); mixc(cv.height);
    return { w: cv.width, h: cv.height, b64: btoa(s2), crack: crackNow, hook, cam: ch >>> 0,
             P: { ROWS: V.ROWS, COLS: V.COLS, rowsDev, centresDev, cellWDev, cxDev,
                  camZ: V.CAM.zoom(), dpr: window.devicePixelRatio,
                  RECESS_M: V.RECESS.M, PPC: V.RECESS.PPC } };
  }, grab.P.midCol, grab.P.midRow, crack === undefined ? null : crack);
  const img = { w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')),
                P: o.P, crack: o.crack, hook: o.hook, cam: o.cam };
  img.sha = fp256(img);
  img.black = blackCount(img);
  return img;
}

/* THE ROI, copied from basegrad.mjs `roiOf`, built from the SHOT's own ladders. */
function roiOf(shot, grab) {
  const w = shot.w, h = shot.h, P = shot.P;
  const rowOf = new Int32Array(h).fill(-1);
  for (let r = 0; r < P.ROWS; r++) {
    const y0 = Math.max(0, Math.ceil(P.rowsDev[r])), y1 = Math.min(h - 1, Math.floor(P.rowsDev[r + 1]));
    for (let y = y0; y <= y1; y++) rowOf[y] = r;
  }
  const roi = new Uint8Array(w * h);
  const cellPxRow = new Float64Array(h);
  for (let y = 0; y < h; y++) {
    const r = rowOf[y];
    if (r < 0) continue;
    cellPxRow[y] = P.cellWDev[r];
    const half = (P.COLS / 2) * P.cellWDev[r] - INSET;
    const x0 = Math.max(0, Math.ceil(P.cxDev - half)), x1 = Math.min(w - 1, Math.floor(P.cxDev + half));
    for (let x = x0; x <= x1; x++) roi[y * w + x] = 1;
  }
  const pxDev = P.cxDev + (grab.P.midCol + 0.5 - P.COLS / 2) * P.cellWDev[grab.P.midRow];
  const pyDev = P.centresDev[grab.P.midRow], pc = P.cellWDev[grab.P.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(h - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(w - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      roi[y * w + x] = 0;
  let rowLo = -1, rowHi = -1;
  for (let r = 0; r < P.ROWS; r++)
    if (P.cellWDev[r] >= PXT * BAND[0] && P.cellWDev[r] <= PXT * BAND[1]) { if (rowLo < 0) rowLo = r; rowHi = r; }
  return { roi, cellPxRow, rowLo, rowHi, w, h, bandY: [P.rowsDev[rowLo], P.rowsDev[rowHi + 1]] };
}

/* ══════════════════════════════════════════════════════════════════════════
 * THE STATISTICS — every one of them through seg.mjs's own functions
 * ═════════════════════════════════════════════════════════════════════════ */
/** Segment one shot and hand back everything downstream needs. */
function segOf(img, R) {
  const M = masks(img);
  const C = cobbles(img, M, R.roi);
  const A = regionsOf(C.lab, C.keep, R.roi, M, R.w, R.h, MIN_RAW, MAX_RAW);
  const band = A.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);
  return { img, M, C, all: A, band, R };
}

/** Does this region contribute to EVERY amplitude statistic? amplitude() drops
 *  a region from `ramp`/`fixed` at eroded < 30 or a singular plane fit, and from
 *  `contact`/`baseDir` at shell < 12 or a non-finite split. A FIXED population
 *  has to survive all of them in BOTH states or the p50s are still taken over
 *  different sets — so this is the union of amplitude()'s own conditions,
 *  evaluated with amplitude()'s own imported functions. */
function contributes(r, Y, w, L) {
  if (r.eroded.length < 30) return false;
  if (!planeRamp(r.eroded, Y, w, null)) return false;
  if (r.shell.length < 12) return false;
  const sm = meanOf(r.shell.map((p) => Y[p]));
  if (!(sm > 0)) return false;
  const rm = meanOf(r.eroded.map((p) => Y[p]));
  if (!Number.isFinite(rm / sm)) return false;
  if (!Number.isFinite(splitRatio(r.eroded, Y, w, L))) return false;
  if (!Number.isFinite(downUp(r.shell, Y, w, L, 0.4, 3))) return false;
  return true;
}

/** SHELL / SHELLpre / G1 / G2 / G3 over an ARBITRARY region set, through
 *  seg.mjs's `amplitude` — the same call basegrad.mjs makes, with a different
 *  first argument. Nothing about the statistic is re-implemented here. */
function statsOver(regs, M, w, L, cellPxRow, hMax) {
  const amp = amplitude(regs, M.Y, w, L);
  const ampPre = amplitude(regs, M.Y, w, L_PREREG);
  const cellOf = (r) => cellPxRow[Math.max(0, Math.min(hMax - 1, Math.round(r.cy)))] || PXT;
  const dc = regs.map((r) => Math.sqrt(r.area) / cellOf(r));
  return { shell: amp.baseMed, shellPre: ampPre.baseMed, g1: amp.fixedMed, g2: amp.contactMed,
           g3: median(dc), n: regs.length, ampN: amp.n, contactN: amp.contactN,
           dcP90: quant(dc, 0.9), lightR: amp.lightR };
}

/* ══════════════════════════════════════════════════════════════════════════
 * THE MATCHER
 * ═════════════════════════════════════════════════════════════════════════ */
/** one-to-one region correspondence by pixel Jaccard overlap > thr.
 *  Returns the pairs, the unmatched of each side, and the overlap ledger a lost
 *  region's fate is read out of. */
function matchSets(A, B, n, thr = IOU) {
  const ownerB = new Int32Array(n).fill(-1);
  for (let j = 0; j < B.length; j++) for (const p of B[j].px) ownerB[p] = j;
  const best = new Int32Array(A.length).fill(-1);
  const bestIoU = new Float64Array(A.length);
  const ledger = new Array(A.length);
  for (let i = 0; i < A.length; i++) {
    const cnt = new Map();
    for (const p of A[i].px) { const j = ownerB[p]; if (j >= 0) cnt.set(j, (cnt.get(j) || 0) + 1); }
    let bj = -1, bv = 0;
    for (const [j, c] of cnt) {
      const iou = c / (A[i].px.length + B[j].px.length - c);
      if (iou > bv) { bv = iou; bj = j; }
    }
    best[i] = bj; bestIoU[i] = bv; ledger[i] = cnt;
  }
  const pairs = [], usedB = new Set();
  let collisions = 0;
  for (let i = 0; i < A.length; i++) {
    if (!(bestIoU[i] > thr)) continue;
    if (usedB.has(best[i])) { collisions++; continue; }
    usedB.add(best[i]); pairs.push([i, best[i], bestIoU[i]]);
  }
  const unA = [], unB = [];
  const inPairA = new Set(pairs.map((p) => p[0]));
  for (let i = 0; i < A.length; i++) if (!inPairA.has(i)) unA.push(i);
  for (let j = 0; j < B.length; j++) if (!usedB.has(j)) unB.push(j);
  return { pairs, unA, unB, bestIoU: Array.from(bestIoU), ledger, ownerB, collisions };
}

/** the matcher's must-fail control: the same region set translated by (d,d) px. */
function shifted(regs, d, w, h) {
  const off = d * w + d, n = w * h;
  return regs.map((r) => ({ ...r, px: r.px.map((p) => p + off).filter((p) => p >= 0 && p < n) }))
             .filter((r) => r.px.length > 0);
}

/* ══════════════════════════════════════════════════════════════════════════
 * PART C — WHERE A LOST STONE WENT
 * ═════════════════════════════════════════════════════════════════════════ */
/** Every label of a labelling, with the disposition regionsOf would give it.
 *  This mirrors regionsOf's own order of tests — clipped, area bounds, lava,
 *  compactness — and is cross-checked against regionsOf's own three outputs
 *  (KEPT == regs.length, LAVA == rejected.length, STRIP == strips.length) so a
 *  drift between the two is a red, not a silence. */
function inventory(lab, roi, M, w, h, minArea = MIN_RAW, maxArea = MAX_RAW,
                   lavaY = LAVA_Y, rejRw = REJ_RW, minComp = MIN_COMPACT) {
  const bucket = new Map(), touched = new Set();
  for (let i = 0; i < w * h; i++) {
    const id = lab[i];
    if (id < 0) continue;
    if (!roi[i]) { touched.add(id); continue; }
    let a = bucket.get(id);
    if (!a) { a = []; bucket.set(id, a); }
    a.push(i);
  }
  const disp = new Map();
  for (const [id, px] of bucket) {
    if (touched.has(id)) { disp.set(id, { d: 'CLIPPED', area: px.length }); continue; }
    if (px.length < minArea) { disp.set(id, { d: 'BELOW_FLOOR', area: px.length }); continue; }
    if (px.length > maxArea) { disp.set(id, { d: 'ABOVE_CEILING', area: px.length }); continue; }
    const mY = median(px.map((p) => M.Y[p])), mRW = median(px.map((p) => M.rw[p]));
    if (mY >= lavaY || mRW >= rejRw) { disp.set(id, { d: 'LAVA', area: px.length, mY, mRW }); continue; }
    const th = thickness(px, w), comp = th / Math.sqrt(px.length);
    if (comp < minComp) { disp.set(id, { d: 'STRIP', area: px.length, comp }); continue; }
    let mx = 0, my = 0;
    for (const p of px) { mx += p % w; my += (p / w) | 0; }
    disp.set(id, { d: 'KEPT', area: px.length, cx: mx / px.length, cy: my / px.length });
  }
  for (const id of touched) if (!disp.has(id)) disp.set(id, { d: 'CLIPPED', area: 0 });
  return disp;
}

/** Classify one lost OFF region by where its pixels ended up in the ON state. */
function fateOf(rOff, ledger, dispOn, labOn, warmOn, keptOnIdxOfLabel, dominantCount,
                bandY, matchedIoU) {
  const tot = rOff.px.length;
  let warmN = 0, unlabN = 0;
  for (const p of rOff.px) {
    if (labOn[p] >= 0) continue;
    if (warmOn[p]) warmN++; else unlabN++;
  }
  const shares = [];
  for (const [j, c] of ledger) shares.push([j, c / tot]);
  shares.sort((a, b) => b[1] - a[1]);
  const heirs = shares.filter((s) => s[1] >= SPLIT_SHARE);
  const detail = { warmShare: warmN / tot, unlabShare: unlabN / tot,
                   top: shares.length ? shares[0][1] : 0, heirs: heirs.length,
                   bestIoU: matchedIoU };
  if (warmN / tot >= WARM_SHARE) return { cls: 'WENT_WARM', ...detail };
  if (heirs.length >= 2) return { cls: 'SPLIT', ...detail };
  if (!shares.length) return { cls: 'NO_HEIR', ...detail };
  const [j] = shares[0];
  const id = keptOnIdxOfLabel[j];
  const D = dispOn.get(id);
  if (!D) return { cls: 'NO_HEIR', ...detail };
  if (D.d === 'BELOW_FLOOR') return { cls: 'BELOW_FLOOR', ...detail };
  if (D.d === 'LAVA') return { cls: 'LAVA', ...detail, mY: D.mY, mRW: D.mRW };
  if (D.d === 'STRIP') return { cls: 'STRIP', ...detail, comp: D.comp };
  if (D.d === 'CLIPPED') return { cls: 'CLIPPED', ...detail };
  if (D.d === 'ABOVE_CEILING') return { cls: 'ABOVE_CEILING', ...detail };
  /* the heir survives as a counted stone */
  if (dominantCount.get(j) >= 2) return { cls: 'MERGED', ...detail };
  if (D.cy < bandY[0] || D.cy > bandY[1]) return { cls: 'LEFT_BAND', ...detail };
  return { cls: 'SHRANK', ...detail };
}

/* ══════════════════════════════════════════════════════════════════════════
 * THE ADDENDUM — the two pool definitions
 * ═════════════════════════════════════════════════════════════════════════ */
/** the STONES pool: metric.mjs masks().pool — a warm component over 400 px.
 *  band = 2 x the largest distance-transform value inside the region, which is
 *  stones.mjs `bandWidths` composed with recon.mjs's `bandNative`, verbatim. */
function bandNativeFn(M, w, h) {
  const d = edt(M.pool, w, h);
  return (r) => { let m = 0; for (const p of r.px) if (d[p] > m) m = d[p]; return m > 0 ? 2 * m : NaN; };
}
/** the CRACKS pool: crackdet.mjs warmClasses' morphological OPENING of the warm
 *  mask at 2.0 bead radii, and the band half-width field bandCoord builds on it.
 *  Copied from recon.mjs `measure` lines 99-120 — the pool and the band only;
 *  the ridge detector is not needed for a size statistic and is not run. */
function bandMatchedFn(M, roi, w, h) {
  const bd0 = beadRadius(M.dot, w, h);
  const poolR = 2.0 * bd0.r;
  const WC = warmClasses(M, w, h, poolR, bd0.r);
  const POOL = WC.pool;
  const stone = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) stone[i] = roi[i] && !POOL[i] ? 1 : 0;
  const BC = bandCoord(POOL, stone, w, h);
  const hb = BC.hb;
  let poolPx = 0;
  for (let i = 0; i < w * h; i++) if (roi[i] && POOL[i]) poolPx++;
  return { fn: (r) => { const v = []; for (const p of r.px) if (hb[p] > 0) v.push(hb[p]); return v.length ? 2 * median(v) : NaN; },
           poolPx, beadR: bd0.r };
}
const s1Of = (set, bandOf) => {
  const v = set.map((r) => Math.sqrt(r.area) / bandOf(r)).filter(Number.isFinite);
  return { p50: v.length ? median(v) : NaN, p90: v.length ? quant(v, 0.9) : NaN, n: v.length };
};
const bandPxOf = (set, bandOf) => {
  const v = set.map(bandOf).filter(Number.isFinite);
  return v.length ? median(v) : NaN;
};

/* ══════════════════════════════════════════════════════════════════════════
 * MAIN
 * ═════════════════════════════════════════════════════════════════════════ */
try {
  browser = await launch();
  await warmup(browser, PORT);

  const ROOT = join(HERE, '..', '..', '..', '..');
  const HEAD = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();
  const GBLOB = execSync('git hash-object swoobah-man/js/game.js', { cwd: ROOT }).toString().trim();

  say('THE FIXED-POPULATION TEST — is the SHELL move the shading, or the sample?');
  say('='.repeat(80));
  say(`swoobah-man · branch swoobah/mobile-p0-and-mote-discipline · HEAD ${HEAD}`);
  say(`js/game.js blob ${GBLOB}`);
  say(`IO output/pitch/grab.mjs — PIN_ARGS + warmup() + S.frame = 0 + TEX.bakes() >= 1`);
  say(`segmentation SEG = ${JSON.stringify(SEG)}`);
  say('A MEASUREMENT ROUND. No shipped file changed, nothing solved, no remedy proposed.');
  say('Every number below was measured in this run. Nothing is quoted as current from a');
  say('report file (house law 9); the figures this round is a follow-up to are named as');
  say('REPRODUCTION TARGETS and re-measured here before anything is concluded from them.');
  say('');
  say('METHOD AND THRESHOLDS, WRITTEN BEFORE ANY NUMBER');
  say('-'.repeat(80));
  say('  THE TWO STATES. ONE page load, ONE browser process, ONE variable:');
  say('    OFF  = V.RECESS.crackA(0)      the molten seam removed');
  say('    ON   = V.RECESS.crackA(null)   restored to what the SOURCE says');
  say('  The hook invalidates recRaster AND texBake unconditionally, so neither');
  say('  state can be a stale bake. Both shots of a pair are asserted to carry the');
  say('  SAME projection-ladder hash (`cam`), i.e. the same camera — without that a');
  say('  positional matcher is measuring the follow-cam.');
  say('');
  say(`  THE MATCHING RULE. pixel Jaccard IoU > ${IOU}, mutual-best. Above 0.5 the`);
  say('  matching is one-to-one BY ARITHMETIC, not by a greedy pass: two regions of');
  say('  one labelling are disjoint, so they cannot both cover more than half of the');
  say(`  same target. Sensitivity is run at ${IOU_SENS.join(' / ')}.`);
  say('');
  say('  THE FIXED POPULATION. A matched pair enters it only if BOTH members');
  say('  contribute to EVERY amplitude statistic — eroded >= 30 px, a non-singular');
  say('  plane fit, shell >= 12 px, and a finite split on both axes. That is the');
  say('  union of amplitude()\'s own drop conditions. Anything weaker leaves SHELL');
  say('  and G2 taken over different sets again, which is the defect under test.');
  say('');
  say(`  PART C CLASSES. warm share >= ${WARM_SHARE} -> WENT_WARM; two or more heirs each`);
  say(`  taking >= ${SPLIT_SHARE} of the pixels -> SPLIT; otherwise the single dominant heir's`);
  say('  disposition under regionsOf\'s own tests, in regionsOf\'s own order.');
  say('');
  say('  CONTROLS, all run and all reported: the matcher against an independent');
  say('  RE-RENDER of the same state (must be 100% one-to-one); the matcher against');
  say(`  translated copies of itself at ${SHIFTS.join('/')} px (must collapse); the`);
  say('  classifier against mutated destination maps (every class must be shown able');
  say('  to fire); and the served build read back over the wire.');
  say('');

  /* ── THE REFERENCE, ON ITS OWN PAGE, AND THAT IS NOT TIDINESS ─────────────
   * grabRef decodes a 1280x720 JPEG into a canvas INSIDE the page it is given.
   * The first execution of this file called it on the MEASURED page and that
   * page returned an off-frame. That looked like a cause and IT IS NOT ONE — a
   * later execution drew an off-frame on a page grabRef never touched (see C3).
   * The reference gets its own page because there is no reason for it not to,
   * not because the contamination is established. */
  const pRef = await browser.newPage();
  const ref = await grabRef(pRef);
  const RW = ref.w, RH = ref.h;
  const refRoi = new Uint8Array(RW * RH);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) refRoi[y * RW + x] = 1;
  }
  const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
    ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
  const yMid = (QUAD.yTop + QUAD.yBot) / 2;
  const refTileAt = (y) => REF_CELL.at(y);    // ✗ was REF_ANCHOR * quadW(y)/quadW(yMid). RULER SWEEP 2026-08-22.
  const refM = masks(ref);
  const refC = cobbles(ref, refM, refRoi);
  const refAll = regionsOf(refC.lab, refC.keep, refRoi, refM, RW, RH, MIN_RAW, MAX_RAW);
  const L = amplitude(refAll.regs, refM.Y, RW, [0, -1]).lightDir || [0, -1];
  const yA = [];
  for (let y = QUAD.yTop; y <= QUAD.yBot; y++) {
    const t = refTileAt(y);
    if (t >= PXT * BAND[0] && t <= PXT * BAND[1]) yA.push(y);
  }
  const refBandY = yA.length ? [yA[0], yA[yA.length - 1]] : [QUAD.yTop, QUAD.yBot];
  const refBand = refAll.regs.filter((r) => r.cy >= refBandY[0] && r.cy <= refBandY[1]);
  const refAmp = amplitude(refBand, refM.Y, RW, L);
  say(`FROZEN AXIS L, derived over ${refAll.regs.length} reference regions exactly as`);
  say(`stones.mjs / basegrad.mjs derive it:  L = (${f(L[0], 6)}, ${f(L[1], 6)})`);
  say(`REFERENCE, matched-scale rows ${refBandY[0]}..${refBandY[1]}, ${refBand.length} band stones:`);
  say(`   SHELL ${F(refAmp.baseMed)}   G1 ${F(refAmp.fixedMed)}   G2 ${F(refAmp.contactMed)}`);
  say('');
  J.L = L;
  J.ref = { nAll: refAll.regs.length, nBand: refBand.length, shell: refAmp.baseMed,
            g1: refAmp.fixedMed, g2: refAmp.contactMed, bandY: refBandY };
  await pRef.close();

  /* ── C1 — THE SUBJECT IS CHOSEN BY ITS FINGERPRINT, BEFORE ANY STATISTIC ───
   *
   * This instrument still draws an OFF-FRAME at a low rate. Three executions of
   * this file drew four distinct crack-OFF fingerprints across their pages, and
   * one of them — 879d6ae4.../8d2e1b65... — is a pair SHELLBISECT already
   * recorded as an off-frame on this same board. The residual is real, it is
   * NOT the crack hook (the hook's two states are byte-reproducible WITHIN a
   * page, see C0), and it is not explained here.
   *
   * So the canonical board is DECLARED FIRST and by the FRAME, never by the
   * answer: three cheap probe pages render crack-OFF and hand back nothing but
   * a SHA-256, the modal fingerprint is the subject, and the analysis page is
   * re-drawn until it renders that subject. No statistic is computed on any
   * page before it is accepted or rejected, so nothing about the result can
   * select the page. Every rejected fingerprint is reported. */
  say('C1  THE SUBJECT, CHOSEN BY FINGERPRINT BEFORE ANY STATISTIC IS COMPUTED');
  say('-'.repeat(80));
  const probes = [];
  for (let k = 0; k < 3; k++) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT);
    const s = await shoot(p, g, 0);
    probes.push(s.sha);
    say(`  probe ${k + 1}  crack-OFF frame sha256 ${s.sha}`);
    await p.close();
  }
  const tallySha = new Map();
  for (const s of probes) tallySha.set(s, (tallySha.get(s) || 0) + 1);
  let modalOff = probes[0], modalN = 0;
  for (const [s, c] of tallySha) if (c > modalN) { modalN = c; modalOff = s; }
  say(`  => the canonical crack-OFF board is ${modalOff.slice(0, 16)}... (${modalN} of ${probes.length} probes)`);
  J.controls.C1 = { probes, modalOff, modalN };

  /* ── THE MEASURED PAGE — nothing but grabOurs and the shots has touched it ── */
  let p1 = null, g1 = null, sShip = null, sOff = null;
  const rejectedPages = [];
  for (let attempt = 1; attempt <= 8; attempt++) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    const g = await grabOurs(p, PORT);
    const ship = await shoot(p, g, undefined);
    const off = await shoot(p, g, 0);
    if (off.sha !== modalOff) {
      rejectedPages.push({ attempt, off: off.sha, ship: ship.sha });
      say(`  analysis page attempt ${attempt} REJECTED — crack-OFF frame ${off.sha.slice(0, 16)}... is not the subject`);
      await p.close();
      continue;
    }
    p1 = p; g1 = g; sShip = ship; sOff = off;
    say(`  analysis page accepted on attempt ${attempt}`);
    break;
  }
  if (!p1) throw new Error('could not draw the canonical board in 8 attempts');
  J.controls.rejectedPages = rejectedPages;
  say('');

  /* the served build, read back over the wire */
  const srcTxt = await (await fetch(`http://127.0.0.1:${PORT}/js/game.js`)).text();
  const consts = {};
  for (const nm of ['COB_S', 'COB_AO_A', 'COB_BEV', 'COB_GROUT_D', 'COB_CONTACT', 'CRACK_A', 'CRACK_LIT']) {
    const m = srcTxt.match(new RegExp('var\\s+' + nm + '\\s*=\\s*([-0-9.]+)\\s*;'));
    consts[nm] = m ? Number(m[1]) : null;
  }
  consts.__sha256 = (await import('node:crypto')).createHash('sha256').update(srcTxt).digest('hex');
  consts.__bytes = Buffer.byteLength(srcTxt);
  say('THE BUILD THIS PROCESS ACTUALLY SERVED, read back over the wire:');
  say(`   ${Object.entries(consts).filter(([k]) => !k.startsWith('__')).map(([k, v]) => `${k} ${v}`).join('  ')}`);
  say(`   js/game.js sha256 ${consts.__sha256}   ${consts.__bytes} bytes`);
  say('');
  J.consts = consts;

  /* the remaining two shots of the accepted page (SHIP and OFF are above) */
  const sOn = await shoot(p1, g1, 'RESTORE');        // crackA(null)
  const sOff2 = await shoot(p1, g1, 0);              // an independent RE-RENDER of OFF

  say('C0  THE HOOK IS THE VARIABLE — four shots, one page, one camera');
  say('-'.repeat(80));
  for (const [nm, s] of [['SHIP  (untouched)', sShip], ['OFF   crackA(0)', sOff],
                         ['ON    crackA(null)', sOn], ['OFF2  crackA(0) again', sOff2]]) {
    say(`  ${nm.padEnd(22)} CRACK_A ${f(s.crack)}  sha256 ${s.sha}  pure#000000 ${s.black}  cam ${s.cam}`);
  }
  const camOK = sShip.cam === sOff.cam && sOff.cam === sOn.cam && sOn.cam === sOff2.cam;
  say(`  same camera on all four?           ${camOK ? 'YES' : 'NO — every positional claim below is void'}`);
  say(`  restore reproduces untouched?      ${sShip.sha === sOn.sha ? 'YES, byte for byte' : 'NO'}`);
  say(`  the two OFF renders are identical? ${sOff.sha === sOff2.sha ? 'YES, byte for byte' : 'NO'}`);
  say(`  OFF differs from ON?               ${sOff.sha !== sOn.sha ? 'YES — the variable ran' : 'NO — THE CHANGE NEVER RAN'}`);
  say('');
  J.controls.C0 = { camOK, ship: sShip.sha, off: sOff.sha, on: sOn.sha, off2: sOff2.sha,
                    crackShip: sShip.crack, crackOff: sOff.crack, crackOn: sOn.crack };
  if (!camOK) throw new Error('cameras differ between the paired shots — abort');

  const R1 = roiOf(sOff, g1);
  const R1on = roiOf(sOn, g1);
  say(`ROI  band rows ${R1.rowLo}..${R1.rowHi}  (canvas y ${f(R1.bandY[0], 0)}..${f(R1.bandY[1], 0)})` +
      `   identical on ON? ${R1on.bandY[0] === R1.bandY[0] && R1on.bandY[1] === R1.bandY[1] ? 'YES' : 'NO'}`);
  say('');

  const OFF = segOf(sOff, R1);
  const ON = segOf(sOn, R1);
  const OFF2 = segOf(sOff2, R1);
  const w = R1.w, h = R1.h, n = w * h;

  const sOFFall = statsOver(OFF.band, OFF.M, w, L, R1.cellPxRow, h);
  const sONall = statsOver(ON.band, ON.M, w, L, R1.cellPxRow, h);

  say('V1  THE VALIDITY GATE — does this file reproduce the two boards it follows up?');
  say('-'.repeat(80));
  say('    The reproduction targets are the SHELLBISECT round\'s ARM CTL (crack term');
  say('    off) and ARM A m6 (today\'s board). They are targets, not inputs: nothing');
  say('    below is computed from them.');
  say('');
  say('      statistic        crack OFF (measured here)      crack ON (measured here)   target OFF / ON');
  const tgt = { shell: [0.9550351691228113, 0.9734273747571356], g1: [1.0963243732536110, 1.1105367031927984],
                g2: [1.8750503652675627, 1.5074419882776650], g3: [0.30175359780067224, 0.276614],
                nBand: [1135, 488], nAmp: [1019, 372] };
  const row = (k, a, b, dp = 16) => say(`      ${k.padEnd(16)} ${F(a, dp).padEnd(29)} ${F(b, dp).padEnd(26)} ${tgt[k][0]} / ${tgt[k][1]}`);
  row('shell', sOFFall.shell, sONall.shell);
  row('g1', sOFFall.g1, sONall.g1);
  row('g2', sOFFall.g2, sONall.g2);
  row('g3', sOFFall.g3, sONall.g3);
  say(`      ${'nBand'.padEnd(16)} ${String(sOFFall.n).padEnd(29)} ${String(sONall.n).padEnd(26)} 1135 / 488`);
  say(`      ${'nAmp'.padEnd(16)} ${String(sOFFall.ampN).padEnd(29)} ${String(sONall.ampN).padEnd(26)} 1019 / 372`);
  const hit = (a, t, tol) => Math.abs(a - t) <= tol;
  const v1 = hit(sOFFall.shell, tgt.shell[0], 1e-9) && hit(sONall.shell, tgt.shell[1], 1e-9)
          && sOFFall.n === 1135 && sONall.n === 488;
  say(`    => the copied pose / ROI / band ${v1 ? 'REPRODUCES both boards to full double precision.' : 'DOES NOT reproduce — see the note below.'}`);
  say(`       OFF frame sha256 ${sOff.sha}`);
  say(`       (SHELLBISECT ARM CTL published 71b1cf809a678a8c... for the same board)`);
  say('');
  J.V1 = { off: sOFFall, on: sONall, offSha: sOff.sha, onSha: sOn.sha, pass: v1 };

  /* ── PART A: THE MATCHER AND ITS CONTROLS ─────────────────────────────── */
  say('PART A — THE MATCHER, AND THE CONTROL THAT MAKES IT TRUSTWORTHY');
  say('-'.repeat(80));

  const selfTrivial = matchSets(OFF.band, OFF.band, n);
  say(`  A1 IDENTITY self-match (the same array against itself)`);
  say(`     ${selfTrivial.pairs.length} / ${OFF.band.length} matched, ${selfTrivial.unA.length} unmatched, ${selfTrivial.collisions} collisions` +
      `   => ${selfTrivial.pairs.length === OFF.band.length && !selfTrivial.collisions ? '100%, one-to-one' : 'BROKEN'}`);

  const selfRerender = matchSets(OFF.band, OFF2.band, n);
  say(`  A2 RE-RENDER self-match — the same state rendered a SECOND time from a`);
  say(`     fresh bake (crackA(0) -> crackA(null) -> crackA(0)), matched against the`);
  say(`     first. This is the control that can actually fail.`);
  say(`     OFF n ${OFF.band.length}   OFF2 n ${OFF2.band.length}`);
  say(`     ${selfRerender.pairs.length} matched, ${selfRerender.unA.length} unmatched OFF, ${selfRerender.unB.length} unmatched OFF2, ${selfRerender.collisions} collisions`);
  const selfOK = selfRerender.pairs.length === OFF.band.length
              && selfRerender.unA.length === 0 && selfRerender.unB.length === 0
              && selfRerender.collisions === 0;
  say(`     => ${selfOK ? '100% MATCHED, ONE-TO-ONE, NO SPLITS, NO MERGES.' : 'NOT 100% — the matcher is broken and everything downstream is VOID.'}`);
  const minSelfIoU = Math.min(...selfRerender.pairs.map((p) => p[2]));
  say(`     lowest IoU over the self-matched pairs ${f(minSelfIoU, 6)}`);

  say(`  A3 THE MUST-FAIL CONTROL — the same regions TRANSLATED. A matcher that`);
  say(`     still reports 100% on a moved copy is not looking at position.`);
  for (const d of SHIFTS) {
    const m = matchSets(OFF.band, shifted(OFF.band, d, w, h), n);
    say(`     shift ${d} px -> ${pad(m.pairs.length, 5)} / ${OFF.band.length} matched  (${f(100 * m.pairs.length / OFF.band.length, 1)}%)`);
    J.controls[`shift${d}`] = m.pairs.length;
  }
  say('');
  J.controls.selfTrivial = { matched: selfTrivial.pairs.length, n: OFF.band.length };
  J.controls.selfRerender = { matched: selfRerender.pairs.length, unA: selfRerender.unA.length,
                              unB: selfRerender.unB.length, minIoU: minSelfIoU, ok: selfOK };
  if (!selfOK) {
    say('  *** THE SELF-MATCH CONTROL FAILED. STOPPING BEFORE PART B. ***');
    throw new Error('self-match control failed');
  }

  const M12 = matchSets(OFF.band, ON.band, n);
  say(`  A4 THE CROSS-STATE MATCH — crack OFF against crack ON, same page, same camera`);
  say(`     OFF band n ${OFF.band.length}   ON band n ${ON.band.length}`);
  say(`     matched ${M12.pairs.length}   unmatched OFF ${M12.unA.length}   unmatched ON ${M12.unB.length}   collisions ${M12.collisions}`);
  const iouV = M12.pairs.map((p) => p[2]).sort((a, b) => a - b);
  say(`     IoU over matched pairs   p05 ${f(quant(iouV, 0.05), 4)}  p50 ${f(median(iouV), 4)}  p95 ${f(quant(iouV, 0.95), 4)}  min ${f(iouV[0], 4)}`);
  const cd = M12.pairs.map(([i, j]) => Math.hypot(OFF.band[i].cx - ON.band[j].cx, OFF.band[i].cy - ON.band[j].cy));
  say(`     centroid distance, px    p50 ${f(median(cd), 3)}  p90 ${f(quant(cd, 0.9), 3)}  max ${f(Math.max(...cd), 3)}`);
  say(`     THE ERROR RATE OF THE RULE, measured on the control it can fail: ${selfRerender.pairs.length}/${OFF.band.length}`);
  say(`     correct on an independent re-render of the same state = ${f(100 * (1 - selfRerender.unA.length / OFF.band.length), 4)}% ,`);
  say(`     i.e. ${selfRerender.unA.length} false separations in ${OFF.band.length}. On the translated controls above it`);
  say(`     falls to ${f(100 * J.controls[`shift${SHIFTS[SHIFTS.length - 1]}`] / OFF.band.length, 1)}% at ${SHIFTS[SHIFTS.length - 1]} px, so it is not matching everything to anything.`);
  say('');
  say('     SENSITIVITY OF THE MATCH COUNT TO THE THRESHOLD:');
  for (const t of IOU_SENS) {
    const m = matchSets(OFF.band, ON.band, n, t);
    say(`       IoU > ${t}  ->  matched ${pad(m.pairs.length, 4)}   unmatched OFF ${pad(m.unA.length, 4)}   collisions ${m.collisions}`);
    J.controls[`iou${t}`] = { matched: m.pairs.length, unA: m.unA.length, coll: m.collisions };
  }
  say('');
  J.match = { nOff: OFF.band.length, nOn: ON.band.length, matched: M12.pairs.length,
              unA: M12.unA.length, unB: M12.unB.length,
              iouP50: median(iouV), iouMin: iouV[0], cdP50: median(cd) };

  /* ── PART B: THE FOUR NUMBERS ─────────────────────────────────────────── */
  const fixPairs = M12.pairs.filter(([i, j]) =>
    contributes(OFF.band[i], OFF.M.Y, w, L) && contributes(ON.band[j], ON.M.Y, w, L));
  const fixOff = fixPairs.map(([i]) => OFF.band[i]);
  const fixOn = fixPairs.map(([, j]) => ON.band[j]);
  const sOFFfix = statsOver(fixOff, OFF.M, w, L, R1.cellPxRow, h);
  const sONfix = statsOver(fixOn, ON.M, w, L, R1.cellPxRow, h);
  const allMatchOff = M12.pairs.map(([i]) => OFF.band[i]);
  const allMatchOn = M12.pairs.map(([, j]) => ON.band[j]);
  const sOFFmatch = statsOver(allMatchOff, OFF.M, w, L, R1.cellPxRow, h);
  const sONmatch = statsOver(allMatchOn, ON.M, w, L, R1.cellPxRow, h);

  say('PART B — THE FOUR NUMBERS');
  say('-'.repeat(80));
  say(`  the FIXED POPULATION is ${fixPairs.length} matched pairs, each member of which contributes`);
  say(`  to every amplitude statistic in its own state. (Matched pairs before that`);
  say(`  filter: ${M12.pairs.length}.)  amplitude()'s own n on each side:`);
  say(`     OFF  ramp n ${sOFFfix.ampN}  contact n ${sOFFfix.contactN}`);
  say(`     ON   ramp n ${sONfix.ampN}  contact n ${sONfix.contactN}`);
  const sameN = sOFFfix.ampN === sONfix.ampN && sOFFfix.contactN === sONfix.contactN
             && sOFFfix.ampN === fixPairs.length;
  say(`     => the two p50s are taken over the SAME number of members: ${sameN ? 'YES' : 'NO'}`);
  say('');
  const line = (k, a, b) => {
    say(`  ${k.padEnd(6)}  ALL stones        OFF ${F(a.allOff)}   ON ${F(a.allOn)}   delta ${(a.allOn - a.allOff >= 0 ? '+' : '')}${(a.allOn - a.allOff).toFixed(6)}`);
    say(`  ${''.padEnd(6)}  FIXED population  OFF ${F(b.fixOff)}   ON ${F(b.fixOn)}   delta ${(b.fixOn - b.fixOff >= 0 ? '+' : '')}${(b.fixOn - b.fixOff).toFixed(6)}`);
    const surv = (b.fixOn - b.fixOff) / (a.allOn - a.allOff);
    say(`  ${''.padEnd(6)}  the FIXED-SAMPLE move is ${f(surv, 3)}x the ALL-STONES move` +
        `  (>1 = the all-stones number UNDERSTATES it; <1 = it overstates it; <0 = opposite sign)`);
    say('');
  };
  for (const [k, ka] of [['SHELL', 'shell'], ['G1', 'g1'], ['G2', 'g2'], ['G3', 'g3']]) {
    line(k, { allOff: sOFFall[ka], allOn: sONall[ka] }, { fixOff: sOFFfix[ka], fixOn: sONfix[ka] });
  }
  say('  the same four on ALL MATCHED PAIRS (no amplitude-contribution filter), as a');
  say('  sensitivity — G3 needs no filter at all, so this is its cleaner row:');
  for (const [k, ka] of [['SHELL', 'shell'], ['G1', 'g1'], ['G2', 'g2'], ['G3', 'g3']])
    say(`     ${k.padEnd(6)} OFF ${F(sOFFmatch[ka])}  ON ${F(sONmatch[ka])}  delta ${(sONmatch[ka] - sOFFmatch[ka] >= 0 ? '+' : '')}${(sONmatch[ka] - sOFFmatch[ka]).toFixed(6)}`);
  say('');
  J.partB = { allOff: sOFFall, allOn: sONall, fixOff: sOFFfix, fixOn: sONfix,
              matchOff: sOFFmatch, matchOn: sONmatch, nFix: fixPairs.length, sameN };

  /* ── PART C: WHERE DID THEY GO ────────────────────────────────────────── */
  say('PART C — WHERE THE LOST STONES WENT');
  say('-'.repeat(80));
  const invOn = inventory(ON.C.lab, R1.roi, ON.M, w, h);
  let nk = 0, nl = 0, ns = 0;
  for (const v of invOn.values()) { if (v.d === 'KEPT') nk++; else if (v.d === 'LAVA') nl++; else if (v.d === 'STRIP') ns++; }
  say(`  the ON inventory vs regionsOf's own three outputs:`);
  say(`     KEPT  ${pad(nk, 6)} against regs      ${ON.all.regs.length}`);
  say(`     LAVA  ${pad(nl, 6)} against rejected  ${ON.all.rejected.length}`);
  say(`     STRIP ${pad(ns, 6)} against strips    ${ON.all.strips.length}`);
  const invOK = nk === ON.all.regs.length && nl === ON.all.rejected.length && ns === ON.all.strips.length;
  say(`     => the disposition map ${invOK ? 'agrees with regionsOf exactly.' : 'DISAGREES — Part C is void.'}`);
  say('');
  const invOff = inventory(OFF.C.lab, R1.roi, OFF.M, w, h);
  const tally = (inv) => {
    const t = {};
    for (const v of inv.values()) t[v.d] = (t[v.d] || 0) + 1;
    return t;
  };
  const tOff = tally(invOff), tOn = tally(invOn);
  const areasBy = (inv, d) => { const a = []; for (const v of inv.values()) if (v.d === d) a.push(v.area); return a; };
  say('  THE WHOLE-ROI LABEL INVENTORY OF BOTH STATES — what the segmenter did to');
  say('  the board, before any band or matching enters. AREA is the point: a class');
  say('  that gains COUNT and gains AREA faster is where the stone went.');
  say('     disposition        crack OFF     crack ON      change      p50 area px OFF/ON     total area px OFF/ON');
  for (const d of ['KEPT', 'BELOW_FLOOR', 'ABOVE_CEILING', 'LAVA', 'STRIP', 'CLIPPED']) {
    const a = tOff[d] || 0, b = tOn[d] || 0;
    const aa = areasBy(invOff, d), ab = areasBy(invOn, d);
    const sa = aa.reduce((s, x) => s + x, 0), sb = ab.reduce((s, x) => s + x, 0);
    say(`     ${d.padEnd(16)} ${pad(a, 9)}     ${pad(b, 9)}     ${((b - a >= 0 ? '+' : '') + (b - a)).padStart(7)}     ` +
        `${f(median(aa), 0).padStart(8)} / ${f(median(ab), 0).padStart(8)}    ${pad(sa, 9)} / ${pad(sb, 9)}`);
    J.controls[`area_${d}`] = { nOff: a, nOn: b, sumOff: sa, sumOn: sb };
  }
  say(`     ${'ALL LABELS'.padEnd(16)} ${pad(invOff.size, 9)}     ${pad(invOn.size, 9)}     ${(invOn.size - invOff.size >= 0 ? '+' : '') + (invOn.size - invOff.size)}`);
  say(`     watershed seeds    ${pad(OFF.C.nSeed, 9)}     ${pad(ON.C.nSeed, 9)}     ${(ON.C.nSeed - OFF.C.nSeed >= 0 ? '+' : '') + (ON.C.nSeed - OFF.C.nSeed)}`);
  let stoneOff = 0, stoneOn = 0;
  for (let i = 0; i < n; i++) {
    if (!R1.roi[i]) continue;
    if (!OFF.M.warm[i]) stoneOff++;
    if (!ON.M.warm[i]) stoneOn++;
  }
  say(`     ROI px NOT warm    ${pad(stoneOff, 9)}     ${pad(stoneOn, 9)}     ${(stoneOn - stoneOff >= 0 ? '+' : '') + (stoneOn - stoneOff)}   <- the stone mask itself`);
  J.partC0 = { tOff, tOn, seedsOff: OFF.C.nSeed, seedsOn: ON.C.nSeed, stoneOff, stoneOn,
               labelsOff: invOff.size, labelsOn: invOn.size };
  /* the inventory is keyed by LABEL id already, so the identity map is the
   * translation the classifier wants */
  const keptOnIdxOfLabel = {};
  for (const id of invOn.keys()) keptOnIdxOfLabel[id] = id;
  const warmOn = ON.M.warm;
  const labOn = ON.C.lab;
  const bandLabelOf = ON.band.map((r) => r.id);

  /* PASS 1 — the raw destination ledger of every lost region, over ON LABEL ids
   * (not over ON.band indices: a destination that regionsOf DROPPED has no band
   * index at all, and the whole question is where the dropped ones went), and
   * from it the count of lost regions each ON label is the dominant heir of.
   * MERGED is defined off that count, so it has to be computed before any
   * region is classified. */
  const rawLedger = new Map(), domLabel = new Map(), domCountByLabel = new Map();
  for (const i of M12.unA) {
    const r = OFF.band[i];
    const cnt = new Map();
    for (const p of r.px) { const id = labOn[p]; if (id >= 0) cnt.set(id, (cnt.get(id) || 0) + 1); }
    rawLedger.set(i, cnt);
    let bj = -1, bc = 0;
    for (const [id, c] of cnt) if (c > bc) { bc = c; bj = id; }
    if (bj >= 0) { domLabel.set(i, bj); domCountByLabel.set(bj, (domCountByLabel.get(bj) || 0) + 1); }
  }

  /* PASS 2 — classify */
  const fates = [];
  for (const i of M12.unA) {
    const r = OFF.band[i];
    const fa = fateOf(r, rawLedger.get(i), invOn, labOn, warmOn, keptOnIdxOfLabel, domCountByLabel,
                      R1.bandY, M12.bestIoU[i]);
    /* the LIFT: how much brighter this stone's own pixels got. Independent of the
     * outcome, so it can be used to ORDER the losses. */
    let yo = 0, yn = 0;
    for (const p of r.px) { yo += OFF.M.Y[p]; yn += ON.M.Y[p]; }
    fa.lift = yo > 0 ? yn / yo - 1 : NaN;
    fa.area = r.px.length;
    fa.idx = i;
    fates.push(fa);
  }
  const CLASSES = ['WENT_WARM', 'SPLIT', 'MERGED', 'BELOW_FLOOR', 'LAVA', 'STRIP',
                   'CLIPPED', 'ABOVE_CEILING', 'LEFT_BAND', 'SHRANK', 'NO_HEIR'];
  const totLostArea = fates.reduce((s, x) => s + x.area, 0);
  const totBandArea = OFF.band.reduce((s, x) => s + x.px.length, 0);
  say('');
  say(`  ${M12.unA.length} of the OFF state's ${OFF.band.length} band stones have no counterpart in the ON state.`);
  say(`  Their total area is ${totLostArea} px = ${f(100 * totLostArea / totBandArea, 1)}% of the OFF band stone area.`);
  say('');
  say('    class            n      share of lost n    lost area px   share of lost area');
  for (const c of CLASSES) {
    const s = fates.filter((x) => x.cls === c);
    const a = s.reduce((t, x) => t + x.area, 0);
    say(`    ${c.padEnd(15)} ${pad(s.length, 5)}   ${f(100 * s.length / (fates.length || 1), 1).padStart(7)}%          ${pad(a, 9)}   ${f(100 * a / (totLostArea || 1), 1).padStart(7)}%`);
    J.controls[`fate_${c}`] = s.length;
  }
  say('');
  const gained = M12.unB.length;
  say(`  AND THE OTHER DIRECTION: ${gained} ON band stones have no OFF counterpart (regions the`);
  say(`  crack term CREATED as counted stones). ${OFF.band.length} - ${M12.unA.length} + ${gained} = ${OFF.band.length - M12.unA.length + gained} = the ON count ${ON.band.length}.`);
  say('');
  say('  ORDERED BY THE THING THE STORY BLAMES — the LIFT, i.e. how much brighter');
  say('  each OFF stone\'s own pixels became when the seam was lit. Deciles over ALL');
  say('  OFF band stones, so the loss rate is a rate and not a selection:');
  const lifts = OFF.band.map((r, i) => {
    let yo = 0, yn = 0;
    for (const p of r.px) { yo += OFF.M.Y[p]; yn += ON.M.Y[p]; }
    return { i, lift: yo > 0 ? yn / yo - 1 : NaN, lost: M12.unA.includes(i) };
  });
  const lostSet = new Set(M12.unA);
  for (const l of lifts) l.lost = lostSet.has(l.i);
  lifts.sort((a, b) => a.lift - b.lift);
  say('    decile   LIFT range              n     lost    loss rate');
  const dec = [];
  for (let d = 0; d < 10; d++) {
    const a = Math.floor(d * lifts.length / 10), b = Math.floor((d + 1) * lifts.length / 10);
    const s = lifts.slice(a, b);
    const lost = s.filter((x) => x.lost).length;
    dec.push({ d, lo: s[0].lift, hi: s[s.length - 1].lift, n: s.length, lost, rate: lost / s.length });
    say(`      ${d + 1}      ${f(s[0].lift, 4).padStart(8)} .. ${f(s[s.length - 1].lift, 4).padStart(8)}   ${pad(s.length, 4)}   ${pad(lost, 5)}    ${f(100 * lost / s.length, 1).padStart(6)}%`);
  }
  let mono = true, inversions = 0, worst = 0;
  for (let d = 1; d < 10; d++) if (dec[d].rate < dec[d - 1].rate) {
    mono = false; inversions++; worst = Math.max(worst, dec[d - 1].rate - dec[d].rate);
  }
  say(`    strictly monotone non-decreasing? ${mono ? 'YES' : 'NO'} — ${inversions} single-decile inversion(s), largest ${f(100 * worst, 1)} points`);
  /* the rate over the whole run, not the ten summary points: a rank correlation
   * between LIFT and being lost, over every band stone. */
  const ranked = lifts.map((x, k) => ({ ...x, rk: k + 1 }));
  const nL = ranked.length;
  const meanLost = meanOf(ranked.filter((x) => x.lost).map((x) => x.rk));
  const meanKept = meanOf(ranked.filter((x) => !x.lost).map((x) => x.rk));
  say(`    mean LIFT-rank of a LOST stone ${f(meanLost, 1)} of ${nL};  of a SURVIVOR ${f(meanKept, 1)}.`);
  say(`    p50 LIFT   lost ${f(median(ranked.filter((x) => x.lost).map((x) => x.lift)), 4)}   survived ${f(median(ranked.filter((x) => !x.lost).map((x) => x.lift)), 4)}`);
  J.partCrank = { meanLost, meanKept, n: nL,
                  liftLost: median(ranked.filter((x) => x.lost).map((x) => x.lift)),
                  liftKept: median(ranked.filter((x) => !x.lost).map((x) => x.lift)) };
  say('');
  J.partC = { lost: M12.unA.length, gained, totLostArea, totBandArea,
              classes: Object.fromEntries(CLASSES.map((c) => [c, fates.filter((x) => x.cls === c).length])),
              areas: Object.fromEntries(CLASSES.map((c) => [c, fates.filter((x) => x.cls === c).reduce((t, x) => t + x.area, 0)])),
              deciles: dec, monotone: mono, invOK };

  /* the classifier must be shown able to populate every class */
  say('  C-CLS  THE CLASSIFIER MUST BE ABLE TO POPULATE EVERY CLASS. A class that');
  say('  comes back empty is only informative if the classifier could have filled');
  say('  it. Each row below re-runs the SAME classifier against a MUTATED');
  say('  destination map built for that purpose.');
  const reclass = (inv) => M12.unA.map((i) =>
    fateOf(OFF.band[i], rawLedger.get(i), inv, labOn, warmOn, keptOnIdxOfLabel,
           domCountByLabel, R1.bandY, M12.bestIoU[i]).cls);
  {
    /* BELOW_FLOOR: raise the floor so every heir is under it */
    const cBF = reclass(inventory(ON.C.lab, R1.roi, ON.M, w, h, 1e9, MAX_RAW))
      .filter((c) => c === 'BELOW_FLOOR').length;
    say(`     BELOW_FLOOR  with MIN_RAW raised to 1e9: ${cBF} of ${M12.unA.length} lost regions classify BELOW_FLOOR`);
    J.controls.probeBelowFloor = cBF;
  }
  {
    /* LAVA: drop the lava gates below anything so every heir is lava */
    const cL = reclass(inventory(ON.C.lab, R1.roi, ON.M, w, h, MIN_RAW, MAX_RAW, -1, -1))
      .filter((c) => c === 'LAVA').length;
    say(`     LAVA         with the lava gates set to -1: ${cL} of ${M12.unA.length} classify LAVA`);
    J.controls.probeLava = cL;
  }
  {
    /* STRIP: raise MIN_COMPACT above a disc */
    const cS = reclass(inventory(ON.C.lab, R1.roi, ON.M, w, h, MIN_RAW, MAX_RAW, LAVA_Y, REJ_RW, 99))
      .filter((c) => c === 'STRIP').length;
    say(`     STRIP        with MIN_COMPACT raised to 99: ${cS} of ${M12.unA.length} classify STRIP`);
    J.controls.probeStrip = cS;
  }
  {
    /* SPLIT: hand the classifier a synthetic ledger with two equal heirs */
    const r = OFF.band[M12.unA[0]];
    const half = Math.floor(r.px.length / 2);
    const synth = new Map([[bandLabelOf[0], half], [bandLabelOf[1], r.px.length - half]]);
    const c = fateOf(r, synth, invOn, labOn, warmOn, keptOnIdxOfLabel, domCountByLabel, R1.bandY, 0);
    say(`     SPLIT        on a synthetic 50/50 two-heir ledger: ${c.cls}`);
    J.controls.probeSplit = c.cls;
  }
  {
    /* MERGED: hand the classifier a heir already claimed by two lost regions */
    const r = OFF.band[M12.unA[0]];
    const dm = new Map([[bandLabelOf[0], 2]]);
    const synth = new Map([[bandLabelOf[0], r.px.length]]);
    const c = fateOf(r, synth, invOn, labOn, warmOn, keptOnIdxOfLabel, dm, R1.bandY, 0);
    say(`     MERGED       on a heir already claimed by 2 lost regions: ${c.cls}`);
    J.controls.probeMerged = c.cls;
  }
  {
    /* WENT_WARM: a synthetic all-warm region */
    const r = { px: OFF.band[M12.unA[0]].px };
    const wAll = new Uint8Array(n).fill(1);
    const c = fateOf(r, new Map(), invOn, new Int32Array(n).fill(-1), wAll, keptOnIdxOfLabel, domCountByLabel, R1.bandY, 0);
    say(`     WENT_WARM    on a region whose pixels are all warm in the destination: ${c.cls}`);
    J.controls.probeWarm = c.cls;
  }
  say('');

  /* ── THE ADDENDUM: the two pool definitions ───────────────────────────── */
  say('ADDENDUM — DOES THE COLLAPSE EXPLAIN THE PARKED TWO-POOL SIGN CONTRADICTION?');
  say('-'.repeat(80));
  say('  THE TWO POOL DEFINITIONS, restated as code and not as prose:');
  say('    STONES pool  metric.mjs masks().pool — a 4-connected WARM component over');
  say('                 400 px. band = 2 x the largest EDT-from-pool inside the stone.');
  say('    CRACKS pool  crackdet.mjs warmClasses() — a morphological OPENING of the');
  say('                 warm mask at 2.0 bead radii, so anything thinner than one');
  say('                 pool core is NOT pool. band = 2 x median bandCoord half-width.');
  say('  The statistic is S1 = sqrt(area) / band, p50 over the set. Same stones, two');
  say('  denominators.');
  say('');
  const bnOff = bandNativeFn(OFF.M, w, h);
  const bnOn = bandNativeFn(ON.M, w, h);
  const bmOff = bandMatchedFn(OFF.M, R1.roi, w, h);
  const bmOn = bandMatchedFn(ON.M, R1.roi, w, h);
  const bnRef = bandNativeFn(refM, RW, RH);
  const bmRef = bandMatchedFn(refM, refRoi, RW, RH);

  const A = {
    refNative: s1Of(refBand, bnRef), refMatched: s1Of(refBand, bmRef.fn),
    offNativeAll: s1Of(OFF.band, bnOff), offMatchedAll: s1Of(OFF.band, bmOff.fn),
    onNativeAll: s1Of(ON.band, bnOn), onMatchedAll: s1Of(ON.band, bmOn.fn),
    offNativeFix: s1Of(allMatchOff, bnOff), offMatchedFix: s1Of(allMatchOff, bmOff.fn),
    onNativeFix: s1Of(allMatchOn, bnOn), onMatchedFix: s1Of(allMatchOn, bmOn.fn),
  };
  say('  V2 THE VALIDITY GATE FOR THIS SECTION — the four numbers the parked finding');
  say('  is made of, re-measured here. They are reproduction targets, not inputs.');
  say('     REF  stones pool  measured ' + F(A.refNative.p50) + '   target 0.2574');
  say('     REF  cracks pool  measured ' + F(A.refMatched.p50) + '   target 0.1653');
  say('     OURS stones pool  measured ' + F(A.onNativeAll.p50) + '   target 0.3068  (crack ON = the board as it ships)');
  say('     OURS cracks pool  measured ' + F(A.onMatchedAll.p50) + '   target 0.1437  (crack ON)');
  say('');
  say('  V2b AND THE TWO OURS ROWS MISS BY ~0.0008 FOR A NAMED REASON, NOT AN');
  say('  UNKNOWN ONE: the parked numbers were taken on the grabOurs FRAME through');
  say('  recon.mjs\'s ROI (board centre from the colsDev ladder), and everything in');
  say('  this file is measured on basegrad.mjs\'s re-shot frame through ITS ROI');
  say('  (board centre from povX in the page). Same build, same instrument, a');
  say('  different frame — so the parked numbers are reproduced on THEIR subject:');
  {
    const OPr = g1.P;
    const cxDev = (OPr.colsDev[0] + OPr.colsDev[OPr.COLS]) / 2;
    const rowOf = new Int32Array(g1.h).fill(-1);
    for (let r = 0; r < OPr.ROWS; r++) {
      const y0 = Math.max(0, Math.ceil(OPr.rowsDev[r])), y1 = Math.min(g1.h - 1, Math.floor(OPr.rowsDev[r + 1]));
      for (let y = y0; y <= y1; y++) rowOf[y] = r;
    }
    const rroi = new Uint8Array(g1.w * g1.h);
    for (let y = 0; y < g1.h; y++) {
      const r = rowOf[y]; if (r < 0) continue;
      const half = (OPr.COLS / 2) * OPr.cellWDev[r] - INSET;
      const x0 = Math.max(0, Math.ceil(cxDev - half)), x1 = Math.min(g1.w - 1, Math.floor(cxDev + half));
      for (let x = x0; x <= x1; x++) rroi[y * g1.w + x] = 1;
    }
    const pxD = cxDev + (OPr.midCol + 0.5 - OPr.COLS / 2) * OPr.cellWDev[OPr.midRow];
    const pyD = OPr.centresDev[OPr.midRow], pc = OPr.cellWDev[OPr.midRow];
    for (let y = Math.max(0, Math.floor(pyD - 3.4 * pc)); y <= Math.min(g1.h - 1, Math.ceil(pyD + 1.6 * pc)); y++)
      for (let x = Math.max(0, Math.floor(pxD - 2.2 * pc)); x <= Math.min(g1.w - 1, Math.ceil(pxD + 2.2 * pc)); x++)
        rroi[y * g1.w + x] = 0;
    let rlo = -1, rhi = -1;
    for (let r = 0; r < OPr.ROWS; r++)
      if (OPr.cellWDev[r] >= PXT * BAND[0] && OPr.cellWDev[r] <= PXT * BAND[1]) { if (rlo < 0) rlo = r; rhi = r; }
    const rby = [OPr.rowsDev[rlo], OPr.rowsDev[rhi + 1]];
    const gM = masks(g1);
    const gC = cobbles(g1, gM, rroi);
    const gA = regionsOf(gC.lab, gC.keep, rroi, gM, g1.w, g1.h, MIN_RAW, MAX_RAW);
    const gB = gA.regs.filter((r) => r.cy >= rby[0] && r.cy <= rby[1]);
    const gn = bandNativeFn(gM, g1.w, g1.h);
    const gm = bandMatchedFn(gM, rroi, g1.w, g1.h);
    const s1n = s1Of(gB, gn), s1m = s1Of(gB, gm.fn);
    say(`     grabOurs frame ${fp256(g1).slice(0, 16)}...  through recon's ROI, ${gB.length} band stones:`);
    say(`       OURS stones pool ${F(s1n.p50)}   target 0.3068`);
    say(`       OURS cracks pool ${F(s1m.p50)}   target 0.1437`);
    J.addendumV2b = { native: s1n, matched: s1m, nBand: gB.length, sha: fp256(g1) };
  }
  say('');
  say('  THE FOUR ASKED FOR — S1 = diameter / band, p50');
  say('');
  say('    population        pool      crack OFF      crack ON      OURS/REF OFF   OURS/REF ON');
  const rw2 = (nm, pool, o, on, refv) =>
    say(`    ${nm.padEnd(17)} ${pool.padEnd(9)} ${f(o.p50).padStart(9)}     ${f(on.p50).padStart(9)}     ${f(o.p50 / refv).padStart(9)}x    ${f(on.p50 / refv).padStart(9)}x`);
  rw2('ALL band stones', 'STONES', A.offNativeAll, A.onNativeAll, A.refNative.p50);
  rw2('ALL band stones', 'CRACKS', A.offMatchedAll, A.onMatchedAll, A.refMatched.p50);
  rw2('FIXED (matched)', 'STONES', A.offNativeFix, A.onNativeFix, A.refNative.p50);
  rw2('FIXED (matched)', 'CRACKS', A.offMatchedFix, A.onMatchedFix, A.refMatched.p50);
  say('');
  say(`    reference   STONES pool ${f(A.refNative.p50)} (n ${A.refNative.n})    CRACKS pool ${f(A.refMatched.p50)} (n ${A.refMatched.n})`);
  say(`    band widths, px, p50 over the band stones:`);
  say(`      OURS OFF  stones ${f(bandPxOf(OFF.band, bnOff), 1)}  cracks ${f(bandPxOf(OFF.band, bmOff.fn), 1)}`);
  say(`      OURS ON   stones ${f(bandPxOf(ON.band, bnOn), 1)}  cracks ${f(bandPxOf(ON.band, bmOn.fn), 1)}`);
  say(`      REF       stones ${f(bandPxOf(refBand, bnRef), 1)}  cracks ${f(bandPxOf(refBand, bmRef.fn), 1)}`);
  say(`    pool pixels in the ROI:  OURS OFF cracks-pool ${bmOff.poolPx}   ON ${bmOn.poolPx}   bead r ${f(bmOff.beadR, 2)} / ${f(bmOn.beadR, 2)}`);
  let poolOff = 0, poolOn = 0, poolRef = 0;
  for (let i = 0; i < n; i++) { if (R1.roi[i] && OFF.M.pool[i]) poolOff++; if (R1.roi[i] && ON.M.pool[i]) poolOn++; }
  for (let i = 0; i < RW * RH; i++) if (refRoi[i] && refM.pool[i]) poolRef++;
  say(`    pool pixels in the ROI:  OURS OFF stones-pool ${poolOff}   ON ${poolOn}   REF ${poolRef} / ${bmRef.poolPx}`);
  say(`    stone diameter p50, px:  OFF ${f(median(OFF.band.map((r) => Math.sqrt(r.area))), 2)}   ON ${f(median(ON.band.map((r) => Math.sqrt(r.area))), 2)}   REF ${f(median(refBand.map((r) => Math.sqrt(r.area))), 2)}`);
  say('');
  J.addendum = { ...A, bandPx: {
    offNative: bandPxOf(OFF.band, bnOff), offMatched: bandPxOf(OFF.band, bmOff.fn),
    onNative: bandPxOf(ON.band, bnOn), onMatched: bandPxOf(ON.band, bmOn.fn),
    refNative: bandPxOf(refBand, bnRef), refMatched: bandPxOf(refBand, bmRef.fn) },
    poolPx: { offStones: poolOff, onStones: poolOn, refStones: poolRef,
              offCracks: bmOff.poolPx, onCracks: bmOn.poolPx, refCracks: bmRef.poolPx },
    d50: { off: median(OFF.band.map((r) => Math.sqrt(r.area))), on: median(ON.band.map((r) => Math.sqrt(r.area))),
           ref: median(refBand.map((r) => Math.sqrt(r.area))) } };

  /* ── PICTURES. Judge these before the table. ──────────────────────────── */
  {
    const COL = { WENT_WARM: [255, 140, 0], SPLIT: [0, 235, 255], MERGED: [255, 255, 0],
                  BELOW_FLOOR: [235, 60, 235], LAVA: [255, 40, 40], STRIP: [160, 0, 255],
                  CLIPPED: [120, 120, 120], ABOVE_CEILING: [255, 255, 255],
                  LEFT_BAND: [90, 90, 255], SHRANK: [255, 255, 255], NO_HEIR: [0, 0, 0] };
    const ov = { w, h, d: new Uint8ClampedArray(sOff.d) };
    const paint = (px, col, fill) => {
      const set = new Set(px);
      if (fill) for (const p of px) {
        const k = p * 4;
        ov.d[k] = ov.d[k] * 0.55 + col[0] * 0.45;
        ov.d[k + 1] = ov.d[k + 1] * 0.55 + col[1] * 0.45;
        ov.d[k + 2] = ov.d[k + 2] * 0.55 + col[2] * 0.45;
      }
      for (const p of px) {
        const x = p % w, y = (p / w) | 0;
        if (x > 0 && x < w - 1 && y > 0 && y < h - 1 &&
            set.has(p - 1) && set.has(p + 1) && set.has(p - w) && set.has(p + w)) continue;
        const k = p * 4;
        ov.d[k] = col[0]; ov.d[k + 1] = col[1]; ov.d[k + 2] = col[2];
      }
    };
    for (const [i] of M12.pairs) paint(OFF.band[i].px, [60, 255, 90], false);   // survived
    for (const fa of fates) paint(OFF.band[fa.idx].px, COL[fa.cls] || [255, 255, 255], true);
    const y0 = Math.max(0, Math.round(R1.bandY[0]));
    const cw = Math.min(340, w - 60), chh = Math.min(230, h - y0 - 10);
    await savePng(p1, join(HERE, 'FIXPOP-FATE-3x.png'), nnUp(crop(ov, 30, y0 + 40, cw, chh), 3));
    await savePng(p1, join(HERE, 'FIXPOP-OFF-3x.png'), nnUp(crop(sOff, 30, y0 + 40, cw, chh), 3));
    await savePng(p1, join(HERE, 'FIXPOP-ON-3x.png'), nnUp(crop(sOn, 30, y0 + 40, cw, chh), 3));
    say(`  PICTURES  FIXPOP-OFF-3x.png / FIXPOP-ON-3x.png — the same band crop, crack term`);
    say(`  off and on, cut from the frames whose SHA-256 are recorded above.`);
    say(`  FIXPOP-FATE-3x.png — the OFF band stones, survivors outlined green, losses`);
    say(`  filled by class: WENT_WARM orange · SPLIT cyan · MERGED yellow · BELOW_FLOOR`);
    say(`  magenta · LAVA red · STRIP violet · SHRANK white · LEFT_BAND blue.`);
    say('');
  }

  await p1.close();

  /* ── THE SPREAD ROWS: fresh pages, both states, both orders ───────────── */
  say('THE ENDPOINT SPREAD — fresh pages, and the order of the two shots reversed');
  say('-'.repeat(80));
  const rows = [{ page: 1, order: 'OFF,ON', off: sOFFall, on: sONall, offSha: sOff.sha, onSha: sOn.sha,
                  fixOff: sOFFfix, fixOn: sONfix, nFix: fixPairs.length, nMatch: M12.pairs.length }];
  for (const spec of [{ order: 'OFF,ON' }, { order: 'ON,OFF' }, { order: 'OFF,ON' }, { order: 'ON,OFF' }]) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    const g = await grabOurs(p, PORT);
    let a, b;
    if (spec.order === 'OFF,ON') { a = await shoot(p, g, 0); b = await shoot(p, g, 'RESTORE'); }
    else { b = await shoot(p, g, 'RESTORE'); a = await shoot(p, g, 0); }
    const Rr = roiOf(a, g);
    const Rb = roiOf(b, g);
    const camSame = a.cam === b.cam && Rr.bandY[0] === Rb.bandY[0];
    const O = segOf(a, Rr), N = segOf(b, Rr);
    const so = statsOver(O.band, O.M, w, L, Rr.cellPxRow, h);
    const sn = statsOver(N.band, N.M, w, L, Rr.cellPxRow, h);
    const mm = matchSets(O.band, N.band, n);
    const fp2 = mm.pairs.filter(([i, j]) => contributes(O.band[i], O.M.Y, w, L) && contributes(N.band[j], N.M.Y, w, L));
    const fo = statsOver(fp2.map(([i]) => O.band[i]), O.M, w, L, Rr.cellPxRow, h);
    const fn = statsOver(fp2.map(([, j]) => N.band[j]), N.M, w, L, Rr.cellPxRow, h);
    rows.push({ page: rows.length + 1, order: spec.order, off: so, on: sn,
                offSha: a.sha, onSha: b.sha, fixOff: fo, fixOn: fn, nFix: fp2.length,
                nMatch: mm.pairs.length, camSame });
    await p.close();
  }
  say('  page order    OFF SHELL              ON SHELL               nBand      matched  FIXPOP OFF SHELL(fix)        ON SHELL(fix)          nFix');
  for (const r of rows)
    say(`   ${pad(r.page, 3)}  ${r.order.padEnd(7)} ${F(r.off.shell)}  ${F(r.on.shell)}  ${pad(r.off.n, 5)}/${pad(r.on.n, 4)}   ${pad(r.nMatch, 5)}    ${F(r.fixOff.shell)}  ${F(r.fixOn.shell)}  ${pad(r.nFix, 5)}`);
  const uniq = (a) => [...new Set(a)];
  const spOff = uniq(rows.map((r) => r.off.shell)), spOn = uniq(rows.map((r) => r.on.shell));
  const spFO = uniq(rows.map((r) => r.fixOff.shell)), spFN = uniq(rows.map((r) => r.fixOn.shell));
  say('');
  say(`  distinct OFF SHELL values over ${rows.length} pages: ${spOff.length}   spread ${(Math.max(...spOff) - Math.min(...spOff)).toExponential(4)}`);
  say(`  distinct ON  SHELL values over ${rows.length} pages: ${spOn.length}   spread ${(Math.max(...spOn) - Math.min(...spOn)).toExponential(4)}`);
  say(`  distinct FIXPOP OFF values: ${spFO.length}   spread ${(Math.max(...spFO) - Math.min(...spFO)).toExponential(4)}`);
  say(`  distinct FIXPOP ON  values: ${spFN.length}   spread ${(Math.max(...spFN) - Math.min(...spFN)).toExponential(4)}`);
  say(`  distinct OFF frame SHA-256: ${uniq(rows.map((r) => r.offSha)).length}   distinct ON frame SHA-256: ${uniq(rows.map((r) => r.onSha)).length}`);
  for (const r of rows) say(`    page ${r.page} ${r.order}  OFF sha ${r.offSha.slice(0, 16)}...  ON sha ${r.onSha.slice(0, 16)}...`);
  say('');
  J.rows = rows.map((r) => ({ page: r.page, order: r.order, offSha: r.offSha, onSha: r.onSha,
                              nFix: r.nFix, nMatch: r.nMatch, off: r.off, on: r.on,
                              fixOff: r.fixOff, fixOn: r.fixOn }));

  /* ── C3: THE OFF-FRAME CENSUS — NAMED, COUNTED, NOT EXPLAINED ─────────── */
  say('C3  THE RESIDUAL OFF-FRAME — every crack-OFF fingerprint this run drew');
  say('-'.repeat(80));
  const census = new Map();
  const bump = (s, where) => { const a = census.get(s) || []; a.push(where); census.set(s, a); };
  probes.forEach((s, k) => bump(s, `probe${k + 1}`));
  rejectedPages.forEach((r) => bump(r.off, `analysis-attempt${r.attempt} (REJECTED)`));
  bump(sOff.sha, 'analysis page (ACCEPTED)');
  rows.slice(1).forEach((r) => bump(r.offSha, `spread page ${r.page}`));
  let nPages = 0;
  for (const a of census.values()) nPages += a.length;
  for (const [s, a] of [...census.entries()].sort((x, y) => y[1].length - x[1].length))
    say(`  ${s.slice(0, 16)}...  ${pad(a.length, 3)} of ${nPages} pages   ${a.join(' · ')}`);
  say('');
  say('  WHAT THIS IS AND IS NOT. Within a page the crack hook is byte-reproducible');
  say('  (C0: crackA(0) twice gives one hash, crackA(null) reproduces the untouched');
  say('  frame exactly), so the residual is a PAGE-LOAD term and not the treatment.');
  say('  It is the same class of scatter output/pitch/grab.mjs already documents at');
  say('  3 pages in 120 with its ready-condition fix in place.');
  say('  I INITIALLY BLAMED grabRef() FOR IT — the first execution of this file');
  say('  decoded the reference JPEG inside the measured page — AND THAT ATTRIBUTION');
  say('  IS NOT SUPPORTED: a later execution drew an off-frame on a page grabRef');
  say('  never touched. The reference is on its own page here anyway, but the cause');
  say('  is UNKNOWN and is recorded as unknown.');
  J.controls.C3 = Object.fromEntries([...census.entries()].map(([s, a]) => [s, a]));
  say('');

  writeFileSync(join(HERE, 'FIXPOP.json'), JSON.stringify(J, null, 1));
  writeFileSync(join(HERE, 'FIXPOP-RUN.txt'), out.join('\n') + '\n');
  say('wrote FIXPOP-RUN.txt and FIXPOP.json');
} catch (e) {
  console.error('FAILED', e && e.stack ? e.stack : e);
  writeFileSync(join(HERE, 'FIXPOP-RUN.txt'), out.join('\n') + '\n\nFAILED: ' + (e && e.message) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
