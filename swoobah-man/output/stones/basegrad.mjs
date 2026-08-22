/* basegrad.mjs — JOB 1's BASE SHADOW: the arbitration measurement, the absurd
 * probe, the two-point solve, and the must-fail control, all in ONE browser
 * process off ONE pinned frame.
 *
 *   node output/stones/basegrad.mjs e1                  the §E arbitration, unchanged board
 *   node output/stones/basegrad.mjs probe 0 0.4 0.8     SHELL/G1/G2/G3 at each amplitude
 *   node output/stones/basegrad.mjs solve 0.6 1.2       the §C two-probe solve, one load
 *   node output/stones/basegrad.mjs black 0 1.3 1.6     the COLOUR LAW vs amplitude, one load
 *   node output/stones/basegrad.mjs pics 0 0.37         before/after pictures at two amplitudes
 *
 * WHAT IT MEASURES AND WHY IT IS NOT A SECOND COPY
 *   The statistic is `baseMed` from output/stones/stones.mjs — the p50 over band
 *   stones of (mean Y of the 40% lowest-t SHELL pixels) / (mean Y of the 40%
 *   highest-t), t = p·L, shell = the region's own 2-px erosion ring. That code
 *   now lives in ./seg.mjs and BOTH files import it. Nothing about the stone
 *   definition, the erosion, the lava rejection or the split is written twice.
 *
 * THE ONE THING THIS FILE DOES RE-STATE is the ROI glue: which rows of our
 * canvas are board, which cell width each row has, and where the avatar is
 * knocked out. That is ~25 lines of ladder arithmetic and it is validated
 * END TO END rather than by inspection: C-G1 clause (ii) of AMENDMENT 1
 * requires SHELL at amplitude 0 to reproduce the PUBLISHED 1.018 to within
 * 0.0146. If the ROI, the band, the segmentation or the split had drifted from
 * stones.mjs, that number would not come back. It is printed first for exactly
 * that reason.
 *
 * L, THE FROZEN AXIS. It is derived the way stones.mjs derives it — the mean
 * per-stone luminance-gradient direction over EVERY counted reference region —
 * because house law 3 says derive expected values with the same function that
 * produced the measured ones, and 1.018 was produced with that L. AMENDMENT 1
 * quotes L as (0.257, -0.967); that numeral is the BAND subset's mean direction
 * as printed in STONES.txt's S7 block, not the axis the published values were
 * computed on. Both are run and both are printed, so the discrepancy is visible
 * instead of silently resolved.
 *
 * IO is output/pitch/grab.mjs — the one path. This file writes only its own
 * report and its own pictures.
 */
import { serveRepo, launch, grabOurs, grabRef, savePng, warmup, fp256, blackCount } from '../pitch/grab.mjs';
import { masks, cobbles, SEG } from '../tilemock2/metric.mjs';
import { median, quant, crop, nnUp, blank, blit, label, hsv, lumB } from '../tilemock2/lib2.mjs';
import { regionsOf, amplitude, downUp } from './seg.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5533;

/* the constants of stones.mjs that define the subject, restated as the same
 * literals — every one of them is checked by the 1.018 reproduction above */
import { renderTilePx } from '../ruler/ruler.mjs';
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
const PXT = renderTilePx('25x50', 'stones/basegrad.mjs');   // = 50, DERIVED from the registry
const BAND = [0.95, 1.05];
const MIN_RAW = 40;
const MAX_RAW = 12000;
import { refCellPx } from '../ruler/ruler.mjs';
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
 * ⚠ NUMBERS IN output/stones/basegrad.mjs MOVE. That is the point — see output/ruler/SWEEP.txt.
 * RULER SWEEP, 2026-08-22. */
const REF_ANCHOR_RETIRED = 50;                 // ✗ what was typed here, for the sensitivity rows
const REF_CELL = refCellPx();                  // MEASURED, per depth
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
const INSET = 10;

/* the two candidate frozen axes — see the header */
const L_PREREG = [0.257, -0.967];

const MODE = (process.argv[2] || 'e1').toLowerCase();
const ARGS_RAW = process.argv.slice(3);
const ARGS = ARGS_RAW.map(Number);

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : '  -  ');

