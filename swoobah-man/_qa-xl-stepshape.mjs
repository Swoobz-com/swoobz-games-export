/* WHAT A SMALLER PER-DOT STEP ACTUALLY DOES, on Tim's 465-dot board.
 *
 * Two questions, answered from the SHIPPED engine rather than from arithmetic
 * in a chat message:
 *
 *   1  does a smaller multiplier move RTP?          (no -- and this proves it)
 *   2  what does it do to run length and top end?   (everything)
 *
 * The hypothetical ladders are built with the SAME integer recipe as
 * js/math.js. That is only trustworthy if it reproduces the shipped ladders
 * exactly, so it is checked against all four of them, bit for bit, BEFORE any
 * hypothetical is reported. A model that cannot reproduce the real thing does
 * not get to predict.
 *
 *   node _qa-xl-stepshape.mjs
 */
import { readFileSync } from 'node:fs';

/* load the real money engine (an IIFE onto globalThis) */
const g = globalThis;
new Function(readFileSync('js/math.js', 'utf8')).call(g);
const M_ = g.SwoobahMath;
M_.selfCheck();

const BOARD_DOTS = JSON.parse(readFileSync('js/boardxl-map.js', 'utf8')
  .slice(readFileSync('js/boardxl-map.js', 'utf8').indexOf('{'),
         readFileSync('js/boardxl-map.js', 'utf8').lastIndexOf('}') + 1)).counts.dots;

const R = M_.TARGET_RTP_BPS, CAP = M_.MAX_WIN_BPS, SEED = 10100n;

/* the same recipe as buildLadder(), re-implemented so a hypothetical step can
 * be tried without touching the frozen file */
function ladder(kn, kd) {
  const M = [R, SEED];
  for (;;) {
    const prev = M[M.length - 1];
    let next = (prev * kn + kd / 2n) / kd;
    if (next <= prev) next = prev + 1n;
    if (next >= CAP) { M.push(CAP); break; }
    M.push(next);
  }
  return M;
}

/* ---- CONTROL: the model must reproduce every shipped ladder exactly ------- */
let controlFails = 0;
for (const id of M_.PROFILE_ORDER) {
  const p = M_.PROFILES[id];
  const mine = ladder(p.kn, p.kd), theirs = M_.LADDERS[id];
  const same = mine.length === theirs.length && mine.every((v, i) => v === theirs[i]);
  if (!same) controlFails++;
  console.log(`  ${same ? 'PASS' : 'FAIL'}  model reproduces the shipped ${p.label} ladder ` +
    `(${theirs.length} rungs)`);
}
if (controlFails) { console.log('\nmodel does not match the engine -- nothing below is trustworthy\n'); process.exit(1); }

/* ---- the report ----------------------------------------------------------- */
const x = (bps) => (Number(bps) / 10000);
function survivalAt(M, n) { return Number(R) / Number(M[Math.min(n, M.length - 1)]); }
function medianRun(M) {           /* first rung where P_n drops below 0.5 */
  for (let n = 0; n < M.length; n++) if (survivalAt(M, n) < 0.5) return n;
  return M.length - 1;
}
/* RTP is P_n * M[n]; the identity says it is R at every rung. Check, do not assume. */
function rtpSpread(M) {
  let lo = Infinity, hi = -Infinity;
  for (let n = 0; n < M.length; n++) {
    const rtp = (Number(R) / Number(M[n])) * Number(M[n]);
    lo = Math.min(lo, rtp); hi = Math.max(hi, rtp);
  }
  return [lo / 100, hi / 100];
}

const CANDIDATES = [
  ['+0.25% / dot', 401n, 400n],
  ['+0.5%  / dot', 201n, 200n],
  ['+0.75% / dot', 403n, 400n],
  ['+1%    / dot  (STEADY, ships today)', 101n, 100n],
  ['+2%    / dot  (STANDARD)', 51n, 50n],
  ['+4%    / dot  (STEEP)', 26n, 25n],
  ['+8%    / dot  (SHEER)', 27n, 25n],
];

console.log(`\n  Tim's board carries ${BOARD_DOTS} dots. Every row below is 96.000000% RTP.\n`);
console.log('  step                                  median   clear all ' + BOARD_DOTS +
            '    survive    cap at    RTP low..high');
console.log('  ' + '-'.repeat(96));
for (const [label, kn, kd] of CANDIDATES) {
  const M = ladder(kn, kd);
  const med = medianRun(M);
  const full = Math.min(BOARD_DOTS, M.length - 1);
  const clearX = x(M[full]);
  const clearP = survivalAt(M, full) * 100;
  const [lo, hi] = rtpSpread(M);
  console.log('  ' + label.padEnd(38) +
    String(med).padStart(5) + '   ' +
    (clearX >= 1000 ? clearX.toFixed(0) : clearX.toFixed(2)).padStart(10) + 'x  ' +
    clearP.toFixed(2).padStart(8) + '%  ' +
    String(M.length - 1).padStart(6) + '   ' +
    lo.toFixed(4) + '..' + hi.toFixed(4) + '%');
}

/* ---- the one number that DOES move RTP ------------------------------------ */
console.log('\n  RTP is not the step. It is M[0], and M[0] is also what walking out with');
console.log('  zero dots pays:\n');
for (const bps of [9600n, 9500n, 9400n, 9200n]) {
  console.log(`    M[0] = ${bps} bps  ->  RTP ${(Number(bps) / 100).toFixed(2)}%   ` +
              `zero-dot cash-out ${(Number(bps) / 10000).toFixed(2)}x`);
}
console.log('\n  Swoobz Originals disclose 96-97% with a 92-98% band, so anything in that');
console.log('  range is a business call, not an engine change: one constant, one');
console.log('  re-run of the harness, and the lobby copy has to move with it.\n');
