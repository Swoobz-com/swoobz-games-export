/* warmfit.mjs — JOB 2's IMPLEMENTATION HALF, MEASURED.
 *
 *   node output/depthgrade/warmfit.mjs <amp> [<amp> ...]
 *   node output/depthgrade/warmfit.mjs off 1.35 2.30 --png
 *
 * `off` and `1.0` are the same thing (the grade switched off). `ship` renders
 * whatever js/game.js's own GRADE_WF says, with NO hook called at all — so the
 * shipped constant and the hook can be shown to agree instead of assumed to.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHAT THIS FILE IS FOR, AND WHAT IT DELIBERATELY IS NOT
 * ─────────────────────────────────────────────────────────────────────────────
 * PREREG-DEPTHGRADE.txt AMENDMENT W asks for three things this harness supplies
 * and nothing else:
 *
 *   W-1  an OFF SWITCH that can be shown to work — one variable, one browser
 *        process, one field, invalidating recRaster AND texBake.
 *   W-2  an amplitude SOLVED from a zero point and two probes DECLARED IN
 *        WRITING BEFORE THEY ARE RENDERED, never nudged toward whatever passes.
 *   W-5  five guards, reported before/after whatever they read.
 *
 * IT DOES NOT RE-MEASURE THE REFERENCE. The reference is a fixed JPEG and its
 * per-depth warmth profile was measured once, by the pre-registered instrument
 * (output/depthgrade/depth.mjs), and published in DEPTHGRADE.json. That file is
 * READ here and quoted with its provenance — the same pattern _qa-recess.mjs
 * already uses for the reference's lip numbers ("not re-derived here"). A second
 * implementation of the reference measurement is a second thing that can drift,
 * and the drift would be invisible: it would move the TARGET.
 *
 * WHAT PROVES THIS HARNESS IS COMMENSURABLE WITH THAT ONE is not an argument,
 * it is the OFF row. With the grade off, this file must reproduce DEPTHGRADE's
 * own published W1 of 0.3403 and warmth profile 1.59 1.53 1.47 1.46 1.44 1.40.
 * If it does not, no row below means anything and the run says so.
 *
 * ── THE ONE PIECE OF depth.mjs COPIED HERE, AND IT IS SAID PLAINLY ──────────
 * `rowTables` and the OURS ROI construction are transcribed verbatim from
 * output/depthgrade/depth.mjs (lines 215-231 and 659-690). They could not be
 * imported: depth.mjs is a script with a top-level await and importing it runs
 * the entire measurement round. The transcription is not trusted on inspection
 * — the OFF row above is what tests it.
 *
 * ── W-6: EVERY ROW CARRIES A FINGERPRINT ────────────────────────────────────
 * SHA-256 of the FULL raw RGBA buffer, from grab.mjs's fp256, beside every
 * measured row, plus the pure-black count as the cheap proxy. A row without one
 * is not a measurement — four verdicts in this round were overturned by
 * unpinned measurement, and two of them looked exactly like results.
 */
import { serveRepo, launch, warmup, grabOurs, savePng, fp256, blackCount, ROOT } from '../pitch/grab.mjs';
import { masks, edt, cc } from '../tilemock2/metric.mjs';
import { median, s2l, hsv } from '../tilemock2/lib2.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..');
const PORT = Number(process.env.WARMFIT_PORT || 5731);

/* the constants, IDENTICAL to depth.mjs's and quoted from it */
const NB = 6, DOT_EXCL = 0.20, INSET = 10;

/* THE REFERENCE, READ NOT RE-DERIVED */
const DG = JSON.parse(readFileSync(join(HERE, 'DEPTHGRADE.json'), 'utf8'));
const REF_WSTAR = DG.warmth.ref;          // warmth*, far -> near
const REF_GW = DG.warmth.GwR;             // warmth*(near) / warmth*(far)
const PUB_W1 = DG.warmth.w1, PUB_W2 = DG.warmth.w2;

const args = process.argv.slice(2);
const WANT_PNG = args.includes('--png');
const AMPS = args.filter((a) => a !== '--png');
if (!AMPS.length) { console.log('usage: node warmfit.mjs <off|ship|amp> [...] [--png]'); process.exit(2); }

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '  -  ');
const pad = (s, n) => String(s).padStart(n);

