/* vein.mjs — PREREG B4, the geometry half. MEASURED off js/game.js's own field
 * (field.mjs, proved exact by portcheck.mjs), not derived from the comments.
 *
 * ⚠ TWO CONSTANTS IN THE COMMENTS ARE STALE AND B4 QUOTES ONE OF THEM.
 *   PREREG F4 and js/game.js:2646 both say "at 0.469 a 1-cell wall keeps a
 *   0.062-cell lava VEIN down its spine". That number PREDATES THE CHANNEL
 *   PASS. js/game.js:2692-2702 says so in as many words — "THE CHANNEL PASS
 *   CHANGED THE PREMISE — a 1-cell wall now carries 0.212 of a cell, 3.4x the
 *   room". 0.062 is now the value of CHAN_WIDEN (js/game.js:3170), which is a
 *   different quantity that happens to share the digits.
 *   AND 0.212 IS STALE TOO. js/game.js:3134 tabulates "a 1-cell wall thk 0.50
 *   ck 1.000 inset 0.394", which is RECESS_M - 0.075; CHAN_WIDEN has since come
 *   down to 0.062 (js/game.js:3170 and the ledger right above it). At the
 *   shipped constants the arithmetic gives 0.469 - 0.062 = 0.407 and a vein
 *   2 x (0.5 - 0.407) = 0.186 cells wide. This file does not use ANY of those
 *   three numbers: it measures the vein off the field.
 *
 *   node vein.mjs [m ...]
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recessField, lavaMask, recessInset, smooth01, C, RECESS_MIN_M } from './field.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

const F = recessField();
const { w: W, h: H, pad: PAD, P, COLS, ROWS, LAYOUT } = F;
const wall = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAYOUT[r][c] === '#';

/* ── THE 1-CELL WALLS, from the LAYOUT ──────────────────────────────────────
 * A wall cell is a 1-cell HORIZONTAL wall if the cells above and below it are
 * both open; a 1-cell VERTICAL wall if left and right are both open. A cell can
 * be neither (thick mass) and — in principle — both (an isolated pillar). */
const H1 = [], V1 = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  if (!wall(c, r)) continue;
  if (!wall(c, r - 1) && !wall(c, r + 1)) H1.push([c, r]);
  if (!wall(c - 1, r) && !wall(c + 1, r)) V1.push([c, r]);
}
say('VEIN — PREREG B4, measured off js/game.js\'s own field.');
say('='.repeat(96));
say(`LAYOUT ${COLS}x${ROWS} · 1-cell HORIZONTAL wall cells ${H1.length} · 1-cell VERTICAL wall cells ${V1.length} · union ${new Set([...H1, ...V1].map(([c, r]) => r * COLS + c)).size}`);
say('');

/* maximal straight RUNS of 1-cell wall cells — "one wall" for the continuity test */
function runsOf(cells, horiz) {
  const set = new Set(cells.map(([c, r]) => r * COLS + c));
  const seen = new Set(), runs = [];
  for (const [c, r] of cells) {
    const k = r * COLS + c;
    if (seen.has(k)) continue;
    const run = [];
    let a = horiz ? c : r;
    while (set.has(horiz ? r * COLS + (a - 1) : (a - 1) * COLS + c) && a - 1 >= 0) a--;
    let b = a;
    for (;;) {
      const kk = horiz ? r * COLS + b : b * COLS + c;
      if (!set.has(kk)) break;
      run.push(horiz ? [b, r] : [c, b]); seen.add(kk); b++;
    }
    if (run.length) runs.push(run);
  }
  return runs;
}
const RH = runsOf(H1, true), RV = runsOf(V1, false);

const MS = process.argv.slice(2).map(Number).filter((v) => Number.isFinite(v));
const SWEEP = MS.length ? MS : [0.469, 0.450, 0.440, 0.430, 0.420, 0.410, 0.400, 0.390];

