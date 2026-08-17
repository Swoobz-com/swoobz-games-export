/* solve.mjs — WHAT POV_KY WOULD THE MEASURED PITCH ASK FOR, AND WHAT DOES IT COST?
 *
 * Step 1 reporting only: no file the game loads is touched. This reproduces
 * povY0 exactly as js/game.js defines it, sweeps POV_KY, and reports for each
 * candidate the three things that decide whether the number is even wanted:
 * the frame ratio it produces (the quantity measured), the FAR row's height in
 * logical px (whether the far board survives), and the cell aspect at both
 * ends (how hard the stone texture is squashed).
 *
 * IT IS A FIXED POINT, and that is the reason for the loop rather than algebra.
 * Compressing the far rows puts MORE rows inside the same camera window, which
 * moves which rows the frame ratio is measured between, which changes the
 * answer. Solving it in one step would be solving a different problem.
 *
 *   node output/pitch/solve.mjs
 */
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { endRatio } from './lattice.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = await readFile(join(HERE, '..', '..', 'js', 'game.js'), 'utf8');
const num = (re, name) => { const m = re.exec(SRC); if (!m) throw new Error('not found: ' + name); return Number(m[1]); };
const MEAS = JSON.parse(await readFile(join(HERE, 'MEASURE.json'), 'utf8'));
const MEAS0 = MEAS._ours || MEAS['S2 OURS'].P || null;

/* COLS/ROWS are `M.W`/`M.H` in game.js — they come from the maze, not from a
 * literal — so they are read from MEASURE.json's record of the live VIEW
 * rather than scraped. TILE is a literal and is scraped. */
const TILE = num(/var TILE\s*=\s*(\d+)/, 'TILE');
const ROWS = MEAS0.ROWS, COLS = MEAS0.COLS;
const KX = num(/var POV_KX\s*=\s*([\d.]+);/, 'POV_KX');
const SQ = num(/var POV_SQUASH\s*=\s*([\d.]+);/, 'POV_SQUASH');
const BOARD_H = Math.round(ROWS * TILE * SQ);
const CAM_Z = num(/var CAM_Z\s*=\s*([\d.]+);/, 'CAM_Z');
const KYref = MEAS['S1 REFERENCE'].KY;
const framePx = MEAS._c3.rows;          // row centres currently in frame
const midRow = 23;                       // the mid-position player row this round shot

console.log(`\n  from js/game.js:  ROWS ${ROWS}  COLS ${COLS}  TILE ${TILE}  POV_KX ${KX}  POV_SQUASH ${SQ}` +
            `  BOARD_H ${BOARD_H}  CAM_Z ${CAM_Z}`);
console.log(`  from MEASURE.json: reference KY ${KYref.toFixed(4)}, ${framePx} rows currently in frame\n`);

/* povY0 and povS0, transcribed from js/game.js — the SHAPE is the file's, so a
 * candidate here is a candidate there. */
const mk = (KY) => {
  const KYD = KY - 1, YDEN = ROWS * (1 + KYD / 2);
  return {
    y: (u) => BOARD_H * (u + KYD * u * u / (2 * ROWS)) / YDEN,
    p: (u) => BOARD_H * (1 + KYD * u / ROWS) / YDEN,
    s: (u) => 1 / (1 + (KX - 1) * (1 - u / ROWS)),
  };
};

/* the camera window, in BASE screen px: VIEW_H / CAM_Z tall, centred on the
 * player's row. Clamped to the board like the real camera does. */
const VIEW_H = BOARD_H + 1 + (1 + 1.15 * TILE);
const winH = VIEW_H / CAM_Z;

function frameOf(KY, row) {
  const M = mk(KY);
  const yc = M.y(row + 0.5);
  const half = winH / 2;
  let lo = yc - half, hi = yc + half;
  if (lo < 0) { hi += -lo; lo = 0; }
  if (hi > M.y(ROWS)) { lo -= hi - M.y(ROWS); hi = M.y(ROWS); }
  if (lo < 0) lo = 0;
  const rows = [];
  for (let r = 0; r < ROWS; r++) { const y = M.y(r + 0.5); if (y >= lo && y <= hi) rows.push(r); }
  const pitches = [];
  for (let i = 1; i < rows.length; i++)
    if (rows[i] === rows[i - 1] + 1)
      pitches.push({ y: (M.y(rows[i] + 0.5) + M.y(rows[i - 1] + 0.5)) / 2, p: M.p(rows[i]), k: 1 });
  const er = pitches.length >= 4 ? endRatio(pitches) : null;
  return { rows, er, M };
}

console.log('  POV_KY   rows in frame @row23   frame KY   far row px   near row px   aspect far   aspect near');
console.log('  ' + '-'.repeat(96));
const cands = [1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 6.0];
for (const KY of cands) {
  const F = frameOf(KY, midRow);
  const M = F.M;
  const r0 = F.rows[0], r1 = F.rows[F.rows.length - 1];
  const aF = TILE * M.s(r0 + 0.5) / M.p(r0), aN = TILE * M.s(r1 + 0.5) / M.p(r1);
  console.log(`  ${KY.toFixed(2).padStart(6)}   ${String(F.rows.length).padStart(11)} (r${r0}-${r1})   ` +
    `${(F.er ? F.er.KY : NaN).toFixed(4).padStart(8)}   ${M.p(0).toFixed(2).padStart(10)}   ` +
    `${M.p(ROWS).toFixed(2).padStart(11)}   ${aF.toFixed(3).padStart(10)}   ${aN.toFixed(3).padStart(11)}`);
}

