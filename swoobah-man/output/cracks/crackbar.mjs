/* crackbar.mjs — JOB 3 STEP 2's PROBE HARNESS.
 *
 * WHAT IT IS FOR. PREREG-CRACKS.txt's bars are computed by cracks.mjs, and
 * cracks.mjs renders our board ONCE, at whatever the file says. A control, an
 * absurd probe and two declared amplitudes need FOUR boards, one variable
 * between them, in the same browser process — which is what grab.mjs's `before`
 * seam exists for. This file drives that seam and reports the four bar
 * statistics, one row per amplitude, each carrying its own raw-RGBA SHA-256.
 *
 * ── WHY `measure` AND `curve` ARE TRANSCRIBED HERE AND NOT IMPORTED ─────────
 * cracks.mjs is a SCRIPT: its main body runs at import, renders seven subjects
 * and overwrites CRACKS.txt — the very file PREREG-CRACKS.txt's bars were
 * quoted from. Importing it is therefore not available, and editing it to add
 * an export is worse: the party that tunes against a bar may not touch the
 * instrument that scores it.
 *
 * SO THEY ARE COPIED VERBATIM — cracks.mjs lines 133-253 (`measure`) and
 * 256-281 (`curve`) — and the copy is PROVEN, not asserted. Row A = 0 renders
 * the term switched off, which is arithmetically the board as it shipped, and
 * it must reproduce CRACKS.txt's four published headline numbers
 *      warmth 0.972 · long-seam warmth 1.611 · glow share 0.419 · lum 2.450
 * AND the published raw-RGBA fingerprint f624d3067... A transcription that
 * reproduces four statistics and a SHA-256 of the whole canvas is the same code
 * path; one that does not is caught on its first row.
 *
 * Everything the two functions call is IMPORTED from the same modules cracks.mjs
 * imports them from, so the detector, the masks, the chroma and the band
 * coordinate are literally the same code, not a copy of it.
 *
 * Serves the repo READ-ONLY and modifies no source file.
 */
import { serveRepo, launch, warmup, grabOurs, savePng, fp256 } from '../pitch/grab.mjs';
import { masks, edt } from '../tilemock2/metric.mjs';
import { median, quant, crop, nnUp } from '../tilemock2/lib2.mjs';
import { K, chroma, ridges, profile, sampleWindow, bandCoord, beadRadius,
         segments, warmClasses, dilate } from './crackdet.mjs';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5847;
const POOL_R_BEADS = 2.0;
const NBIN = 8;

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : '  -  ');
const pad = (s, n) => String(s).padStart(n);

/* ══════════════════════════════════════════════════════════════════════════
 * VERBATIM FROM cracks.mjs LINES 133-253. Do not improve it; a divergence
 * here is a divergence from the bar.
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
  const SEG = segments(onKept, w, h);

  let stoneN = 0; for (let i = 0; i < n; i++) if (stone[i]) stoneN++;

  return { tag, img, w, h, n, M, CH, WC, POOL, beadZone, stone, valid, roi,
           RB, RD, BC, bgMask, causeway, bright, dark, keptB, keptD, SEG,
           bead: bd0, poolR, stoneN, dBead, stoneMedY, stoneWarm };
}

/* VERBATIM FROM cracks.mjs LINES 256-281 */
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