const rows = [];
say('  m       inset in a       vein width (cells), measured across the thin axis        1-cell wall cells   RUNS with no');
say('          1-cell wall      H-walls  med / p10 / min        V-walls  med / p10 / min   with NO lava       gap at all');
for (const m of SWEEP) {
  const LM = lavaMask(F, m, false);
  const mask = LM.mask;
  const widths = { h: [], v: [] };
  let dead = 0;
  const perCellLava = new Map();
  const measure = (cells, horiz) => {
    for (const [c, r] of cells) {
      /* the thin axis: across the wall. Sample the CENTRE line of the cell. */
      let n = 0;
      if (horiz) {
        const x = PAD + c * P + (P >> 1);
        for (let y = PAD + r * P; y < PAD + (r + 1) * P; y++) if (mask[y * W + x]) n++;
      } else {
        const y = PAD + r * P + (P >> 1);
        for (let x = PAD + c * P; x < PAD + (c + 1) * P; x++) if (mask[y * W + x]) n++;
      }
      widths[horiz ? 'h' : 'v'].push(n / P);
      const k = r * COLS + c;
      perCellLava.set(k, (perCellLava.get(k) || 0) + n);
    }
  };
  measure(H1, true); measure(V1, false);
  for (const [, n] of perCellLava) if (n === 0) dead++;
  /* a RUN is unbroken if every cell in it carries lava on its centre line */
  let broken = 0, totalRuns = 0;
  for (const [runs, horiz] of [[RH, true], [RV, false]]) {
    for (const run of runs) {
      totalRuns++;
      let ok = true;
      for (const [c, r] of run) {
        let n = 0;
        if (horiz) { const x = PAD + c * P + (P >> 1); for (let y = PAD + r * P; y < PAD + (r + 1) * P; y++) if (mask[y * W + x]) n++; }
        else { const y = PAD + r * P + (P >> 1); for (let x = PAD + c * P; x < PAD + (c + 1) * P; x++) if (mask[y * W + x]) n++; }
        if (!n) { ok = false; break; }
      }
      if (!ok) broken++;
    }
  }
  const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.max(0, Math.min(s.length - 1, Math.round(p * (s.length - 1))))]; };
  const inset1 = recessInset(1, m);
  const row = { m, inset1, hMed: q(widths.h, 0.5), hP10: q(widths.h, 0.1), hMin: q(widths.h, 0),
    vMed: q(widths.v, 0.5), vP10: q(widths.v, 0.1), vMin: q(widths.v, 0), dead, totalRuns, broken,
    lava: LM.frac };
  rows.push(row);
  say(`  ${f(m, 3)}   ${f(inset1, 4).padStart(10)}        ${f(row.hMed, 3)} / ${f(row.hP10, 3)} / ${f(row.hMin, 3)}        ${f(row.vMed, 3)} / ${f(row.vP10, 3)} / ${f(row.vMin, 3)}      ${String(dead).padStart(3)} of ${perCellLava.size}      ${totalRuns - broken} of ${totalRuns}`);
}
say('');
say('NOTES');
say(`  RECESS_MIN_M = RECESS_SLACK + 0.02 = ${RECESS_MIN_M} (js/game.js:3500). recessInset CLAMPS there, so`);
say(`  a 1-cell wall's inset stops falling once m <= ${f(RECESS_MIN_M + C.CHAN_WIDEN, 3)} and the vein stops widening.`);
say(`  Below m = ${RECESS_MIN_M} the WHOLE board stops moving — the probe measured that: at RECESS_M 0.240 and`);
say('  0.280 the rendered frames are BYTE-IDENTICAL (PROBE.txt). 0.28 is a hard floor on this solve.');
say(`  CHAN_WIDEN = ${C.CHAN_WIDEN} (js/game.js:3170) · CRACK_T0/T1 = ${C.CRACK_T0}/${C.CRACK_T1} (js/game.js:3079-3080)`);
writeFileSync(join(HERE, 'VEIN.json'), JSON.stringify({ H1: H1.length, V1: V1.length, runsH: RH.length, runsV: RV.length, rows }, null, 1));
writeFileSync(join(HERE, 'VEIN.txt'), L.join('\n') + '\n');
say('');
say('wrote VEIN.json / VEIN.txt');