/* ── verbatim from depth.mjs:215 ──────────────────────────────────────────── */
function rowTables(h, wAt, pAt, yLo, yHi) {
  const dOf = (() => {
    const a = Math.log(wAt(yLo)), b = Math.log(wAt(yHi)), den = b - a;
    return (y) => (Math.abs(den) < 1e-9 ? 0.5 : Math.max(0, Math.min(1, (Math.log(wAt(y)) - a) / den)));
  })();
  const pRow = new Float64Array(h), wRow = new Float64Array(h),
        gRow = new Float64Array(h), dRow = new Float64Array(h), bRow = new Int32Array(h).fill(-1);
  for (let y = 0; y < h; y++) {
    if (y < yLo || y > yHi) continue;
    pRow[y] = pAt(y); wRow[y] = wAt(y);
    gRow[y] = Math.sqrt(pRow[y] * wRow[y]);
    dRow[y] = dOf(y);
    bRow[y] = Math.max(0, Math.min(NB - 1, Math.floor(dRow[y] * NB)));
  }
  return { pRow, wRow, gRow, dRow, bRow, dOf };
}

/* ── OUR geometry + ROI, verbatim from depth.mjs:659 ──────────────────────── */
function oursGeom(ours) {
  const OW = ours.w, OH = ours.h, OP = ours.P;
  const cxDev = (OP.colsDev[0] + OP.colsDev[OP.COLS]) / 2;
  const rowOf = new Int32Array(OH).fill(-1);
  for (let r = 0; r < OP.ROWS; r++) {
    const y0 = Math.max(0, Math.ceil(OP.rowsDev[r])), y1 = Math.min(OH - 1, Math.floor(OP.rowsDev[r + 1]));
    for (let y = y0; y <= y1; y++) rowOf[y] = r;
  }
  const visRows = [];
  for (let r = 0; r < OP.ROWS; r++) if (OP.rowsDev[r] >= 0 && OP.rowsDev[r + 1] <= OH - 1) visRows.push(r);
  const oyLo = OP.centresDev[visRows[0]], oyHi = OP.centresDev[visRows[visRows.length - 1]];
  const wAt = (y) => OP.cellWDev[Math.max(0, Math.min(OP.ROWS - 1, rowOf[Math.max(0, Math.min(OH - 1, Math.round(y)))] < 0 ? visRows[0] : rowOf[Math.round(y)]))];
  const pAt = (y) => { const r = rowOf[Math.max(0, Math.min(OH - 1, Math.round(y)))]; const rr = r < 0 ? visRows[0] : r; return OP.rowsDev[rr + 1] - OP.rowsDev[rr]; };
  const roi = new Uint8Array(OW * OH);
  for (let y = Math.ceil(oyLo); y <= Math.floor(oyHi); y++) {
    const r = rowOf[y];
    if (r < 0) continue;
    const half = (OP.COLS / 2) * OP.cellWDev[r] - INSET;
    const x0 = Math.max(0, Math.ceil(cxDev - half)), x1 = Math.min(OW - 1, Math.floor(cxDev + half));
    for (let x = x0; x <= x1; x++) roi[y * OW + x] = 1;
  }
  const pxDev = cxDev + (OP.midCol + 0.5 - OP.COLS / 2) * OP.cellWDev[OP.midRow];
  const pyDev = OP.centresDev[OP.midRow], pc = OP.cellWDev[OP.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(OH - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(OW - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      roi[y * OW + x] = 0;
  const T = rowTables(OH, wAt, pAt, oyLo, oyHi);
  /* the SHADER'S OWN ramp, folded onto the measurement's bins: for each bin,
   * the mean of V.GRADE.warm(row) over the board rows whose centre lands in it.
   * Nothing is re-derived — grab.mjs handed the ramp back evaluated. */
  const binWarm = new Array(NB).fill(0), binN = new Array(NB).fill(0), binD = new Array(NB).fill(0);
  if (OP.gradeWarmRow) {
    for (let r = 0; r < OP.ROWS; r++) {
      const y = Math.round(OP.centresDev[r]);
      if (y < 0 || y >= OH) continue;
      const b = T.bRow[y];
      if (b < 0) continue;
      binWarm[b] += OP.gradeWarmRow[r]; binD[b] += OP.gradeDRow[r]; binN[b]++;
    }
  }
  for (let b = 0; b < NB; b++) { if (binN[b]) { binWarm[b] /= binN[b]; binD[b] /= binN[b]; } else { binWarm[b] = NaN; binD[b] = NaN; } }
  OP.binWarm = binWarm; OP.binD = binD;
  return { OW, OH, OP, roi, T, visRows, wAt, pAt, oyLo, oyHi };
}

/* ── THE STATISTIC. depth.mjs's `battery`, reduced to the quantities W1/W2 and
 *    the five guards need, with the SAME definitions:
 *      stone  = ROI AND NOT warm AND >= 0.20 row pitches from any dot
 *      warmth = median(rw) / median(bw), both linear chromaticities
 *      Y*     = median stone Y / the frame's own whole-ROI median stone Y
 *    Nothing here is a new definition; the two that could have been (`stone`
 *    and `warmth`) are the two the whole comparison turns on. */
function stats(img, G) {
  const w = img.w, h = img.h;
  const M = masks(img);
  const dDot = edt(M.dot, w, h);
  const stone = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    if (G.T.bRow[y] < 0) continue;
    const excl = DOT_EXCL * G.T.pRow[y];
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!G.roi[i] || M.warm[i] || dDot[i] < excl) continue;
      stone[i] = 1;
    }
  }
  const rwV = [], bwV = [], YV = [];
  for (let b = 0; b < NB; b++) { rwV.push([]); bwV.push([]); YV.push([]); }
  let roiN = 0, warmN = 0, poolN = 0;
  for (let y = 0; y < h; y++) {
    const b = G.T.bRow[y];
    if (b < 0) continue;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!G.roi[i]) continue;
      roiN++;
      if (M.pool[i]) poolN++;
      if (M.warm[i]) { warmN++; continue; }
      if (!stone[i]) continue;
      const o = i * 4, lr = s2l(img.d[o]), lg = s2l(img.d[o + 1]), lb = s2l(img.d[o + 2]);
      const sum = lr + lg + lb;
      rwV[b].push(M.rw[i]);
      bwV[b].push(sum > 1e-9 ? lb / sum : 0);
      YV[b].push(M.Y[i]);
    }
  }
  const allY = [];
  for (let b = 0; b < NB; b++) for (const v of YV[b]) allY.push(v);
  const Yref = median(allY);
  const warmth = [], Ystar = [], nPx = [];
  for (let b = 0; b < NB; b++) {
    warmth.push(median(rwV[b]) / median(bwV[b]));
    Ystar.push(median(YV[b]) / Yref);
    nPx.push(rwV[b].length);
  }
  const wm = median(warmth.slice());
  const wStar = warmth.map((v) => v / wm);

  /* ── V1: THE COLOUR LAW's OWN CYAN RULE, over the whole frame, with the
   *    SAME definition output/dots/measure.mjs uses (h 160..200, s > 0.25,
   *    v > 0.20). Imported hsv, not a second one. This is a cheap tripwire in
   *    the fitting loop; the gate itself is still run and quoted. */
  let cyan = 0;
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const t = hsv(img.d[o], img.d[o + 1], img.d[o + 2]);
    if (t.h >= 160 && t.h <= 200 && t.s > 0.25 && t.v > 0.20) cyan++;
  }

  /* ── THE LAVA CLASSIFIER'S OWN COUNT. A warmth grade pushes stone TOWARD the
   *    hue band `isLavaPx` calls lava, and a warm blob over 400 px is promoted
   *    to a POOL — which is exactly why the ember rim was refused. If the grade
   *    reclassifies stone as lava, the segmentation moves under the statistic
   *    and every number here is measuring a different set of pixels. Counted,
   *    not assumed. */
  const dotCC = cc(M.dot, w, h);
  const cores = [];
  {
    const acc = new Map();
    for (let i = 0; i < w * h; i++) {
      const id = dotCC.lab[i];
      if (id < 0 || !G.roi[i]) continue;
      let a = acc.get(id);
      if (!a) { a = { n: 0, mx: 0 }; acc.set(id, a); }
      a.n++; if (M.Y[i] > a.mx) a.mx = M.Y[i];
    }
    for (const a of acc.values()) if (a.n >= 4) cores.push(a.mx);
  }
  return { warmth, wStar, Ystar, nPx, cyan, roiN, warmN, poolN,
           nDot: cores.length, dotCore: cores.length ? median(cores) : NaN, Yref };
}

