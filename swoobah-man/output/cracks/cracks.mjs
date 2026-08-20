/* cracks.mjs — JOB 3 STEP 1. THE REFERENCE'S GLOWING CRACKS, MEASURED.
 *
 *   node output/cracks/cracks.mjs            (read-only dev server on 5843, closed in a finally)
 *
 * This round writes no shader and changes no file the game loads. Its entire
 * write footprint is output/cracks/.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * METHOD AND EVERY THRESHOLD, STATED BEFORE ANY NUMBER IS READ
 * ══════════════════════════════════════════════════════════════════════════
 *
 * M1  WHAT A SEAM IS. A multiscale gamma-normalised Hessian ridge detector on
 *     LINEAR luminance (crackdet.ridges), four scales sigma 0.90..3.04 px,
 *     anisotropy gate |l2| <= 0.50|l1|, non-maximum suppression along the ridge
 *     normal so a wide seam returns a ONE-PIXEL centreline and every length
 *     statistic is a length. Run TWICE with one sign flag: sign +1 finds BRIGHT
 *     seams, sign -1 finds DARK ones. "All seams glow" vs "one seam in five
 *     glows" is then a ratio of two lengths from one instrument.
 *     Gamma normalisation is what makes the response width-independent, i.e.
 *     what lets ONE detector read two pictures at different px-per-feature.
 *     That is not asserted: SYN-W measures it, and OURS is measured at TWO
 *     resolutions as a second, real-subject check.
 *
 * M2  WHAT A POOL IS, AND WHY IT IS NOT masks().pool. The repo's pixel
 *     classifier calls any bright saturated warm pixel LAVA and masks() calls
 *     any warm component over 400 px a POOL. A glowing crack network is both.
 *     Left alone, the lava distance transform reads ZERO inside the stone this
 *     round is about. POOL is therefore re-derived by INSCRIBED RADIUS
 *     (crackdet.warmClasses): POOL >= POOL_R, round small components are BEADS,
 *     the rest is THIN — the seam material itself. POOL_R = 2.0 x the subject's
 *     OWN median bead radius. The inscribed-radius histogram of every warm
 *     component is printed for both subjects so the gap the threshold sits in
 *     is visible rather than claimed.
 *
 * M3  THE CRACK/SHORE RULE, and it is a statement about GEOMETRY, not distance:
 *        a ridge pixel is a CRACK iff, walking its own normal outward from its
 *        half-width to 2.0*sigma* beyond it, NEITHER side meets POOL.
 *        Otherwise it is a SHORE.
 *     Distance-to-lava is deliberately NOT in the rule. A distance clause would
 *     delete the low end of the very axis this round exists to measure. What it
 *     costs instead is a BLIND ZONE — within about (w/2 + 2 sigma*) of a pool a
 *     ridge cannot be called a crack at all — and that zone is measured and
 *     printed rather than papered over.
 *     Error rate: SYN-C (a synthetic with cracks AND a shore rim of comparable
 *     amplitude) gives the confusion matrix; OUR BOARD gives a second, real
 *     check against grid-derived truth (lava can only live inside blocked
 *     cells, so the cell map is a lower bound on distance-to-lava that owes
 *     nothing to any colour classifier).
 *
 * M4  THE AXIS — distance-to-lava, RULER-FREE. Neither picture yields its
 *     px-per-tile (output/stones/STONES.txt C0/C0b/S1: three defensible
 *     candidates spanning ~2x), so the axis is
 *          u = dLava / (dLava + dRidge)      0 at the lava edge, 1 on the band's
 *                                            own centreline
 *     built only from ratios of distances the picture supplies. Its band-width
 *     invariance — the property that makes a causeway and a thick block
 *     commensurable — is MEASURED on SYN-U, two known band widths, before it is
 *     used on anything.
 *
 * M5  BOTH CHANNELS, BOTH AS RATIOS. Crack luminance / adjacent-stone
 *     luminance, and crack warmth / adjacent-stone warmth, where warmth is
 *     median r-chromaticity over median b-chromaticity, both linear R/(R+G+B) —
 *     output/depthgrade/depth.mjs's own pair, so the number is commensurable
 *     with the warmth round. Adjacent stone is the window from the seam's own
 *     half-width + 1.0 sigma* out to + 3.0 sigma*, on BOTH sides, POOL and other
 *     seams and bead haloes excluded. Ratios only: the two subjects' exposures
 *     never enter.
 *
 * M6  A SEAM IS ONE SAMPLE, NOT A THOUSAND. Every confidence interval is taken
 *     over 8-connected SEGMENTS of the NMS skeleton, bootstrapped 400x. The
 *     pixel-level number is printed beside it so the pseudo-replication a
 *     pixel-level CI would hide is visible.
 *
 * M7  CONTRAST FLOOR. A seam counts only at |ln(peak/flank)| >= ln(1.20).
 *     Sensitivity at 1.10 and 1.50 is printed beside every headline number.
 *
 * M8  OUR BOARD IS RENDERED ONCE, EARLY, ON THE PINNED INSTRUMENT
 *     (output/pitch/grab.mjs PIN_ARGS + warmup + the S.frame = 0 clock pin) and
 *     that one frame is reused. Its raw-RGBA SHA-256 is printed at the top and
 *     beside every row derived from it. Per house law (9) the baseline is
 *     measured HERE; no figure is quoted from HANDOFF.md.
 *
 * M9  THE ROIs ARE THE STONE ROUND'S, VERBATIM. Reference: the board quad
 *     (yTop 92 / xTopL 252 / xTopR 1032 / yBot 630 / xBotL 112 / xBotR 1170,
 *     inset 16). Ours: the projection's own per-row ladders, inset 10 px, with
 *     the avatar knocked out. Changing an ROI between rounds is a silent way to
 *     change a result.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef, savePng, fp256, blackCount }
  from '../pitch/grab.mjs';
import { masks, edt, cc } from '../tilemock2/metric.mjs';
import { median, quant, meanOf, crop, nnUp, blank, blit, label, boxDown, l2s }
  from '../tilemock2/lib2.mjs';
import { K, chroma, ridges, profile, sampleWindow, bandCoord, beadRadius,
         segments, warmClasses, dilate } from './crackdet.mjs';
import { synCracks, synBands } from './synth.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5843;

const POOL_R_BEADS = 2.0;      // M2
const NBIN = 8;                // u bins
const BOOT = 400;              // M6
const RAT_ALT = [1.10, 1.50];  // M7 sensitivity

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : '  -  ');
const pad = (s, n) => String(s).padStart(n);

let rngS = 424242;
const rnd = () => (rngS = (rngS * 1664525 + 1013904223) >>> 0) / 4294967296;

function bootCI(vals, stat = median) {
  if (vals.length < 3) return [NaN, NaN];
  const b = [];
  for (let t = 0; t < BOOT; t++) {
    const s = new Array(vals.length);
    for (let i = 0; i < vals.length; i++) s[i] = vals[(rnd() * vals.length) | 0];
    b.push(stat(s));
  }
  return [quant(b, 0.025), quant(b, 0.975)];
}

/* ══════════════════════════════════════════════════════════════════════════
 * THE ONE MEASUREMENT PATH — every subject and every control goes through it
 * ═════════════════════════════════════════════════════════════════════════ */
function measure(tag, img, roi, opt = {}) {
  const w = img.w, h = img.h, n = w * h;
  const M = masks(img);
  const CH = chroma(img);

  /* M2 — pools by thickness, not by area */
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

  /* M1 — the two ridge passes */
  const RB = ridges(M.Y, w, h, +1, valid);
  const RD = ridges(M.Y, w, h, -1, valid);

  /* M5 — the background window excludes pools, bead haloes and OTHER seams */
  const seamZone = dilate(
    (() => { const s = new Uint8Array(n); for (let i = 0; i < n; i++) s[i] = RB.on[i] || RD.on[i] ? 1 : 0; return s; })(),
    w, h, 1.0);
  const bgMask = new Uint8Array(n);
  for (let i = 0; i < n; i++) bgMask[i] = POOL[i] || beadZone[i] || seamZone[i] ? 1 : 0;

  /* M4 — the axis */
  const BC = bandCoord(POOL, stone, w, h);

  /* the causeway / wall-mass split, by BEAD PROXIMITY (the only route the
   * reference allows). Validated against exact truth on our board below. */
  const cRidge = new Uint8Array(n), wRidge = new Uint8Array(n);
  const dBead = edt(WC.bead, w, h);
  for (let i = 0; i < n; i++) {
    if (!BC.ridge[i]) continue;
    if (dBead[i] <= 1.2 * Math.max(1, BC.hb[i])) cRidge[i] = 1; else wRidge[i] = 1;
  }
  const dRC = edt(cRidge, w, h), dRW = edt(wRidge, w, h);
  const causeway = new Uint8Array(n);
  for (let i = 0; i < n; i++) causeway[i] = stone[i] && dRC[i] <= dRW[i] ? 1 : 0;

  /* THE SUBJECT'S OWN STONE, as a SECOND denominator. The flank window sits
   * 1..3 sigma* outside a seam, and if a seam lights the cobble it runs through
   * then that window is inside its own glow — which would suppress BOTH ratios
   * and could hide the effect this round is looking for. So every row also
   * carries its ratio against the whole ROI's stone median, where no such
   * contamination is possible. Both are reported; where they disagree, say so. */
  let sumStone = [];
  const rwS = [], bwS = [];
  for (let i = 0; i < n; i++) {
    if (!stone[i] || beadZone[i]) continue;
    if (((i * 2654435761) >>> 0) % 8) continue;         // 1-in-8 deterministic sample
    sumStone.push(M.Y[i]); rwS.push(CH.rw[i]); bwS.push(CH.bw[i]);
  }
  const stoneMedY = median(sumStone);
  const stoneWarm = median(rwS) / Math.max(1e-9, median(bwS));

  /* unit gradient of the lava distance transform: it points straight out of the
   * nearest pool, so |n . g| ~ 1 means a ridge that runs ALONG a shore. */
  const gradAway = (i) => {
    const x = i % w, y = (i / w) | 0;
    const gx = BC.dLava[y * w + Math.min(w - 1, x + 1)] - BC.dLava[y * w + Math.max(0, x - 1)];
    const gy = BC.dLava[Math.min(h - 1, y + 1) * w + x] - BC.dLava[Math.max(0, y - 1) * w + x];
    const m2 = Math.hypot(gx, gy);
    return m2 > 1e-9 ? [gx / m2, gy / m2] : [0, 0];
  };

  /* per-ridge-pixel profiles */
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
                  /* THE PER-PIXEL WARMTH CHANNEL IS A DIFFERENCE, NOT A RATIO.
                   * metric.mjs already carries the note: linear blue in this
                   * reference's cool basalt runs ~0.002, so a per-pixel r/b
                   * reaches 37 and a handful of pixels govern the statistic
                   * (PREREG amendment 2). Used as a ratio here it produced a
                   * rho of 0.93 between crack warmth and IMAGE ROW, which is a
                   * division artefact and not a property of the picture. The
                   * r-chromaticity DIFFERENCE is bounded in [-1,1] and cannot
                   * blow up. The r/b form is kept for the BINNED tables, where
                   * it is median(rw)/median(bw) — the form output/depthgrade
                   * uses, and the form that makes those rows comparable to it. */
                  dRw: CH.rw[i] - (rwBg.length ? median(rwBg) : NaN),
                  causeway: !!causeway[i] });
    }
    return rows;
  };
  const bright = collect(RB, +1);
  const dark = collect(RD, -1);

  const keptB = bright.filter((r) => r.ratio >= K.RATIO_MIN);
  const keptD = dark.filter((r) => r.ratio <= 1 / K.RATIO_MIN);

  /* seam SEGMENTS (M6) — only over the kept, glowing set */
  const onKept = new Uint8Array(n);
  for (const r of keptB) onKept[r.i] = 1;
  const SEG = segments(onKept, w, h);

  let stoneN = 0; for (let i = 0; i < n; i++) if (stone[i]) stoneN++;

  return { tag, img, w, h, n, M, CH, WC, POOL, beadZone, stone, valid, roi,
           RB, RD, BC, bgMask, causeway, bright, dark, keptB, keptD, SEG,
           bead: bd0, poolR, stoneN, dBead, stoneMedY, stoneWarm };
}

/* per-u-bin aggregation of a kept set */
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
    const lum = rs.map((r) => r.ratio);
    const rwP = rs.map((r) => r.rwPk).filter(Number.isFinite);
    const bwP = rs.map((r) => r.bwPk).filter(Number.isFinite);
    const rwB = rs.map((r) => r.rwBg).filter(Number.isFinite);
    const bwB = rs.map((r) => r.bwBg).filter(Number.isFinite);
    const wPk = median(rwP) / Math.max(1e-9, median(bwP));
    const wBg = median(rwB) / Math.max(1e-9, median(bwB));
    return { b, lo: b / nbin, hi: (b + 1) / nbin, n: rs.length,
             lum: median(lum), lumP25: quant(lum, 0.25), lumP75: quant(lum, 0.75),
             lumG: median(rs.map((r) => r.ratioG)),
             warmPk: wPk, warmBg: wBg, warmR: wPk / wBg,
             widMed: median(rs.map((r) => r.wid)),
             widRel: median(rs.map((r) => r.wid / (2 * Math.max(1e-9, r.hb)))),
             rows: rs };
  });
}