/* ── THE FOUR BAR STATISTICS, each named by its bar ───────────────────────── */
const CRACK = (r) => r.crack;
function bars(R, cellWall) {
  const all = curve(R.keptB, NBIN, CRACK);
  const lenOf = new Map();
  for (let id = 0; id < R.SEG.segs.length; id++) lenOf.set(id, R.SEG.segs[id].length);
  const longSet = R.keptB.filter((r) => r.crack && (lenOf.get(R.SEG.lab[r.i]) || 0) >= 10);
  const lng = curve(longSet, NBIN);
  const cr = R.keptB.filter(CRACK), dk = R.keptD.filter(CRACK);
  const share = (b, d) => b.length / Math.max(1, b.length + d.length);
  /* S7 — the split is EXACT on our board: an OPEN cell is a causeway, a BLOCKED
   * cell is wall mass, straight off the maze module. No classifier. */
  const cwB = cr.filter((r) => !cellWall[r.i]), cwD = dk.filter((r) => !cellWall[r.i]);
  const wmB = cr.filter((r) => cellWall[r.i]), wmD = dk.filter((r) => cellWall[r.i]);
  return {
    warm: median(all.slice(1).map((b) => b.warmR)),            // B-C1
    warmLong: median(lng.slice(1).map((b) => b.warmR)),        // B-C1b
    glow: share(cr, dk),                                       // B-C2 / B-C4
    lum: median(all.slice(1).map((b) => b.lum)),               // B-C3
    lumG: median(all.slice(1).map((b) => b.lumG)),
    brightN: cr.length, darkN: dk.length, stoneN: R.stoneN,
    brightDens: cr.length / R.stoneN, darkDens: dk.length / R.stoneN,
    longN: longSet.length,
    glowCw: share(cwB, cwD), glowWm: share(wmB, wmD),
    nCw: cwB.length + cwD.length, nWm: wmB.length + wmD.length,
    widRel: median(cr.map((r) => r.wid / (2 * Math.max(1e-9, r.hb)))),
    shoreN: R.keptB.filter((r) => !r.crack).length,
    shoreLum: median(R.keptB.filter((r) => !r.crack).map((r) => r.ratio)),
    stoneWarm: R.stoneWarm, stoneMedY: R.stoneMedY,
    bins: all.map((b) => ({ lo: b.lo, n: b.n, lum: b.lum, warmR: b.warmR })),
  };
}

/* ── the ROI and the exact cell map, cracks.mjs lines 596-662, verbatim ────── */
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
  return { roi, rowOf, cxDev };
}
function cellWallOf(G, GRID, R) {
  const OW = G.w, OH = G.h, OP = G.P;
  const cw = new Uint8Array(OW * OH);
  for (let y = 0; y < OH; y++) {
    const r = R.rowOf[y]; if (r < 0) continue;
    const cwd = OP.cellWDev[r];
    for (let x = 0; x < OW; x++) {
      const i = y * OW + x;
      if (!R.roi[i]) continue;
      const c = Math.floor((x - R.cxDev) / cwd + OP.COLS / 2);
      if (c < 0 || c >= OP.COLS) continue;
      cw[i] = GRID.wall[r][c];
    }
  }
  return cw;
}

/* ── overlay, cracks.mjs's own ───────────────────────────────────────────── */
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
  for (const r of res.keptD) paint(r.i, [70, 90, 255]);
  for (const r of res.keptB) paint(r.i, r.crack ? [60, 255, 90] : [255, 60, 230]);
  return up;
}

/* ══════════════════════════════════════════════════════════════════════════
 * MAIN
 * ═════════════════════════════════════════════════════════════════════════ */