const rms = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (Math.log(v) - Math.log(b[i])) ** 2, 0) / a.length);

const HEAD = execSync('git rev-parse HEAD', { cwd: REPO }).toString().trim();
const HASH0 = execSync('git hash-object swoobah-man/js/game.js', { cwd: REPO }).toString().trim();

const { server } = serveRepo(PORT);
let browser = null;
const rows = [];
try {
  browser = await launch();                    // PIN_ARGS
  await warmup(browser, PORT);                 // the discarded warm-up page

  say('WARMTH GRADE — the implementation half, measured on the pinned instrument');
  say('='.repeat(86));
  say(`repo HEAD          ${HEAD}`);
  say(`js/game.js blob    ${HASH0}`);
  say(`instrument         output/depthgrade/warmfit.mjs on output/pitch/grab.mjs`);
  say(`                   PIN_ARGS + warmup() + S.frame = 0   (PREREG-REAUTHOR A4-1)`);
  say(`reference          READ from DEPTHGRADE.json, HEAD ${DG.HEAD.slice(0, 10)}, game blob ${String(DG.HASH0).slice(0, 10)}`);
  say(`                   warmth* far->near  ${REF_WSTAR.map((v) => v.toFixed(3)).join('  ')}`);
  say(`                   Gw(REF) ${f(REF_GW)}   published W1 today ${f(PUB_W1)}   W2 ${f(PUB_W2)}`);
  say(`bars               W1 |ln Gw(OURS) - ln Gw(REF)| <= ln(1.15) = ${f(Math.log(1.15))}`);
  say(`                   W2 RMS(ln warmth*ours - ln warmth*ref)   <= ln(1.10) = ${f(Math.log(1.10))}`);
  say('');

  /* `WF` or `WF@WMAX`. The second form is ONLY for the absurd control: at the
   * shipped bound an absurd amplitude runs into the clamp and the control then
   * measures the clamp instead of the ramp. Every row prints the bound it ran
   * at, so a lifted one cannot be quoted as a shipped one. */
  for (const a of AMPS) {
    const isShip = a === 'ship';
    const [ampS, wmaxS] = String(a).split('@');
    const amp = isShip ? null : (ampS === 'off' ? 1 : Number(ampS));
    const wmax = wmaxS === undefined ? null : Number(wmaxS);
    const before = isShip ? null
      : (wmax === null ? `V.GRADE.wf(${amp});` : `V.GRADE.wmax(${wmax}); V.GRADE.wf(${amp});`);
    /* ── A FRESH PAGE PER ROW, AND IT IS NOT TIDINESS ─────────────────────
     * Found by running the same amplitude twice: driving several grabOurs
     * calls through ONE page gives the FIRST navigation a different raw-RGBA
     * hash from every later one, and with it a W1 that moves by 0.012 — a
     * third of the bar. PINPROBE's pinned condition is "--disable-gpu + a
     * discarded warm-up, over 2 launches x 3 FRESH pages", and re-navigating
     * one page is not that state. Every row below is therefore a fresh page's
     * first navigation, which is exactly the condition depth.mjs measured in
     * and the condition the published fingerprint c596ad24 was taken in. */
    const t0 = Date.now();
    const page = await browser.newPage();
    let ours;
    try { ours = await grabOurs(page, PORT, before); } finally { await page.close().catch(() => {}); }
    const G = oursGeom(ours);
    const S = stats(ours, G);
    const Gw = S.wStar[NB - 1] / S.wStar[0];
    const w1 = Math.abs(Math.log(Gw) - Math.log(REF_GW));
    const w2 = rms(S.wStar, REF_WSTAR);
    const fp = fp256(ours), blk = blackCount(ours);
    const tag = isShip ? `ship(WF ${ours.P.gradeWF})` : (ampS === 'off' ? 'off (WF 1)' : `WF ${amp}`)
      + (wmax === null ? '' : ` @WMAX ${wmax} — CONTROL, BOUND LIFTED`);
    const base = rows.length ? rows[0].S.warmth : null;
    rows.push({ tag, amp: isShip ? ours.P.gradeWF : amp, wmax, Gw, w1, w2, S, fp, blk });
    say(`── ${tag}   ${Date.now() - t0} ms`);
    say(`   fp256 ${fp}`);
    say(`   pure #000000 ${blk} · in-page GRADE_WF ${ours.P.gradeWF} · WMAX ${ours.P.gradeWMAX} · ROI ${S.roiN} px · lava ${S.warmN} · pool ${S.poolN} · dots ${S.nDot}`);
    say(`   ramp warm(bin)      ${ours.P.binWarm.map((v) => v.toFixed(4)).join('  ')}   (the shader's OWN function, at each bin's mid row)`);
    say(`   warmth  far->near   ${S.warmth.map((v) => v.toFixed(4)).join('  ')}`);
    if (base) say(`   warmth / row 1      ${S.warmth.map((v, i) => (v / base[i]).toFixed(4)).join('  ')}   <- what the grade actually did, per bin`);
    say(`   warmth*             ${S.wStar.map((v) => v.toFixed(4)).join('  ')}`);
    say(`   Y*                  ${S.Ystar.map((v) => v.toFixed(4)).join('  ')}   (V5)`);
    say(`   stone px per bin    ${S.nPx.map((v) => pad(v, 7)).join(' ')}`);
    say(`   Gw ${f(Gw)}   W1 ${f(w1)} ${w1 <= Math.log(1.15) ? 'GREEN' : 'RED  '}   W2 ${f(w2)} ${w2 <= Math.log(1.10) ? 'GREEN' : 'RED'}`);
    say(`   V1 cyan ${S.cyan}   ·  V2 dot core median Y ${f(S.dotCore, 6)}  (n ${S.nDot})`);
    say(`   V5 ABSOLUTE whole-ROI median stone Y ${f(S.Yref, 6)}   ·  dot core / stone ${f(S.dotCore / S.Yref, 3)}`);
    say('');
    if (WANT_PNG) {
      const nm = isShip ? 'ship' : (ampS === 'off' ? 'off' : `wf${String(a).replace(/[.@]/g, 'p')}`);
      const wp = await browser.newPage();
      try { await savePng(wp, join(HERE, `WARM-${nm}.png`), ours); } finally { await wp.close().catch(() => {}); }
      say(`   -> WARM-${nm}.png`);
    }
  }

  /* ── THE SOLVE. ln Gw is linear in ln WF by construction (the ramp is
   *    log-linear in d and Gw is a ratio of two of its values), so a straight
   *    line through the zero point and the two DECLARED probes is the form —
   *    not a curve chosen after the residual was seen. The slope it returns is
   *    also a prediction that can be checked: it should be -(d_near - d_far)
   *    over the measured window. */
  const usable = rows.filter((r) => Number.isFinite(r.amp) && r.amp > 0);
  if (usable.length >= 2) {
    const X = usable.map((r) => Math.log(r.amp)), Y = usable.map((r) => Math.log(r.Gw));
    const n = X.length, mx = X.reduce((s, v) => s + v, 0) / n, my = Y.reduce((s, v) => s + v, 0) / n;
    let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (X[i] - mx) * (Y[i] - my); sxx += (X[i] - mx) ** 2; }
    const slope = sxy / sxx, icpt = my - slope * mx;
    let ss = 0; for (let i = 0; i < n; i++) ss += (Y[i] - (icpt + slope * X[i])) ** 2;
    const solved = Math.exp((Math.log(REF_GW) - icpt) / slope);
    say('='.repeat(86));
    say('THE SOLVE — a straight line through ln WF vs ln Gw, and the target substituted');
    say('='.repeat(86));
    for (let i = 0; i < n; i++)
      say(`   WF ${pad(usable[i].amp, 8)}   ln WF ${pad(f(X[i]), 8)}   Gw ${f(usable[i].Gw)}   ln Gw ${pad(f(Y[i]), 8)}   fit ${f(icpt + slope * X[i])}`);
    say(`   slope ${f(slope, 5)}   intercept ${f(icpt, 5)}   fit rms ${f(Math.sqrt(ss / n), 6)} ln  n ${n}`);
    say(`   target ln Gw(REF) ${f(Math.log(REF_GW), 5)}`);
    say(`   ==> SOLVED GRADE_WF = ${solved.toFixed(4)}`);
    say('');
  }

  const HASH1 = execSync('git hash-object swoobah-man/js/game.js', { cwd: REPO }).toString().trim();
  say(`js/game.js blob after the run  ${HASH1}   ${HASH1 === HASH0 ? '==> UNCHANGED' : '==> MOVED, THE RUN IS VOID'}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
writeFileSync(join(HERE, 'WARMFIT.txt'), out.join('\n') + '\n');
console.log('\n-> output/depthgrade/WARMFIT.txt');
