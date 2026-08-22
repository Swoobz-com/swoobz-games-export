/* recon.mjs — E-S1. THE RECONCILIATION, AND NOTHING IS SOLVED BEFORE IT.
 *
 * PREREG-COBS.txt §0 states two numbers that must satisfy an identity and do
 * not:
 *      diameter / local band width        REF 0.257   OURS 0.218   (STONES.txt)
 *      band half-widths between seams     REF 0.538   OURS 0.200   (CRACKS.txt)
 *      claimed identity: the second = 2 x the first
 *      REF   2 x 0.257 = 0.514 vs 0.538   4.7% apart   CONSISTENT
 *      OURS  2 x 0.218 = 0.436 vs 0.200   2.18x apart  NOT
 *
 * The two numbers come from two SCRIPTS that cannot import each other. This
 * file measures BOTH on BOTH subjects in ONE process, off ONE frame per
 * subject, and — the part that actually settles it — a THIRD time with the two
 * statistics forced onto ONE POOL MASK and ONE BAND FIELD, so the band
 * definition cancels and the residual is nothing but the seam-length term.
 *
 * WHY IT IS BUILT HERE RATHER THAN BY EDITING EITHER INSTRUMENT. stones.mjs and
 * cracks.mjs are SCRIPTS: each serves the repo and runs its whole measurement at
 * import time, and cracks.mjs overwrites CRACKS.txt — the file the crack bars
 * are quoted from. crackbar.mjs already faced this and answered it by
 * transcribing `measure` verbatim and PROVING the transcription reproduces the
 * published statistics and the published raw-RGBA SHA-256. This file does the
 * same thing on both sides and proves it the same way:
 *
 *    VALIDITY GATE — the run is void unless it reproduces, on the pinned
 *    instrument, all four of the published numbers above from their own two
 *    code paths. A transcription that reproduces four statistics on two
 *    subjects is the same code path; one that does not is caught in its first
 *    block, before any conclusion is drawn from it.
 *
 * THE ALGEBRA THIS FILE TESTS, WRITTEN OUT BEFORE IT IS MEASURED. With
 *      A  = stone area in the ROI (px)          L  = DETECTED seam length (px)
 *      W  = local band width (px)               D  = stone equivalent diameter
 *      S1 = D / W                    (the stones statistic)
 *      S2 = (A / L) / (W / 2)        (the cracks statistic: mean stone px per px
 *                                     of seam, over the band HALF-width)
 * then identically, with no assumption whatever,
 *      S2 / S1  =  2A / (L D)  =  2 / (rho D),      rho = L / A.
 * So the factor between the two statistics is NOT 2 and NOT a constant: it is
 * 2/(rho*D), and rho*D — the detected seam length per stone diameter — is a
 * property of how much of the stone network the DETECTOR finds. The prereg's
 * "= 2x" is the special case rho*D = 1. This file measures rho*D on both
 * subjects and asks whether it is a property of the FIELD or of the DETECTOR,
 * which is the whole question.
 *
 * IT ANSWERS THAT WITH A GROUND TRUTH, NOT AN ARGUMENT. C-E1 builds Voronoi
 * cobble fields of KNOWN diameter inside lava-bounded bands of KNOWN width — the
 * same construction output/stones/STONES.txt C1 validated the segmenter on — at
 * two diameters a factor 2.14 apart, and runs the identical code path over
 * them. On a field whose every seam is a real seam, rho*D is the tessellation's
 * own constant. Whatever a real subject reads BELOW that constant is seam the
 * detector did not find.
 *
 * AND IT TESTS THE NAMED SUSPECT DIRECTLY. C-E2 re-renders our board with
 * COB_BEV = 0 through the new `VIEW.RECESS.bev` hook — ONE variable, in
 * process, off the same field — because C-FLAT measured that two thirds of our
 * bright ridges are that colourless crown highlight and not seams at all.
 * `flat(true)` cannot answer this: it zeroes seven terms at once.
 *
 * Serves the repo READ-ONLY. Modifies no source file.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef, savePng, fp256 }
  from '../pitch/grab.mjs';
import { masks, edt, cobbles, SEG } from '../tilemock2/metric.mjs';
import { median, quant, l2s } from '../tilemock2/lib2.mjs';
import { regionsOf } from './seg.mjs';
import { K, chroma, ridges, profile, sampleWindow, bandCoord, beadRadius,
         segments, warmClasses, dilate } from '../cracks/crackdet.mjs';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5903;
const POOL_R_BEADS = 2.0;
const NBIN = 8;

/* stones.mjs's own constants, so its regions are its regions */
import { renderTilePx, refCellPx } from '../ruler/ruler.mjs';
/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      const PXT = 50;
 * PXT here is a RENDER TARGET, not a ruler: "render our board so a MID-BOARD
 * cell comes out 50 device px", devW = round(PXT / per * V.W), where `per` is
 * read out of the LIVE camera solve. That is a free choice of output resolution
 * and this round's published numbers are only reproducible at it, SO THE VALUE
 * DOES NOT MOVE — only its provenance does. It now comes from output/ruler/
 * ruler.mjs's board-keyed registry, so the compact ~28x31 map candidate THROWS
 * here instead of silently inheriting the 25x50 board's number.
 * RULER SWEEP, 2026-08-22 — output/ruler/SWEEP.txt. */
const PXT = renderTilePx('25x50', 'stones/recon.mjs');   // = 50, DERIVED from the registry
const BAND = [0.95, 1.05];
const REF_CELL = refCellPx();                  // the MEASURED reference ruler, per depth
const MIN_RAW = 40, MAX_RAW = 12000;
const RIDGE_W = [16, 260];

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : '  -  ');
const pad = (s, n) => String(s).padStart(n);