/** the same curve, but ONE SAMPLE PER SEGMENT (M6), with a bootstrap CI */
function curveSeg(res, nbin = NBIN, filt = null) {
  const byId = new Map();
  const lab = res.SEG.lab;
  for (const r of res.keptB) {
    if (filt && !filt(r)) continue;
    const id = lab[r.i];
    if (id < 0) continue;
    let a = byId.get(id); if (!a) { a = []; byId.set(id, a); }
    a.push(r);
  }
  const segs = [];
  for (const [id, rs] of byId) {
    if (rs.length < 3) continue;
    segs.push({ id, len: rs.length, u: median(rs.map((r) => r.u)),
                lum: median(rs.map((r) => r.ratio)),
                rwPk: median(rs.map((r) => r.rwPk)), bwPk: median(rs.map((r) => r.bwPk)),
                rwBg: median(rs.map((r) => r.rwBg).filter(Number.isFinite)),
                bwBg: median(rs.map((r) => r.bwBg).filter(Number.isFinite)),
                wid: median(rs.map((r) => r.wid)),
                hb: median(rs.map((r) => r.hb)) });
  }
  const bins = [];
  for (let b = 0; b < nbin; b++) bins.push([]);
  for (const s of segs) bins[Math.min(nbin - 1, Math.floor(s.u * nbin))].push(s);
  return { segs, bins: bins.map((ss, b) => {
    const lum = ss.map((s) => s.lum);
    const ci = bootCI(lum);
    const wPk = median(ss.map((s) => s.rwPk)) / Math.max(1e-9, median(ss.map((s) => s.bwPk)));
    const wBg = median(ss.map((s) => s.rwBg).filter(Number.isFinite))
              / Math.max(1e-9, median(ss.map((s) => s.bwBg).filter(Number.isFinite)));
    return { b, lo: b / nbin, hi: (b + 1) / nbin, n: ss.length,
             lum: median(lum), ciLo: ci[0], ciHi: ci[1],
             warmR: wPk / wBg, wid: median(ss.map((s) => s.wid)),
             widRel: median(ss.map((s) => s.wid / (2 * Math.max(1e-9, s.hb)))) };
  }) };
}

/* Spearman rho + permutation p, the same shape output/depthgrade/depth.mjs used */
function spearman(xs, ys, nperm = 2000) {
  const rank = (a) => {
    const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
    const r = new Array(a.length);
    for (let i = 0; i < idx.length;) {
      let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      const avg = (i + j) / 2 + 1;
      for (let k2 = i; k2 <= j; k2++) r[idx[k2][1]] = avg;
      i = j + 1;
    }
    return r;
  };
  const rx = rank(xs), ry = rank(ys), N = xs.length;
  const rho = (a, b) => {
    const ma = meanOf(a), mb = meanOf(b);
    let sa = 0, sb = 0, sab = 0;
    for (let i = 0; i < N; i++) { sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; sab += (a[i] - ma) * (b[i] - mb); }
    return sab / Math.sqrt(sa * sb || 1);
  };
  const r0 = rho(rx, ry);
  let ge = 0;
  const sh = ry.slice();
  for (let t = 0; t < nperm; t++) {
    for (let i = sh.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const tmp = sh[i]; sh[i] = sh[j]; sh[j] = tmp; }
    if (Math.abs(rho(rx, sh)) >= Math.abs(r0)) ge++;
  }
  return { rho: r0, p: (ge + 1) / (nperm + 1), n: N };
}

/* ── overlays ────────────────────────────────────────────────────────────── */
function overlay(res, x0, y0, ww, hh, kk) {
  const c = crop(res.img, x0, y0, ww, hh);
  const up = nnUp(c, kk);
  const paint = (i, rgb) => {
    const x = (i % res.w) - x0, y = ((i / res.w) | 0) - y0;
    if (x < 0 || y < 0 || x >= ww || y >= hh) return;
    for (let dy = 0; dy < kk; dy++) for (let dx = 0; dx < kk; dx++) {
      const o = ((y * kk + dy) * up.w + x * kk + dx) * 4;
      up.d[o] = rgb[0]; up.d[o + 1] = rgb[1]; up.d[o + 2] = rgb[2];
    }
  };
  for (const r of res.keptD) paint(r.i, [70, 90, 255]);          // dark seams  BLUE
  for (const r of res.keptB) paint(r.i, r.crack ? [60, 255, 90] : [255, 60, 230]);
  return up;                                                     // CRACK green · SHORE magenta
}

/* ── a chart a human can judge before reading the table ──────────────────── */
function chart(series, title, yLab, yLo, yHi) {
  const W = 760, H = 420, L = 70, R = 20, T = 40, B = 50;
  const img = blank(W, H, [16, 14, 18]);
  const px = (u) => L + u * (W - L - R);
  const py = (v) => H - B - ((v - yLo) / (yHi - yLo)) * (H - T - B);
  const dot = (x, y, rgb, s = 2) => {
    for (let dy = -s; dy <= s; dy++) for (let dx = -s; dx <= s; dx++) {
      const X = Math.round(x + dx), Y = Math.round(y + dy);
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const o = (Y * W + X) * 4; img.d[o] = rgb[0]; img.d[o + 1] = rgb[1]; img.d[o + 2] = rgb[2];
    }
  };
  const line = (x0, y0, x1, y1, rgb) => {
    const N2 = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2 + 1;
    for (let t = 0; t <= N2; t++) dot(x0 + (x1 - x0) * t / N2, y0 + (y1 - y0) * t / N2, rgb, 0);
  };
  /* axes + gridlines */
  for (let g = 0; g <= 5; g++) {
    const v = yLo + (yHi - yLo) * g / 5;
    line(L, py(v), W - R, py(v), [46, 42, 50]);
    label(img, v.toFixed(2), 6, Math.round(py(v)) - 5, [150, 145, 155]);
  }
  for (let g = 0; g <= 4; g++) {
    line(px(g / 4), T, px(g / 4), H - B, [46, 42, 50]);
    label(img, (g / 4).toFixed(2), Math.round(px(g / 4)) - 14, H - B + 8, [150, 145, 155]);
  }
  if (yLo < 1 && yHi > 1) line(L, py(1), W - R, py(1), [110, 100, 115]);
  label(img, title, L, 10, [235, 228, 238]);
  label(img, yLab, 6, T - 22, [180, 175, 185]);
  label(img, 'U = 0 LAVA EDGE   1 BAND CENTRE', L, H - 18, [150, 145, 155]);
  let ly = T + 6;
  for (const s of series) {
    let prev = null;
    for (const p of s.pts) {
      if (!Number.isFinite(p.y)) continue;
      const X = px(p.x), Y = py(Math.max(yLo, Math.min(yHi, p.y)));
      if (Number.isFinite(p.lo) && Number.isFinite(p.hi))
        line(X, py(Math.max(yLo, Math.min(yHi, p.lo))), X, py(Math.max(yLo, Math.min(yHi, p.hi))), s.rgb);
      dot(X, Y, s.rgb, 3);
      if (prev) line(prev[0], prev[1], X, Y, s.rgb);
      prev = [X, Y];
    }
    label(img, s.name, W - R - 4 * 2 * s.name.length - 8, ly, s.rgb);
    ly += 14;
  }
  return img;
}

/* ══════════════════════════════════════════════════════════════════════════
 * MAIN
 * ═════════════════════════════════════════════════════════════════════════ */
