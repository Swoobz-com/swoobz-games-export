/* solve.mjs — TASK 4. B7 came back OUT OF BAND on the repaired instrument, so
 * COB_AO_A is re-solved by the two-probe discipline. Plus the two things
 * SEEDFIX-RUN.txt left owing: an honest fingerprint-gate rejection RATE, and
 * the 2x2 art grid measured over ONE population.
 *
 *   node --max-old-space-size=8192 output/stones/SEEDFIX/solve.mjs
 *
 * EVERYTHING BELOW THE "DECLARED" BANNER IS WRITTEN BEFORE ANY AMPLITUDE IS
 * RENDERED and is printed by the run before the first render, so a reader can
 * check the declaration against the execution. AMENDMENT 1 §C: at no point is A
 * nudged toward whatever passes — every A that is ever rendered is either a
 * probe declared in advance or the solution of a stated fit.
 *
 * THE ONE METHOD CHOICE THIS FILE MAKES, AND IT IS DECLARED NOT DISCOVERED:
 * the SOLVE holds the POPULATION FIXED. seedfix's §4 measured SHELL(A = 0) over
 * 1290 band stones and SHELL(A = 1.4994) over 1135, because the repaired
 * instrument derives each art state's partition from THAT state's own pre-glow
 * field and the base shadow changes what the segmenter sees. Fitting a line
 * across a moving population is the defect this whole round exists to close,
 * one level up. So every amplitude here is read over ONE region set — the
 * pre-glow partition of the SHIPPED board — and `amplitude()` is called with
 * those exact region objects and the new frame's Y. The confirming run is ALSO
 * reported over its OWN pre-glow partition, because that is what the repaired
 * instrument says about the delivered board, and the two are printed side by
 * side rather than one being chosen.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef } from '../../pitch/grab.mjs';
import { masks, cobbles } from '../../tilemock2/metric.mjs';
import { median, quant } from '../../tilemock2/lib2.mjs';
import { regionsOf, amplitude } from '../seg.mjs';
import { shoot, roiOf, PXT, BAND } from '../shot.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5952;

import { refCellPx } from '../../ruler/ruler.mjs';
const MIN_RAW = 40, MAX_RAW = 12000;
/* ── ✗ STRUCK 2026-08-22 — THE RULER WAS WRONG, AND THIS IS THE ONE THAT BIT ──
 *      const MIN_RAW = 40, MAX_RAW = 12000, REF_ANCHOR = 50;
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
 * ⚠ NUMBERS IN output/stones/SEEDFIX/solve.mjs MOVE. That is the point — see output/ruler/SWEEP.txt.
 * RULER SWEEP, 2026-08-22. */
const REF_ANCHOR_RETIRED = 50;                 // ✗ what was typed here, for the sensitivity rows
const REF_CELL = refCellPx();                  // MEASURED, per depth
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };

/* ══════════════════════════════════════════════════════════════════════════
 * DECLARED, IN WRITING, BEFORE ANY AMPLITUDE IS RENDERED
 * ═════════════════════════════════════════════════════════════════════════ */
const DECL = {
  TARGET: 0.945,               // B7's target. Does not move: the reference is a photograph.
  TOL_FRAC: 0.20,              // B7's own tolerance formula, 0.20 x |baseline - target|
  BAND_OLD: [0.9304, 0.9596],  // the band as previously written, both numbers unpinned (A5-2)
  ABSURD: 6.0,                 // C-G2's deliberately absurd amplitude, ~4x shipped
  A1: 0.30,                    // probe 1 — declared a priori, NOT read off the absurd probe
  A2: 0.70,                    // probe 2
  FIT: 'least-squares straight line through (0,S0), (A1,S1), (A2,S2); solve SHELL(A*) = 0.945',
  MISS: 'a confirming run outside the band is a NON-LINEARITY FINDING; exactly one further '
      + 'solve with a stated form is then permitted, and beyond that the job stops and reports',
  GATE_PROBES: 16,             // fresh crack-OFF pages, for an honest rejection RATE
  GATE_ESCALATE: 0.10,         // Tim's standing rule: > 1 in 10 and the hunt happens
  /* the guards, AMENDMENT 1 §D. Centres are RE-MEASURED on the reference this
   * run (law 9) and the published numerals are printed beside them. */
  G1_WIRE: 0.070, G1_PUB: 1.046,
  G2_WIRE: 0.229, G2_PUB: 1.177,
  G3_WIRE: 0.10,
};

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '   -   ');
const F = (v, n = 16) => (Number.isFinite(v) ? v.toPrecision(n) : '   -   ');
const pad = (s, n) => String(s).padStart(n);
const J = { decl: DECL, rows: [], gate: {}, grid: {}, solve: {} };