/* ── THE 2-D FIXED POINT — Tim's option C ────────────────────────────────────
 * Match the reference on BOTH axes AS THE FRAME SHOWS THEM: frame KX 1.4405 and
 * frame KY 1.9727. Neither constant can be solved alone. POV_KY decides which
 * rows the camera window holds; the row set decides the depth range the frame's
 * KX is measured across; and the frame's KX is what POV_KX has to be solved
 * for. So it alternates until both stop moving.
 *
 * THE TWO TARGETS ARE MEASURED THE WAY THEY WERE MEASURED ON THE REFERENCE, and
 * that is why they are not measured the same way as each other: KX is the cell
 * width at the last visible row over the first (the reference's far and near
 * bands), KY is endRatio's 20%-depth-window statistic. Matching a number to a
 * differently-defined number is the error this whole round exists to avoid. */
const KXref = MEAS['S1 REFERENCE'].KX;
const frameKX = (KY, KX, row) => {
  const F = frameOf(KY, row);
  const M = { s: (u) => 1 / (1 + (KX - 1) * (1 - u / ROWS)) };
  const r0 = F.rows[0], r1 = F.rows[F.rows.length - 1];
  return { v: M.s(r1 + 0.5) / M.s(r0 + 0.5), r0, r1, n: F.rows.length };
};
let kx = 1.3125, ky = 3.4;
for (let outer = 0; outer < 40; outer++) {
  let lo = 1, hi = 12;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const F = frameOf(m, midRow);
    if (!F.er || F.er.KY < KYref) lo = m; else hi = m;
  }
  ky = (lo + hi) / 2;
  let a = 1, b = 6;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (frameKX(ky, m, midRow).v < KXref) a = m; else b = m;
  }
  kx = (a + b) / 2;
}
const report = (name, KX, KY) => {
  const F = frameOf(KY, midRow);
  const KYD = KY - 1, YDEN = ROWS * (1 + KYD / 2);
  const p = (u) => BOARD_H * (1 + KYD * u / ROWS) / YDEN;
  const s = (u) => 1 / (1 + (KX - 1) * (1 - u / ROWS));
  const r0 = F.rows[0], r1 = F.rows[F.rows.length - 1];
  const S_CAST = 1 + (KX - 1) * (1 - 0.5);
  const castFar = s(r0 + 0.5) * S_CAST, castNear = s(r1 + 0.5) * S_CAST;
  console.log(`\n  ${name}   POV_KX ${KX.toFixed(4)}   POV_KY ${KY.toFixed(4)}`);
  console.log(`     frame        ${F.rows.length} rows (r${r0}-${r1})   KX ${frameKX(KY, KX, midRow).v.toFixed(4)}   ` +
    `KY ${F.er.KY.toFixed(4)}`);
  console.log(`     row height   board ${p(0).toFixed(2)} -> ${p(ROWS).toFixed(2)} logical px   ` +
    `frame ${p(r0).toFixed(2)} -> ${p(r1).toFixed(2)}`);
  console.log(`     cell aspect  frame ${(TILE * s(r0 + 0.5) / p(r0)).toFixed(3)} -> ${(TILE * s(r1 + 0.5) / p(r1)).toFixed(3)}`);
  console.log(`     far tile     authored square, drawn at ${(p(r0) / (TILE * s(r0 + 0.5))).toFixed(2)}x its height ` +
    `and ${(s(r0 + 0.5)).toFixed(2)}x its width`);
  console.log(`     POV_S_CAST   ${S_CAST.toFixed(4)}   cast scale across the frame ${castFar.toFixed(3)} -> ${castNear.toFixed(3)} ` +
    `(swing ${((castNear / castFar - 1) * 100).toFixed(1)}%)`);
  return { name, KX, KY, rows: F.rows.length, r0, r1, frameKX: frameKX(KY, KX, midRow).v,
           frameKY: F.er.KY, pFar: p(r0), pNear: p(r1), S_CAST, castFar, castNear };
};
console.log(`\n  TARGETS from the reference:  frame KX ${KXref.toFixed(4)}   frame KY ${KYref.toFixed(4)}`);
console.log(`  pinhole residual, recorded per Tim: measured KY ${KYref.toFixed(4)} vs KX^2 ${(KXref ** 2).toFixed(4)} ` +
  `= ${(((KXref ** 2) / KYref - 1) * 100).toFixed(1)}% — measured is used, derived is not.`);
const PANELS = [
  report('CURRENT', KX, 1.0),
  report('A       ', KX, 3.458),
  report('B       ', KX, 2.5),
  report('C       ', kx, ky),
];
const { writeFileSync } = await import('node:fs');
writeFileSync(join(HERE, 'PANELS.json'), JSON.stringify({ KXref, KYref, panels: PANELS }, null, 2));
console.log('\n  wrote PANELS.json\n');