/* ══════════════════════════════════════════════════════════════════════════
 * VERBATIM FROM cracks.mjs LINES 133-253 (via crackbar.mjs, which already
 * carries this copy and proved it). Do not improve it; a divergence here is a
 * divergence from the published number this file has to reproduce.
 * ═════════════════════════════════════════════════════════════════════════ */
function measure(tag, img, roi, opt = {}) {
  const w = img.w, h = img.h, n = w * h;
  const M = masks(img);
  const CH = chroma(img);

  const bd0 = beadRadius(M.dot, w, h);
  const poolR = opt.poolR != null ? opt.poolR : POOL_R_BEADS * bd0.r;
  const WC = warmClasses(M, w, h, poolR, bd0.r);
  const POOL = opt.poolOverride || WC.pool;
  const beadZone = dilate(WC.bead, w, h, K.DOT_R * bd0.r);

  const stone = new Uint8Array(n), valid = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    stone[i] = roi[i] && !POOL[i] ? 1 : 0;
    valid[i] = stone[i] && !beadZone[i] ? 1 : 0;
  }

  const RB = ridges(M.Y, w, h, +1, valid);
  const RD = ridges(M.Y, w, h, -1, valid);

  const seamZone = dilate(
    (() => { const s = new Uint8Array(n); for (let i = 0; i < n; i++) s[i] = RB.on[i] || RD.on[i] ? 1 : 0; return s; })(),
    w, h, 1.0);
  const bgMask = new Uint8Array(n);
  for (let i = 0; i < n; i++) bgMask[i] = POOL[i] || beadZone[i] || seamZone[i] ? 1 : 0;

  const BC = bandCoord(POOL, stone, w, h);

  const cRidge = new Uint8Array(n), wRidge = new Uint8Array(n);
  const dBead = edt(WC.bead, w, h);
  for (let i = 0; i < n; i++) {
    if (!BC.ridge[i]) continue;
    if (dBead[i] <= 1.2 * Math.max(1, BC.hb[i])) cRidge[i] = 1; else wRidge[i] = 1;
  }
  const dRC = edt(cRidge, w, h), dRW = edt(wRidge, w, h);
  const causeway = new Uint8Array(n);
  for (let i = 0; i < n; i++) causeway[i] = stone[i] && dRC[i] <= dRW[i] ? 1 : 0;

  let sumStone = [];
  const rwS = [], bwS = [];
  for (let i = 0; i < n; i++) {
    if (!stone[i] || beadZone[i]) continue;
    if (((i * 2654435761) >>> 0) % 8) continue;
    sumStone.push(M.Y[i]); rwS.push(CH.rw[i]); bwS.push(CH.bw[i]);
  }
  const stoneMedY = median(sumStone);
  const stoneWarm = median(rwS) / Math.max(1e-9, median(bwS));

  const gradAway = (i) => {
    const x = i % w, y = (i / w) | 0;
    const gx = BC.dLava[y * w + Math.min(w - 1, x + 1)] - BC.dLava[y * w + Math.max(0, x - 1)];
    const gy = BC.dLava[Math.min(h - 1, y + 1) * w + x] - BC.dLava[Math.max(0, y - 1) * w + x];
    const m2 = Math.hypot(gx, gy);
    return m2 > 1e-9 ? [gx / m2, gy / m2] : [0, 0];
  };

  const collect = (R, sign) => {
    const rows = [];
    for (let i = 0; i < n; i++) {
      if (!R.on[i]) continue;
      const sig = R.sig[i];
      const P = profile(M.Y, bgMask, POOL, w, h, i, R.nx[i], R.ny[i], sig, sign);
      if (!Number.isFinite(P.Ybg) || P.nbg < 4 || P.Ybg <= 0) continue;
      const ratio = P.Ypk / P.Ybg;
      const rwBg = sampleWindow(CH.rw, bgMask, w, h, i, R.nx[i], R.ny[i], sig, P.wid);
      const bwBg = sampleWindow(CH.bw, bgMask, w, h, i, R.nx[i], R.ny[i], sig, P.wid);
      const g = gradAway(i);
      rows.push({ i, x: i % w, y: (i / w) | 0, sig, wid: P.wid, sat: P.sat,
                  Ypk: P.Ypk, Ybg: P.Ybg, ratio, ratioG: P.Ypk / stoneMedY,
                  rwPk: CH.rw[i], bwPk: CH.bw[i],
                  rwBg: rwBg.length ? median(rwBg) : NaN, bwBg: bwBg.length ? median(bwBg) : NaN,
                  crack: P.crack, u: BC.u[i], hb: BC.hb[i], dLava: BC.dLava[i],
                  align: Math.abs(R.nx[i] * g[0] + R.ny[i] * g[1]),
                  dRw: CH.rw[i] - (rwBg.length ? median(rwBg) : NaN),
                  causeway: !!causeway[i] });
    }
    return rows;
  };
  const bright = collect(RB, +1);
  const dark = collect(RD, -1);

  const keptB = bright.filter((r) => r.ratio >= K.RATIO_MIN);
  const keptD = dark.filter((r) => r.ratio <= 1 / K.RATIO_MIN);

  const onKept = new Uint8Array(n);
  for (const r of keptB) onKept[r.i] = 1;
  const SEGS = segments(onKept, w, h);

  let stoneN = 0; for (let i = 0; i < n; i++) if (stone[i]) stoneN++;

  return { tag, img, w, h, n, M, CH, WC, POOL, beadZone, stone, valid, roi,
           RB, RD, BC, bgMask, causeway, bright, dark, keptB, keptD, SEG: SEGS,
           bead: bd0, poolR, stoneN, dBead, stoneMedY, stoneWarm };
}