const { server } = serveRepo(PORT);
server.on('error', (e) => { console.error('SERVER ERROR', e.message); process.exit(2); });
let browser = null;
const RESULT = { mode: MODE, seg: SEG, shots: [] };
try {
  browser = await launch();
  /* AMENDMENT 4 §A4-1(a): a DISCARDED warm-up page before the measured one.
   * The first page of a launch pays for cold font, decode and canvas state; it
   * is not the page any number here comes off. */
  await warmup(browser, PORT);
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));

  const oursGrab = await grabOurs(page, PORT);

  /** Re-shoot the SAME pinned frame with ONE variable — the base-shadow
   *  amplitude — and hand back the projection's own ladders read AFTER the
   *  render, so an ROI can never be built from a different camera than the
   *  frame it masks. `ao` is null for "leave the source alone", which is what
   *  the arbitration run needs (it must run before the hook exists). */
  async function shoot(ao, pg = page, grab = oursGrab) {
    const o = await pg.evaluate((midCol, midRow, aoAmp) => {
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
      let aoNow = null, hook = false;
      if (V.RECESS && typeof V.RECESS.baseAO === 'function') {
        hook = true;
        if (aoAmp !== null) V.RECESS.baseAO(aoAmp);
        aoNow = V.RECESS.baseAO();
      }
      V.CAM.zoom(1.62);
      /* THE ANIMATION CLOCK IS PINNED — see the long note at the same line of
       * output/pitch/grab.mjs. `s.frame` is free-running from page load and
       * drives the coin sheet's spin cell (one cell shared by all 509 coins),
       * the power orb's breath, the gate arch's hum and the avatar's mouth. It
       * is the largest term in A3-2's "measurement path" split and it is not
       * the rasterizer. 0 is what newGame() returns, i.e. the frame the gate
       * output/dots/measure.mjs has always rendered. */
      S.frame = 0;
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
      /* a CHEAP FINGERPRINT of the frame, so "the number did not move" can be
       * separated from "the code did not run" without another render */
      let sum = 0, n = 0;
      for (let i = 0; i < im.data.length; i += 4 * 997) { sum = (sum * 31 + im.data[i]) >>> 0; n++; }
      /* THE CAMERA STATE, FINGERPRINTED SEPARATELY FROM THE PICTURE, and this
       * is the round-2 repair that matters most. `fp` above hashes PIXELS, so
       * it moves when the shader moves AND when the camera moves, and the two
       * are indistinguishable in it. This hash is over the PROJECTION LADDER
       * only — every row boundary, every row's cell width, the board centre and
       * the zoom — so it moves ONLY when the camera moves. Two shots with the
       * same `cam` are the same camera and their difference is the shader; two
       * shots with different `cam` are NOT comparable in absolute level, and a
       * verdict taken across them is a verdict about the follow-cam.
       * The frame is not reproducible across page loads here (the follow-cam
       * has eased by an unknown number of frames before the frame is pinned)
       * and the non-reproducibility is DISCRETE: loads land in a small number
       * of states. This makes the state a label instead of a rumour. */
      let ch = 2166136261 >>> 0;
      const mixc = (x) => { ch = (ch ^ (Math.round(x * 4096) | 0)) >>> 0; ch = Math.imul(ch, 16777619) >>> 0; };
      for (const v of rowsDev) mixc(v);
      for (const v of cellWDev) mixc(v);
      mixc(cxDev); mixc(V.CAM.zoom() * 1000); mixc(cv.width); mixc(cv.height);
      return { w: cv.width, h: cv.height, b64: btoa(s2), ao: aoNow, hook, fp: sum, fpN: n, cam: ch >>> 0,
               P: { ROWS: V.ROWS, COLS: V.COLS, rowsDev, centresDev, cellWDev, cxDev,
                    camZ: V.CAM.zoom(), dpr: window.devicePixelRatio,
                    RECESS_M: V.RECESS.M, PPC: V.RECESS.PPC } };
    }, grab.P.midCol, grab.P.midRow, ao === undefined ? null : ao);
    const img = { w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')),
                  P: o.P, ao: o.ao, hook: o.hook, fp: o.fp, fpN: o.fpN, cam: o.cam };
    /* AMENDMENT 4 §A4-1(b): the RENDER-STATE FINGERPRINT, and it is a SHA-256
     * over the FULL RGBA buffer, computed in node off the bytes this shot
     * actually returned. `fp` above stays because a moved sampled hash is still
     * house law 1's "something ran" signal, but it is not quotable as identity
     * and no verdict below rests on it. A row without `sha` is not a
     * measurement. */
    img.sha = fp256(img);
    img.black = blackCount(img);
    return img;
  }

  /** every measured row prints this, per A4-1(b) */
  const FP = (shot) => `sha256 ${shot.sha}  pure#000000 ${shot.black}  cam ${shot.cam}`;

  /** THE ROI, BUILT FROM THE SHOT'S OWN LADDERS — never from another shot's.
   *  The camera is NOT reproducible across a page load (grabOurs leaves the
   *  loop running, so the follow-cam has eased by an unknown number of frames
   *  by the time the frame is pinned), so every load gets its own ROI computed
   *  from the ladders read AFTER its own render. The first version of
   *  stones.mjs built the mask from a different camera than the frame it masked
   *  and 93% of pixels disagreed; this is that lesson. */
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
    /* knock out the avatar (a sprite stands, so the box is generous upward) */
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

  /* ── the base shot: whatever the source says today ─────────────────────── */
  const base = await shoot(null);
  const OW = base.w, OH = base.h, OP = base.P;
  const R0 = roiOf(base, oursGrab);
  const oursRoi = R0.roi, cellPxRow = R0.cellPxRow, oursBandY = R0.bandY;
  const rowLo = R0.rowLo, rowHi = R0.rowHi;

  /* ── the reference, once: it is what freezes L ─────────────────────────── */
  const ref = await grabRef(page);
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
  const refBandRegs = refAll.regs.filter((r) => r.cy >= refBandY[0] && r.cy <= refBandY[1]);

  /** every number this job reports, off ONE shot, through ITS OWN ROI. */
  function statsOf(img, tag, R = R0) {
    const OW = R.w, OH = R.h, oursRoi = R.roi, cellPxRow = R.cellPxRow, oursBandY = R.bandY;
    const M = masks(img);
    const C = cobbles(img, M, oursRoi);
    const A = regionsOf(C.lab, C.keep, oursRoi, M, OW, OH, MIN_RAW, MAX_RAW);
    const band = A.regs.filter((r) => r.cy >= oursBandY[0] && r.cy <= oursBandY[1]);
    const amp = amplitude(band, M.Y, OW, L);
    const ampPre = amplitude(band, M.Y, OW, L_PREREG);
    const cellOf = (r) => cellPxRow[Math.max(0, Math.min(OH - 1, Math.round(r.cy)))] || PXT;
    const dc = band.map((r) => Math.sqrt(r.area) / cellOf(r));
    const dcAll = A.regs.map((r) => Math.sqrt(r.area) / cellOf(r));
    return { tag, M, regs: A.regs, band,
             shell: amp.baseMed, shellPre: ampPre.baseMed,
             g1: amp.fixedMed, g2: amp.contactMed,
             g3: median(dc), g3all: median(dcAll),
             nBand: band.length, nAll: A.regs.length, nAmp: amp.n,
             dcP90: quant(dc, 0.9), lightR: amp.lightR };
  }

  /** WHICH BUILD DID THIS RUN ACTUALLY SERVE? Round 1's deliverable recorded a
   *  solve taken off a build that was not the one shipped, and an auditor
   *  reading it would have concluded the job failed its own must-fail control.
   *  So the constants are read back OVER THE WIRE from the server this process
   *  is measuring — not from disk, not from a comment — and printed into the
   *  artefact. A substituting server (mut mode) and a plain one (solve mode)
   *  are then distinguishable by the record itself rather than by trusting the
   *  mode name. */
  async function servedConstants(port) {
    const src = await (await fetch(`http://127.0.0.1:${port}/js/game.js`)).text();
    const o = {};
    for (const nm of ['COB_S', 'COB_JIT', 'COB_MERGE', 'COB_BIG', 'COB_GROUT', 'COB_GROUT_D',
                      'COB_CONTACT', 'COB_AO_A', 'COB_AO_D0', 'COB_AO_D1', 'COB_VAR',
                      'COB_BEV', 'COB_GRAIN']) {
      const m = src.match(new RegExp('var\\s+' + nm + '\\s*=\\s*([-0-9.]+)\\s*;'));
      o[nm] = m ? Number(m[1]) : null;
    }
    o.__sha256 = (await import('node:crypto')).createHash('sha256').update(src).digest('hex');
    o.__bytes = Buffer.byteLength(src);
    return o;
  }

  say('BASE SHADOW — output/stones/basegrad.mjs');
  say('='.repeat(78));
  say(`mode ${MODE}   segmentation SEG = ${JSON.stringify(SEG)}   canvas ${OW}x${OH}`);
  say(`frozen axis L (derived as stones.mjs does, over ${refAll.regs.length} reference regions)`);
  say(`   L        = (${f(L[0])}, ${f(L[1])})     <- the axis the PUBLISHED 0.945 / 1.018 were computed on`);
  say(`   L_PREREG = (${f(L_PREREG[0])}, ${f(L_PREREG[1])})     <- the numeral AMENDMENT 1 quotes`);
  say(`ours band rows ${rowLo}..${rowHi} (canvas y ${f(oursBandY[0], 0)}..${f(oursBandY[1], 0)})`);
  say(`reference band image rows ${refBandY[0]}..${refBandY[1]}, ${refBandRegs.length} stones`);
  say(`the base shot reports the AO hook as ${base.hook ? `PRESENT, amplitude ${f(base.ao, 4)}` : 'ABSENT (unchanged source)'}`);
  say(`the base shot's RENDER-STATE FINGERPRINT   ${FP(base)}`);
  say('');
  RESULT.baseFp = { sha: base.sha, black: base.black, cam: base.cam };
  RESULT.L = L; RESULT.L_PREREG = L_PREREG;
  RESULT.hook = base.hook; RESULT.baseAo = base.ao;

  if (MODE === 'e1') {
    /* ── AMENDMENT 1 §E — ONE frac, ONE function, both subjects ──────────── */
    const S0 = statsOf(base, 'ours (unchanged)');
    say('THE BASELINE, RE-DERIVED THROUGH THIS FILE — the check that the glue is right');
    say(`  SHELL (baseMed, L derived)   ${f(S0.shell, 4)}     published OURS 1.018`);
    say(`  SHELL (baseMed, L_PREREG)    ${f(S0.shellPre, 4)}`);
    say(`  G1 FIXED lit/shadow          ${f(S0.g1, 4)}     published 1.116`);
    say(`  G2 CONTACT stone/shell       ${f(S0.g2, 4)}     published 1.406`);
    say(`  G3 p50 diam, cells, band     ${f(S0.g3, 4)}     published 0.283`);
    say(`  band stones ${S0.nBand} (published 1359 in the size table, ${S0.nAmp} reached the amplitude stage; published 1142)`);
    const refAmp = amplitude(refBandRegs, refM.Y, RW, L);
    say(`  REFERENCE SHELL              ${f(refAmp.baseMed, 4)}     published 0.945`);
    say(`  REFERENCE G1                 ${f(refAmp.fixedMed, 4)}     published 1.046`);
    say(`  REFERENCE G2                 ${f(refAmp.contactMed, 4)}     published 1.177`);
    /* WHICH L? The amendment quotes (0.257, -0.967); the code derives
     * (0.485, -0.874). Only one of them can reproduce the published reference
     * values, and that is the axis the bar is actually stated in. */
    const refAmpPre = amplitude(refBandRegs, refM.Y, RW, L_PREREG);
    say(`  REFERENCE SHELL under L_PREREG ${f(refAmpPre.baseMed, 4)}   against the published 0.945`);
    say(`  REFERENCE G1    under L_PREREG ${f(refAmpPre.fixedMed, 4)}   against the published 1.046`);
    say('');

    say('E1 — CORE vs SHELL, ONE FRAC THROUGH ONE FUNCTION (seg.mjs `downUp`)');
    say('  Both columns are over the SAME stones: a region counts only if it has');
    say('  >= 30 eroded pixels AND >= 12 shell pixels, which is the intersection of');
    say('  the two filters `amplitude` applies. p50 over stones, both subjects.');
    say('');
    const e1 = {};
    for (const frac of [0.40, 0.35]) {
      const rows = [];
      for (const [nm, regs, Y, w] of [['reference', refBandRegs, refM.Y, RW],
                                      ['ours     ', S0.band, S0.M.Y, OW]]) {
        const core = [], shell = [];
        for (const r of regs) {
          if (r.eroded.length < 30 || r.shell.length < 12) continue;
          const c = downUp(r.eroded, Y, w, L, frac, 4);
          const s = downUp(r.shell, Y, w, L, frac, 3);
          if (Number.isFinite(c) && Number.isFinite(s)) { core.push(c); shell.push(s); }
        }
        rows.push({ nm, n: core.length, core: median(core), shell: median(shell) });
      }
      e1[frac] = rows;
      say(`  frac = ${frac.toFixed(2)}${frac === 0.40 ? '   <== PRIMARY: this is the shell split baseMed itself uses' : '   (sensitivity: this is the frac the CORE statistic G1 uses)'}`);
      say('    subject      n     core down/up   shell down/up   shell - core');
      for (const r of rows)
        say(`    ${r.nm}  ${String(r.n).padStart(5)}      ${f(r.core, 4).padStart(8)}       ${f(r.shell, 4).padStart(8)}        ${(r.shell - r.core >= 0 ? '+' : '') + f(r.shell - r.core, 4)}`);
      say('');
    }
    RESULT.e1 = e1;
    RESULT.baseline = { shell: S0.shell, shellPre: S0.shellPre, g1: S0.g1, g2: S0.g2, g3: S0.g3,
                        g3all: S0.g3all, nBand: S0.nBand, nAmp: S0.nAmp,
                        refShell: refAmp.baseMed, refG1: refAmp.fixedMed, refG2: refAmp.contactMed };
    writeFileSync(join(HERE, 'BASEGRAD-E1.txt'), out.join('\n') + '\n');
    writeFileSync(join(HERE, 'BASEGRAD-E1.json'), JSON.stringify(RESULT, null, 1));
  } else if (MODE === 'probe') {
    if (!base.hook) throw new Error('the AO hook is not in the build — probe mode needs VIEW.RECESS.baseAO');
    say('PROBES — one browser, one pinned frame, one variable');
    say(`  camera state (projection-ladder hash, constant across every row here) cam ${base.cam}`);
    /* THE BASE SHOT IS TAKEN BEFORE grabRef AND EVERY PROBE ROW AFTER IT, and
     * that is not bookkeeping: output/stones/stones.mjs — the file that
     * PUBLISHED the 1.018 this job's C-G1 clause (ii) is written against —
     * takes its `oursShip` shot BEFORE its own grabRef (lines 529 / 619). If a
     * probe row at the SAME amplitude as the base shot disagrees with it, the
     * variable between them is grabRef and nothing else, and every absolute
     * level quoted against a published value has to say which side it is on. */
    const SB = statsOf(base, 'base shot');
    say(`  BASE SHOT (BEFORE grabRef, amplitude ${f(base.ao, 4)} straight from the file):` +
        `  SHELL ${f(SB.shell, 4)}   G1 ${f(SB.g1, 4)}   G2 ${f(SB.g2, 4)}   G3 ${f(SB.g3, 4)}   band n ${SB.nBand}   cam ${base.cam}`);
    say('  A          SHELL      SHELL(L_PREREG)   G1 fixed   G2 contact   G3 p50 cells   band n   frame fp');
    const fps = new Map();
    for (const a of ARGS) {
      const shot = await shoot(a);
      let drift = 0;
      for (let r = 0; r < OP.ROWS; r++) drift = Math.max(drift, Math.abs(shot.P.rowsDev[r] - OP.rowsDev[r]));
      const S = statsOf(shot, `A=${a}`);
      /* THE COLOUR LAW's OWN TEST, run here so a violation can be LOCATED
       * rather than only counted: output/dots/measure.mjs rejects any pure
       * #000000 pixel, and this term can drive stone toward the black point. */
      let nk = 0, kx0 = 1e9, kx1 = -1, ky0 = 1e9, ky1 = -1;
      const kSample = [];
      for (let i = 0; i < shot.w * shot.h; i++) {
        const o = i * 4;
        if (shot.d[o] || shot.d[o + 1] || shot.d[o + 2]) continue;
        const x = i % shot.w, y = (i / shot.w) | 0;
        nk++;
        if (x < kx0) kx0 = x; if (x > kx1) kx1 = x;
        if (y < ky0) ky0 = y; if (y > ky1) ky1 = y;
        if (kSample.length < 6) kSample.push(`${x},${y}${R0.roi[i] ? ' inROI' : ''}`);
      }
      /* THE SAME SHOT, THROUGH ITS OWN ROI. probe/solve measure every shot
       * through R0 — the ROI of the BASE shot — while mut measures each shot
       * through its own. Round 1 and its verifier read SHELL(0) 0.9955 and
       * 1.0079 off those two paths and reached opposite verdicts about COB_BEV,
       * so which ROI a number came through is not a detail. Both are printed;
       * if they differ, the ROI is the variable and not the shader. */
      const Sown = statsOf(shot, `A=${a} ownROI`, roiOf(shot, oursGrab));
      const dup = fps.get(shot.fp);
      fps.set(shot.fp, a);
      RESULT.black = RESULT.black || [];
      RESULT.black.push({ a, nk, box: [kx0, ky0, kx1, ky1], sample: kSample });
      say(`  ${String(a).padEnd(9)} ${f(S.shell, 4).padStart(8)}   ${f(S.shellPre, 4).padStart(8)}` +
          `        ${f(S.g1, 4).padStart(7)}    ${f(S.g2, 4).padStart(7)}      ${f(S.g3, 4).padStart(7)}` +
          `      ${String(S.nBand).padStart(5)}   ${shot.fp}${dup !== undefined ? `  <== IDENTICAL FRAME TO A=${dup}` : ''}`);
      say(`      own-ROI  SHELL ${f(Sown.shell, 4)}   G1 ${f(Sown.g1, 4)}   G2 ${f(Sown.g2, 4)}   G3 ${f(Sown.g3, 4)}   band n ${Sown.nBand}` +
          `   cam ${shot.cam}${shot.cam === base.cam ? ' (= base)' : '  <== DIFFERENT CAMERA FROM THE BASE SHOT'}`);
      say(`      pure #000000 pixels ${nk}` + (nk ? `  box x ${kx0}..${kx1} y ${ky0}..${ky1}  e.g. ${kSample.join(' · ')}` : '   <- the colour law is clean'));
      say(`      FINGERPRINT  ${FP(shot)}`);
      if (drift > 0.5) say(`      camera drift ${f(drift, 2)} px between this shot's ladder and the ROI's — the ROI may not fit`);
      RESULT.shots.push({ a, ao: shot.ao, fp: shot.fp, sha: shot.sha, black: shot.black, cam: shot.cam, drift,
                          shell: S.shell, shellPre: S.shellPre, g1: S.g1, g2: S.g2,
                          g3: S.g3, g3all: S.g3all, nBand: S.nBand, nAmp: S.nAmp });
    }
    say('');
    say('  (frame fp is a sampled hash of the raw frame — ONE CHANNEL of every 997th');
    say('   pixel of the WHOLE canvas, board and not-board alike. IT IS A CHANGE');
    say('   DETECTOR, NOT AN IDENTITY CERTIFICATE, and round 2 measured the difference:');
    say('   three page loads of an identical build returned SHELL/G1/G2/G3/band-n equal');
    say('   to sixteen significant figures while fp took three different values. A');
    say('   MOVED fp still means something ran; an UNMOVED fp is house law 1\'s warning');
    say('   sign; but "same fp" may NOT be quoted as "same picture", and any claim of');
    say('   byte-identity has to come from a hash of the pixels that are being claimed.)');
    writeFileSync(join(HERE, 'BASEGRAD-PROBE.txt'), out.join('\n') + '\n');
    writeFileSync(join(HERE, 'BASEGRAD-PROBE.json'), JSON.stringify(RESULT, null, 1));
  } else if (MODE === 'solve') {
    /* AMENDMENT 1 §C — the whole solve in ONE process off ONE pinned frame:
     * SHELL(0), the two PRE-DECLARED probes (see BASEGRAD-PREDECLARED.txt), the
     * straight line through those three points, and exactly ONE confirming run
     * at its solution. A is never nudged: the only amplitudes rendered here are
     * two numbers chosen in advance and the root of a stated fit. */
    if (!base.hook) throw new Error('the AO hook is not in the build — solve mode needs VIEW.RECESS.baseAO');
    const TARGET = 0.945, LO = 0.9304, HI = 0.9596;
    const [a1, a2] = ARGS;
    const pts = [];
    say('SOLVE — three measured points, one straight line, one confirming run');
    say(`  pre-declared a1 = ${a1}  a2 = ${a2}   (BASEGRAD-PREDECLARED.txt)`);
    say('');
    /* THE BUILD THIS SOLVE DOCUMENTS, read back from the server that served it.
     * solve mode applies NO substitution: what is printed here is what is on
     * disk in js/game.js and therefore what ships. COB_AO_A is the one constant
     * that does NOT matter to the numbers below — every shot sets it through
     * VIEW.RECESS.baseAO, which is the whole point of the hook — and it is
     * printed anyway so the artefact says what the file held at solve time. */
    const SRV = await servedConstants(PORT);
    RESULT.served = SRV;
    say('  THE BUILD SERVED TO THIS RUN — read back over HTTP from this process\'s own server');
    say(`    js/game.js  ${SRV.__bytes} bytes  sha256 ${SRV.__sha256}`);
    say(`    COB_BEV ${SRV.COB_BEV} · COB_GROUT_D ${SRV.COB_GROUT_D} · COB_GROUT ${SRV.COB_GROUT}` +
        ` · COB_CONTACT ${SRV.COB_CONTACT} · COB_S ${SRV.COB_S} · COB_VAR ${SRV.COB_VAR} · COB_GRAIN ${SRV.COB_GRAIN}`);
    say(`    COB_AO_D0 ${SRV.COB_AO_D0} · COB_AO_D1 ${SRV.COB_AO_D1}` +
        ` · COB_AO_A in the file ${SRV.COB_AO_A} (OVERRIDDEN by the hook on every shot below)`);
    say(`  camera state (projection-ladder hash, one page load, constant here) cam ${base.cam}`);
    say('');
    say('  A          SHELL      SHELL(L_PREREG)   G1 fixed   G2 contact   G3 p50 cells   band n   frame fp');
    for (const a of [0, a1, a2]) {
      const shot = await shoot(a);
      const S = statsOf(shot, `A=${a}`);
      pts.push({ a, shell: S.shell, S, fp: shot.fp });
      say(`  ${String(a).padEnd(9)} ${f(S.shell, 4).padStart(8)}   ${f(S.shellPre, 4).padStart(8)}` +
          `        ${f(S.g1, 4).padStart(7)}    ${f(S.g2, 4).padStart(7)}      ${f(S.g3, 4).padStart(7)}` +
          `      ${String(S.nBand).padStart(5)}   ${shot.fp}`);
      say(`      FINGERPRINT  ${FP(shot)}`);
      RESULT.shots.push({ a, ao: shot.ao, fp: shot.fp, sha: shot.sha, black: shot.black, cam: shot.cam,
                          shell: S.shell, shellPre: S.shellPre,
                          g1: S.g1, g2: S.g2, g3: S.g3, g3all: S.g3all, nBand: S.nBand, nAmp: S.nAmp });
    }
    /* ordinary least squares on three points — stated form, no weighting */
    const n = pts.length;
    const mA = pts.reduce((s, p) => s + p.a, 0) / n;
    const mY = pts.reduce((s, p) => s + p.shell, 0) / n;
    let sab = 0, saa = 0;
    for (const p of pts) { sab += (p.a - mA) * (p.shell - mY); saa += (p.a - mA) * (p.a - mA); }
    const slope = sab / saa, icept = mY - slope * mA;
    const Astar = (TARGET - icept) / slope;
    say('');
    say(`  FIT   SHELL(A) = ${f(icept, 5)} ${slope < 0 ? '-' : '+'} ${f(Math.abs(slope), 5)} A   (ordinary least squares, three points)`);
    for (const p of pts) say(`        residual at A=${p.a}: measured ${f(p.shell, 5)} - fitted ${f(icept + slope * p.a, 5)} = ${(p.shell - (icept + slope * p.a) >= 0 ? '+' : '') + f(p.shell - (icept + slope * p.a), 5)}`);
    say(`  SOLVE SHELL(A*) = ${TARGET}  ->  A* = ${f(Astar, 4)}`);
    say('');
    const shotC = await shoot(Astar);
    const SC = statsOf(shotC, 'confirm');
    const inBand = SC.shell >= LO && SC.shell <= HI;
    say('  THE CONFIRMING RUN — the only other amplitude rendered');
    say(`  ${String(f(Astar, 4)).padEnd(9)} ${f(SC.shell, 4).padStart(8)}   ${f(SC.shellPre, 4).padStart(8)}` +
        `        ${f(SC.g1, 4).padStart(7)}    ${f(SC.g2, 4).padStart(7)}      ${f(SC.g3, 4).padStart(7)}` +
        `      ${String(SC.nBand).padStart(5)}   ${shotC.fp}`);
    say(`      FINGERPRINT  ${FP(shotC)}`);
    say('');
    say(`  B7   |SHELL(A*) - 0.945| = ${f(Math.abs(SC.shell - TARGET), 5)}  against 0.0146`);
    say(`  B7   band [${LO}, ${HI}]  ->  ${inBand ? 'IN BAND' : 'MISS — this is a NON-LINEARITY FINDING and is reported as one'}`);
    say('');
    const S0 = pts[0].S;
    say('  C-G1 THE MUST-FAIL CONTROL (amplitude 0, same process, same frame, one variable)');
    say(`    (i)  SHELL(0) = ${f(S0.shell, 4)} outside [${LO}, ${HI}] ?  ${(S0.shell < LO || S0.shell > HI) ? 'YES — the treatment-off build FAILS the bar' : 'NO — THE BAR IS NOT MEASURING THE TREATMENT'}`);
    say(`    (ii) |SHELL(0) - 1.018| = ${f(Math.abs(S0.shell - 1.018), 4)}  <= 0.0146 ?  ${Math.abs(S0.shell - 1.018) <= 0.0146 ? 'YES' : 'NO'}`);
    say('');
    say('  HOW MUCH C-G2 IS WORTH, STATED WHERE THE SOLVE IS READ. SHELL IS NOT');
    say('  MONOTONE IN A. Measured on this build, one load, one variable:');
    say('     A 0.7 -> 0.9649   0.8 -> 0.9664   0.9 -> 0.9537   1.0 -> 0.9558');
    say('     A 1.1 -> 0.9513   1.2 -> 0.9505   1.4994 -> 0.9343');
    say('  It rises between 0.9 and 1.0 and again between 0.7 and 0.8, and EVERY');
    say('  amplitude from 0.9 upward sits inside B7\'s band. So "in band" is NOT a');
    say('  unique signature of the solved amplitude: a wide interval of A passes B7,');
    say('  and C-G2 (the absurd probe) shows only that the mechanism drives the');
    say('  statistic — not that the root of the fit is the only value that lands.');
    say('  A later reader must not treat an in-band reading as proof of the amplitude.');
    RESULT.solve = { a1, a2, slope, icept, Astar, target: TARGET, band: [LO, HI],
                     confirm: { shell: SC.shell, shellPre: SC.shellPre, g1: SC.g1, g2: SC.g2,
                                g3: SC.g3, g3all: SC.g3all, nBand: SC.nBand, fp: shotC.fp },
                     inBand };
    writeFileSync(join(HERE, 'BASEGRAD-SOLVE.txt'), out.join('\n') + '\n');
    writeFileSync(join(HERE, 'BASEGRAD-SOLVE.json'), JSON.stringify(RESULT, null, 1));
  } else if (MODE === 'mut') {
    /* ── THE TWO NAMED REMEDIES OF AMENDMENT 1 §D, MEASURED ────────────────
     * G1's remedy is "lower COB_BEV", G2's is "lower COB_GROUT_D". Neither has
     * a dev hook, so each candidate build is served as a STRING SUBSTITUTION
     * over js/game.js on its own port — the pattern _qa-recess's KYCTL and
     * _qa-followcam's MUT_KX use — and NOTHING is written to the file until a
     * value has been solved.
     *
     * EACH BUILD IS ITS OWN PAGE LOAD, and a page load is NOT reproducible:
     * measured twice on the identical shipped source, this instrument returned
     * SHELL 1.0135 / 1.0104 and G2 1.5983 / 1.4966, because the follow-cam has
     * eased by an unknown number of frames before the frame is pinned. So every
     * build is shot at BOTH amplitudes WITHIN its own load, the deltas are
     * read within-load, and the identity build is included as the control that
     * says how big the between-load term is. Cross-build absolute levels carry
     * that term and are quoted with it, never without.
     *
     *   node basegrad.mjs mut <A> bev=0.30,grout=0.60  bev=0.18,grout=0.60 ...
     */
    const A = Number(ARGS_RAW[0]);
    const specs = ARGS_RAW.slice(1).map((s) => {
      const o = {};
      for (const kv of s.split(',')) { const [k, v] = kv.split('='); o[k] = Number(v); }
      return o;
    });
    say(`MUTATED BUILDS — served, never written. amplitude probed at 0 and ${A}`);
    say('  Each build is its own PAGE LOAD and a page load lands in one of a small');
    say('  number of DISCRETE camera states. `cam` is a hash of the projection ladder');
    say('  ONLY, so it is the state label: rows with the SAME cam are comparable in');
    say('  absolute level, rows with different cam are not. Round 1 and its verifier');
    say('  each sampled ONE state and reached opposite verdicts about COB_BEV.');
    say('');
    say('  build                       A       SHELL      G1 fixed   G2 contact   G3 p50   band n   cam');
    RESULT.mut = [];
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const port = PORT + 10 + i;
      const subs = [['COB_BEV', sp.bev], ['COB_GROUT_D', sp.grout]].filter((s) => Number.isFinite(s[1]));
      /* the substituting server: identical to serveRepo except that js/game.js
       * is rewritten on the way out, and a substitution that matched nothing
       * throws rather than silently serving the shipped board. */
      const { createServer } = await import('node:http');
      const { readFile } = await import('node:fs/promises');
      const { join: pjoin, normalize, extname } = await import('node:path');
      const ROOT = pjoin(HERE, '..', '..');
      const TY = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
                   '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
                   '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
      let subCount = null;
      const srv = createServer(async (req, res) => {
        try {
          let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
          if (rel === '/') rel = '/index.html';
          const fp2 = pjoin(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
          if (!fp2.startsWith(ROOT)) { res.writeHead(403).end(); return; }
          let b = await readFile(fp2);
          if (rel === '/js/game.js') {
            let src = b.toString('utf8');
            const counts = [];
            for (const [nm, val] of subs) {
              const re = new RegExp('(var\\s+' + nm + '\\s*=\\s*)[-0-9.]+(\\s*;)', 'g');
              const before = src;
              src = src.replace(re, '$1' + val + '$2');
              counts.push([nm, (before.match(re) || []).length]);
            }
            subCount = counts;
            b = Buffer.from(src, 'utf8');
          }
          res.writeHead(200, { 'content-type': TY[extname(fp2).toLowerCase()] || 'application/octet-stream',
                               'cache-control': 'no-store' });
          res.end(b);
        } catch { res.writeHead(404).end('no'); }
      }).listen(port);
      await warmup(browser, port);          // A4-1(a): one discarded page per measured page
      const pg = await browser.newPage();
      pg.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
      const grab = await grabOurs(pg, port);
      const bad = (subCount || []).filter((c) => c[1] !== 1);
      if (!subCount || bad.length)
        throw new Error(`substitution did not apply exactly once: ${JSON.stringify(subCount)}`);
      const tag = subs.map(([n2, v]) => `${n2}=${v}`).join(' ');
      const rows = [];
      let RR = null;
      for (const a of (A === 0 ? [0] : [0, A])) {
        const shot = await shoot(a, pg, grab);
        if (!RR) RR = roiOf(shot, grab);
        const S = statsOf(shot, tag, RR);
        rows.push({ a, shell: S.shell, g1: S.g1, g2: S.g2, g3: S.g3, nBand: S.nBand,
                    fp: shot.fp, sha: shot.sha, black: shot.black, cam: shot.cam });
        say(`  ${tag.padEnd(26)} ${String(a).padEnd(7)} ${f(S.shell, 4).padStart(8)}    ${f(S.g1, 4).padStart(7)}    ` +
            `${f(S.g2, 4).padStart(7)}   ${f(S.g3, 4).padStart(6)}   ${String(S.nBand).padStart(5)}   ${shot.cam}`);
        say(`  ${' '.repeat(26)} FINGERPRINT  ${FP(shot)}`);
        /* AND LOOK AT IT. A remedy judged only on the statistic it repairs is
         * how a board gets clamped into something nobody would ship. */
        if (a === A) {
          const ZW = 260, ZH = 180;
          const zy = Math.max(0, Math.round((RR.bandY[0] + RR.bandY[1]) / 2) - ZH / 2);
          const zx2 = Math.max(0, Math.min(shot.w - ZW, 688));
          const sheet = blank(ZW * 3, ZH * 3 + 24, [14, 10, 14]);
          blit(sheet, nnUp(crop(shot, zx2, zy, ZW, ZH), 3), 0, 24);
          label(sheet, `${tag}  AO ${A}  ${S.nBand} BAND STONES  3X`, 6, 8);
          await savePng(pg, join(HERE, `BASEGRAD-MUT-${i}.png`), sheet);
          say(`  ${' '.repeat(26)} wrote BASEGRAD-MUT-${i}.png`);
        }
      }
      if (rows.length > 1) say(`  ${' '.repeat(26)} delta   ${((rows[1].shell - rows[0].shell) >= 0 ? '+' : '') + f(rows[1].shell - rows[0].shell, 4)}    ` +
          `${((rows[1].g1 - rows[0].g1) >= 0 ? '+' : '') + f(rows[1].g1 - rows[0].g1, 4)}    ` +
          `${((rows[1].g2 - rows[0].g2) >= 0 ? '+' : '') + f(rows[1].g2 - rows[0].g2, 4)}   ` +
          `${((rows[1].g3 - rows[0].g3) >= 0 ? '+' : '') + f(rows[1].g3 - rows[0].g3, 4)}   <- WITHIN THIS LOAD`);
      say('');
      RESULT.mut.push({ spec: sp, subs: subCount, rows });
      await pg.close();
      srv.close();
    }
    writeFileSync(join(HERE, 'BASEGRAD-MUT.txt'), out.join('\n') + '\n');
    writeFileSync(join(HERE, 'BASEGRAD-MUT.json'), JSON.stringify(RESULT, null, 1));
  } else if (MODE === 'black') {
    /* ── THE COLOUR LAW AS A FUNCTION OF THE AMPLITUDE ──────────────────────
     * PREREG-REAUTHOR.txt: "If the rebuild tips ROUTE-vs-LAVA or the colour
     * law, THE STONE FIELD IS CLAMPED, NOT THE CHECK." The check is
     * output/dots/measure.mjs and it is NOT TOUCHED by this file, by this job,
     * or by anything in it. What this mode does is make the clamp SOLVABLE:
     * measure.mjs re-renders from a cold page for one build and takes ~90 s, so
     * a sweep over amplitudes through it is six page loads of six different
     * cameras. This mode renders measure.mjs's OWN frame — its device width,
     * its lobby state, its ROI — once per amplitude in ONE page load, one
     * variable, and hands the pixels to measure.mjs's OWN `hsv`/`lumB` out of
     * ../tilemock2/lib2.mjs. The colour-law arithmetic is therefore the same
     * code, imported and not transcribed; only the ~20 lines of frame/ROI glue
     * are restated.
     *
     * AND THE GLUE IS VALIDATED END TO END, not by inspection: run at the
     * amplitude a build ships, this mode must reproduce the pure-#000000 count
     * measure.mjs itself published for that build. Round 1's shipped board
     * (COB_BEV 0.30, COB_AO_A 1.3443) published 429 dots-OFF / 404 dots-ON.
     * If those two numbers do not come back, the glue has drifted and every
     * other row here is void. That reproduction is printed FIRST.
     *
     *   node basegrad.mjs black 0 1.3443 1.6
     */
    /* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
     *      const PXT_M = 50;
     * A RENDER TARGET, not a ruler: "render our board so a MID-BOARD cell comes
     * out 50 device px", devW = round(PXT_M / per * V.W), with `per` read out of the
     * LIVE camera solve. A free choice of output resolution, and this round's
     * published numbers are only reproducible at it — SO THE VALUE DOES NOT MOVE,
     * only its provenance. It now comes from output/ruler/ruler.mjs's board-keyed
     * registry, so the compact ~28x31 map candidate THROWS here instead of
     * silently inheriting the 25x50 board's number.
     * ⚠ WHERE THIS SAME NAME IS USED AS THE ANCHOR OF THE "AT A MATCHED SCALE"
     * BAND (P.cellWDev[r] within BAND x PXT_M) it is still asking a question about
     * OUR OWN RENDER, which is legitimate and unchanged. The anchor that WAS
     * wrong is REF_ANCHOR — see the block at its declaration.
     * RULER SWEEP, 2026-08-22 — output/ruler/SWEEP.txt. */
    const PXT_M = renderTilePx('25x50', 'stones/basegrad.mjs measure arm');   // = 50, DERIVED from the registry
    const ROI_PX = 700;
    await warmup(browser, PORT);            // A4-1(a): discarded page before the measured one
    const pg = await browser.newPage();
    pg.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    await pg.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await pg.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
    }, { timeout: 30000 });
    const SRVB = await servedConstants(PORT);
    RESULT.served = SRVB;
    say('THE COLOUR LAW vs THE BASE-SHADOW AMPLITUDE — measure.mjs\'s frame, ONE page load');
    say(`  build served: COB_BEV ${SRVB.COB_BEV} · COB_GROUT_D ${SRVB.COB_GROUT_D} · COB_AO_A in file ${SRVB.COB_AO_A}`);
    say(`  js/game.js sha256 ${SRVB.__sha256}`);
    say('');
    const laws = (d, n) => {
      let bi = -1, bY = -1, cyan = 0, pureK = 0, pureW = 0;
      let kx0 = 1e9, kx1 = -1, ky0 = 1e9, ky1 = -1;
      for (let i = 0; i < n; i++) {
        const o = i * 4, r = d[o], g = d[o + 1], b = d[o + 2];
        const yy = lumB(r, g, b);
        if (yy > bY) { bY = yy; bi = i; }
        const t = hsv(r, g, b);
        if (t.h >= 160 && t.h <= 200 && t.s > 0.25 && t.v > 0.20) cyan++;
        if (r === 0 && g === 0 && b === 0) {
          pureK++;
          const x = i % ROI_PX, y = (i / ROI_PX) | 0;
          if (x < kx0) kx0 = x; if (x > kx1) kx1 = x;
          if (y < ky0) ky0 = y; if (y > ky1) ky1 = y;
        }
        if (r === 255 && g === 255 && b === 255) pureW++;
      }
      const hex = '#' + [0, 1, 2].map((k) => d[bi * 4 + k].toString(16).padStart(2, '0')).join('');
      return { hex, bY, cyan, pureK, pureW, box: pureK ? [kx0, ky0, kx1, ky1] : null };
    };
    say('  A          dotsOFF #000000   dotsON #000000   cyan OFF/ON   #FFFFFF OFF/ON   brightest (dotsON)');
    RESULT.black = [];
    for (const a of ARGS) {
      const o = await pg.evaluate(async (ROI, PXTv, aoAmp) => {
        const G = window.SwoobahGame, V = G.VIEW;
        V.RECESS.baseAO(aoAmp);
        const z = V.CAM.zoom();
        const per = (V.povX(1, V.ROWS / 2 + 0.5) - V.povX(0, V.ROWS / 2 + 0.5));
        const devW = Math.round(PXTv / per * V.W);
        function shot(noDots, play) {
          V.RECESS.flat(false);
          const cv = document.createElement('canvas');
          cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
          const x = cv.getContext('2d', { willReadFrequently: true });
          G.__setContextsForTest(x, cv);
          V.CAM.zoom(z);
          const s = G.newGame();
          /* THE UN-PAUSED PLAY FRAME — the frame a player in a run actually
           * gets. measure.mjs renders G.newGame() as it comes, i.e. phase
           * 'idle', which paints the PLACE A BET plate over the board; that is
           * the frame its ROI overlaps and the frame the banned-literal arm has
           * always been counting. `play` switches the SAME canvas, the SAME ROI
           * and the SAME colour-law code to the frame with no plate on it, so
           * the two can be reported side by side instead of one standing in for
           * the other. One variable: the phase. */
          if (play) {
            s.round.phase = { kind: 'active' };
            s.round.survived = 1e9; s.round.rung = 0; s.round.outcome = null;
            s.warden = null; s.idleFrames = 0; s.phase = 'play'; s.paused = false;
          }
          s.player.x = 12 * V.TILE + V.TILE / 2;
          s.player.y = 25 * V.TILE + V.TILE / 2;
          if (noDots) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
          x.clearRect(0, 0, cv.width, cv.height);
          G.render(s);
          s.player.x = -9999; s.player.y = -9999;
          for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
          x.clearRect(0, 0, cv.width, cv.height);
          G.render(s);
          const cx = (cv.width - ROI) >> 1;
          const cy = Math.round(cv.height * 0.20);
          const d = x.getImageData(cx, cy, ROI, ROI);
          let bin = ''; const CH = 32768;
          for (let i = 0; i < d.data.length; i += CH) bin += String.fromCharCode.apply(null, d.data.subarray(i, i + CH));
          return { b64: btoa(bin), cx, cy, devW, devH: cv.height };
        }
        const treat = shot(false, false), noDot = shot(true, false);
        const pTreat = shot(false, true), pNoDot = shot(true, true);
        return { treat, noDot, pTreat, pNoDot, ao: V.RECESS.baseAO() };
      }, ROI_PX, PXT_M, a);
      const N = ROI_PX * ROI_PX;
      const dT = new Uint8ClampedArray(Buffer.from(o.treat.b64, 'base64'));
      const dN = new Uint8ClampedArray(Buffer.from(o.noDot.b64, 'base64'));
      const LT = laws(dT, N);
      const LN = laws(dN, N);
      say(`  ${String(a).padEnd(9)} ${String(LN.pureK).padStart(14)}   ${String(LT.pureK).padStart(14)}` +
          `   ${String(LN.cyan + '/' + LT.cyan).padStart(11)}   ${String(LN.pureW + '/' + LT.pureW).padStart(14)}` +
          `   ${LT.hex} Ylin ${f(LT.bY, 4)}`);
      /* A4-1(b): every measured row carries a render-state fingerprint. These
       * are SHA-256 over the ROI's own full RGBA buffer — the exact bytes the
       * colour law was evaluated on, not the frame they were cut from. */
      say(`      FINGERPRINT  dotsOFF sha256 ${fp256({ d: dN, w: ROI_PX })}`);
      say(`                   dotsON  sha256 ${fp256({ d: dT, w: ROI_PX })}`);
      if (LT.pureK || LN.pureK)
        say(`      #000000 bbox in the ${ROI_PX}x${ROI_PX} ROI (x0,y0,x1,y1):  dotsOFF ${LN.box ? LN.box.join(',') : '-'}   dotsON ${LT.box ? LT.box.join(',') : '-'}`);
      say(`      -> BET/IDLE frame, cyan/black/white clause ${(LN.cyan + LN.pureK + LN.pureW === 0 && LT.cyan + LT.pureK + LT.pureW === 0) ? 'PASS' : 'FAIL'}`);
      /* ── AND THE SAME LAW ON THE UN-PAUSED PLAY FRAME ────────────────────
       * Same canvas, same ROI, same code, one variable: no plate over the
       * board. It is quoted even when it is clean, because a frame that was
       * already green is the baseline that says the plate repaint did not move
       * it — "it was fine before" is not a measurement. */
      const dPT = new Uint8ClampedArray(Buffer.from(o.pTreat.b64, 'base64'));
      const dPN = new Uint8ClampedArray(Buffer.from(o.pNoDot.b64, 'base64'));
      const PT = laws(dPT, N), PN = laws(dPN, N);
      say(`      PLAY frame   dotsOFF #000000 ${PN.pureK} · cyan ${PN.cyan} · #FFFFFF ${PN.pureW}` +
          `    dotsON #000000 ${PT.pureK} · cyan ${PT.cyan} · #FFFFFF ${PT.pureW}   brightest ${PT.hex} Ylin ${f(PT.bY, 4)}`);
      say(`      FINGERPRINT  play dotsOFF sha256 ${fp256({ d: dPN, w: ROI_PX })}`);
      say(`                   play dotsON  sha256 ${fp256({ d: dPT, w: ROI_PX })}`);
      say(`      -> PLAY frame, cyan/black/white clause ${(PN.cyan + PN.pureK + PN.pureW === 0 && PT.cyan + PT.pureK + PT.pureW === 0) ? 'PASS' : 'FAIL'}`);
      RESULT.black.push({ a, aoReadBack: o.ao, roi: { cx: o.treat.cx, cy: o.treat.cy, devW: o.treat.devW, devH: o.treat.devH },
                          dotsOff: LN, dotsOn: LT, playOff: PN, playOn: PT });
    }
    await pg.close();
    say('');
    say('  measure.mjs is the gate and it is untouched. This mode is the SEARCH, not the verdict:');
    say('  the shipped amplitude is re-measured by measure.mjs itself and that output is what counts.');
    writeFileSync(join(HERE, 'BASEGRAD-BLACK.txt'), out.join('\n') + '\n');
    writeFileSync(join(HERE, 'BASEGRAD-BLACK.json'), JSON.stringify(RESULT, null, 1));
  } else if (MODE === 'pics') {
    if (!base.hook) throw new Error('the AO hook is not in the build — pics mode needs VIEW.RECESS.baseAO');
    const [aBefore, aAfter] = ARGS;
    /* the causeway crop: chosen ONCE, on the BEFORE frame, in the 50 px/tile
     * band, on the densest stone in it — the rule OURS-SEG-ZOOM.png uses — and
     * then applied UNCHANGED to both frames. A crop re-chosen per frame is a
     * second variable. */
    const ZW = 260, ZH = 180;
    const shotB = await shoot(aBefore);
    const MB = masks(shotB);
    const zy = Math.max(0, Math.round((oursBandY[0] + oursBandY[1]) / 2) - ZH / 2);
    let best = 0, bx = Math.round(OW / 2);
    for (let x = ZW / 2; x < OW - ZW / 2; x += 8) {
      let n = 0;
      for (let y = zy; y <= zy + ZH; y += 3) for (let dx = -ZW / 2; dx < ZW / 2; dx += 3) {
        const i = y * OW + x + dx; if (oursRoi[i] && !MB.warm[i]) n++;
      }
      if (n > best) { best = n; bx = x; }
    }
    const zx = Math.max(0, Math.min(OW - ZW, bx - ZW / 2));
    say(`causeway crop x ${zx} y ${zy} ${ZW}x${ZH} at 3x, chosen on the BEFORE frame and reused`);
    for (const [nm, a, shot] of [['BEFORE', aBefore, shotB], ['AFTER', aAfter, await shoot(aAfter)]]) {
      const sheet = blank(ZW * 3, ZH * 3 + 24, [14, 10, 14]);
      blit(sheet, nnUp(crop(shot, zx, zy, ZW, ZH), 3), 0, 24);
      label(sheet, `${nm}  BASE-SHADOW AMPLITUDE ${a}  3X  ${f(cellPxRow[zy + ZH / 2], 1)} PX PER TILE`, 6, 8);
      await savePng(page, join(HERE, `BASEGRAD-CAUSEWAY-${nm}.png`), sheet);
      say(`  wrote BASEGRAD-CAUSEWAY-${nm}.png   frame fp ${shot.fp}   ao ${f(shot.ao, 4)}`);
    }
    /* and the framing the player actually gets: 377 CSS px, the ATSIZE377 form
     * of output/pitch/boardshots.mjs, at the same pinned position */
    for (const [nm, a] of [['BEFORE', aBefore], ['AFTER', aAfter]]) {
      const uri = await page.evaluate(async (aoAmp, CSSW, midCol, midRow) => {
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
        S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
        /* NOT PAUSED: `paused` paints a PAUSED plate over the middle of the
         * board, which is the one part of the frame this pair is for. The
         * measurement path keeps paused ON because it reads pixels away from
         * the plate; the picture path matches boardshots.mjs instead. */
        S.paused = false;
        V.RECESS.baseAO(aoAmp);
        V.CAM.zoom(1.62);
        S.frame = 0;   // the pinned animation clock — see grab.mjs grabOurs
        G.render(S);   // cold bake
        S.frame = 0;
        G.render(S);   // the frame that is kept
        /* THE COLOUR LAW's pure-#000000 clause, counted on THIS frame — the
         * one a player in a run actually gets, at device resolution, with no
         * banner plate over the board. output/dots/measure.mjs reads a LOBBY
         * frame whose ROI contains the PLACE A BET plate, and that plate is
         * 0.9-alpha #000000, so it publishes 0.1 x board. This number says
         * whether the BOARD ITSELF ever reaches the black point. */
        const xc = cv.getContext('2d', { willReadFrequently: true });
        const dd = xc.getImageData(0, 0, cv.width, cv.height).data;
        let nk2 = 0;
        for (let i = 0; i < cv.width * cv.height; i++) {
          const o = i * 4;
          if (!dd[o] && !dd[o + 1] && !dd[o + 2] && dd[o + 3] === 255) nk2++;
        }
        window.__nk = nk2;
        const sm = document.createElement('canvas');
        sm.width = CSSW; sm.height = Math.round(CSSW * cv.height / cv.width);
        const sx2 = sm.getContext('2d');
        sx2.imageSmoothingEnabled = true; sx2.imageSmoothingQuality = 'high';
        sx2.drawImage(cv, 0, 0, sm.width, sm.height);
        return sm.toDataURL('image/png');
      }, a, 377, oursGrab.P.midCol, oursGrab.P.midRow);
      writeFileSync(join(HERE, `BASEGRAD-ATSIZE377-${nm}.png`), Buffer.from(uri.split(',')[1], 'base64'));
      const nk2 = await page.evaluate(() => window.__nk);
      say(`  wrote BASEGRAD-ATSIZE377-${nm}.png   amplitude ${a}   pure #000000 on the un-paused PLAY frame at device resolution: ${nk2}`);
    }
    writeFileSync(join(HERE, 'BASEGRAD-PICS.txt'), out.join('\n') + '\n');
  } else {
    throw new Error(`unknown mode ${MODE}`);
  }
} finally {
  if (browser) await browser.close();
  server.close();
}
