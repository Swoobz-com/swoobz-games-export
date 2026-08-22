/* popfork.mjs — THE POPULATION FORK, MEASURED RATHER THAN INFERRED.
 *
 *   node --max-old-space-size=8192 output/stones/SEEDFIX/popfork.mjs
 *
 * SOLVE-RUN.txt delivered A* = 0.2860345294 and a confirming run at SHELL
 * 0.9458229365674412, IN BAND — over the population it DECLARED in advance, the
 * pre-glow partition of the SHIPPED board. The same delivered board read over
 * its OWN pre-glow partition reads 0.8785686193934210, OUT of band. The two
 * differ by 0.067 against a tolerance of 0.0029.
 *
 * THAT DISAGREEMENT DECIDES WHETHER B7 IS REACHABLE AT ALL, so it may not rest
 * on a monotonicity argument. This file measures the SAME four amplitudes over
 * TWO fixed partitions and prints the curves side by side:
 *
 *   P_SHIP  the pre-glow partition of the shipped board       (COB_AO_A 1.4994)
 *   P_ZERO  the pre-glow partition of the treatment-off board (COB_AO_A 0)
 *
 * Both are legitimate under the repaired instrument — the partition is supposed
 * to be a property of the STONE LATTICE, which `recessCobbles()` builds from
 * COB_S and does not vary with any shading term — and the segmenter recovers
 * that lattice better or worse depending on contrast. If the two curves give
 * different answers to "which A lands 0.945", B7 is not decidable to its own
 * tolerance and that goes to Tim rather than into a constant.
 *
 * NOTHING IS SOLVED HERE AND NO CONSTANT IS PROPOSED. Every amplitude rendered
 * is one already rendered in SOLVE-RUN.txt.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef } from '../../pitch/grab.mjs';
import { masks, cobbles } from '../../tilemock2/metric.mjs';
import { median } from '../../tilemock2/lib2.mjs';
import { regionsOf, amplitude } from '../seg.mjs';
import { shoot, roiOf, PXT, BAND } from '../shot.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5954;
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
 * ⚠ NUMBERS IN output/stones/SEEDFIX/popfork.mjs MOVE. That is the point — see output/ruler/SWEEP.txt.
 * RULER SWEEP, 2026-08-22. */
const REF_ANCHOR_RETIRED = 50;                 // ✗ what was typed here, for the sensitivity rows
const REF_CELL = refCellPx();                  // MEASURED, per depth
const TARGET = 0.945;
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
const CANON_OFF = '71b1cf809a678a8c0c26c5097c48f11cfc89fe62aaf957ed245bc974df9d5b05';
/* the amplitudes are exactly the ones SOLVE-RUN.txt already rendered: 0, A*,
 * 0.7 and the shipped 1.4994. Nothing new is explored here. */
const ASTAR = 0.2860345294;

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '   -   ');
const F = (v, n = 16) => (Number.isFinite(v) ? v.toPrecision(n) : '   -   ');
const { server } = serveRepo(PORT);
let browser = null;