/* VERBATIM FROM cracks.mjs LINES 256-281 — only the two bins the warmth bars
 * are read off are used here, but the function is not edited. */
function curve(rows, nbin = NBIN, filt = null) {
  const bins = [];
  for (let b = 0; b < nbin; b++) bins.push([]);
  for (const r of rows) {
    if (filt && !filt(r)) continue;
    if (!Number.isFinite(r.u)) continue;
    const b = Math.min(nbin - 1, Math.floor(r.u * nbin));
    bins[b].push(r);
  }
  return bins.map((rs, b) => {
    const rwP = rs.map((r) => r.rwPk).filter(Number.isFinite);
    const bwP = rs.map((r) => r.bwPk).filter(Number.isFinite);
    const rwB = rs.map((r) => r.rwBg).filter(Number.isFinite);
    const bwB = rs.map((r) => r.bwBg).filter(Number.isFinite);
    const wPk = median(rwP) / Math.max(1e-9, median(bwP));
    const wBg = median(rwB) / Math.max(1e-9, median(bwB));
    return { b, lo: b / nbin, n: rs.length, lum: median(rs.map((r) => r.ratio)),
             warmR: wPk / wBg };
  });
}

/* ══════════════════════════════════════════════════════════════════════════
 * VERBATIM FROM stones.mjs — the band ruler, lines 174-189.
 * ═════════════════════════════════════════════════════════════════════════ */
function bandWidths(poolMask, roi, w, h) {
  const d = edt(poolMask, w, h);
  const pts = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!roi[i] || poolMask[i]) continue;
    const v = 2 * d[i];
    if (v < RIDGE_W[0] || v > RIDGE_W[1]) continue;
    let mx = true;
    for (let dy = -1; dy <= 1 && mx; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (d[(y + dy) * w + x + dx] > d[i]) { mx = false; break; }
    }
    if (mx) pts.push({ x, y, v });
  }
  return { pts, d };
}