const ARGV = process.argv.slice(2);
const MODE = ARGV[0] || 'A';
const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);

  const HEAD = execSync('git rev-parse HEAD', { cwd: join(HERE, '..', '..', '..') }).toString().trim();
  const GBLOB = execSync('git hash-object swoobah-man/js/game.js', { cwd: join(HERE, '..', '..', '..') }).toString().trim();
  say(`CRACKBAR — repo HEAD ${HEAD}`);
  say(`          js/game.js blob ${GBLOB}`);
  say(`          IO output/pitch/grab.mjs — PIN_ARGS + warmup() + S.frame = 0`);
  say(`          mode ${MODE} ${ARGV.slice(1).join(' ')}`);
  say('');

  /* ── DETERMINISM (S6): two bakes in one page, one on a fresh page ───────── */
  if (MODE === 'det') {
    /* `crackA(null)` drops recRaster AND texBake unconditionally and restores
     * the SOURCE's amplitude, so a row carrying it renders the SECOND bake of
     * that document — the page's own rAF loop has already baked once by the
     * time grabOurs' `before` runs. That is what makes row 3 "twice in one
     * process" rather than two first bakes. */
    /* `crackA(V.RECESS.crackA())` writes back the value the hook already holds —
     * a strict no-op in VALUE — and it must still drop recRaster and texBake.
     * That is the sharpest available test of "invalidates UNCONDITIONALLY": the
     * §4.0a hook it is written against would do nothing at all here. Because it
     * is a no-op in value it also composes with any base probe, so the CONTROL
     * (the same experiment with the term switched off) runs the identical code. */
    const BASE = ARGV[1] || null;
    const B = BASE || '';
    const REBAKE = `${B} V.RECESS.crackA(V.RECESS.crackA());`;
    const REBAKE3 = `${B} V.RECESS.crackA(V.RECESS.crackA()); G.render(S); V.RECESS.crackA(V.RECESS.crackA());`;
    /* EVERY ROW ON ITS OWN FRESH PAGE, which is what every measured row in this
     * round uses. Reusing a page object across navigations is a CONTAMINATED
     * axis — see the REUSED-PAGE probe below, which fires identically on the
     * board with this term switched off. */
    const fresh = async (js) => {
      const p = await browser.newPage();
      try { return await grabOurs(p, PORT, js); } finally { await p.close(); }
    };
    const g1 = await fresh(BASE), h1 = fp256(g1);          // bake 1 of its document
    const g2 = await fresh(REBAKE), h2 = fp256(g2);        // bake 2 of its document
    const g3 = await fresh(REBAKE3), h3 = fp256(g3);       // bake 3 of its document
    const g4 = await fresh(BASE), h4 = fp256(g4);          // another page, bake 1
    const diff = (a, b) => {
      let n = 0, mx = 0;
      for (let i = 0; i < a.d.length; i += 4)
        for (let k = 0; k < 3; k++) {
          const d = Math.abs(a.d[i + k] - b.d[i + k]);
          if (d) { if (k === 0) n++; if (d > mx) mx = d; }
        }
      return { n, mx, pct: 100 * n / (a.w * a.h) };
    };
    say('S6 — THE DARK-SEAM SELECTION IS DETERMINISTIC ACROSS BAKES AND LOADS');
    say(`  base probe                        ${BASE === null ? '(none — the shipped board)' : BASE}`);
    say(`  page A, bake 1                    ${h1}`);
    say(`  page B, bake 2 of one document    ${h2}`);
    say(`  page C, bake 3 of one document    ${h3}`);
    say(`  page D, bake 1 (a fresh page)     ${h4}`);
    const ok = h1 === h2 && h2 === h3 && h3 === h4;
    say(`  ==> ${ok ? 'PASS — four bakes, three of them in-document rebakes, ONE hash' : 'FAIL — the board does not bake the same set'}`);
    if (!ok) {
      const d12 = diff(g1, g2), d13 = diff(g1, g3), d14 = diff(g1, g4);
      say(`  bake1 vs bake2   ${d12.n} px  ${d12.pct.toFixed(4)}%  maxdelta ${d12.mx}`);
      say(`  bake1 vs bake3   ${d13.n} px  ${d13.pct.toFixed(4)}%  maxdelta ${d13.mx}`);
      say(`  bake1 vs page D  ${d14.n} px  ${d14.pct.toFixed(4)}%  maxdelta ${d14.mx}`);
    }
    /* ── THE REUSED-PAGE PROBE, AND IT IS AN INSTRUMENT FINDING, NOT A RESULT ──
     * Navigating ONE page object twice does not reproduce its own first frame.
     * Reported here with its control (run this mode with the term switched off)
     * because it fires identically on the byte-identical pre-change board and is
     * therefore a property of the IO path, not of anything this round built. */
    const pr = await browser.newPage();
    const r1 = await grabOurs(pr, PORT, BASE), q1 = fp256(r1);
    const r2 = await grabOurs(pr, PORT, BASE), q2 = fp256(r2);
    await pr.close();
    const dr = diff(r1, r2);
    say('');
    say('  REUSED-PAGE PROBE — the same page object navigated twice');
    say(`    navigation 1  ${q1}`);
    say(`    navigation 2  ${q2}`);
    say(`    ==> ${q1 === q2 ? 'identical' : `DIFFER: ${dr.n} px  ${dr.pct.toFixed(4)}%  maxdelta ${dr.mx}`}`);
    writeFileSync(join(HERE, 'CRACKS-DET.txt'), out.join('\n') + '\n');
  } else if (MODE === 'race') {
    /* WHICH PIXELS MOVE BETWEEN TWO LOADS OF THE SAME BYTES. Learning 1: when a
     * result changes and nothing did, do not interpret it — find out WHAT ran. */
    const N = Number(ARGV[1] || 8), BASE = ARGV[2] || null;
    const seen = new Map();
    for (let t = 0; t < N; t++) {
      const p = await browser.newPage();
      const g = await grabOurs(p, PORT, BASE);
      const hh = fp256(g);
      /* THE CAMERA'S OWN STATE, read AFTER the shot. grab.mjs's camHash mixes
       * the row ladder and the zoom but NOT the PAN — and the follow camera
       * eases toward the player every rAF, so a page that ran a different
       * number of frames before the pose was set carries a different camX/camY
       * and therefore a differently-resampled board. This is the first thing to
       * rule in or out when two loads of the same bytes disagree. */
      const cam = await p.evaluate(() => {
        const V = window.SwoobahGame.VIEW;
        return { ...V.CAM.at(), bakes: V.TEX && V.TEX.bakes ? V.TEX.bakes() : null };
      });
      say(`  render ${t}  ${hh}  camX ${cam.x.toFixed(6)} camY ${cam.y.toFixed(6)} ready ${cam.ready} bakes ${cam.bakes}`);
      if (!seen.has(hh)) seen.set(hh, g);
      await p.close();
    }
    say(`  distinct boards over ${N} fresh pages: ${seen.size}`);
    const ks = [...seen.keys()];
    if (ks.length >= 2) {
      const a = seen.get(ks[0]), b = seen.get(ks[1]);
      const d = new Uint8ClampedArray(a.d.length);
      let n = 0, mx = 0;
      const rowN = new Int32Array(a.h);
      for (let i = 0, px = 0; i < a.d.length; i += 4, px++) {
        const dr = Math.abs(a.d[i] - b.d[i]), dg = Math.abs(a.d[i + 1] - b.d[i + 1]),
              db = Math.abs(a.d[i + 2] - b.d[i + 2]);
        const m = Math.max(dr, dg, db);
        if (m) { n++; rowN[(px / a.w) | 0]++; if (m > mx) mx = m; }
        d[i] = Math.min(255, dr * 8); d[i + 1] = Math.min(255, dg * 8);
        d[i + 2] = Math.min(255, db * 8); d[i + 3] = 255;
      }
      say(`  ${ks[0].slice(0, 16)} vs ${ks[1].slice(0, 16)}: ${n} px ${(100 * n / (a.w * a.h)).toFixed(4)}% maxdelta ${mx}`);
      let band = [];
      for (let y = 0; y < a.h; y++) if (rowN[y]) band.push(y);
      say(`  rows touched: ${band.length} of ${a.h}, from y=${band[0]} to y=${band[band.length - 1]}`);
      const p = await browser.newPage();
      await savePng(p, join(HERE, 'RACE-DIFF-8x.png'), { w: a.w, h: a.h, d });
      await savePng(p, join(HERE, 'RACE-A.png'), a);
      await savePng(p, join(HERE, 'RACE-B.png'), b);
      await p.close();
      say('  wrote RACE-DIFF-8x.png (|A-B| amplified 8x), RACE-A.png, RACE-B.png');
    }
    writeFileSync(join(HERE, 'CRACKS-RACE.txt'), out.join('\n') + '\n');
  } else if (MODE === 'shot') {
    /* one picture per `before` string: crackbar.mjs shot <name>=<js> ... */
    for (const spec of ARGV.slice(1)) {
      const k = spec.indexOf('=');
      const name = spec.slice(0, k), js = spec.slice(k + 1);
      const p = await browser.newPage();
      const g = await grabOurs(p, PORT, js || null);
      say(`  ${name.padEnd(28)} ${fp256(g)}   ${js}`);
      await savePng(p, join(HERE, `${name}.png`), g);
      /* the SAME window OURS-CRACKS-ZOOM.png uses, so a before/after pair is
       * one variable and one crop, not two different views of two boards */
      await savePng(p, join(HERE, `${name}-ZOOM.png`), nnUp(crop(g, 380, 950, 260, 200), 4));
      await p.close();
    }
  } else {
    /* ── ROWS: one amplitude per fresh page ──────────────────────────────── */
    const specs = ARGV.slice(1);
    let GRID = null, RO = null, CWALL = null;
    const rows = [];
    for (const spec of specs) {
      const k = spec.indexOf('=');
      const label = k < 0 ? `A=${spec}` : spec.slice(0, k);
      const js = k < 0 ? `V.RECESS.crackA(${spec});` : spec.slice(k + 1);
      const page = await browser.newPage();
      const G = await grabOurs(page, PORT, js);
      const FP = fp256(G);
      if (!RO) {
        RO = roiOf(G);
        GRID = await page.evaluate(() => {
          const g = window.SwoobahGame, V = g.VIEW, M = window.SwoobahMaze, S = g.state();
          const wall = [];
          for (let r = 0; r < V.ROWS; r++) {
            const row = [];
            for (let c = 0; c < V.COLS; c++) row.push(M.isWall(S.grid, c, r) ? 1 : 0);
            wall.push(row);
          }
          return { wall, ROWS: V.ROWS, COLS: V.COLS };
        });
        CWALL = cellWallOf(G, GRID, RO);
      }
      const t0 = Date.now();
      const R = measure(label, G, RO.roi);
      const B = bars(R, CWALL);
      B.label = label; B.js = js; B.fp = FP; B.ms = Date.now() - t0;
      rows.push(B);
      say(`ROW ${label}`);
      say(`  before                 ${js}`);
      say(`  raw-RGBA SHA-256       ${FP}`);
      say(`  B-C1  warmth           ${f(B.warm, 4)}      band [1.7048, 2.0712]`);
      say(`  B-C1b warmth, long     ${f(B.warmLong, 4)}      floor 2.895   (n ${B.longN})`);
      say(`  B-C2  glow share       ${f(B.glow, 4)}      band [0.535, 0.75]`);
      say(`  B-C3  crack lum        ${f(B.lum, 4)}      ceiling 2.450`);
      say(`        crack lum / ROI  ${f(B.lumG, 4)}`);
      say(`        bright ${pad(B.brightN, 6)} px  dark ${pad(B.darkN, 6)} px  stone ${B.stoneN} px  shore ${B.shoreN}`);
      say(`        dens   bright ${f(B.brightDens, 5)}  dark ${f(B.darkDens, 5)}   w/band ${f(B.widRel, 4)}`);
      say(`  S7    glow share  CAUSEWAY ${f(B.glowCw, 4)} (n ${B.nCw})   WALL-MASS ${f(B.glowWm, 4)} (n ${B.nWm})`);
      say(`        stone: median Y ${f(B.stoneMedY, 5)}  median warmth ${f(B.stoneWarm, 3)}   [${B.ms} ms]`);
      say('  u-bin  n      lum     warm');
      for (const b of B.bins) say(`   ${f(b.lo, 2)}  ${pad(b.n, 6)}  ${pad(f(b.lum), 7)}  ${f(b.warmR)}`);
      say('');
      if (process.env.CRACKBAR_PNG) {
        await savePng(page, join(HERE, `BAR-${label.replace(/[^\w.-]/g, '_')}-ZOOM.png`), overlay(R, 380, 950, 260, 200, 4));
      }
      await page.close();
    }
    writeFileSync(join(HERE, `CRACKBAR-${MODE}.json`), JSON.stringify(rows.map((r) => {
      const { bins, ...rest } = r; return { ...rest, bins };
    }), null, 1));
    writeFileSync(join(HERE, `CRACKBAR-${MODE}.txt`), out.join('\n') + '\n');
  }
} finally {
  if (browser) await browser.close();
  server.close();
}