try {
  browser = await launch();
  await warmup(browser, PORT);
  say('POPFORK — the same four amplitudes over TWO fixed partitions');
  say('='.repeat(80));
  /* L is DERIVED from the reference here, not transcribed: E2-4 says a constant
   * is quoted from the call graph that uses it, never from a printed line. */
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
  const refM = masks(ref);
  const refC = cobbles(ref, refM, refRoi);
  const refAll = regionsOf(refC.lab, refC.keep, refRoi, refM, RW, RH, MIN_RAW, MAX_RAW);
  const L = amplitude(refAll.regs, refM.Y, RW, [0, -1]).lightDir || [0, -1];
  const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
    ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
  const yMid = (QUAD.yTop + QUAD.yBot) / 2;
  const yA = [];
  for (let y = QUAD.yTop; y <= QUAD.yBot; y++) {
    const t = REF_CELL.at(y);                  // ✗ was REF_ANCHOR * quadW(y)/quadW(yMid). RULER SWEEP 2026-08-22.
    if (t >= PXT * BAND[0] && t <= PXT * BAND[1]) yA.push(y);
  }
  const refBand = refAll.regs.filter((r) => r.cy >= yA[0] && r.cy <= yA[yA.length - 1]);
  const refShell = amplitude(refBand, refM.Y, RW, L).baseMed;
  await pRef.close();
  say(`frozen axis L, DERIVED here over ${refAll.regs.length} reference regions = (${F(L[0], 12)}, ${F(L[1], 12)})`);
  say(`reference SHELL re-measured here ${F(refShell)} over ${refBand.length} band stones (target stays the published 0.945)`);
  say(`the canonical crack-OFF subject is declared as ${CANON_OFF.slice(0, 16)}...`);
  say('');

  const probes = [];
  for (let k = 0; k < 3; k++) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT);
    const s = await shoot(p, g.P, { crack: 0 });
    probes.push(s.sha);
    say(`  probe ${k + 1}  ${s.sha.slice(0, 16)}...`);
    await p.close();
  }
  const tally = new Map();
  for (const s of probes) tally.set(s, (tally.get(s) || 0) + 1);
  let modal = probes[0], mn = 0;
  for (const [s, c] of tally) if (c > mn) { mn = c; modal = s; }
  say(`  modal ${modal.slice(0, 16)}... (${mn}/3)   == the declared subject? ${modal === CANON_OFF ? 'YES' : 'NO'}`);
  if (modal !== CANON_OFF) throw new Error('the modal probe is not the declared subject — abort');

  let p1 = null, g1 = null, sOffShip = null;
  let drawn = 3, off = 3 - mn;
  for (let a = 1; a <= 8; a++) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT);
    const s = await shoot(p, g.P, { crack: 0 });
    drawn++;
    if (s.sha !== CANON_OFF) { off++; say(`  attempt ${a} REJECTED ${s.sha.slice(0, 16)}...`); await p.close(); continue; }
    p1 = p; g1 = g; sOffShip = s; say(`  analysis page accepted on attempt ${a}`); break;
  }
  if (!p1) throw new Error('could not draw the canonical board in 8 attempts');
  say(`  gate: ${drawn} crack-OFF frames drawn, ${off} off-subject, rate ${f(off / drawn, 4)}`);
  say('');

  const R = roiOf(sOffShip, g1.P);
  const w = R.w, h = R.h;
  const cellOf = (r) => R.cellPxRow[Math.max(0, Math.min(h - 1, Math.round(r.cy)))] || PXT;

  /* P_SHIP — pre-glow of the shipped board */
  const MoffShip = masks(sOffShip);
  const CshipP = cobbles(sOffShip, MoffShip, R.roi);
  const AshipP = regionsOf(CshipP.lab, CshipP.keep, R.roi, MoffShip, w, h, MIN_RAW, MAX_RAW);
  const P_SHIP = AshipP.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);

  /* P_ZERO — pre-glow of the treatment-off board */
  const sOffZero = await shoot(p1, g1.P, { ao: 0 });          // crack OFF, AO 0
  const MoffZero = masks(sOffZero);
  const CzeroP = cobbles(sOffZero, MoffZero, R.roi);
  const AzeroP = regionsOf(CzeroP.lab, CzeroP.keep, R.roi, MoffZero, w, h, MIN_RAW, MAX_RAW);
  const P_ZERO = AzeroP.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);

  say('THE TWO PARTITIONS');
  say('-'.repeat(80));
  say(`  P_SHIP  seeds ${CshipP.nSeed}   band stones ${P_SHIP.length}   frame ${sOffShip.sha.slice(0, 16)}...  COB_AO_A ${f(sOffShip.ao)}`);
  say(`  P_ZERO  seeds ${CzeroP.nSeed}   band stones ${P_ZERO.length}   frame ${sOffZero.sha.slice(0, 16)}...  COB_AO_A ${f(sOffZero.ao)}`);
  say(`  p50 diameter in cells  P_SHIP ${f(median(P_SHIP.map((r) => Math.sqrt(r.area) / cellOf(r))))}` +
      `   P_ZERO ${f(median(P_ZERO.map((r) => Math.sqrt(r.area) / cellOf(r))))}`);
  say('');

  say('SHELL AT FOUR AMPLITUDES, EACH READ OVER BOTH PARTITIONS');
  say('-'.repeat(80));
  say('  COB_AO_A      over P_SHIP (n ' + P_SHIP.length + ')      over P_ZERO (n ' + P_ZERO.length + ')     difference   frame sha256');
  const rows = [];
  const addRow = (shot) => {
    const M = masks(shot);
    const a1 = amplitude(P_SHIP, M.Y, w, L).baseMed;
    const a2 = amplitude(P_ZERO, M.Y, w, L).baseMed;
    rows.push({ A: shot.ao, shipP: a1, zeroP: a2, sha: shot.sha, crack: shot.crack });
    say(`  ${f(shot.ao, 10).padEnd(13)} ${F(a1).padEnd(22)} ${F(a2).padEnd(22)} ${(a2 - a1).toFixed(6).padEnd(11)}  ${shot.sha.slice(0, 16)}...`);
  };
  /* crack back ON with COB_AO_A still 0 — that shot IS the A = 0 row */
  addRow(await shoot(p1, g1.P, { crack: 'RESTORE' }));
  addRow(await shoot(p1, g1.P, { ao: ASTAR }));
  addRow(await shoot(p1, g1.P, { ao: 0.7 }));
  const sShipFinal = await shoot(p1, g1.P, { ao: 'RESTORE' });
  addRow(sShipFinal);
  say('');
  say(`  the shipped row reproduces the canonical SHIP frame df8ec8ba...? ` +
      `${sShipFinal.sha.startsWith('df8ec8ba') ? 'YES' : 'NO — ' + sShipFinal.sha.slice(0, 16)}`);
  say(`  and its P_SHIP reading reproduces SEEDFIX/SOLVE's 0.8106603283158921? ` +
      `${rows[3].shipP === 0.8106603283158921 ? 'EXACT' : 'DIFFERS: ' + F(rows[3].shipP)}`);
  say('');

  const solveOn = (key) => {
    const pts = rows.filter((r) => r.A <= 0.75).map((r) => [r.A, r[key]]);
    const n = pts.length;
    const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
    let sxy = 0, sxx = 0;
    for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) * (x - mx); }
    const sl = sxy / sxx, ic = my - sl * mx;
    return { pts, sl, ic, Astar: (TARGET - ic) / sl };
  };
  const sShipP = solveOn('shipP'), sZeroP = solveOn('zeroP');
  say('THE SAME SOLVE, RUN ON EACH PARTITION — same three points (A <= 0.7), same fit form');
  say('-'.repeat(80));
  say(`  over P_SHIP   SHELL(A) = ${F(sShipP.ic, 10)} - ${F(-sShipP.sl, 10)} x A   ->  A* = ${F(sShipP.Astar, 10)}`);
  say(`  over P_ZERO   SHELL(A) = ${F(sZeroP.ic, 10)} - ${F(-sZeroP.sl, 10)} x A   ->  A* = ${F(sZeroP.Astar, 10)}`);
  say('');
  const reachable = sZeroP.Astar > 0;
  say(`  IS B7 REACHABLE AT A NON-NEGATIVE AMPLITUDE?`);
  say(`     over P_SHIP  ${sShipP.Astar > 0 ? 'YES, at A* = ' + f(sShipP.Astar, 6) : 'NO — A* is negative'}`);
  say(`     over P_ZERO  ${reachable ? 'YES, at A* = ' + f(sZeroP.Astar, 6) : 'NO — A* is negative; the board with NO base shadow already reads below 0.945'}`);
  say(`     SHELL at COB_AO_A = 0:  P_SHIP ${F(rows[0].shipP)}   P_ZERO ${F(rows[0].zeroP)}`);
  say(`     the two partitions differ on ONE frame by ${(rows[0].zeroP - rows[0].shipP).toFixed(6)}, against B7's whole`);
  say(`     tolerance of 0.0029273 — a factor of ${f(Math.abs(rows[0].zeroP - rows[0].shipP) / 0.0029272843, 1)}x.`);
  say('');
  writeFileSync(join(HERE, 'POPFORK.txt'), out.join('\n') + '\n');
  writeFileSync(join(HERE, 'POPFORK.json'), JSON.stringify({ rows, sShipP, sZeroP, P_SHIP: P_SHIP.length, P_ZERO: P_ZERO.length }, null, 1));
  console.log('\nwrote POPFORK.txt');
} catch (e) {
  console.error('FAILED:', e && e.stack || e);
  writeFileSync(join(HERE, 'POPFORK.txt'), out.join('\n') + '\n\nFAILED: ' + (e && e.stack || e) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