/* ── ROI, verbatim from cracks.mjs 596-662 / stones.mjs 536-560 (identical) ── */
function roiOf(G) {
  const OW = G.w, OH = G.h, OP = G.P;
  const cxDev = (OP.colsDev[0] + OP.colsDev[OP.COLS]) / 2;
  const rowOf = new Int32Array(OH).fill(-1);
  for (let r = 0; r < OP.ROWS; r++) {
    const y0 = Math.max(0, Math.ceil(OP.rowsDev[r])), y1 = Math.min(OH - 1, Math.floor(OP.rowsDev[r + 1]));
    for (let y = y0; y <= y1; y++) rowOf[y] = r;
  }
  const INSET = 10;
  const roi = new Uint8Array(OW * OH);
  for (let y = 0; y < OH; y++) {
    const r = rowOf[y]; if (r < 0) continue;
    const half = (OP.COLS / 2) * OP.cellWDev[r] - INSET;
    const x0 = Math.max(0, Math.ceil(cxDev - half)), x1 = Math.min(OW - 1, Math.floor(cxDev + half));
    for (let x = x0; x <= x1; x++) roi[y * OW + x] = 1;
  }
  const pxDev = cxDev + (OP.midCol + 0.5 - OP.COLS / 2) * OP.cellWDev[OP.midRow];
  const pyDev = OP.centresDev[OP.midRow], pc = OP.cellWDev[OP.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(OH - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(OW - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      roi[y * OW + x] = 0;
  const cellPxRow = new Float64Array(OH);
  for (let y = 0; y < OH; y++) if (rowOf[y] >= 0) cellPxRow[y] = OP.cellWDev[rowOf[y]];
  return { roi, rowOf, cxDev, cellPxRow };
}

/* the reference's board quad, verbatim and identical in stones.mjs 621 and
 * cracks.mjs 694 — the one place the two instruments already agree */
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
function refRoiOf(RW, RH) {
  const roi = new Uint8Array(RW * RH);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) roi[y * RW + x] = 1;
  }
  return roi;
}
const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
  ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
const yMidRef = (QUAD.yTop + QUAD.yBot) / 2;
/* stones.mjs S1's ADOPTED anchor: 50 px/tile at mid-board carried across depth
 * by the quad's own width. Asserted there, asserted here, and it enters NOTHING
 * this file concludes — only the choice of which ROWS are "the matched band". */
/* ── ✗ STRUCK 2026-08-22 ────────────────────────────────────────────────────
 *      const refTileAt = (y) => PXT * quadW(y) / quadW(yMidRef);
 * A FOURTH construction of the reference's ruler, this one anchored on OUR
 * board's RENDER TARGET. The reference measures 24.485 px/cell at mid-board,
 * not 50 (output/stonescale/RULER-FIT.json, N = 37.5327). Shape kept, anchor
 * measured. NUMBERS MOVE — output/ruler/SWEEP.txt. */
const refTileAt = (y) => REF_CELL.at(y);

/* ══════════════════════════════════════════════════════════════════════════
 * THE TWO STATISTICS, ON ONE SUBJECT, THROUGH ONE FUNCTION
 * ═════════════════════════════════════════════════════════════════════════ */
/** every quantity §0's identity is a function of, computed off ONE image.
 *  `bandY` restricts the STONES statistic to the matched-scale rows exactly as
 *  STONES.txt section A does; the whole-ROI value is returned beside it. */
function both(tag, img, roi, cellPxOf, bandY) {
  const w = img.w, h = img.h;
  const R = measure(tag, img, roi);            // the CRACKS instrument
  const M = masks(img);                        // the STONES instrument's masks

  /* --- the stones side, its own pool -------------------------------------- */
  const BWs = bandWidths(M.pool, roi, w, h);
  const C = cobbles(img, M, roi);
  const { regs, strips, rejected } = regionsOf(C.lab, C.keep, roi, M, w, h, MIN_RAW, MAX_RAW);
  const bandNative = (r) => { let m = 0; for (const p of r.px) if (BWs.d[p] > m) m = BWs.d[p]; return m > 0 ? 2 * m : NaN; };
  /* --- the SAME stones, measured against the CRACKS instrument's band ------ */
  const hb = R.BC.hb;
  const bandMatched = (r) => {
    const v = [];
    for (const p of r.px) if (hb[p] > 0) v.push(hb[p]);
    return v.length ? 2 * median(v) : NaN;
  };

  const inBand = bandY ? regs.filter((r) => r.cy >= bandY[0] && r.cy <= bandY[1]) : regs;
  const relOf = (set, bandOf) => {
    const v = set.map((r) => Math.sqrt(r.area) / bandOf(r)).filter(Number.isFinite);
    return { p50: v.length ? median(v) : NaN, p90: v.length ? quant(v, 0.9) : NaN, n: v.length };
  };
  const S1nativeBand = relOf(inBand, bandNative);
  const S1nativeAll = relOf(regs, bandNative);
  const S1matchedBand = relOf(inBand, bandMatched);
  const S1matchedAll = relOf(regs, bandMatched);

  /* --- the cracks side ----------------------------------------------------- */
  const CRACK = (r) => r.crack;
  const cr = R.keptB.filter(CRACK), dk = R.keptD.filter(CRACK);
  const seamLen = cr.length + dk.length;
  const hbMed = median(cr.map((r) => r.hb));
  const spacingPx = R.stoneN / Math.max(1, seamLen);
  const S2 = spacingPx / Math.max(1e-9, hbMed);
  const rho = seamLen / R.stoneN;

  /* --- the LINK TERM: rho * D, and the same thing off the SEGMENTATION ------
   * ridge pixels are a 1-px NMS centreline; a label boundary is 2 px thick (one
   * pixel each side), so it is halved to the same convention. The convention is
   * identical on every subject, which is what makes the RATIO between subjects
   * mean something even if the absolute carries a staircase bias. */
  /* ── STEP 7's REPORTED QUANTITY — the slab mix. COB_BIG is 3.40 CELLS per
   * lobe of the slab-size field and does NOT scale with COB_S, so growing COB_S
   * by k drops cobbles per lobe by k^2 and the merge can modulate over fewer
   * stones. B3 is a RETIRED bar, so this is reported, never gated. */
  const areaSorted = inBand.map((r) => r.area).sort((a, b) => b - a);
  const totA = areaSorted.reduce((s, x) => s + x, 0);
  const nTop = Math.max(1, Math.round(areaSorted.length * 0.10));
  const topShare = totA > 0 ? areaSorted.slice(0, nTop).reduce((s, x) => s + x, 0) / totA : NaN;
  const botShare = totA > 0 ? areaSorted.slice(areaSorted.length - nTop).reduce((s, x) => s + x, 0) / totA : NaN;
  /* cellPxOf TAKES A ROW, NOT A REGION. The first run of this file passed the
   * region and every "in cells" number came back NaN — which the slab counts
   * then reported as a confident ZERO on both subjects. Caught by the numbers
   * being identically 0 where STONES.txt records 0 for the reference and 1 for
   * ours; a plausible zero is the most expensive kind. Both callers here are
   * y -> px ladders (refTileAt / cellPxRow), so it is r.cy. */
  /* cellPxOf TAKES A ROW INDEX, NOT A REGION, AND IT MUST BE AN INTEGER.
   * This line was wrong TWICE and both wrongs printed a confident ZERO rather
   * than a NaN, which is the expensive kind.
   *   1st: `cellPxOf(r)` — passed the region. undefined -> NaN -> 0 slabs.
   *   2nd: `cellPxOf(r.cy)` — passed a FLOAT centroid. `cellPxRow` is a
   *        Float64Array and a typed array indexed off-integer returns
   *        undefined, so it was still NaN and still 0 slabs.
   * stones.mjs's own `oursCellPx` rounds and falls back to PXT; this does the
   * same, which is why it now agrees with it. */
  const dCells = inBand.map((r) => {
    const c = cellPxOf(Math.round(r.cy));
    return Math.sqrt(r.area) / Math.max(1e-9, Number.isFinite(c) && c > 0 ? c : PXT);
  });
  const slab75 = dCells.filter((v) => v >= 0.75).length;
  const slab60 = dCells.filter((v) => v >= 0.60).length;

  const D50band = inBand.length ? median(inBand.map((r) => Math.sqrt(r.area))) : NaN;
  const D50all = regs.length ? median(regs.map((r) => Math.sqrt(r.area))) : NaN;
  let segBound = 0;
  {
    const lab = C.lab;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!roi[i] || lab[i] < 0 || R.POOL[i]) continue;
      const L = lab[i];
      if ((lab[i - 1] >= 0 && lab[i - 1] !== L) || (lab[i + 1] >= 0 && lab[i + 1] !== L) ||
          (lab[i - w] >= 0 && lab[i - w] !== L) || (lab[i + w] >= 0 && lab[i + w] !== L)) segBound++;
    }
  }
  const rhoSeg = (segBound / 2) / R.stoneN;

  /* --- the crack bars, so V-S3 and B-S3 come off THIS run too -------------- */
  const all = curve(R.keptB, NBIN, CRACK);
  const lenOf = new Map();
  for (let id = 0; id < R.SEG.segs.length; id++) lenOf.set(id, R.SEG.segs[id].length);
  const longSet = R.keptB.filter((r) => r.crack && (lenOf.get(R.SEG.lab[r.i]) || 0) >= 10);
  const lng = curve(longSet, NBIN);

  return {
    tag, n: regs.length, nStrip: strips.length, nRej: rejected.length,
    S1nativeBand, S1nativeAll, S1matchedBand, S1matchedAll,
    S2, spacingPx, hbMed, seamLen, brightN: cr.length, darkN: dk.length,
    stoneN: R.stoneN, rho, rhoSeg, segBound,
    topShare, botShare, slab75, slab60, dCellsP50: dCells.length ? median(dCells) : NaN,
    D50band, D50all, irrP50: regs.length ? median(regs.map((r) => r.irreg)) : NaN,
    rhoD: rho * D50band, rhoSegD: rhoSeg * D50band,
    rhoDall: rho * D50all, rhoSegDall: rhoSeg * D50all,
    warm: median(all.slice(1).map((b) => b.warmR)),
    warmLong: median(lng.slice(1).map((b) => b.warmR)),
    glow: cr.length / Math.max(1, cr.length + dk.length),
    lum: median(all.slice(1).map((b) => b.lum)),
    bandNativePx: inBand.length ? median(inBand.map(bandNative).filter(Number.isFinite)) : NaN,
    bandMatchedPx: inBand.length ? median(inBand.map(bandMatched).filter(Number.isFinite)) : NaN,
    poolPxStones: (() => { let s = 0; for (let i = 0; i < w * h; i++) if (roi[i] && M.pool[i]) s++; return s; })(),
    poolPxCracks: (() => { let s = 0; for (let i = 0; i < w * h; i++) if (roi[i] && R.POOL[i]) s++; return s; })(),
    R, M, regs, C,
  };
}