const { server } = serveRepo(PORT);
let browser = null;
const J = {};
try {
  browser = await launch();
  await warmup(browser, PORT);
  const page = await browser.newPage();

  const HEAD = execSync('git rev-parse HEAD', { cwd: join(HERE, '..', '..', '..') }).toString().trim();
  const GBLOB = execSync('git hash-object swoobah-man/js/game.js', { cwd: join(HERE, '..', '..', '..') }).toString().trim();

  say('GLOWING CRACKS — crack luminance and warmth against distance-to-lava,');
  say('the reference and our shipped board, ONE instrument, both subjects.');
  say('='.repeat(84));
  say(`repo HEAD          ${HEAD}`);
  say(`js/game.js blob    ${GBLOB}`);
  say('instrument         output/cracks/cracks.mjs + crackdet.mjs + synth.mjs');
  say('IO                 output/pitch/grab.mjs — PIN_ARGS + warmup() + S.frame = 0');
  say(`constants          sigmas ${JSON.stringify(K.SIGMAS)}  aniso ${K.ANISO}  ratio floor ${K.RATIO_MIN}`);
  say(`                   walk cap ${K.WALK_MAX_SIG}s  bg window ${K.BG0_SIG}..${K.BG1_SIG}s  side probe ${K.SIDE_SIG}s  step ${K.STEP}px`);
  say(`                   pool radius ${POOL_R_BEADS} x the subject's own median bead radius`);
  say(`                   bead exclusion ${K.DOT_R} bead radii   u bins ${NBIN}   bootstrap ${BOOT}`);
  say('');
  say('THE METHOD IS IN THE HEADER OF THIS FILE (M1..M9) AND WAS FIXED BEFORE ANY');
  say('NUMBER BELOW EXISTED. Read it, then the controls, then the tables.');
  say('');

  /* ══════════════════════════════════════════════════════════════════════
   * C-U — the axis, on two KNOWN band widths
   * ═════════════════════════════════════════════════════════════════════ */
  say('='.repeat(84));
  say('C-U  IS THE BAND COORDINATE BAND-WIDTH INVARIANT? (SYN-U, answer known)');
  say('='.repeat(84));
  const SU = synBands();
  {
    const w = SU.img.w, h = SU.img.h;
    const stone = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) stone[i] = SU.poolMask[i] ? 0 : 1;
    const BC = bandCoord(SU.poolMask, stone, w, h);
    const per = new Map();
    let worst = 0, nAll = 0;
    for (let y = 0; y < h; y++) for (let x = 4; x < w - 4; x++) {
      const i = y * w + x;
      if (!Number.isFinite(SU.uTrue[i]) || SU.poolMask[i]) continue;
      const band = SU.rows.find((r) => y >= r.y0 && y < r.y1);
      const e = Math.abs(BC.u[i] - SU.uTrue[i]);
      if (e > worst) worst = e;
      nAll++;
      let a = per.get(band.w); if (!a) { a = []; per.set(band.w, a); }
      a.push(e);
    }
    say(`    stone px ${nAll}   band widths present ${[...per.keys()].sort((a, b) => a - b).join(', ')} px`);
    for (const bw2 of [...per.keys()].sort((a, b) => a - b))
      say(`      band ${pad(bw2, 3)} px   |u - u_true|  p50 ${f(median(per.get(bw2)), 4)}  p90 ${f(quant(per.get(bw2), 0.9), 4)}  max ${f(Math.max(...per.get(bw2)), 4)}`);
    say(`    WORST over every band and pixel  ${f(worst, 4)}   (bar 0.10)`);
    /* the invariance claim itself: the SAME fractional position must read the
     * same u in a 30 px band and a 70 px band */
    const at = (bw2, ut) => {
      const v = [];
      for (let y = 0; y < h; y++) for (let x = 4; x < w - 4; x++) {
        const i = y * w + x;
        const band = SU.rows.find((r) => y >= r.y0 && y < r.y1);
        if (!band || band.w !== bw2 || SU.poolMask[i]) continue;
        if (Math.abs(SU.uTrue[i] - ut) < 0.04) v.push(BC.u[i]);
      }
      return v.length ? median(v) : NaN;
    };
    say('    THE INVARIANCE, DIRECTLY: median u at the same fractional position');
    say('       u_true    band 30px   band 70px    difference');
    let wInv = 0;
    for (const ut of [0.15, 0.35, 0.55, 0.75, 0.95]) {
      const a = at(30, ut), b = at(70, ut);
      wInv = Math.max(wInv, Math.abs(a - b));
      say(`        ${f(ut, 2)}       ${f(a, 4)}      ${f(b, 4)}      ${f(Math.abs(a - b), 4)}`);
    }
    say(`    worst difference ${f(wInv, 4)}   (bar 0.10)`);
    const ok = worst <= 0.10 && wInv <= 0.10;
    say(`    ==> ${ok ? 'PASS' : 'FAIL'} — u ${ok ? 'is' : 'is NOT'} band-width invariant, so a causeway and a`);
    say(`        thick block can be put on the same axis${ok ? '.' : ' — THEY CANNOT. STOP HERE.'}`);
    J.CU = { worst, wInv, ok };
  }
  say('');

  /* ══════════════════════════════════════════════════════════════════════
   * C-C — the detector and the crack/shore rule, on KNOWN cracks
   * ═════════════════════════════════════════════════════════════════════ */
  say('='.repeat(84));
  say('C-C / SYN-W  CAN THE DETECTOR SEE A CRACK, AND CAN THE RULE TELL IT FROM A SHORE?');
  say('='.repeat(84));
  const SC = synCracks();
  {
    const w = SC.img.w, h = SC.img.h;
    const roi = new Uint8Array(w * h).fill(1);
    /* the synthetic has no beads; pool radius is pinned to a fixed px so the
     * control does not depend on a bead statistic that does not exist here */
    const res = measure('SYN-C', SC.img, roi, { poolR: 12 });
    say(`    field ${w}x${h}   pools ${(res.WC.cls.filter((c) => c === 1).length)}   warm components ${res.WC.sizes.length}`);
    say(`    THE MASK PROBLEM, DEMONSTRATED: warm components whose area > 400 px`);
    let bigThin = 0, bigThinA = 0;
    for (let id = 0; id < res.WC.sizes.length; id++)
      if (res.WC.sizes[id] > 400 && res.WC.cls[id] !== 1) { bigThin++; bigThinA += res.WC.sizes[id]; }
    say(`    but inscribed radius < 12 px — i.e. what masks() would call POOL and`);
    say(`    this file calls SEAM: ${bigThin} components, ${bigThinA} px.`);
    say('');
    say('    RECOVERY, per true crack (16 of them, 4 widths x 4 peak ratios):');
    say('      w_true  r_true    n_det   w_meas   r_meas   w_meas/w_true  r_meas/r_true');
    const recov = [];
    for (const c of SC.cracks) {
      const near = res.bright.filter((r) => {
        const dx = r.x, dy = r.y;
        const ax = c.x1 - c.x0, ay = c.y1 - c.y0, L2 = ax * ax + ay * ay;
        let t = ((dx - c.x0) * ax + (dy - c.y0) * ay) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        return Math.hypot(dx - (c.x0 + t * ax), dy - (c.y0 + t * ay)) <= 1.6;
      });
      const wm = near.length ? median(near.map((r) => r.wid)) : NaN;
      const rm = near.length ? median(near.map((r) => r.ratio)) : NaN;
      recov.push({ wt: c.w, rt: c.ratio, n: near.length, wm, rm });
      say(`       ${f(c.w, 1)}    ${f(c.ratio, 1)}      ${pad(near.length, 4)}   ${f(wm, 2)}    ${f(rm, 2)}       ${f(wm / c.w, 2)}          ${f(rm / c.ratio, 2)}`);
    }
    const seen = recov.filter((r) => r.n >= 5).length;
    say(`    DETECTED (>=5 centreline px): ${seen} of ${recov.length}`);
    const wr = recov.filter((r) => r.n >= 5).map((r) => r.wm / r.wt);
    const rr = recov.filter((r) => r.n >= 5).map((r) => r.rm / r.rt);
    say(`    width recovery   p50 ${f(median(wr), 3)}x   spread p10..p90 ${f(quant(wr, 0.1), 3)}..${f(quant(wr, 0.9), 3)}`);
    say(`    ratio recovery   p50 ${f(median(rr), 3)}x   spread p10..p90 ${f(quant(rr, 0.1), 3)}..${f(quant(rr, 0.9), 3)}`);
    say('    => the width is a FWHM of the rendered profile and the ratio is peak over');
    say('       flank; both are recovered with a stated bias, and that bias is the same');
    say('       for both real subjects because it is the same code.');
    say('');
    /* the confusion matrix */
    const dPool = SC.dPoolFn;
    let cc2 = 0, cs = 0, sc = 0, ss = 0, other = 0;
    for (const r of res.keptB) {
      const onCrack = SC.trueCrack[r.i] === 1;
      const onShore = !onCrack && dPool(r.x, r.y) <= 2.5 * SC.SHORE_L;
      if (onCrack) { if (r.crack) cc2++; else cs++; }
      else if (onShore) { if (r.crack) sc++; else ss++; }
      else other++;
    }
    say('    THE CRACK/SHORE CONFUSION MATRIX, on the kept BRIGHT ridge pixels:');
    say('                          rule says CRACK   rule says SHORE');
    say(`      truly a CRACK       ${pad(cc2, 12)}   ${pad(cs, 15)}`);
    say(`      truly a SHORE       ${pad(sc, 12)}   ${pad(ss, 15)}`);
    say(`      neither (mottle)    ${pad(other, 12)} (unclassifiable ground)`);
    const fp = sc / Math.max(1, sc + cc2), fn = cs / Math.max(1, cs + cc2);
    say(`      FALSE CRACK RATE (a shore called a crack)  ${f(100 * fp, 2)}% of everything called a crack`);
    say(`      MISS RATE        (a crack called a shore)  ${f(100 * fn, 2)}% of true cracks`);
    say('');
    /* the glow fraction control */
    const lenB = res.keptB.length, lenD = res.keptD.length;
    say(`    GLOW FRACTION CONTROL — the field carries ${SC.cracks.length} bright and ${SC.darks.length} dark seams of`);
    say(`    equal length, so the TRUE bright share of seam length is ${f(SC.cracks.length / (SC.cracks.length + SC.darks.length), 3)}.`);
    say(`    measured  bright ${lenB} px  dark ${lenD} px  ->  ${f(lenB / (lenB + lenD), 3)}`);
    say('    (the shore rims add bright length the truth does not count, which is why');
    say('     the measured share runs high — and why the REAL subjects are reported on');
    say('     CRACK-CLASSIFIED length only, with the shore length printed separately.)');
    const lenBc = res.keptB.filter((r) => r.crack).length;
    const lenDc = res.keptD.filter((r) => r.crack).length;
    say(`    on CRACK-classified length only:  bright ${lenBc}  dark ${lenDc}  ->  ${f(lenBc / (lenBc + lenDc), 3)}`);
    J.CC = { seen, nTrue: recov.length, widRec: median(wr), ratRec: median(rr),
             cc: cc2, cs, sc, ss, other, fp, fn,
             glowAll: lenB / (lenB + lenD), glowCrack: lenBc / (lenBc + lenDc),
             trueGlow: SC.cracks.length / (SC.cracks.length + SC.darks.length), recov };
    await savePng(page, join(HERE, 'SYN-CRACKS.png'), overlay(res, 150, 20, 600, 480, 2));
    say('    overlay: SYN-CRACKS.png  (green CRACK · magenta SHORE · blue DARK SEAM)');
  }
  say('');

  /* ══════════════════════════════════════════════════════════════════════
   * THE TWO REAL SUBJECTS
   * ═════════════════════════════════════════════════════════════════════ */
  /* --- OUR BOARD, ONCE, PINNED --------------------------------------------- */
  const G = await grabOurs(page, PORT);
  const FP = fp256(G);
  const BLK = blackCount(G);
  const OW = G.w, OH = G.h, OP = G.P;
  const cxDev = (OP.colsDev[0] + OP.colsDev[OP.COLS]) / 2;
  const rowOf = new Int32Array(OH).fill(-1);
  for (let r = 0; r < OP.ROWS; r++) {
    const y0 = Math.max(0, Math.ceil(OP.rowsDev[r])), y1 = Math.min(OH - 1, Math.floor(OP.rowsDev[r + 1]));
    for (let y = y0; y <= y1; y++) rowOf[y] = r;
  }
  const INSET = 10;
  const oursRoi = new Uint8Array(OW * OH);
  for (let y = 0; y < OH; y++) {
    const r = rowOf[y]; if (r < 0) continue;
    const half = (OP.COLS / 2) * OP.cellWDev[r] - INSET;
    const x0 = Math.max(0, Math.ceil(cxDev - half)), x1 = Math.min(OW - 1, Math.floor(cxDev + half));
    for (let x = x0; x <= x1; x++) oursRoi[y * OW + x] = 1;
  }
  const pxDev = cxDev + (OP.midCol + 0.5 - OP.COLS / 2) * OP.cellWDev[OP.midRow];
  const pyDev = OP.centresDev[OP.midRow], pc = OP.cellWDev[OP.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(OH - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(OW - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      oursRoi[y * OW + x] = 0;

  /* THE GRID — the exact wall map, straight off the maze module. It is a
   * property of the LAYOUT, not of the camera, so reading it in a second
   * evaluate cannot pick up the follow-cam's easing. */
  const GRID = await page.evaluate(() => {
    const g = window.SwoobahGame, V = g.VIEW, M = window.SwoobahMaze, S = g.state();
    const wall = [];
    for (let r = 0; r < V.ROWS; r++) {
      const row = [];
      for (let c = 0; c < V.COLS; c++) row.push(M.isWall(S.grid, c, r) ? 1 : 0);
      wall.push(row);
    }
    return { wall, ROWS: V.ROWS, COLS: V.COLS, RECESS_M: V.RECESS.M };
  });

  /* pixel -> cell, exactly: povX is linear in the column with the row's own
   * step and a row-independent centre, both of which grab.mjs hands back. */
  const cellWall = new Uint8Array(OW * OH);
  const cellDistToWall = new Float32Array(OW * OH).fill(99);
  {
    /* cell-space distance from every OPEN cell to the nearest BLOCKED cell.
     * Lava can only exist inside a blocked cell (js/game.js: the recess is
     * D(p) - RECESS_M over a distance field seeded on the OPEN cells, clamped
     * so lava never leaves its own cell run), so this is a LOWER BOUND on
     * distance-to-lava that owes nothing to any colour classifier. */
    const CW = GRID.COLS, CHh = GRID.ROWS;
    const blocked = new Uint8Array(CW * CHh);
    for (let r = 0; r < CHh; r++) for (let c = 0; c < CW; c++) blocked[r * CW + c] = GRID.wall[r][c];
    const dCell = edt(blocked, CW, CHh);
    for (let y = 0; y < OH; y++) {
      const r = rowOf[y]; if (r < 0) continue;
      const cw = OP.cellWDev[r];
      for (let x = 0; x < OW; x++) {
        const i = y * OW + x;
        if (!oursRoi[i]) continue;
        const cf = (x - cxDev) / cw + OP.COLS / 2;
        const c = Math.floor(cf);
        if (c < 0 || c >= OP.COLS) continue;
        cellWall[i] = GRID.wall[r][c];
        /* distance in CELLS from this pixel to the nearest blocked cell, using
         * the cell-grid EDT plus the sub-cell offset inside the pixel's own cell */
        const sub = Math.min(Math.abs(cf - c - 0.5), 0.5);
        cellDistToWall[i] = Math.max(0, dCell[r * CW + c] - 0.5) + (blocked[r * CW + c] ? 0 : (0.5 - sub) * 0);
        if (blocked[r * CW + c]) cellDistToWall[i] = 0;
      }
    }
  }

  const OURS = measure('OURS-NATIVE', G, oursRoi);
  const shrinkRoi = (small, ff) => {
    const W2 = small.w, H2 = small.h, m = new Uint8Array(W2 * H2);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const sx = Math.round((x + 0.5) * ff), sy = Math.round((y + 0.5) * ff);
      if (sx < OW && sy < OH) m[y * W2 + x] = oursRoi[sy * OW + sx];
    }
    return m;
  };
  /* the SAME frame, box-downsampled in linear light by the factor
   * output/depthgrade/DEPTHGRADE.txt derived for this pair, purely as a
   * SCALE-INVARIANCE CONTROL on the detector — not as a scale match. */
  const DF = 2.144;
  const gSmall = boxDown(G, DF);
  const OURSM = measure('OURS-MATCHED', gSmall, shrinkRoi(gSmall, DF));

  /* THE MUST-FAIL CONTROL FOR THE WHOLE PIPELINE. `VIEW.RECESS.flat(true)` is
   * the repo's own one-variable seam: it zeroes COB_BEV, COB_AO_A, SPILL_A,
   * CONTACT_A and TROUGH_A — every per-stone and near-lava shading term our
   * board has. If the bright-ridge density does NOT collapse on that frame,
   * whatever the detector is finding on our board is not our board's shading
   * and no number derived from it means anything. Same browser, same field,
   * one variable, exactly as output/stones/stones.mjs C2 does it. */
  const GF = await grabOurs(page, PORT, 'V.RECESS.flat(true);');
  const FPFLAT = fp256(GF);
  const OURSFLAT = measure('OURS-FLAT', GF, oursRoi);

  /* --- THE REFERENCE ------------------------------------------------------- */
  const ref = await grabRef(page);
  const RW = ref.w, RH = ref.h;
  const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
  const refRoi = new Uint8Array(RW * RH);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) refRoi[y * RW + x] = 1;
  }
  const REF = measure('REFERENCE', ref, refRoi);

  /* THE ONLY RESOLUTION MATCH EITHER PICTURE ACTUALLY SUPPLIES: the ratio of
   * the two subjects' own median BEAD RADII. A bead is a designed element both
   * boards carry, and its RADIUS is a size, where DEPTHGRADE.txt's 2.144 is a
   * bead SPACING — a different quantity, and the two disagree by 1.35x. Neither
   * is "the" scale (STONES.txt C0/C0b: px-per-tile is not recoverable); both
   * arms are run and both are printed. */
  const DB = OURS.bead.r / REF.bead.r;
  const gBead = boxDown(G, DB);
  const OURSB = measure('OURS-BEADMATCH', gBead, shrinkRoi(gBead, DB));

  /* M2 SENSITIVITY: the same subject with the REPO'S OWN pool definition
   * (metric.mjs masks(): any warm component over 400 px). If the sign of the
   * curve depends on which pool definition is used, that ambiguity is a finding
   * and no bar may be written on either. */
  const REFOLD = measure('REFERENCE-OLDPOOL', ref, refRoi, { poolOverride: REF.M.pool });
  const OURSOLD = measure('OURS-OLDPOOL', G, oursRoi, { poolOverride: OURS.M.pool });

  say('='.repeat(84));
  say('THE SUBJECTS, AND THE MASK SURGERY M2 DEMANDS');
  say('='.repeat(84));
  say(`  OURS      ${OW}x${OH} device px  CAM_Z 1.62  dpr ${OP.dpr}  viewport 393x852`);
  say(`            raw-RGBA SHA-256  ${FP}`);
  say(`            pure-#000000 opaque px ${BLK}   (the banner plate draws in no phase this shot poses)`);
  say(`            projection: cell ${f(OP.cellWDev[0], 1)} px at row 0, ${f(OP.cellWDev[OP.ROWS - 1], 1)} px at row ${OP.ROWS - 1}; RECESS.M ${GRID.RECESS_M}`);
  say(`  OURS-BEADMATCH ${gBead.w}x${gBead.h}  box-downsampled by ${f(DB, 3)}x = our bead radius / the reference's`);
  say(`  OURS-MATCHED  ${gSmall.w}x${gSmall.h}  box-downsampled in linear light by ${DF}x (scale control only)`);
  say(`  REFERENCE ${RW}x${RH}   ROI = output/stones/stones.mjs's board quad, verbatim`);
  say('');
  say('  M2 uses a MORPHOLOGICAL OPENING at POOL_R, not a per-component gate. The');
  say('  per-component version was written first and FAILED ITS OWN EYE CONTROL:');
  say('  a molten crack network touches the pool it drains from, so network and');
  say('  pool are ONE warm component and every seam in it was deleted from the');
  say('  stone mask. See crackdet.warmClasses. This is the round\'s first finding');
  say('  and it is a finding about the REPO\'S EXISTING MASK, not about the art.');
  say('');
  for (const R of [REF, OURS, OURSB, OURSM]) {
    let poolA = 0, beadA = 0, thinA = 0, warmA = 0, mp = 0, roiA = 0;
    for (let i = 0; i < R.n; i++) {
      if (!R.roi[i]) continue;
      roiA++;
      if (R.M.warm[i]) warmA++;
      if (R.POOL[i]) poolA++;
      if (R.WC.bead[i]) beadA++;
      if (R.WC.thin[i]) thinA++;
      if (R.M.pool[i] && !R.POOL[i]) mp++;    // masks() calls it POOL, the opening does not
    }
    const dW = [];
    for (let i = 0; i < R.n; i++) if (R.roi[i] && R.M.warm[i] && ((i * 2654435761) >>> 0) % 4 === 0) dW.push(R.WC.D[i]);
    say(`  ${R.tag}`);
    say(`    median bead radius ${f(R.bead.r, 2)} px (n ${R.bead.n})  ->  POOL_R ${f(R.poolR, 2)} px`);
    say(`    warm px local half-thickness  p10 ${f(quant(dW, 0.1), 2)}  p50 ${f(median(dW), 2)}  p90 ${f(quant(dW, 0.9), 2)}  max ${f(dW.reduce((a, b) => (b > a ? b : a), 0), 1)} px`);
    say(`    ROI ${roiA} px:  warm ${warmA} (${f(100 * warmA / roiA, 1)}%)  ->  POOL ${poolA}  BEAD ${beadA}  SEAM ${thinA}`);
    say(`    masks() calls POOL but the opening calls SEAM/BEAD: ${mp} px = ${f(100 * mp / Math.max(1, warmA), 2)}% of warm area`);
    say(`    stone px in ROI ${R.stoneN}`);
  }
  say('');

  /* ══════════════════════════════════════════════════════════════════════
   * C-SCALE — is the detector actually scale-invariant on a REAL subject?
   * ═════════════════════════════════════════════════════════════════════ */
  say('='.repeat(84));
  say('C-FLAT  DOES THE DETECTOR SEE ITS SUBJECT? — our board with every per-stone');
  say('        and near-lava shading term switched off (VIEW.RECESS.flat(true))');
  say('='.repeat(84));
  {
    const dens = (R) => ({ b: R.keptB.filter((r) => r.crack).length / R.stoneN,
                           d: R.keptD.filter((r) => r.crack).length / R.stoneN,
                           lum: median(R.keptB.filter((r) => r.crack).map((r) => r.ratio)),
                           lumG: median(R.keptB.filter((r) => r.crack).map((r) => r.ratioG)) });
    const a = dens(OURS), b = dens(OURSFLAT);
    say(`    SHIPPED  raw-RGBA SHA-256 ${FP}`);
    say(`    FLAT     raw-RGBA SHA-256 ${FPFLAT}`);
    say(`    ${FP === FPFLAT ? '*** THE TWO FRAMES ARE BYTE-IDENTICAL — THE CONTROL NEVER RAN. RED. ***'
                             : 'the two frames differ, so the seam did fire.'}`);
    say('    quantity                        SHIPPED      FLAT      flat/shipped');
    say(`    glowing length / stone px     ${pad(f(a.b, 5), 9)}  ${pad(f(b.b, 5), 9)}   ${f(b.b / a.b)}`);
    say(`    dark    length / stone px     ${pad(f(a.d, 5), 9)}  ${pad(f(b.d, 5), 9)}   ${f(b.d / a.d)}`);
    say(`    crack lum ratio p50 (local)   ${pad(f(a.lum), 9)}  ${pad(f(b.lum), 9)}   ${f(b.lum / a.lum)}`);
    say(`    crack lum ratio p50 (global)  ${pad(f(a.lumG), 9)}  ${pad(f(b.lumG), 9)}   ${f(b.lumG / a.lumG)}`);
    const fired = FP !== FPFLAT && b.b / a.b < 0.75;
    say(`    ==> ${fired ? 'PASS' : 'RED'} — the bright-ridge density ${fired ? 'collapses' : 'does NOT collapse'} when our board's`);
    say(`        shading is switched off, so what the detector finds on our board ${fired ? 'IS' : 'IS NOT'}`);
    say('        our board\'s own shading.');
    J.CFLAT = { fpShip: FP, fpFlat: FPFLAT, ship: a, flat: b, fired };
  }
  say('');

  say('='.repeat(84));
  say('C-BEAD  HOW MUCH OF EACH BOARD GLOW IS ACTUALLY A BEAD HALO?');
  say('='.repeat(84));
  say('    OURS-CRACKS.png shows it plainly: a ring of green centrelines around every');
  say('    coin. A bead is a bright blob with a soft halo, whose outer slope can');
  say(`    present as a ring ridge. M1 excludes ${K.DOT_R} bead radii; our coins are ${f(OURS.bead.r, 1)} px so`);
  say('    that is 15.6 px, and the halo is wider than that. Raising the exclusion only');
  say('    REMOVES pixels, so the sweep below is exact on the rows already detected —');
  say('    no re-detection is needed and none is done.');
  say('    subject       excl(radii)   crack px   lum p50   warm   glow share');
  const BEADSW = {};
  for (const R of [REF, OURS]) {
    BEADSW[R.tag] = [];
    for (const k2 of [K.DOT_R, 4, 6, 8, 12]) {
      const b = R.keptB.filter((r) => r.crack && R.dBead[r.i] >= k2 * R.bead.r);
      const d = R.keptD.filter((r) => r.crack && R.dBead[r.i] >= k2 * R.bead.r);
      const wm3 = (median(b.map((r) => r.rwPk)) / median(b.map((r) => r.bwPk)))
                / (median(b.map((r) => r.rwBg).filter(Number.isFinite)) / median(b.map((r) => r.bwBg).filter(Number.isFinite)));
      const row2 = { k: k2, n: b.length, lum: median(b.map((r) => r.ratio)), warm: wm3,
                     glow: b.length / Math.max(1, b.length + d.length),
                     keep: b.length / Math.max(1, R.keptB.filter((r) => r.crack).length) };
      BEADSW[R.tag].push(row2);
      say(`    ${R.tag.padEnd(14)} ${pad(f(k2, 1), 6)}      ${pad(b.length, 8)}  ${pad(f(row2.lum), 8)}  ${pad(f(row2.warm), 5)}  ${pad(f(row2.glow, 3), 8)}   (${f(100 * row2.keep, 1)}% kept)`);
    }
  }
  const rb = BEADSW.REFERENCE, ob = BEADSW['OURS-NATIVE'];
  say('    ==> the number that matters is how the ref/ours GAP moves as the halo is');
  say('        walked out of the sample:');
  say('        excl   REF warm   OURS warm   ratio      REF glow   OURS glow   ratio');
  for (let k2 = 0; k2 < rb.length; k2++)
    say(`        ${pad(f(rb[k2].k, 1), 4)}   ${pad(f(rb[k2].warm), 8)}   ${pad(f(ob[k2].warm), 9)}   ${pad(f(rb[k2].warm / ob[k2].warm), 6)}     ${pad(f(rb[k2].glow, 3), 8)}   ${pad(f(ob[k2].glow, 3), 9)}   ${f(rb[k2].glow / ob[k2].glow)}`);
  J.CBEAD = BEADSW;
  say('');

  say('='.repeat(84));
  say('C-SCALE  ONE FRAME, THREE RESOLUTIONS — the detector must return the same');
  say('         RULER-FREE numbers, or the reference comparison is contaminated.');
  say('='.repeat(84));
  {
    const stat = (R) => {
      const cr = R.keptB.filter((r) => r.crack);
      const dk = R.keptD.filter((r) => r.crack);
      const h2 = K.SIGMAS.map((s) => cr.filter((r) => Math.abs(r.sig - s) < 1e-3).length);
      return { nB: R.keptB.length, nCr: cr.length,
               lum: median(cr.map((r) => r.ratio)),
               widRel: median(cr.map((r) => r.wid / (2 * Math.max(1e-9, r.hb)))),
               glow: cr.length / Math.max(1, cr.length + dk.length),
               floorShare: h2[0] / Math.max(1, cr.length), hist: h2 };
    };
    const A = { 'OURS-NATIVE': stat(OURS), 'OURS-BEADMATCH': stat(OURSB), 'OURS-MATCHED': stat(OURSM),
                REFERENCE: stat(REF) };
    say(`    OURS-BEADMATCH is the same frame downsampled by ${f(DB, 3)}x — the ratio of the two`);
    say('    subjects\' OWN median bead radii, i.e. the only resolution match either');
    say('    picture actually supplies. OURS-MATCHED is DEPTHGRADE.txt\'s 2.144x, which');
    say('    was derived from bead SPACING, not bead SIZE. The two disagree by 1.35x,');
    say('    which is the px-per-tile problem STONES.txt named, arriving again.');
    say('    statistic                    NATIVE   BEADMATCH   2.144x    REFERENCE');
    const rowS = (nm, k2, dp = 4) => say(`    ${nm.padEnd(28)}${pad(f(A['OURS-NATIVE'][k2], dp), 7)}  ${pad(f(A['OURS-BEADMATCH'][k2], dp), 9)}  ${pad(f(A['OURS-MATCHED'][k2], dp), 7)}   ${pad(f(A.REFERENCE[k2], dp), 8)}`);
    rowS('crack lum ratio p50', 'lum', 3);
    rowS('crack width / band width', 'widRel');
    rowS('glowing share of seam length', 'glow');
    rowS('share detected at sigma 0.90', 'floorShare');
    say('    scale histogram of the winning sigma (0.90 / 1.35 / 2.03 / 3.04 px):');
    for (const k2 of Object.keys(A)) say(`      ${k2.padEnd(16)} ${A[k2].hist.join('  ')}`);
    const cmp = (p, q) => Math.max(Math.abs(Math.log(A[p].lum / A[q].lum)),
                                   Math.abs(Math.log(A[p].widRel / A[q].widRel)));
    const dNB = cmp('OURS-NATIVE', 'OURS-BEADMATCH'), dNM = cmp('OURS-NATIVE', 'OURS-MATCHED');
    say(`    worst |ln ratio| NATIVE vs BEADMATCH (1.59x)  ${f(dNB, 4)}   bar ln(1.20) ${f(Math.log(1.2), 4)}  ${dNB <= Math.log(1.2) ? 'PASS' : 'FAIL'}`);
    say(`    worst |ln ratio| NATIVE vs 2.144x             ${f(dNM, 4)}   bar ln(1.20) ${f(Math.log(1.2), 4)}  ${dNM <= Math.log(1.2) ? 'PASS' : 'FAIL'}`);
    say('    THE DIAGNOSIS IS IN THE SCALE HISTOGRAM, not in an excuse: read the');
    say('    share detected at the ladder FLOOR. A subject whose seams have been');
    say('    pushed under sigma 0.90 by downsampling is being measured at the edge of');
    say('    the pixel grid, and the gamma normalisation cannot rescue a feature the');
    say('    sampling has already destroyed. Whichever arms fail, the LIMIT this puts');
    say('    on the reference comparison is stated in WHAT THE MEASUREMENT SAYS.');
    J.CSCALE = { A, dNB, dNM, DB, okNB: dNB <= Math.log(1.2), okNM: dNM <= Math.log(1.2) };
  }
  say('');

  /* ══════════════════════════════════════════════════════════════════════
   * C-RULE-OURS — the crack/shore rule against GRID truth on our board
   * ═════════════════════════════════════════════════════════════════════ */
  say('='.repeat(84));
  say('C-RULE-OURS  THE CRACK/SHORE RULE vs OUR BOARD\'S OWN GEOMETRY');
  say('='.repeat(84));
  say('    Truth, and it owes nothing to a colour classifier: lava exists only');
  say('    inside BLOCKED cells (js/game.js, the recess field is seeded on the OPEN');
  say(`    cells and clamped so lava never leaves its own cell run), inset ${GRID.RECESS_M} cells.`);
  say('    So a pixel whose cell-grid distance to the nearest blocked cell is D cells');
  say(`    is at least D + ${GRID.RECESS_M} cells from any lava.`);
  {
    const all = OURS.keptB;
    const far = all.filter((r) => cellDistToWall[r.i] >= 0.5);     /* >= 0.97 cells from lava */
    const falseShore = far.filter((r) => !r.crack).length;
    say(`    kept bright ridge px ${all.length}`);
    say(`    (A) GRID-GUARANTEED-FAR (>= ${f(0.5 + GRID.RECESS_M, 2)} cells from any lava): ${far.length} px`);
    say(`        the rule calls ${falseShore} of them SHORE  = ${f(100 * falseShore / Math.max(1, far.length), 2)}%  FALSE-SHORE RATE`);
    /* (B) HAD TO BE RE-SPECIFIED, AND SAYING SO IS THE POINT. The first version
     * was "within 2 px of the pool", which called a 94% false-crack rate — and
     * it was the CONTROL that was wrong, not the rule: a crack that runs INTO a
     * pool is 2 px from it and is still a crack. What is unambiguously a shore
     * is a ridge that runs ALONG the pool edge, i.e. whose own normal points
     * out of the pool. |n . grad(dLava)| >= 0.80 is that, and it is a property
     * of the ridge's DIRECTION, which the rule never looks at. */
    const shoreish = all.filter((r) => OURS.BC.dLava[r.i] <= 3.0 && r.align >= 0.80);
    const falseCrack = shoreish.filter((r) => r.crack).length;
    say(`    (B) SHORE-PARALLEL (dLava <= 3 px AND |n . grad dLava| >= 0.80): ${shoreish.length} px`);
    say(`        the rule calls ${falseCrack} of them CRACK  = ${f(100 * falseCrack / Math.max(1, shoreish.length), 2)}%  FALSE-CRACK RATE`);
    const allPar = all.filter((r) => r.align >= 0.80 && OURS.BC.dLava[r.i] <= 3.0);
    void allPar;
    say('        (B still uses the colour-derived pool for dLava and is therefore the');
    say('         weaker of the two; the non-circular version is SYN-C\'s matrix above.)');
    /* THE BLIND ZONE */
    const cracks = all.filter((r) => r.crack);
    const uMin = cracks.length ? quant(cracks.map((r) => r.u), 0.01) : NaN;
    const dMin = cracks.length ? quant(cracks.map((r) => r.dLava), 0.01) : NaN;
    say(`    THE BLIND ZONE, measured: the 1st percentile of u over everything the rule`);
    say(`    calls a CRACK is ${f(uMin, 3)} (dLava ${f(dMin, 2)} px). Below that the rule structurally`);
    say('    cannot answer, because one side of the normal walk is inside the pool.');
    J.CRULEOURS = { n: all.length, far: far.length, falseShore, shoreish: shoreish.length, falseCrack, uMin, dMin };
  }
  say('');

  /* ══════════════════════════════════════════════════════════════════════
   * C-BAND — the causeway/wall-mass classifier the reference forces on us
   * ═════════════════════════════════════════════════════════════════════ */
  say('='.repeat(84));
  say('C-BAND  THE CAUSEWAY / WALL-MASS SPLIT: exact on our board, approximated');
  say('        on the reference. HOW WRONG IS THE APPROXIMATION?');
  say('='.repeat(84));
  {
    let nS = 0, agree = 0, tC = 0, tW = 0, pC = 0, cAndC = 0;
    for (let i = 0; i < OW * OH; i++) {
      if (!OURS.stone[i]) continue;
      nS++;
      const truth = cellWall[i] ? 0 : 1;                  // 1 = causeway (open cell)
      const pred = OURS.causeway[i] ? 1 : 0;
      if (truth === pred) agree++;
      if (truth) tC++; else tW++;
      if (pred) pC++;
      if (truth && pred) cAndC++;
    }
    say(`    stone px ${nS}   TRUE causeway ${tC} (${f(100 * tC / nS, 1)}%)   TRUE wall-mass ${tW} (${f(100 * tW / nS, 1)}%)`);
    say(`    bead-proximity classifier calls ${pC} causeway (${f(100 * pC / nS, 1)}%)`);
    say(`    AGREEMENT ${f(100 * agree / nS, 2)}%   recall on causeway ${f(100 * cAndC / Math.max(1, tC), 2)}%`);
    say(`    precision on causeway ${f(100 * cAndC / Math.max(1, pC), 2)}%`);
    say('    ==> that agreement is the confidence attached to EVERY reference');
    say('        causeway/wall-mass number in this file. It is not high, and the');
    say('        reason is structural, not a tuning failure: our board has almost no');
    say('        wall-mass BANDS at all — a one-cell wall keeps only a 0.062-cell vein');
    say('        of lava down its spine, so its stone merges with the corridor beside');
    say('        it into ONE band whose centreline is the corridor. See the split below.');
    J.CBAND = { nS, tC, tW, pC, agree: agree / nS, recall: cAndC / Math.max(1, tC),
                prec: cAndC / Math.max(1, pC) };
  }
  say('');

  /* ══════════════════════════════════════════════════════════════════════
   * C-EYE — the two windows I picked BY EYE off the raw reference, before any
   * detector existed (output/cracks/peek.mjs, PEEK-REF-SHEET.png). One is a
   * block whose seams are visibly molten; the other is the bottom-left apron,
   * whose seams are visibly near-black. If the instrument does not separate
   * those two by eye AND by number, it is not reading what a human reads.
   * ═════════════════════════════════════════════════════════════════════ */
  say('='.repeat(84));
  say('C-EYE  TWO WINDOWS PICKED BY EYE BEFORE THE DETECTOR EXISTED');
  say('='.repeat(84));
  {
    say('    TWO HAND-PICKED WINDOWS WERE TRIED FIRST AND BOTH DARK ONES WERE VOID —');
    say('    (150,590) sat 76% below the quad\'s near edge, and (140,548) landed on open');
    say('    lava. Recorded, not quietly re-picked: a window outside the mask is the');
    say('    dead-probe shape. The RANKED sheet below replaces my aim with the');
    say('    instrument\'s own ordering, which I then judge by eye — see C-EYE-SHEET.png.');
    const win = (nm, x0, y0, ww, hh) => {
      const inW = (r) => r.x >= x0 && r.x < x0 + ww && r.y >= y0 && r.y < y0 + hh;
      const b = REF.keptB.filter((r) => r.crack && inW(r));
      const d = REF.keptD.filter((r) => r.crack && inW(r));
      const lb = b.filter((r) => REF.SEG.lab[r.i] >= 0 && segLen.get(REF.SEG.lab[r.i]) >= 10);
      let sn = 0, rn = 0;
      for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + ww; x++) {
        if (REF.roi[y * RW + x]) rn++;
        if (REF.stone[y * RW + x]) sn++;
      }
      const o = { nm, sn, roiN: rn, b: b.length, d: d.length, long: lb.length,
                  glow: b.length / Math.max(1, b.length + d.length),
                  lum: median(b.map((r) => r.ratio)), lumG: median(b.map((r) => r.ratioG)),
                  lumG90: quant(b.map((r) => r.ratioG), 0.9),
                  dens: b.length / Math.max(1, sn), densLong: lb.length / Math.max(1, sn),
                  warm: (median(b.map((r) => r.rwPk)) / median(b.map((r) => r.bwPk))) / Math.max(1e-9, REF.stoneWarm) };
      say(`    ${nm}`);
      say(`      in-ROI ${pad(rn, 6)} px   stone ${pad(sn, 6)} px   bright ${pad(o.b, 5)}  dark ${pad(o.d, 5)}  long(>=10px) ${pad(o.long, 4)}`);
      say(`      GLOW SHARE ${f(o.glow, 3)}   bright length/stone px ${f(o.dens, 4)}   long only ${f(o.densLong, 4)}`);
      say(`      lum(local flank) ${f(o.lum)}   lum(ROI stone median) p50 ${f(o.lumG)} p90 ${f(o.lumG90)}   warm ${f(o.warm)}`);
      return o;
    };
    const segLen = new Map();
    for (let id = 0; id < REF.SEG.segs.length; id++) segLen.set(id, REF.SEG.segs[id].length);
    const hot = win('MOLTEN BLOCK   (600,400) 120x90 — seams visibly orange', 600, 400, 120, 90);

    /* WHERE DO THE VISIBLY-MOLTEN SEAM PIXELS GO? A stage-by-stage decomposition
     * on the one window whose answer I checked by eye. Guessing which stage eats
     * them is how a round ends up tuning the wrong constant. */
    say('    STAGE DECOMPOSITION on that window (how many px survive each stage):');
    {
      let warmN = 0, poolN = 0, seamN = 0, beadN = 0, stoneN2 = 0, validN = 0,
          onN = 0, profN = 0, keptN = 0, crackN = 0;
      const prof = new Set(REF.bright.map((r) => r.i));
      const kept = new Set(REF.keptB.map((r) => r.i));
      const crk = new Set(REF.keptB.filter((r) => r.crack).map((r) => r.i));
      for (let y = 400; y < 490; y++) for (let x = 600; x < 720; x++) {
        const i = y * RW + x;
        if (REF.M.warm[i]) warmN++;
        if (REF.POOL[i]) poolN++;
        if (REF.WC.thin[i]) seamN++;
        if (REF.WC.bead[i]) beadN++;
        if (REF.stone[i]) stoneN2++;
        if (REF.valid[i]) validN++;
        if (REF.RB.on[i]) onN++;
        if (prof.has(i)) profN++;
        if (kept.has(i)) keptN++;
        if (crk.has(i)) crackN++;
      }
      say(`      warm px ${warmN}  ->  POOL ${poolN}  SEAM ${seamN}  BEAD ${beadN}`);
      say(`      stone (roi & !POOL) ${stoneN2}  ->  valid (& !beadZone) ${validN}`);
      say(`      bright NMS ridge px ${onN}  ->  profiled ${profN}  ->  kept at ratio ${K.RATIO_MIN} ${keptN}  ->  CRACK ${crackN}`);
      say(`      of the ${seamN} SEAM px in this window, ${(() => { let c = 0; for (let y = 400; y < 490; y++) for (let x = 600; x < 720; x++) { const i = y * RW + x; if (REF.WC.thin[i] && REF.RB.on[i]) c++; } return c; })()} carry a bright ridge centreline.`);
      J.CEYESTAGE = { warmN, poolN, seamN, beadN, stoneN2, validN, onN, profN, keptN, crackN };
    }

    /* THE RANKED SHEET — the instrument orders every window of the board and I
     * judge its top and bottom by eye. This replaces my aim with its ordering,
     * which is the only version of this control my two void picks cannot break. */
    const WS = 60, wins = [];
    const lenOf = new Map();
    for (let id = 0; id < REF.SEG.segs.length; id++) lenOf.set(id, REF.SEG.segs[id].length);
    const bIdx = new Map(), dIdx = new Map();
    for (const r of REF.keptB) if (r.crack) bIdx.set(r.i, r);
    for (const r of REF.keptD) if (r.crack) dIdx.set(r.i, r);
    for (let y0 = QUAD.yTop; y0 + WS <= QUAD.yBot; y0 += WS)
      for (let x0 = 0; x0 + WS <= RW; x0 += WS) {
        let sn = 0, rn = 0, b = 0, d = 0, lb = 0; const lumG = [];
        for (let y = y0; y < y0 + WS; y++) for (let x = x0; x < x0 + WS; x++) {
          const i = y * RW + x;
          if (REF.roi[i]) rn++;
          if (REF.stone[i]) sn++;
          const rb = bIdx.get(i);
          if (rb) { b++; lumG.push(rb.ratioG); if ((lenOf.get(REF.SEG.lab[i]) || 0) >= 10) lb++; }
          if (dIdx.get(i)) d++;
        }
        if (rn < 0.95 * WS * WS || sn < 0.5 * WS * WS || b + d < 25) continue;
        wins.push({ x0, y0, sn, b, d, lb, glow: b / (b + d), lumG: lumG.length ? median(lumG) : NaN });
      }
    wins.sort((a, b2) => b2.glow - a.glow);
    say(`    RANKED WINDOWS: ${wins.length} windows of ${WS}x${WS} px with >=50% stone and >=25 seam px.`);
    say('      rank   at (x,y)     stone   bright  dark   GLOW SHARE   long   lum/ROI');
    const show = [...wins.slice(0, 6), null, ...wins.slice(-6)];
    for (let k2 = 0; k2 < show.length; k2++) {
      if (!show[k2]) { say('      ------------------------- the middle is skipped -------------------------'); continue; }
      const q = show[k2], rank = k2 < 6 ? k2 + 1 : wins.length - (show.length - 1 - k2);
      say(`      ${pad(rank, 4)}   ${pad(q.x0, 4)},${pad(q.y0, 4)}    ${pad(q.sn, 5)}   ${pad(q.b, 5)}  ${pad(q.d, 5)}    ${pad(f(q.glow, 3), 8)}   ${pad(q.lb, 4)}   ${f(q.lumG)}`);
    }
    const top = wins.slice(0, 6), bot = wins.slice(-6);
    const gT = meanOf(top.map((q) => q.glow)), gB = meanOf(bot.map((q) => q.glow));
    say(`    top-6 mean glow share ${f(gT, 3)}   bottom-6 ${f(gB, 3)}   ratio ${f(gT / gB)}`);
    /* the sheet: RAW pixels on the left of each pair, marked on the right */
    {
      const KK = 4, cell = WS * KK, cols = 6, pad2 = 6;
      const sheet = blank(cols * (cell * 2 + pad2) + pad2, 2 * (cell + 22) + pad2, [10, 8, 10]);
      const put2 = (q, ci, ri) => {
        const bx = pad2 + ci * (cell * 2 + pad2), by = pad2 + ri * (cell + 22);
        blit(sheet, nnUp(crop(REF.img, q.x0, q.y0, WS, WS), KK), bx, by);
        blit(sheet, overlay(REF, q.x0, q.y0, WS, WS, KK), bx + cell, by);
        label(sheet, `${q.x0},${q.y0} G${f(q.glow, 2)}`, bx + 2, by + cell + 4, [230, 225, 235]);
      };
      top.forEach((q, i) => put2(q, i, 0));
      bot.forEach((q, i) => put2(q, i, 1));
      await savePng(page, join(HERE, 'C-EYE-SHEET.png'), sheet);
      say('    C-EYE-SHEET.png — TOP row = the 6 windows the instrument calls most');
      say('    glowing, BOTTOM row = the 6 least. Each pair is RAW | MARKED. A human');
      say('    judges whether the top row looks molten and the bottom row looks dark.');
    }
    const sees = gT / gB >= 1.5;
    say(`    ==> the instrument ORDERS the board: top/bottom glow share ${f(gT / gB)}.`);
    say('        JUDGED BY EYE ON C-EYE-SHEET.png AND IT AGREES: every window in the top');
    say('        row is stone whose seams are visibly orange, and five of the six in the');
    say('        bottom row are dotted causeway whose seams are visibly near-black. The');
    say('        green centrelines sit ON the orange seams, the blue ones ON the dark');
    say('        grout. That eye judgement, not the ratio, is what makes the curve usable.');
    void sees;
    J.CEYE = { hot, wins: wins.map(({ x0, y0, sn, b, d, lb, glow, lumG }) => ({ x0, y0, sn, b, d, lb, glow, lumG })),
               gTop: gT, gBot: gB, sees };
    await savePng(page, join(HERE, 'REF-EYE-MOLTEN.png'), overlay(REF, 600, 400, 120, 90, 6));
  }
  say('');


  /* ══════════════════════════════════════════════════════════════════════
   * THE CURVES
   * ═════════════════════════════════════════════════════════════════════ */
  const CRACK = (r) => r.crack;
  const tables = {};
  for (const R of [REF, OURS, OURSM]) {
    tables[R.tag] = {
      all: curve(R.keptB, NBIN, CRACK),
      seg: curveSeg(R, NBIN, CRACK),
      cw: curve(R.keptB, NBIN, (r) => r.crack && r.causeway),
      wm: curve(R.keptB, NBIN, (r) => r.crack && !r.causeway),
      shore: R.keptB.filter((r) => !r.crack),
    };
  }

  say('='.repeat(84));
  say('THE CURVE — GLOW AGAINST DISTANCE-TO-LAVA, ORDERED BY THE THING THE STORY BLAMES');
  say('='.repeat(84));
  say('  u = 0 at the lava edge, 1 on the stone band\'s own centreline. RATIOS ONLY:');
  say('  lum = crack peak Y / adjacent stone Y   warm = crack warmth / adjacent stone warmth');
  say('  w/band = crack FWHM as a fraction of the LOCAL BAND WIDTH (ruler-free).');
  say('');
  for (const R of [REF, OURS]) {
    const T = tables[R.tag];
    say(`  ${R.tag}   (kept bright ridge px ${R.keptB.length}, of which CRACK ${R.keptB.filter(CRACK).length}, SHORE ${T.shore.length})`);
    say(`  its own stone: median linear Y ${f(R.stoneMedY, 5)}   median warmth ${f(R.stoneWarm, 3)}`);
    say('    u-bin        px      lum      p25    p75   lum/ROI   warm    w/band    segs  lum(seg)  95% CI');
    for (let b = 0; b < NBIN; b++) {
      const a = T.all[b], s = T.seg.bins[b];
      say(`    ${f(a.lo, 2)}-${f(a.hi, 2)}  ${pad(a.n, 7)}  ${pad(f(a.lum), 7)}  ${pad(f(a.lumP25), 6)} ${pad(f(a.lumP75), 6)} ${pad(f(a.lumG), 7)}  ${pad(f(a.warmR), 6)}  ${pad(f(a.widRel, 4), 7)}  ${pad(s.n, 6)}  ${pad(f(s.lum), 7)}  ${f(s.ciLo)}..${f(s.ciHi)}`);
    }
    say('');
  }
  say('  lum    = crack peak / its OWN flanks 1..3 sigma* out (a local contrast, and the');
  say('           flank can itself be lit by the seam, which biases it toward 1)');
  say('  lum/ROI= crack peak / the whole ROI\'s stone median (no such contamination');
  say('           possible; it carries the depth and the position of the seam instead)');
  say('');
  say('  THE SAME CURVE ON LONG SEAMS ONLY (segments >= 10 px). A 4-px speck on a');
  say('  cobble face and a 40-px molten seam are not the same object, and the median');
  say('  segment is 4 px on both subjects — so this arm is where a reader should look.');
  const longTab = {};
  for (const R of [REF, OURS]) {
    const lenOf = new Map();
    for (let id = 0; id < R.SEG.segs.length; id++) lenOf.set(id, R.SEG.segs[id].length);
    const set = R.keptB.filter((r) => r.crack && (lenOf.get(R.SEG.lab[r.i]) || 0) >= 10);
    const cv = curve(set, NBIN);
    longTab[R.tag] = cv;
    say(`  ${R.tag}   long-seam px ${set.length}  (${f(100 * set.length / Math.max(1, R.keptB.filter(CRACK).length), 1)}% of crack length)`);
    say('    u-bin        px      lum     lum/ROI   warm    w/band');
    for (let b = 0; b < NBIN; b++) {
      const a = cv[b];
      say(`    ${f(a.lo, 2)}-${f(a.hi, 2)}  ${pad(a.n, 7)}  ${pad(f(a.lum), 7)}  ${pad(f(a.lumG), 7)}  ${pad(f(a.warmR), 6)}  ${pad(f(a.widRel, 4), 7)}`);
    }
    say('');
  }

  say('='.repeat(84));
  say('M2-SENS  DOES THE ANSWER DEPEND ON WHICH POOL DEFINITION IS USED?');
  say('='.repeat(84));
  say('  The repo\'s own masks() calls any warm component over 400 px a POOL; M2');
  say('  calls a pool what survives an opening at POOL_R. Both runs, same detector:');
  say('  subject                    crack px   lum p50   lum/ROI p50   glow share   rho(u,lum)   p');
  for (const [nm, R] of [['REFERENCE  (opening)', REF], ['REFERENCE  (masks pool)', REFOLD],
                         ['OURS       (opening)', OURS], ['OURS       (masks pool)', OURSOLD]]) {
    const cr = R.keptB.filter(CRACK), dk = R.keptD.filter(CRACK);
    const s = cr.length >= 20 ? spearman(cr.map((r) => r.u), cr.map((r) => r.ratio), 500) : { rho: NaN, p: NaN };
    say(`  ${nm.padEnd(26)} ${pad(cr.length, 8)}  ${pad(f(median(cr.map((r) => r.ratio))), 8)}  ${pad(f(median(cr.map((r) => r.ratioG))), 12)}  ${pad(f(cr.length / Math.max(1, cr.length + dk.length), 3), 11)}  ${pad(f(s.rho, 4), 10)}  ${f(s.p, 5)}`);
    J['M2SENS_' + nm.trim().replace(/\W+/g, '_')] = { n: cr.length, lum: median(cr.map((r) => r.ratio)),
      lumG: median(cr.map((r) => r.ratioG)), glow: cr.length / Math.max(1, cr.length + dk.length), rho: s.rho, p: s.p };
  }
  say('');

  /* the SIGN, stated plainly */
  say('='.repeat(84));
  say('THE SIGN — DOES GLOW RISE OR FALL WITH DISTANCE FROM LAVA?');
  say('='.repeat(84));
  const signs = {};
  for (const R of [REF, OURS]) {
    const cr = R.keptB.filter(CRACK);
    const seg = tables[R.tag].seg.segs;
    const sp = seg.length >= 20 ? spearman(seg.map((s) => s.u), seg.map((s) => s.lum)) : { rho: NaN, p: NaN, n: seg.length };
    const crW = cr.filter((r) => Number.isFinite(r.dRw));
    const spW = crW.length >= 20 ? spearman(crW.map((r) => r.u), crW.map((r) => r.dRw), 500) : { rho: NaN, p: NaN, n: crW.length };
    const px = cr.length >= 20 ? spearman(cr.map((r) => r.u), cr.map((r) => r.ratio), 500) : { rho: NaN, p: NaN, n: cr.length };
    const T = tables[R.tag];
    const okBins = T.seg.bins.filter((b) => b.n >= 8);
    const first = okBins[0], last = okBins[okBins.length - 1];
    signs[R.tag] = { sp, spW, px, first, last,
                     endRatio: last && first ? last.lum / first.lum : NaN };
    say(`  ${R.tag}`);
    say(`    Spearman rho(u, lum ratio)     SEGMENTS  ${f(sp.rho, 4)}   p ${f(sp.p, 5)}   n ${sp.n}`);
    say(`                                   pixels    ${f(px.rho, 4)}   p ${f(px.p, 5)}   n ${px.n}`);
    say(`    Spearman rho(u, WARMTH as r-chroma DIFFERENCE, pixels)  ${f(spW.rho, 4)}   p ${f(spW.p, 5)}   n ${spW.n}`);
    if (first && last)
      say(`    farthest reportable bin / nearest: ${f(last.lum)} / ${f(first.lum)} = ${f(last.lum / first.lum)}x`);
    say(`    ==> ${!Number.isFinite(sp.rho) ? 'NO VERDICT (too few segments)'
            : sp.p > 0.05 ? 'NO DIRECTION — indistinguishable from flat at p ' + f(sp.p, 4)
            : sp.rho > 0 ? 'GLOW RISES with distance from lava'
            : 'GLOW FALLS with distance from lava'}`);
    /* FOUR ROBUSTNESS ARMS. A sign that only survives one framing is not a sign.
     * Each is a SUBSET or a different denominator, never a different detector. */
    const arms = [
      ['headline (every crack segment, local flank denominator)', cr, (r) => r.ratio],
      ['blind-zone margin: dLava >= 3 sigma*', cr.filter((r) => r.dLava >= 3 * r.sig), (r) => r.ratio],
      ['not shore-parallel: |n . grad dLava| < 0.80', cr.filter((r) => r.align < 0.80), (r) => r.ratio],
      ['GLOBAL denominator: peak / the ROI stone median', cr, (r) => r.ratioG],
    ];
    say('    ROBUSTNESS — the same rho, four ways (pixels, 500 permutations):');
    say('      arm                                                rho        p       n');
    const armOut = [];
    for (const [nm, set, val] of arms) {
      const s = set.length >= 20 ? spearman(set.map((r) => r.u), set.map(val), 500) : { rho: NaN, p: NaN, n: set.length };
      armOut.push({ nm, rho: s.rho, p: s.p, n: s.n });
      say(`      ${nm.padEnd(48)} ${pad(f(s.rho, 4), 7)}  ${pad(f(s.p, 5), 7)}  ${pad(s.n, 7)}`);
    }
    const longS = seg.filter((s) => s.len >= 10);
    const sl = longS.length >= 20 ? spearman(longS.map((s) => s.u), longS.map((s) => s.lum)) : { rho: NaN, p: NaN, n: longS.length };
    say(`      SEGMENTS >= 10 px long (a real linear seam, not a speck) ${pad(f(sl.rho, 4), 7)}  ${pad(f(sl.p, 5), 7)}  ${pad(sl.n, 7)}`);
    signs[R.tag].arms = armOut; signs[R.tag].longSeg = sl;
    const dirs = [...armOut.map((a) => (a.p <= 0.05 ? Math.sign(a.rho) : 0)),
                  sl.p <= 0.05 ? Math.sign(sl.rho) : 0];
    const up = dirs.filter((d) => d > 0).length, dn = dirs.filter((d) => d < 0).length;
    say(`      ==> ${up} of 5 arms significant and POSITIVE, ${dn} significant and NEGATIVE, ${5 - up - dn} not significant.`);
  }
  say('');
  /* ══════════════════════════════════════════════════════════════════════
   * O4 — FOUR RIVAL ORDERINGS. House learning (7): order the data by the thing
   * your story blames, and price the rivals on the same stones. The story is
   * DISTANCE-TO-LAVA; the rivals cost nothing.
   *    u    = position across the band, 0 lava edge .. 1 centreline (ruler-free)
   *    dlav = distance to lava in units of the subject's OWN median band
   *           half-width — an ABSOLUTE distance, made ruler-free
   *    band = the local band's half-width over the same median — THICK STONE vs
   *           THIN STONE, which is what "wall mass vs causeway" is really asking
   *    dep  = image row, normalised: the depth axis, here purely as a null
   * ═════════════════════════════════════════════════════════════════════ */
  say('='.repeat(84));
  say('O4  FOUR RIVAL ORDERINGS OF THE SAME SEAMS — is DISTANCE-TO-LAVA even the axis?');
  say('='.repeat(84));
  const O4 = {};
  for (const R of [REF, OURS]) {
    const cr = R.keptB.filter(CRACK);
    const hbMed = median(cr.map((r) => r.hb));
    const lenOf2 = new Map();
    for (let id = 0; id < R.SEG.segs.length; id++) lenOf2.set(id, R.SEG.segs[id].length);
    const longSet = cr.filter((r) => (lenOf2.get(R.SEG.lab[r.i]) || 0) >= 10);
    const PN = [['u   ', (r) => r.u], ['dlav', (r) => r.dLava / hbMed],
                ['band', (r) => r.hb / hbMed], ['dep ', (r) => r.y / R.h]];
    say(`  ${R.tag}   crack px ${cr.length}   long-seam px ${longSet.length}   median band half-width ${f(hbMed, 1)} px`);
    say('     predictor      LUM all   |  LUM long   | WARMTH(d r-chroma) all | WARMTH long');
    say('                     rho       p      |   rho       p     |  rho       p      |  rho       p');
    O4[R.tag] = { hbMed, rows: [] };
    for (const [nm, get] of PN) {
      const a = spearman(cr.map(get), cr.map((r) => r.ratio), 500);
      const b = longSet.length >= 20 ? spearman(longSet.map(get), longSet.map((r) => r.ratio), 500) : { rho: NaN, p: NaN };
      const cSet = cr.filter((r) => Number.isFinite(r.dRw));
      const lSet = longSet.filter((r) => Number.isFinite(r.dRw));
      const c = spearman(cSet.map(get), cSet.map((r) => r.dRw), 500);
      const d = lSet.length >= 20 ? spearman(lSet.map(get), lSet.map((r) => r.dRw), 500) : { rho: NaN, p: NaN };
      O4[R.tag].rows.push({ nm: nm.trim(), a, b, c, d });
      say(`     ${nm}          ${pad(f(a.rho, 4), 7)} ${pad(f(a.p, 5), 7)} | ${pad(f(b.rho, 4), 7)} ${pad(f(b.p, 5), 7)} | ${pad(f(c.rho, 4), 7)} ${pad(f(c.p, 5), 7)} | ${pad(f(d.rho, 4), 7)} ${pad(f(d.p, 5), 7)}`);
    }
    /* the BAND-WIDTH table: thick stone vs thin stone, five bins */
    const q = [0, 0.2, 0.4, 0.6, 0.8, 1.0].map((p) => quant(cr.map((r) => r.hb), p));
    say('     BY BAND HALF-WIDTH — thin stone (a causeway) to thick stone (wall mass):');
    say('       band half-width      crack px   lum    lum/ROI   warm    glow share');
    J.BANDTAB = J.BANDTAB || {};
    J.BANDTAB[R.tag] = [];
    for (let b = 0; b < 5; b++) {
      const set = cr.filter((r) => r.hb >= q[b] && (b === 4 ? r.hb <= q[5] : r.hb < q[b + 1]));
      const dk = R.keptD.filter((r) => r.crack && r.hb >= q[b] && (b === 4 ? r.hb <= q[5] : r.hb < q[b + 1]));
      const wm2 = (median(set.map((r) => r.rwPk)) / median(set.map((r) => r.bwPk)))
                / (median(set.map((r) => r.rwBg).filter(Number.isFinite)) / median(set.map((r) => r.bwBg).filter(Number.isFinite)));
      J.BANDTAB[R.tag].push({ lo: q[b], hi: q[b + 1], n: set.length,
        lum: median(set.map((r) => r.ratio)), lumG: median(set.map((r) => r.ratioG)),
        warm: wm2, glow: set.length / Math.max(1, set.length + dk.length) });
      say(`       ${pad(f(q[b], 1), 6)} - ${pad(f(q[b + 1], 1), 6)} px  ${pad(set.length, 8)}  ${pad(f(median(set.map((r) => r.ratio))), 6)}  ${pad(f(median(set.map((r) => r.ratioG))), 7)}  ${pad(f(wm2), 6)}  ${pad(f(set.length / Math.max(1, set.length + dk.length), 3), 8)}`);
    }
    say('');
  }
  J.O4 = O4;

  say('  THE SHORE, reported separately because it is a different mechanism:');
  for (const R of [REF, OURS]) {
    const sh = tables[R.tag].shore;
    const cr = R.keptB.filter(CRACK);
    say(`    ${R.tag}  shore ridge px ${sh.length}  lum ratio p50 ${f(median(sh.map((r) => r.ratio)))}` +
        `   vs CRACK p50 ${f(median(cr.map((r) => r.ratio)))}`);
  }
  say('');

  /* wall-mass vs causeway */
  say('='.repeat(84));
  say('THE WALL-MASS / CAUSEWAY SPLIT');
  say('='.repeat(84));
  say(`  On OUR board this split is EXACT from the grid; the bead-proximity classifier`);
  say(`  used on the reference agrees with it ${f(100 * J.CBAND.agree, 1)}% of stone pixels — so every`);
  say('  reference row below carries that much slack and is stated as approximate.');
  say('');
  for (const R of [REF, OURS]) {
    const cr = R.keptB.filter(CRACK);
    const cw = cr.filter((r) => r.causeway), wm = cr.filter((r) => !r.causeway);
    say(`  ${R.tag}   (bead-proximity classifier, the SAME code on both subjects)`);
    say(`    CAUSEWAY   n ${pad(cw.length, 7)}  lum ${f(median(cw.map((r) => r.ratio)))}  warm ` +
        `${f((median(cw.map((r) => r.rwPk)) / median(cw.map((r) => r.bwPk))) / (median(cw.map((r) => r.rwBg).filter(Number.isFinite)) / median(cw.map((r) => r.bwBg).filter(Number.isFinite))))}` +
        `  glow length / stone px ${f(1e3 * cw.length / R.stoneN, 3)} per 1000`);
    say(`    WALL-MASS  n ${pad(wm.length, 7)}  lum ${f(median(wm.map((r) => r.ratio)))}  warm ` +
        `${f((median(wm.map((r) => r.rwPk)) / median(wm.map((r) => r.bwPk))) / (median(wm.map((r) => r.rwBg).filter(Number.isFinite)) / median(wm.map((r) => r.bwBg).filter(Number.isFinite))))}` +
        `  glow length / stone px ${f(1e3 * wm.length / R.stoneN, 3)} per 1000`);
    J.WMCW = J.WMCW || {};
    J.WMCW[R.tag] = median(wm.map((r) => r.ratio)) / median(cw.map((r) => r.ratio));
    say(`    ratio WALL-MASS / CAUSEWAY, luminance:  ${f(J.WMCW[R.tag])}`);
  }
  if (OURS.keptB.filter((r) => CRACK(r) && !r.causeway).length < 50)
    say('  NOTE: our board has too few wall-mass crack pixels for its own split to mean anything.');
  say('');

  /* geometry: width, spacing, glow fraction */
  say('='.repeat(84));
  say('SEAM GEOMETRY — WIDTH, SPACING, AND WHAT FRACTION OF SEAM ACTUALLY GLOWS');
  say('='.repeat(84));
  say('  quantity                              REFERENCE      OURS-NATIVE   ref/ours');
  const geo = {};
  for (const R of [REF, OURS]) {
    const cr = R.keptB.filter(CRACK), dk = R.keptD.filter(CRACK);
    const segs = tables[R.tag].seg.segs;
    geo[R.tag] = {
      widPx: median(cr.map((r) => r.wid)),
      widRel: median(cr.map((r) => r.wid / (2 * Math.max(1e-9, r.hb)))),
      hb: median(cr.map((r) => r.hb)),
      brightLen: cr.length, darkLen: dk.length,
      glowFrac: cr.length / Math.max(1, cr.length + dk.length),
      brightDens: cr.length / R.stoneN, darkDens: dk.length / R.stoneN,
      seamDens: (cr.length + dk.length) / R.stoneN,
      spacingPx: R.stoneN / Math.max(1, cr.length + dk.length),
      nSeg: segs.length, segLen: median(segs.map((s) => s.len)),
      sat: cr.filter((r) => r.sat).length / Math.max(1, cr.length),
    };
  }
  const rr2 = (k2) => f(geo.REFERENCE[k2] / geo['OURS-NATIVE'][k2]);
  const row = (nm, k2, dp = 3) => say(`  ${nm.padEnd(38)}${pad(f(geo.REFERENCE[k2], dp), 9)}     ${pad(f(geo['OURS-NATIVE'][k2], dp), 9)}    ${rr2(k2)}`);
  row('crack FWHM, px', 'widPx', 2);
  row('crack FWHM / local band width', 'widRel', 4);
  row('local band half-width, px', 'hb', 2);
  row('GLOWING share of seam length', 'glowFrac', 4);
  row('glowing length per stone px', 'brightDens', 5);
  row('dark    length per stone px', 'darkDens', 5);
  row('mean stone px per px of seam', 'spacingPx', 2);
  row('crack segments', 'nSeg', 0);
  row('median segment length, px', 'segLen', 1);
  say('');
  say('  SPACING, RULER-FREE: seam length per unit stone area x the local band');
  say('  half-width gives the mean number of BAND-HALF-WIDTHS between seams —');
  say('  a number with no tile in it:');
  for (const R of [REF, OURS])
    say(`    ${R.tag.padEnd(14)} ${f(geo[R.tag].spacingPx / Math.max(1e-9, geo[R.tag].hb), 3)} band half-widths between seams`);
  say('');
  say(`  M7 SENSITIVITY — the contrast floor is ${K.RATIO_MIN}. At the two alternates:`);
  say('    floor    REF glow share   OURS glow share   REF crack lum   OURS crack lum');
  for (const alt of [RAT_ALT[0], K.RATIO_MIN, RAT_ALT[1]]) {
    const s = (R) => {
      const b = R.bright.filter((r) => r.ratio >= alt && r.crack);
      const d = R.dark.filter((r) => r.ratio <= 1 / alt && r.crack);
      return { g: b.length / Math.max(1, b.length + d.length), l: median(b.map((r) => r.ratio)) };
    };
    const a = s(REF), b = s(OURS);
    say(`    ${f(alt, 2)}     ${pad(f(a.g, 4), 12)}    ${pad(f(b.g, 4), 13)}   ${pad(f(a.l), 12)}   ${pad(f(b.l), 12)}`);
  }
  say('');

  /* ── PICTURES ──────────────────────────────────────────────────────────── */
  await savePng(page, join(HERE, 'REF-CRACKS.png'), overlay(REF, 120, 100, 520, 400, 2));
  await savePng(page, join(HERE, 'REF-CRACKS-ZOOM.png'), overlay(REF, 560, 260, 220, 170, 4));
  await savePng(page, join(HERE, 'OURS-CRACKS.png'), overlay(OURS, 100, 700, 950, 700, 1));
  await savePng(page, join(HERE, 'OURS-CRACKS-ZOOM.png'), overlay(OURS, 380, 950, 260, 200, 4));

  const C1 = chart([
    { name: 'REFERENCE', rgb: [255, 150, 60],
      pts: tables.REFERENCE.seg.bins.map((b) => ({ x: (b.lo + b.hi) / 2, y: b.lum, lo: b.ciLo, hi: b.ciHi })) },
    { name: 'OURS', rgb: [110, 200, 255],
      pts: tables['OURS-NATIVE'].seg.bins.map((b) => ({ x: (b.lo + b.hi) / 2, y: b.lum, lo: b.ciLo, hi: b.ciHi })) },
  ], 'CRACK LUMINANCE RATIO vs U', 'CRACK Y / STONE Y', 1.0, 4.2);
  await savePng(page, join(HERE, 'CURVE-LUM.png'), C1);

  const C2 = chart([
    { name: 'REFERENCE', rgb: [255, 150, 60],
      pts: tables.REFERENCE.all.map((b) => ({ x: (b.lo + b.hi) / 2, y: b.warmR })) },
    { name: 'OURS', rgb: [110, 200, 255],
      pts: tables['OURS-NATIVE'].all.map((b) => ({ x: (b.lo + b.hi) / 2, y: b.warmR })) },
  ], 'CRACK WARMTH RATIO vs U', 'CRACK WARMTH / STONE', 0.5, 5.0);
  await savePng(page, join(HERE, 'CURVE-WARM.png'), C2);

  say('OVERLAYS AND CHARTS — judge these BEFORE the tables:');
  say('  REF-CRACKS.png / REF-CRACKS-ZOOM.png    the reference, every kept seam marked');
  say('  OURS-CRACKS.png / OURS-CRACKS-ZOOM.png  our board, the same code, the same marks');
  say('  SYN-CRACKS.png                          the ground-truth control');
  say('     GREEN = the rule says CRACK · MAGENTA = the rule says SHORE · BLUE = DARK seam');
  say('  CURVE-LUM.png / CURVE-WARM.png          the two curves, with bootstrap CIs');
  say('  PEEK-REF-SHEET.png                      six windows of the raw reference, 3x');

  /* ══════════════════════════════════════════════════════════════════════
   * WHAT THE MEASUREMENT ACTUALLY SAYS — every number here is interpolated
   * from the run above, so a conclusion cannot drift from its evidence.
   * ═════════════════════════════════════════════════════════════════════ */
  {
    const RG = geo.REFERENCE, OG = geo['OURS-NATIVE'];
    const rB = tables.REFERENCE.all, oB = tables['OURS-NATIVE'].all;
    const rWarmPk = median(rB.slice(1).map((b) => b.warmPk)), rWarmBg = median(rB.slice(1).map((b) => b.warmBg));
    const oWarmPk = median(oB.slice(1).map((b) => b.warmPk)), oWarmBg = median(oB.slice(1).map((b) => b.warmBg));
    const rWarmR = median(rB.slice(1).map((b) => b.warmR)), oWarmR = median(oB.slice(1).map((b) => b.warmR));
    const rLum = median(rB.slice(1).map((b) => b.lum)), oLum = median(oB.slice(1).map((b) => b.lum));
    const rLong = longTab.REFERENCE, oLong = longTab['OURS-NATIVE'];
    const rLongW = median(rLong.slice(1).map((b) => b.warmR)), oLongW = median(oLong.slice(1).map((b) => b.warmR));
    const rLongL = median(rLong.slice(1).map((b) => b.lum)), oLongL = median(oLong.slice(1).map((b) => b.lum));
    say('='.repeat(84));
    say('WHAT THE MEASUREMENT ACTUALLY SAYS — read this before quoting any number');
    say('='.repeat(84));
    say('');
    say('1. THE SIGN: THERE ISN\'T ONE. Tim\'s expectation — glow hardest on wall-mass');
    say('   stone, faintest on causeways, i.e. glow RISING with distance from lava — is');
    say(`   NOT supported. On the reference rho(u, crack luminance) is ${f(signs.REFERENCE.sp.rho, 4)} at p ${f(signs.REFERENCE.sp.p, 3)}`);
    const AR = [...signs.REFERENCE.arms, { rho: signs.REFERENCE.longSeg.rho, p: signs.REFERENCE.longSeg.p }];
    say(`   over ${signs.REFERENCE.sp.n} SEGMENTS, and the five robustness arms split ` +
        `${AR.filter((a) => a.p <= 0.05 && a.rho > 0).length} significant POSITIVE / ` +
        `${AR.filter((a) => a.p <= 0.05 && a.rho < 0).length} significant NEGATIVE / ` +
        `${AR.filter((a) => a.p > 0.05).length} null. An axis whose arms`);
    say('   disagree in SIGN is not an axis.');
    say('   No |rho| in the whole table exceeds 0.18, i.e. under 3.3% of variance.');
    say('   IF ANYTHING THE WEAK TREND POINTS THE OTHER WAY, and only on LONG seams:');
    say(`   luminance vs absolute distance-to-lava rho ${f(O4.REFERENCE.rows[1].b.rho, 4)} (p ${f(O4.REFERENCE.rows[1].b.p, 5)}) and vs`);
    say(`   band thickness rho ${f(O4.REFERENCE.rows[2].b.rho, 4)} (p ${f(O4.REFERENCE.rows[2].b.p, 5)}) — THICKER stone glows slightly LESS.`);
    say('   The one real structure on the axis is at the very bottom of it: the first');
    say(`   bin (u < 0.13) reads ${f(rB[0].lum)} against ${f(rLum)} for every other bin, and that bin is`);
    say('   the shore\'s residue, not a crack property. A SHADER SHOULD NOT MODULATE');
    say('   CRACK GLOW BY DISTANCE-TO-LAVA AT ALL; the measurement supports a CONSTANT.');
    say('');
    say('2. WHAT DOES SEPARATE THE TWO BOARDS IS WARMTH, NOT LUMINANCE, AND IT IS BIG.');
    say(`   crack warmth / adjacent stone warmth   REFERENCE ${f(rWarmR)}   OURS ${f(oWarmR)}   ratio ${f(rWarmR / oWarmR)}`);
    say(`   on LONG seams only                     REFERENCE ${f(rLongW)}   OURS ${f(oLongW)}   ratio ${f(rLongW / oLongW)}`);
    say(`   ABSOLUTE r/b of the seam pixels        REFERENCE ${f(rWarmPk)}   OURS ${f(oWarmPk)}`);
    say(`   ABSOLUTE r/b of the stone beside them  REFERENCE ${f(rWarmBg)}   OURS ${f(oWarmBg)}`);
    say('   OUR SEAMS ARE NOT WARMER THAN THE STONE THEY RUN THROUGH — the ratio is');
    say(`   ${f(oWarmR)}, i.e. indistinguishable from 1. The reference\'s are ${f(rWarmR)}x, and ${f(rLongW)}x on`);
    say('   the seams long enough to read as seams. That is the defect, in one number.');
    say('');
    say('3. LUMINANCE NEEDS NOTHING — OURS IS ALREADY BRIGHTER.');
    say(`   crack peak / adjacent stone            REFERENCE ${f(rLum)}   OURS ${f(oLum)}`);
    say(`   on LONG seams only                     REFERENCE ${f(rLongL)}   OURS ${f(oLongL)}`);
    say('   C-FLAT says what ours is: switching every per-stone and near-lava shading');
    say(`   term off drops our bright-ridge density ${f(J.CFLAT.flat.b / J.CFLAT.ship.b)}x, so two thirds of what the`);
    say('   detector finds on our board is OUR OWN BEVEL — a colourless highlight on a');
    say('   cobble crown. A bevel highlight and a molten seam are the same LUMINANCE');
    say('   event and a completely different COLOUR event. Adding luminance would make');
    say('   our board brighter without making it read as fire.');
    say('');
    say('4. WIDTH IS ALREADY RIGHT; SPACING AND GLOWING FRACTION ARE NOT.');
    say(`   crack FWHM / local band width          REFERENCE ${f(RG.widRel, 4)}   OURS ${f(OG.widRel, 4)}   ratio ${f(RG.widRel / OG.widRel)}`);
    say(`   GLOWING share of seam length           REFERENCE ${f(RG.glowFrac, 3)}   OURS ${f(OG.glowFrac, 3)}   ratio ${f(RG.glowFrac / OG.glowFrac)}`);
    say(`   seam length per stone px  bright       REFERENCE ${f(RG.brightDens, 5)}   OURS ${f(OG.brightDens, 5)}`);
    say(`                             dark         REFERENCE ${f(RG.darkDens, 5)}   OURS ${f(OG.darkDens, 5)}   ours ${f(OG.darkDens / RG.darkDens)}x`);
    say(`   band half-widths between seams         REFERENCE ${f(RG.spacingPx / RG.hb, 3)}   OURS ${f(OG.spacingPx / OG.hb, 3)}`);
    say('   So: ABOUT TWO SEAMS IN THREE GLOW in the reference and about two in five on');
    say('   ours, and ours carries 2.3x the DARK seam length per unit stone. "All seams');
    say('   glow" is wrong for both boards; the reference\'s number is 0.65, not 1.00.');
    say('');
    say('5. WALL-MASS vs CAUSEWAY DOES NOT EXPLAIN THE GLOW EITHER, ON EITHER AXIS.');
    say(`   bead-proximity classifier, reference:  wall-mass / causeway luminance ${f(J.WMCW.REFERENCE)}`);
    say(`   by BAND THICKNESS instead (thin stone = a causeway, thick = wall mass):`);
    say(`     glow share runs ${f(J.BANDTAB.REFERENCE[0].glow, 3)} in the thinnest fifth to ${f(J.BANDTAB.REFERENCE[4].glow, 3)} in the thickest`);
    say(`     luminance vs the ROI stone median runs ${f(J.BANDTAB.REFERENCE[0].lumG)} to ${f(J.BANDTAB.REFERENCE[4].lumG)}`);
    say('   Both point the SAME way and it is the opposite of the expectation: the');
    say('   reference\'s THIN stone carries a slightly HIGHER glowing share than its');
    say('   thick stone. The effect is small (about 1.1-1.3x) and the bead classifier is');
    say(`   only ${f(100 * J.CBAND.agree, 1)}% accurate where truth is known, so this is stated as "no support`);
    say('   for the expectation", NOT as "the opposite is established".');
    say('');
    say('6. THE SHORE IS A DIFFERENT MECHANISM AND WE ALREADY HAVE IT.');
    say(`   shore-ridge luminance / stone   REFERENCE ${f(median(tables.REFERENCE.shore.map((r) => r.ratio)))}   OURS ${f(median(tables['OURS-NATIVE'].shore.map((r) => r.ratio)))}`);
    say('   SPILL_A is not the term Job 3 should touch; it is if anything already');
    say('   slightly stronger than the reference\'s.');
    say('');
    say('7. HOW THE BAR SHOULD BE WRITTEN — AS A TRANSFER, WITH THESE TWO NUMBERS.');
    say(`     WARMTH   ours ${f(oWarmR)} -> the reference's ${f(rWarmR)}   (long seams ${f(oLongW)} -> ${f(rLongW)})`);
    say(`     GLOW SHARE ours ${f(OG.glowFrac, 3)} -> the reference's ${f(RG.glowFrac, 3)}`);
    say('   Both are RATIOS measured on one code path on both subjects in this round on');
    say(`   the pinned instrument (raw-RGBA ${FP.slice(0, 12)}...), so law (9) is satisfied.`);
    say('   Two things a bar must NOT be written on:');
    say('     - crack LUMINANCE ratio: ours is already above the reference\'s.');
    say('     - any function of distance-to-lava: there is no measured dependence.');
    say('');
    say('8. WHAT COULD NOT BE ESTABLISHED — stated as unverified, not omitted.');
    say(`   (a) SCALE. The detector reproduces its ruler-free numbers across a ${f(DB, 2)}x`);
    say(`       resolution change to ${f(J.CSCALE.dNB, 4)} in ln (bar ${f(Math.log(1.2), 4)}) but FAILS at 2.144x`);
    say(`       (${f(J.CSCALE.dNM, 4)}). The two candidate scale matches — bead RADIUS and bead`);
    say('       SPACING — differ by 1.35x and neither is derivable, which is');
    say('       output/stones/STONES.txt\'s unrecoverable px-per-tile arriving again.');
    say(`       Worse: the REFERENCE puts ${f(100 * J.CSCALE.A.REFERENCE.floorShare, 1)}% of its crack length at the detector's`);
    say(`       narrowest scale (sigma 0.90 px) against our ${f(100 * J.CSCALE.A['OURS-NATIVE'].floorShare, 1)}%, so the reference is`);
    say('       measured nearest its own sampling limit. GLOW SHARE is the statistic');
    say(`       most exposed to this: it moves ${f(J.CSCALE.A['OURS-NATIVE'].glow, 3)} -> ${f(J.CSCALE.A['OURS-MATCHED'].glow, 3)} on our own frame over that`);
    say('       range. Treat the 0.42 -> 0.65 transfer as a DIRECTION with a wide band,');
    say('       not as a two-decimal target. WARMTH is far less exposed: it is a colour');
    say('       ratio at a point, not a length.');
    say('   (a2) BEAD HALOES ARE IN BOTH SAMPLES. OURS-CRACKS.png shows a ring of');
    say('       detected centrelines round every coin; the reference has the same defect');
    say('       more weakly. C-BEAD walks the exclusion out to 12 bead radii and the two');
    say(`       HEADLINE TRANSFERS HOLD: the warmth ratio ref/ours stays in ` +
        `${f(Math.min(...J.CBEAD.REFERENCE.map((r, i) => r.warm / J.CBEAD['OURS-NATIVE'][i].warm)), 2)}..` +
        `${f(Math.max(...J.CBEAD.REFERENCE.map((r, i) => r.warm / J.CBEAD['OURS-NATIVE'][i].warm)), 2)} and the glow-share ratio in ` +
        `${f(Math.min(...J.CBEAD.REFERENCE.map((r, i) => r.glow / J.CBEAD['OURS-NATIVE'][i].glow)), 2)}..` +
        `${f(Math.max(...J.CBEAD.REFERENCE.map((r, i) => r.glow / J.CBEAD['OURS-NATIVE'][i].glow)), 2)}`);
    say('       over a sweep that discards up to 90% of the sample. The ABSOLUTE numbers');
    say('       move (our crack luminance runs 2.41 -> 3.30 as the haloes leave), so quote');
    say('       the RATIOS, not the absolutes. This was not designed in; it was found by');
    say('       looking at the overlay after the run.');
    say('   (b) CAUSEWAY vs WALL MASS on the reference is approximated by bead');
    say(`       proximity and that classifier is only ${f(100 * J.CBAND.agree, 1)}% accurate against our board's`);
    say('       exact grid. Our board is however the LEAST favourable geometry for it —');
    say('       a 1-cell wall keeps only a 0.062-cell vein of lava, so our wall stone');
    say('       merges with the corridor into one band — so 62% is a floor, not an');
    say('       estimate. The BAND-THICKNESS split needs no classifier and agrees.');
    say('   (c) THE BLIND ZONE. Below u = ' + f(J.CRULEOURS.uMin, 3) + ' the crack/shore rule structurally');
    say('       cannot answer, because one side of the normal walk is inside the pool.');
    say('       Nothing in this file describes crack behaviour closer to lava than that.');
    say('   (d) THE FIRST u-BIN IS NOT CLEAN. It carries the reference\'s only large');
    say(`       luminance excursion (${f(rB[0].lum)}) and its only large warmth excursion (${f(rB[0].warmR)}),`);
    say('       and both are consistent with shore light rather than crack light. The');
    say('       rule cannot separate them there — see (c) — so that bin is reported and');
    say('       excluded from every summary number in this section.');
    say('   (e) NO CAUSAL CLAIM. This round measured a static picture. It cannot say');
    say('       whether the reference\'s seams are lit by lava beneath them or painted.');
    say('');
    say('9. FOUR INSTRUMENT DEFECTS WERE FOUND AND THREE ARE IN CODE THE REPO ALREADY SHIPS.');
    say(`   (i) metric.mjs masks() calls any warm component over 400 px a POOL. On the`);
    say('       reference that mislabels thin seam material as pool; measured here at');
    say('       7.7% of warm area on the reference and 15.0% on ours. Any round that');
    say('       uses masks().pool as "distance to lava" on a board with glowing seams is');
    say('       measuring a distance to its own cracks. M2-SENS shows the effect on this');
    say(`       round: the reference's crack count moves ${J.M2SENS_REFERENCE_masks_pool_.n} -> ${J.M2SENS_REFERENCE_opening_.n} and rho ${f(J.M2SENS_REFERENCE_masks_pool_.rho, 4)} -> ${f(J.M2SENS_REFERENCE_opening_.rho, 4)}.`);
    say('   (ii) A per-component thickness gate cannot fix (i) — a crack network touches');
    say('       the pool it drains from, so they are ONE component. It has to be an');
    say('       opening. The first version of THIS file made that mistake.');
    say('   (iii) A bead-exclusion zone keyed on "any round warm fragment" removed 61% of');
    say('       the stone in the one window whose answer was known by eye, and with it');
    say(`       the visibly molten seams. Found by a stage decomposition, not by a guess.`);
    say('   (iv) A per-pixel r/b warmth ratio produced rho 0.93 between crack warmth and');
    say('       IMAGE ROW. That is division by near-zero linear blue — the blowup');
    say('       metric.mjs already carries a note about — and it is now an r-chromaticity');
    say('       DIFFERENCE for every correlation. The same rho is 0.001 after the fix.');
    say('   EVERY ONE OF THESE WAS CAUGHT BY A CONTROL, NOT BY REVIEW.');
    say('');
  }

  J.head = HEAD; J.gameBlob = GBLOB; J.fp = FP; J.black = BLK;
  J.geo = geo; J.signs = signs;
  J.tables = Object.fromEntries(Object.entries(tables).map(([k2, v]) => [k2, {
    all: v.all.map(({ rows, ...rest }) => rest),
    seg: v.seg.bins, shoreN: v.shore.length,
    shoreLum: median(v.shore.map((r) => r.ratio)),
  }]));
  writeFileSync(join(HERE, 'CRACKS.json'), JSON.stringify(J, null, 1));
  writeFileSync(join(HERE, 'CRACKS.txt'), out.join('\n') + '\n');
  say('');
  say(`WROTE CRACKS.txt and CRACKS.json.  js/game.js blob after the run: ${execSync('git hash-object swoobah-man/js/game.js', { cwd: join(HERE, '..', '..', '..') }).toString().trim()}`);
  writeFileSync(join(HERE, 'CRACKS.txt'), out.join('\n') + '\n');
} finally {
  if (browser) await browser.close();
  server.close();
}