const { server } = serveRepo(PORT);
server.on('error', (e) => { console.error('SERVER ERROR', e.message); process.exit(2); });
let browser = null;

try {
  browser = await launch();
  await warmup(browser, PORT);
  const ROOT = join(HERE, '..', '..', '..', '..');
  const HEAD = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();
  const GBLOB = execSync('git hash-object swoobah-man/js/game.js', { cwd: ROOT }).toString().trim();

  say('SOLVE — TASK 4, AND THE TWO THINGS SEEDFIX LEFT OWING');
  say('='.repeat(80));
  say(`swoobah-man · branch swoobah/mobile-p0-and-mote-discipline · HEAD ${HEAD}`);
  say(`js/game.js blob ${GBLOB}`);
  say('');
  say('DECLARED BEFORE ANY AMPLITUDE IS RENDERED');
  say('-'.repeat(80));
  for (const [k, v] of Object.entries(DECL)) say(`  ${k.padEnd(12)} ${JSON.stringify(v)}`);
  say('  POPULATION: every amplitude is read over ONE region set — the pre-glow partition');
  say('  of the SHIPPED board (crackA(0), COB_AO_A as the source says). A p50 over a');
  say('  moving population is the defect this round exists to close.');
  say('');

  /* ── THE REFERENCE, re-measured this run ────────────────────────────────── */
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
  const refM = masks(ref);
  const refC = cobbles(ref, refM, refRoi);
  const refAll = regionsOf(refC.lab, refC.keep, refRoi, refM, RW, RH, MIN_RAW, MAX_RAW);
  const L = amplitude(refAll.regs, refM.Y, RW, [0, -1]).lightDir || [0, -1];
  const yA = [];
  for (let y = QUAD.yTop; y <= QUAD.yBot; y++) {
    const t = REF_CELL.at(y);                  // ✗ was REF_ANCHOR * quadW(y)/quadW(yMid). RULER SWEEP 2026-08-22.
    if (t >= PXT * BAND[0] && t <= PXT * BAND[1]) yA.push(y);
  }
  const refBandY = [yA[0], yA[yA.length - 1]];
  const refBand = refAll.regs.filter((r) => r.cy >= refBandY[0] && r.cy <= refBandY[1]);
  const refAmp = amplitude(refBand, refM.Y, RW, L);
  await pRef.close();
  say('THE REFERENCE, RE-MEASURED THIS RUN (law 9 — nothing is quoted as current)');
  say(`  L = (${f(L[0], 6)}, ${f(L[1], 6)})   rows ${refBandY[0]}..${refBandY[1]}   ${refBand.length} band stones`);
  say(`  SHELL ${F(refAmp.baseMed)}   G1 ${F(refAmp.fixedMed)}   G2 ${F(refAmp.contactMed)}`);
  say(`  published: 0.945 / ${DECL.G1_PUB} / ${DECL.G2_PUB}`);
  say('');
  J.ref = { shell: refAmp.baseMed, g1: refAmp.fixedMed, g2: refAmp.contactMed, n: refBand.length, L };

  /* ── THE FINGERPRINT GATE, WITH AN HONEST RATE ─────────────────────────── */
  say(`THE FINGERPRINT GATE — ${DECL.GATE_PROBES} fresh crack-OFF pages, so the RATE is a number`);
  say('-'.repeat(80));
  const probes = [];
  for (let k = 0; k < DECL.GATE_PROBES; k++) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT);
    const s = await shoot(p, g.P, { crack: 0 });
    probes.push(s.sha);
    await p.close();
  }
  const tally = new Map();
  for (const s of probes) tally.set(s, (tally.get(s) || 0) + 1);
  let modalOff = probes[0], modalN = 0;
  for (const [s, c] of tally) if (c > modalN) { modalN = c; modalOff = s; }
  say(`  distinct crack-OFF fingerprints over ${probes.length} fresh pages: ${tally.size}`);
  for (const [s, c] of [...tally.entries()].sort((a, b) => b[1] - a[1]))
    say(`     ${s.slice(0, 16)}...  x${c}${s === modalOff ? '   <- modal, the subject' : ''}`);
  say('');

  let p1 = null, g1 = null, sOff = null, sShip = null;
  let drawn = probes.length, offSubject = probes.length - modalN;
  for (let attempt = 1; attempt <= 8; attempt++) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    const g = await grabOurs(p, PORT);
    const off = await shoot(p, g.P, { crack: 0 });
    drawn++;
    if (off.sha !== modalOff) {
      offSubject++;
      say(`  analysis page attempt ${attempt} REJECTED — ${off.sha.slice(0, 16)}...`);
      await p.close();
      continue;
    }
    p1 = p; g1 = g; sOff = off;
    sShip = await shoot(p, g.P, { crack: 'RESTORE' });
    say(`  analysis page accepted on attempt ${attempt}`);
    break;
  }
  if (!p1) throw new Error('could not draw the canonical board in 8 attempts');
  const rate = offSubject / drawn;
  say(`  crack-OFF frames drawn ${drawn}   off-subject ${offSubject}   RATE ${f(rate, 4)}`);
  say(`  bar ${DECL.GATE_ESCALATE} -> ${rate > DECL.GATE_ESCALATE ? '*** EXCEEDED ***' : 'under threshold'}`);
  say('');
  J.gate = { probes, tally: [...tally.entries()], modalOff, drawn, offSubject, rate };

  const R = roiOf(sOff, g1.P);
  const w = R.w, h = R.h;
  say(`ROI  band rows ${R.rowLo}..${R.rowHi}  (canvas y ${f(R.bandY[0], 0)}..${f(R.bandY[1], 0)})   ${w}x${h}`);
  say(`OFF frame  ${sOff.sha}`);
  say(`SHIP frame ${sShip.sha}   CRACK_A ${f(sShip.crack)}  COB_AO_A ${f(sShip.ao)}`);
  say('');

  /* ── THE FIXED POPULATION ───────────────────────────────────────────────── */
  const Moff = masks(sOff);
  const Coff = cobbles(sOff, Moff, R.roi);
  const Aoff = regionsOf(Coff.lab, Coff.keep, R.roi, Moff, w, h, MIN_RAW, MAX_RAW);
  const REGS = Aoff.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);
  const cellOf = (r) => R.cellPxRow[Math.max(0, Math.min(h - 1, Math.round(r.cy)))] || PXT;
  const g3Of = (regs) => median(regs.map((r) => Math.sqrt(r.area) / cellOf(r)));
  say(`THE FIXED POPULATION: ${REGS.length} band stones, from the pre-glow partition of the`);
  say(`shipped board. seeds ${Coff.nSeed}. Every amplitude below is read over THESE regions.`);
  say('');

  /* measure one already-taken shot over the FIXED population */
  const over = (img) => {
    const M = masks(img);
    const a = amplitude(REGS, M.Y, w, L);
    return { shell: a.baseMed, g1: a.fixedMed, g2: a.contactMed, ampN: a.n, contactN: a.contactN,
             g3: g3Of(REGS), n: REGS.length, sha: img.sha, black: img.black,
             crack: img.crack, ao: img.ao };
  };
  /* measure one shot over ITS OWN pre-glow partition — the repaired instrument */
  const own = (img, preImg) => {
    const M = masks(img), Mp = masks(preImg);
    const C = cobbles(img, M, R.roi, Mp);
    const A = regionsOf(C.lab, C.keep, R.roi, M, w, h, MIN_RAW, MAX_RAW);
    const B = A.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);
    const a = amplitude(B, M.Y, w, L);
    return { shell: a.baseMed, g1: a.fixedMed, g2: a.contactMed, ampN: a.n, contactN: a.contactN,
             g3: g3Of(B), n: B.length, seeds: C.nSeed, sha: img.sha, crack: img.crack, ao: img.ao };
  };

  /* ── THE 2x2 ART GRID, over the ONE fixed population ────────────────────── */
  const sA0on = await shoot(p1, g1.P, { ao: 0 });                 // crack ON,  AO 0
  const sA0off = await shoot(p1, g1.P, { crack: 0 });             // crack OFF, AO 0
  const sShipBack = await shoot(p1, g1.P, { crack: 'RESTORE' });  // crack ON,  AO 0  (back)
  say('THE 2x2 ART GRID, all four cells over the SAME 1135-stone population');
  say('-'.repeat(80));
  say('  crack   COB_AO_A     SHELL              G1        G2        G3      ampN   frame sha256');
  const grid = [];
  const gline = (nm, img) => {
    const s = over(img);
    grid.push({ nm, ...s });
    say(`  ${nm.padEnd(14)} ${f(s.ao, 4)}  ${F(s.shell).padEnd(19)} ${f(s.g1)}    ${f(s.g2)}    ${f(s.g3)}   ${pad(s.ampN, 4)}   ${s.sha.slice(0, 16)}...`);
    return s;
  };
  const G_offShip = gline('OFF  ship', sOff);
  const G_onShip = gline('ON   ship', sShip);
  const G_off0 = gline('OFF  0', sA0off);
  const G_on0 = gline('ON   0', sA0on);
  say('');
  say(`  the crack-ON/AO-0 board re-rendered a second time on this page reproduces the`);
  say(`  first byte for byte? ${sShipBack.sha === sA0on.sha ? 'YES' : 'NO'}`);
  say('');
  say('  V — DOES THIS RUN REPRODUCE THE SEEDFIX ROUND, on a DIFFERENT page?');
  say(`     OFF  ship  SHELL ${F(G_offShip.shell)}   SEEDFIX: 0.9550351691228113  ${G_offShip.shell === 0.9550351691228113 ? 'EXACT' : 'DIFFERS'}`);
  say(`     ON   ship  SHELL ${F(G_onShip.shell)}   SEEDFIX: 0.8106603283158921  ${G_onShip.shell === 0.8106603283158921 ? 'EXACT' : 'DIFFERS'}`);
  say(`     band n ${REGS.length}   SEEDFIX: 1135`);
  say('');
  J.reproduce = { offShip: G_offShip.shell, onShip: G_onShip.shell, n: REGS.length };
  say(`  the CRACK term, at COB_AO_A ship : ${((G_onShip.shell - G_offShip.shell) >= 0 ? '+' : '')}${(G_onShip.shell - G_offShip.shell).toFixed(6)}`);
  say(`  the CRACK term, at COB_AO_A 0    : ${((G_on0.shell - G_off0.shell) >= 0 ? '+' : '')}${(G_on0.shell - G_off0.shell).toFixed(6)}`);
  say(`  the BASE SHADOW, crack ON        : ${((G_onShip.shell - G_on0.shell) >= 0 ? '+' : '')}${(G_onShip.shell - G_on0.shell).toFixed(6)}`);
  say(`  the BASE SHADOW, crack OFF       : ${((G_offShip.shell - G_off0.shell) >= 0 ? '+' : '')}${(G_offShip.shell - G_off0.shell).toFixed(6)}`);
  say('');
  J.grid = grid;

  /* the same two AO states on the REPAIRED instrument's own partitions,
   * so the population term is visible rather than assumed away */
  const O_on0 = own(sA0on, sA0off);
  const O_onShip = own(sShip, sOff);
  say('  the same board read over ITS OWN pre-glow partition (the repaired instrument):');
  say(`     ON ship  SHELL ${F(O_onShip.shell)}  n ${O_onShip.n}  seeds ${O_onShip.seeds}`);
  say(`     ON 0     SHELL ${F(O_on0.shell)}  n ${O_on0.n}  seeds ${O_on0.seeds}`);
  say(`     the population moves ${O_onShip.n} -> ${O_on0.n} between the two art states, which is why`);
  say(`     the SOLVE below holds it fixed.`);
  say('');
  J.own = { onShip: O_onShip, on0: O_on0 };

  /* ── C-G2 — THE ABSURD PROBE, RUN FIRST ─────────────────────────────────── */
  const sAbs = await shoot(p1, g1.P, { ao: DECL.ABSURD });
  const P_abs = over(sAbs);
  say(`C-G2  THE ABSURD PROBE, RUN FIRST — COB_AO_A = ${DECL.ABSURD}`);
  say('-'.repeat(80));
  say(`  returned COB_AO_A ${f(sAbs.ao, 4)}   frame ${sAbs.sha.slice(0, 16)}...   differs from ship? ${sAbs.sha !== sShip.sha ? 'YES' : 'NO — THE CHANGE NEVER RAN'}`);
  say(`  SHELL ${F(P_abs.shell)}   against ship ${F(G_onShip.shell)}   move ${(P_abs.shell - G_onShip.shell).toFixed(6)}`);
  say(`  => the mechanism ${Math.abs(P_abs.shell - G_onShip.shell) > 0.01 ? 'DRIVES this statistic' : 'DOES NOT drive this statistic — the solve is abandoned'}`);
  say('');
  if (sAbs.sha === sShip.sha) throw new Error('the absurd probe did not change the frame — abort');

  /* ── C-G1 — THE TREATMENT-OFF BASELINE, ON THE FIXED POPULATION ─────────── */
  const S0 = G_on0.shell;                       // COB_AO_A = 0, crack ON, fixed population
  const tol = DECL.TOL_FRAC * Math.abs(S0 - DECL.TARGET);
  const band = [DECL.TARGET - tol, DECL.TARGET + tol];
  say('C-G1 / B7\'s BAND, RE-DERIVED ON THE REPAIRED PINNED INSTRUMENT');
  say('-'.repeat(80));
  say(`  treatment-off baseline SHELL(0)          ${F(S0)}   over ${REGS.length} stones`);
  say(`  tolerance ${DECL.TOL_FRAC} x |${f(S0, 6)} - ${DECL.TARGET}|          ${F(tol, 8)}`);
  say(`  RE-DERIVED BAND                          [${f(band[0], 6)}, ${f(band[1], 6)}]`);
  say(`  the band as previously written           [${DECL.BAND_OLD[0]}, ${DECL.BAND_OLD[1]}]`);
  say(`  C-G1 (i): is SHELL(0) OUTSIDE the band?  ${S0 < band[0] || S0 > band[1] ? 'YES' : 'NO'}`);
  say(`     ⚠ NOTE THIS IS TAUTOLOGICAL. The band is TARGET +/- 0.20 x |S0 - TARGET|, so S0 is`);
  say(`     outside it for ANY S0 != TARGET. Clause (i) carries no information about this`);
  say(`     board. It only LOOKED informative while S0 sat far from the target.`);
  say(`  shipped SHELL                            ${F(G_onShip.shell)}   ${G_onShip.shell >= band[0] && G_onShip.shell <= band[1] ? 'IN' : 'OUT OF'} the re-derived band`);
  say('');
  J.band = { S0, tol, band, ship: G_onShip.shell };

  /* ── THE TWO DECLARED PROBES ────────────────────────────────────────────── */
  say(`THE TWO DECLARED PROBES — A1 = ${DECL.A1}, A2 = ${DECL.A2}, declared above before any render`);
  say('-'.repeat(80));
  const sP1 = await shoot(p1, g1.P, { ao: DECL.A1 });
  const P1 = over(sP1);
  const sP2 = await shoot(p1, g1.P, { ao: DECL.A2 });
  const P2 = over(sP2);
  say(`  A = ${f(sP1.ao, 4)} (declared ${DECL.A1})  SHELL ${F(P1.shell)}  frame ${sP1.sha.slice(0, 16)}...`);
  say(`  A = ${f(sP2.ao, 4)} (declared ${DECL.A2})  SHELL ${F(P2.shell)}  frame ${sP2.sha.slice(0, 16)}...`);
  const declMatch = Math.abs(sP1.ao - DECL.A1) < 1e-12 && Math.abs(sP2.ao - DECL.A2) < 1e-12;
  say(`  declared == executed? ${declMatch ? 'YES' : '*** NO — SAY SO AT THE TIME ***'}`);
  say('');

  /* ── THE FIT AND THE SOLVE ──────────────────────────────────────────────── */
  const pts = [[0, S0], [DECL.A1, P1.shell], [DECL.A2, P2.shell]];
  const nP = pts.length;
  const mx = pts.reduce((s, p) => s + p[0], 0) / nP, my = pts.reduce((s, p) => s + p[1], 0) / nP;
  let sxy = 0, sxx = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) * (x - mx); }
  const slope = sxy / sxx, icept = my - slope * mx;
  const Astar = (DECL.TARGET - icept) / slope;
  say('THE FIT AND THE SOLVE');
  say('-'.repeat(80));
  for (const [x, y] of pts) say(`  point  A ${f(x, 4)}   SHELL ${F(y)}`);
  say(`  least-squares line   SHELL(A) = ${F(icept, 10)} ${slope >= 0 ? '+' : '-'} ${F(Math.abs(slope), 10)} x A`);
  const resid = pts.map(([x, y]) => y - (icept + slope * x));
  say(`  residuals            ${resid.map((r) => r.toExponential(3)).join('  ')}`);
  say(`  solve SHELL(A*) = ${DECL.TARGET}   ->   A* = ${F(Astar, 10)}`);
  say('');
  J.solve = { pts, slope, icept, Astar, absurd: { A: DECL.ABSURD, shell: P_abs.shell } };

  let confirm = null, confirmOwn = null, applied = false;
  if (!(Astar > 0)) {
    say('  *** THE SOLVE RETURNS A NON-POSITIVE A*. ***');
    say('  There is NO non-negative COB_AO_A that lands SHELL on 0.945 under this fit: the');
    say('  board with NO base shadow at all already sits at or below the target. This is a');
    say('  reachability finding, not a tuning failure, and it is reported rather than');
    say('  worked around. NO CONSTANT IS WRITTEN. No confirming run is rendered, because');
    say('  the only A that the method produced is not renderable art.');
  } else {
    const sC = await shoot(p1, g1.P, { ao: Astar });
    confirm = over(sC);
    say('THE ONE CONFIRMING RUN');
    say('-'.repeat(80));
    say(`  requested A* ${F(Astar, 10)}   the hook returned ${F(sC.ao, 10)}   ${Math.abs(sC.ao - Astar) < 1e-9 ? 'MATCH' : '*** DIFFERENT — SAYING SO AT THE TIME ***'}`);
    say(`  frame ${sC.sha}   black ${sC.black}`);
    say(`  SHELL ${F(confirm.shell)}   |SHELL - ${DECL.TARGET}| = ${F(Math.abs(confirm.shell - DECL.TARGET), 8)}`);
    const inNew = confirm.shell >= band[0] && confirm.shell <= band[1];
    const inOld = confirm.shell >= DECL.BAND_OLD[0] && confirm.shell <= DECL.BAND_OLD[1];
    say(`  against the RE-DERIVED band [${f(band[0], 6)}, ${f(band[1], 6)}]  ->  ${inNew ? 'IN BAND' : 'OUT OF BAND'}`);
    say(`  against the OLD band        [${DECL.BAND_OLD[0]}, ${DECL.BAND_OLD[1]}]  ->  ${inOld ? 'IN BAND' : 'OUT OF BAND'}`);
    say('');
    /* the same board on the repaired instrument's OWN partition */
    const sCoff = await shoot(p1, g1.P, { crack: 0 });
    confirmOwn = own(sC, sCoff);
    say('  the SAME board read over ITS OWN pre-glow partition (what the repaired instrument');
    say('  says about the delivered board, printed beside the fixed-population number rather');
    say('  than instead of it):');
    say(`     SHELL ${F(confirmOwn.shell)}   n ${confirmOwn.n}   seeds ${confirmOwn.seeds}`);
    say(`     G1 ${f(confirmOwn.g1)}   G2 ${f(confirmOwn.g2)}   G3 ${f(confirmOwn.g3)}`);
    say('');
    say('  THE GUARDS, AMENDMENT 1 §D — reference centres RE-MEASURED this run');
    const gWire = (nm, before, after, centre, wire, pub) => {
      say(`     ${nm}  before ${f(before)}  after ${f(after)}   |after - ${f(centre, 4)}| = ${f(Math.abs(after - centre), 4)}` +
          `   wire ${wire}  ->  ${Math.abs(after - centre) > wire ? 'TRIPPED' : 'ok'}   (published centre ${pub})`);
    };
    gWire('G1', G_onShip.g1, confirm.g1, refAmp.fixedMed, DECL.G1_WIRE, DECL.G1_PUB);
    gWire('G2', G_onShip.g2, confirm.g2, refAmp.contactMed, DECL.G2_WIRE, DECL.G2_PUB);
    say(`     G3  before ${f(G_onShip.g3)}  after ${f(confirm.g3)}   move ${f(100 * Math.abs(confirm.g3 - G_onShip.g3) / G_onShip.g3, 2)}%` +
        `   wire ${100 * DECL.G3_WIRE}%  ->  ${Math.abs(confirm.g3 - G_onShip.g3) / G_onShip.g3 > DECL.G3_WIRE ? 'TRIPPED' : 'ok'}`);
    say(`     (G3 over the FIXED population cannot move — the regions are the same objects.`);
    say(`      The number that CAN move is the own-partition one: ${f(O_onShip.g3)} -> ${f(confirmOwn.g3)},` +
        ` ${f(100 * Math.abs(confirmOwn.g3 - O_onShip.g3) / O_onShip.g3, 2)}%)`);
    say('');
    J.confirm = { A: sC.ao, ...confirm, own: confirmOwn, inNew, inOld };
    applied = true;
  }

  /* close the hooks out and prove reversibility */
  const sBack = await shoot(p1, g1.P, { crack: 'RESTORE', ao: 'RESTORE' });
  say(`REVERSIBILITY  restored frame ${sBack.sha.slice(0, 16)}...  == SHIP? ${sBack.sha === sShip.sha ? 'YES' : 'NO'}` +
      `   CRACK_A ${f(sBack.crack)}  COB_AO_A ${f(sBack.ao)}`);
  say('');
  J.reversible = sBack.sha === sShip.sha;
  void applied; void quant;

  writeFileSync(join(HERE, 'SOLVE.json'), JSON.stringify(J, null, 1));
  writeFileSync(join(HERE, 'SOLVE-RUN.txt'), out.join('\n') + '\n');
  console.log('\nwrote SOLVE-RUN.txt and SOLVE.json');
} catch (e) {
  console.error('FAILED:', e && e.stack || e);
  writeFileSync(join(HERE, 'SOLVE-RUN.txt'), out.join('\n') + '\n\nFAILED: ' + (e && e.stack || e) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