/** the identity, printed for one subject */
function identity(tag, B, which = 'Band') {
  const S1n = B[`S1native${which}`].p50, S1m = B[`S1matched${which}`].p50;
  const D = which === 'Band' ? B.D50band : B.D50all;
  say(`  ${tag}`);
  say(`    S1  diameter / local band width      NATIVE pool ${f(S1n, 4)}   MATCHED pool ${f(S1m, 4)}   (n ${B[`S1native${which}`].n})`);
  say(`    S2  band half-widths between seams   ${f(B.S2, 4)}   = (${f(B.spacingPx, 2)} px stone per px seam) / (${f(B.hbMed, 2)} px band half-width)`);
  say(`    claimed identity  S2 / (2 x S1)      ${f(B.S2 / (2 * S1n), 3)}   (1.000 = the prereg's premise holds)`);
  say(`    TRUE identity     S2 / S1            ${f(B.S2 / S1n, 4)} native · ${f(B.S2 / S1m, 4)} matched`);
  say(`                      2 / (rho x D)      ${f(2 / (B.rho * D), 4)}      rho ${f(B.rho, 5)} px seam per px stone · D ${f(D, 2)} px`);
  say(`    rho x D   DETECTED seam per diameter ${f(B.rho * D, 4)}`);
  say(`    rho x D   SEGMENTED (every boundary) ${f(B.rhoSeg * D, 4)}`);
  say(`    detection completeness  rho / rhoSeg ${f(B.rho / B.rhoSeg, 4)}`);
  say(`    STEP 7 slab mix  top-decile area share ${f(B.topShare, 4)}  bottom ${f(B.botShare, 4)}  slabs >=0.75 cells ${B.slab75}`);
}

/* ══════════════════════════════════════════════════════════════════════════
 * C-E1 — GROUND TRUTH: Voronoi cobbles of KNOWN diameter in bands of KNOWN
 * width. Built the way STONES.txt C1 built its fields (one seed per D x D
 * cell, so the equivalent diameter is D by construction), with lava stripes
 * added so a band exists at all. Every seam in it is a real seam.
 * ═════════════════════════════════════════════════════════════════════════ */
function synBanded(D, W, seed = 7) {
  let s = seed >>> 0;
  const rr = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const Wpx = 900, Hpx = 700;
  const per = W + 40;                               // band + a 40 px lava stripe
  const inLava = (x) => (x % per) >= W;
  const nx = Math.ceil(Wpx / D) + 2, ny = Math.ceil(Hpx / D) + 2;
  const sx = new Float64Array(nx * ny), sy = new Float64Array(nx * ny), sv = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    sx[k] = (i - 1 + 0.5 + (rr() - 0.5) * 0.7) * D;
    sy[k] = (j - 1 + 0.5 + (rr() - 0.5) * 0.7) * D;
    sv[k] = 1 + (rr() - 0.5) * 0.30;
  }
  const L = [0.3, -0.95];
  const img = { w: Wpx, h: Hpx, d: new Uint8ClampedArray(Wpx * Hpx * 4) };
  for (let y = 0; y < Hpx; y++) for (let x = 0; x < Wpx; x++) {
    const o = (y * Wpx + x) * 4;
    if (inLava(x)) {                                 // a pool the masks will call lava
      img.d[o] = 240; img.d[o + 1] = 110; img.d[o + 2] = 30; img.d[o + 3] = 255;
      continue;
    }
    const ci = Math.floor(x / D) + 1, cj = Math.floor(y / D) + 1;
    let b1 = 1e18, b2 = 1e18, k1 = 0, k1x = 0, k1y = 0;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if (i < 0 || i >= nx || j < 0 || j >= ny) continue;
      const k = j * nx + i;
      const dd = (x - sx[k]) * (x - sx[k]) + (y - sy[k]) * (y - sy[k]);
      if (dd < b1) { b2 = b1; b1 = dd; k1 = k; k1x = sx[k]; k1y = sy[k]; }
      else if (dd < b2) b2 = dd;
    }
    const sep = Math.sqrt(b2) - Math.sqrt(b1);
    let Y = 0.055 * sv[k1];
    Y *= 1 + 0.30 * ((x - k1x) * L[0] + (y - k1y) * L[1]) / (D * 0.5);
    const g = Math.min(1, sep / (D * 0.10));
    Y *= 1 - 0.62 * (1 - g * g * (3 - 2 * g));
    Y *= 1 + 0.10 * (rr() - 0.5) * 2;
    const v = l2s(Math.max(0, Y));
    img.d[o] = v; img.d[o + 1] = Math.round(v * 0.80); img.d[o + 2] = Math.round(v * 0.95); img.d[o + 3] = 255;
  }
  const roi = new Uint8Array(Wpx * Hpx);
  for (let y = 20; y < Hpx - 20; y++) for (let x = 20; x < Wpx - 20; x++) roi[y * Wpx + x] = 1;
  return { img, roi, D, W };
}

/* ══════════════════════════════════════════════════════════════════════════
 * MAIN
 * ═════════════════════════════════════════════════════════════════════════ */
const ARGV = process.argv.slice(2);
const MODE = ARGV[0] || 'e1';
const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const page = await browser.newPage();

  const ROOT = join(HERE, '..', '..', '..');
  const HEAD = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();
  const GBLOB = execSync('git hash-object swoobah-man/js/game.js', { cwd: ROOT }).toString().trim();

  /* ── ROWS MODE — one probe per fresh page, every statistic this round is a
   * function of, each row carrying its own raw-RGBA SHA-256. Same code path as
   * the reconciliation above it, by construction: it calls the same `both`. */
  if (MODE === 'rows') {
    say('RECON rows — one probe per fresh page, ALL statistics off ONE code path');
    say('='.repeat(84));
    say(`repo HEAD ${HEAD}`);
    say(`js/game.js blob ${GBLOB}`);
    say(`IO output/pitch/grab.mjs — PIN_ARGS + warmup() + S.frame = 0 + TEX.bakes() >= 1`);
    say('');
    const rows = [];
    let oursBandY = null, rowLo = -1, rowHi = -1;
    for (const spec of ARGV.slice(1)) {
      const k = spec.indexOf('=');
      const nm = k < 0 ? spec : spec.slice(0, k);
      const js = k < 0 ? null : (spec.slice(k + 1) || null);
      const p = await browser.newPage();
      const g = await grabOurs(p, PORT, js);
      const fp = fp256(g);
      const ro = roiOf(g);
      const OPr = g.P;
      if (!oursBandY) {
        for (let r = 0; r < OPr.ROWS; r++)
          if (OPr.cellWDev[r] >= PXT * BAND[0] && OPr.cellWDev[r] <= PXT * BAND[1]) { if (rowLo < 0) rowLo = r; rowHi = r; }
        oursBandY = [OPr.rowsDev[rowLo], OPr.rowsDev[rowHi + 1]];
        say(`matched-scale board rows ${rowLo}..${rowHi}  (canvas y ${Math.round(oursBandY[0])}..${Math.round(oursBandY[1])})`);
        say('');
      }
      const t = Date.now();
      const B = both(nm, g, ro.roi, (y) => ro.cellPxRow[y], oursBandY);
      const cobS = await p.evaluate(() => window.SwoobahGame.VIEW.RECESS.cobS());
      const bev = await p.evaluate(() => window.SwoobahGame.VIEW.RECESS.bev());
      say(`ROW ${nm}`);
      say(`  before                 ${js === null ? '(none — the file as it stands)' : js}`);
      say(`  raw-RGBA SHA-256       ${fp}`);
      say(`  page reports           COB_S ${f(cobS, 4)}   COB_BEV ${f(bev, 4)}`);
      say(`  B-S1  diam / band      ${f(B.S1nativeBand.p50, 4)}   p90 ${f(B.S1nativeBand.p90, 4)}   n ${B.S1nativeBand.n}`);
      say(`  B-S2  stones / band    ${f(1 / B.S1nativeBand.p50, 3)}   (reported, NOT a second bar)`);
      say(`        matched-pool S1  ${f(B.S1matchedBand.p50, 4)}      whole-ROI native ${f(B.S1nativeAll.p50, 4)}`);
      say(`        D50 ${f(B.D50band, 2)} px   band ${f(B.bandNativePx, 1)} px native · ${f(B.bandMatchedPx, 1)} px matched`);
      say(`        stones n ${pad(B.n, 5)}  strips ${pad(B.nStrip, 5)}  lava-rejected ${B.nRej}`);
      say(`  S2    half-widths/seam ${f(B.S2, 4)}   rho ${f(B.rho, 5)}  rhoD ${f(B.rhoD, 4)}  complete ${f(B.rho / B.rhoSeg, 4)}`);
      say(`  STEP 7 slab mix        top-decile area share ${f(B.topShare, 4)}   bottom ${f(B.botShare, 4)}`);
      say(`        d p50 in cells ${f(B.dCellsP50, 4)}   near-tile slabs >=0.60 ${B.slab60}  >=0.75 ${B.slab75}`);
      say(`  crack B-C1  warmth     ${f(B.warm, 4)}   band [1.7048, 2.0712]`);
      say(`        B-C1b long-seam  ${f(B.warmLong, 4)}   floor 2.895`);
      say(`        B-C2  glow share ${f(B.glow, 4)}   band [0.535, 0.75]`);
      say(`        bright ${pad(B.brightN, 7)}  dark ${pad(B.darkN, 7)}  stone ${pad(B.stoneN, 8)}   [${Date.now() - t} ms]`);
      say('');
      rows.push({ nm, js, fp, cobS, bev, ...strip(B) });
      await p.close();
    }
    writeFileSync(join(HERE, `RECON-ROWS-${(process.env.RECON_TAG || 'X')}.json`), JSON.stringify(rows, null, 1));
    writeFileSync(join(HERE, `RECON-ROWS-${(process.env.RECON_TAG || 'X')}.txt`), out.join('\n') + '\n');
    say(`wrote RECON-ROWS-${process.env.RECON_TAG || 'X'}.txt`);
    await page.close();
    throw { done: true };
  }

  say('E-S1 — THE RECONCILIATION. Both statistics, both subjects, ONE process.');
  say('='.repeat(84));
  say(`repo HEAD ${HEAD}`);
  say(`js/game.js blob ${GBLOB}`);
  say(`IO output/pitch/grab.mjs — PIN_ARGS + warmup() + S.frame = 0 + TEX.bakes() >= 1`);
  say(`segmentation SEG = ${JSON.stringify(SEG)}   crack detector RATIO_MIN ${K.RATIO_MIN}`);
  say('');

  /* ── the two real subjects, one frame each ─────────────────────────────── */
  const ref = await grabRef(page);
  const refRoi = refRoiOf(ref.w, ref.h);
  const yA = [];
  for (let y = QUAD.yTop; y <= QUAD.yBot; y++) {
    const t = refTileAt(y);
    if (t >= PXT * BAND[0] && t <= PXT * BAND[1]) yA.push(y);
  }
  const refBandY = yA.length ? [yA[0], yA[yA.length - 1]] : [QUAD.yTop, QUAD.yBot];

  const G = await grabOurs(page, PORT);
  const FP = fp256(G);
  const RO = roiOf(G);
  const OP = G.P;
  let rowLo = -1, rowHi = -1;
  for (let r = 0; r < OP.ROWS; r++)
    if (OP.cellWDev[r] >= PXT * BAND[0] && OP.cellWDev[r] <= PXT * BAND[1]) { if (rowLo < 0) rowLo = r; rowHi = r; }
  const oursBandY = [OP.rowsDev[rowLo], OP.rowsDev[rowHi + 1]];

  say(`SUBJECTS`);
  say(`  REFERENCE  ${ref.w}x${ref.h}  ROI = the board quad  ·  matched-scale rows ${refBandY[0]}..${refBandY[1]}`);
  say(`  OURS       ${G.w}x${G.h}  CAM_Z ${OP.camZ}  raw-RGBA SHA-256 ${FP}`);
  say(`             matched-scale board rows ${rowLo}..${rowHi}  (canvas y ${Math.round(oursBandY[0])}..${Math.round(oursBandY[1])})`);
  say('');

  const t0 = Date.now();
  const BR = both('REFERENCE', ref, refRoi, refTileAt, refBandY);
  say(`  [reference measured in ${Date.now() - t0} ms]`);
  const t1 = Date.now();
  const BO = both('OURS', G, RO.roi, (y) => RO.cellPxRow[y], oursBandY);
  say(`  [ours measured in ${Date.now() - t1} ms]`);
  say('');

  /* ── THE VALIDITY GATE ─────────────────────────────────────────────────── */
  say('VALIDITY GATE — does this file reproduce the four published numbers it is');
  say('reconciling? If it does not, nothing below it is evidence.');
  const gate = [
    ['STONES.txt:254  REF  diameter / band', BR.S1nativeBand.p50, 0.257, 0.010],
    ['STONES.txt:271  OURS diameter / band', BO.S1nativeBand.p50, 0.218, 0.010],
    ['CRACKS.txt:510  REF  half-widths/seam', BR.S2, 0.538, 0.030],
    ['CRACKS.txt:510  OURS half-widths/seam', BO.S2, 0.200, 0.030],
  ];
  let gateOK = true;
  for (const [nm, got, want, tol] of gate) {
    const ok = Math.abs(got - want) <= tol;
    if (!ok) gateOK = false;
    say(`  ${ok ? 'OK  ' : 'MISS'}  ${nm.padEnd(38)} measured ${f(got, 4)}   published ${f(want, 3)}   |d| ${f(Math.abs(got - want), 4)} (tol ${tol})`);
  }
  say(`  ==> ${gateOK ? 'THE TRANSCRIPTION IS THE PUBLISHED CODE PATH.' : 'THE TRANSCRIPTION IS NOT THE PUBLISHED CODE PATH — STOP.'}`);
  say('');

  /* ── THE IDENTITY, EACH SUBJECT ────────────────────────────────────────── */
  say('='.repeat(84));
  say('THE IDENTITY ON EACH SUBJECT — matched-scale band');
  say('='.repeat(84));
  identity('REFERENCE', BR, 'Band');
  say('');
  identity('OURS', BO, 'Band');
  say('');
  say('WHOLE ROI (the framing the cracks statistic is computed on):');
  identity('REFERENCE', BR, 'All');
  say('');
  identity('OURS', BO, 'All');
  say('');

  say('THE TWO POOL MASKS — the band definitions the two instruments do NOT share');
  say(`  REFERENCE   stones pool ${pad(BR.poolPxStones, 8)} px   cracks pool ${pad(BR.poolPxCracks, 8)} px   ratio ${f(BR.poolPxCracks / BR.poolPxStones, 3)}`);
  say(`  OURS        stones pool ${pad(BO.poolPxStones, 8)} px   cracks pool ${pad(BO.poolPxCracks, 8)} px   ratio ${f(BO.poolPxCracks / BO.poolPxStones, 3)}`);
  say(`  band width in the matched rows, px    REFERENCE native ${f(BR.bandNativePx, 1)} matched ${f(BR.bandMatchedPx, 1)}`);
  say(`                                        OURS      native ${f(BO.bandNativePx, 1)} matched ${f(BO.bandMatchedPx, 1)}`);
  say('');

  /* ── C-E1, the ground truth ────────────────────────────────────────────── */
  say('='.repeat(84));
  say('C-E1  GROUND TRUTH — Voronoi cobbles of KNOWN diameter in bands of KNOWN');
  say('      width, every seam a real seam. What does rho x D read on a field');
  say('      whose network is complete?');
  say('='.repeat(84));
  const syn = [];
  for (const [D, W] of [[14, 200], [30, 200]]) {
    const S = synBanded(D, W);
    const B = both(`SYN-D${D}`, S.img, S.roi, () => PXT, null);
    syn.push({ D, W, B });
    say(`  D_true ${pad(D, 2)} px   band ${W} px   n ${pad(B.n, 5)} stones   D_measured ${f(B.D50all, 1)} px`);
    say(`      S1 native ${f(B.S1nativeAll.p50, 4)}  matched ${f(B.S1matchedAll.p50, 4)}   (D/W truth ${f(D / W, 4)})`);
    say(`      S2        ${f(B.S2, 4)}      S2 / (2 x S1) ${f(B.S2 / (2 * B.S1nativeAll.p50), 3)}`);
    say(`      rho x D   DETECTED ${f(B.rhoDall, 4)}   SEGMENTED ${f(B.rhoSegDall, 4)}   completeness ${f(B.rho / B.rhoSeg, 3)}`);
    await savePng(page, join(HERE, `RECON-SYN-${D}.png`), S.img);
  }
  const sr = syn[1], s0 = syn[0];
  say(`  SCALE RECOVERY over a TRUE 2.14x change of stone size:`);
  say(`      S1  ${f(s0.B.S1nativeAll.p50, 4)} -> ${f(sr.B.S1nativeAll.p50, 4)}   = ${f(sr.B.S1nativeAll.p50 / s0.B.S1nativeAll.p50, 3)}x`);
  say(`      S2  ${f(s0.B.S2, 4)} -> ${f(sr.B.S2, 4)}   = ${f(sr.B.S2 / s0.B.S2, 3)}x`);
  say(`      rho x D  ${f(s0.B.rhoDall, 3)} -> ${f(sr.B.rhoDall, 3)}   = ${f(sr.B.rhoDall / s0.B.rhoDall, 3)}x  (a SIZE-FREE constant would read 1.00x)`);
  say('');

  /* ── C-E2, the named suspect ───────────────────────────────────────────── */
  say('='.repeat(84));
  say('C-E2  THE NAMED SUSPECT — COB_BEV = 0, ONE VARIABLE, same process, same');
  say('      field. C-FLAT: two thirds of our bright ridges are the colourless');
  say('      crown highlight. Does suppressing it move S2 toward 2 x S1 = ' + f(2 * BO.S1nativeBand.p50, 3) + '?');
  say('='.repeat(84));
  const bevRows = [];
  for (const [nm, js] of [['BEV 0.18 (shipped)', null], ['BEV 0', 'V.RECESS.bev(0);']]) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT, js);
    const fp = fp256(g);
    const ro = roiOf(g);
    const B = both(nm, g, ro.roi, (y) => ro.cellPxRow[y], oursBandY);
    bevRows.push({ nm, js, fp, B });
    say(`  ${nm.padEnd(20)} ${fp}`);
    say(`      S1 ${f(B.S1nativeBand.p50, 4)}   S2 ${f(B.S2, 4)}   2 x S1 ${f(2 * B.S1nativeBand.p50, 4)}`);
    say(`      bright ${pad(B.brightN, 7)} px   dark ${pad(B.darkN, 7)} px   stone ${pad(B.stoneN, 8)} px`);
    say(`      rho ${f(B.rho, 5)}   rho x D ${f(B.rhoD, 4)}   completeness ${f(B.rho / B.rhoSeg, 4)}`);
    await p.close();
  }
  const b0 = bevRows[0].B, b1 = bevRows[1].B;
  say(`  BRIGHT-RIDGE DENSITY  ${f(b0.brightN / b0.stoneN, 5)} -> ${f(b1.brightN / b1.stoneN, 5)}  = ${f(b1.brightN / b1.stoneN / (b0.brightN / b0.stoneN), 3)}x`);
  say(`  S2 MOVES              ${f(b0.S2, 4)} -> ${f(b1.S2, 4)}   target 2 x S1 = ${f(2 * b0.S1nativeBand.p50, 4)}`);
  say(`  fraction of the gap closed  ${f((b1.S2 - b0.S2) / (2 * b0.S1nativeBand.p50 - b0.S2), 3)}`);
  say('');

  const J = {
    head: HEAD, blob: GBLOB, fp: FP, gateOK,
    ref: strip(BR), ours: strip(BO),
    syn: syn.map((s) => ({ D: s.D, W: s.W, ...strip(s.B) })),
    bev: bevRows.map((r) => ({ nm: r.nm, js: r.js, fp: r.fp, ...strip(r.B) })),
  };
  writeFileSync(join(HERE, 'RECON.json'), JSON.stringify(J, null, 1));
  writeFileSync(join(HERE, `RECON${ARGV[0] ? '-' + ARGV[0] : ''}.txt`), out.join('\n') + '\n');
  say('wrote RECON.txt / RECON.json');
} catch (e) {
  if (!(e && e.done)) throw e;
} finally {
  if (browser) await browser.close();
  server.close();
}

function strip(B) {
  const { R, M, regs, C, ...rest } = B;
  void R; void M; void regs; void C;
  return rest;
}
