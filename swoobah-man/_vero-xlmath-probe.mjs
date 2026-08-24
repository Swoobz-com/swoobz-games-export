/* VEROTTY INDEPENDENT PROBE - js/xlmath.js vs HANDOFF.md section 21 design text.
 * Written by the verifier. NOTHING is imported from _qa-xl-money.mjs. Every
 * expected number is re-derived from the DESIGN PROSE and written as a literal
 * here, so a mutation of the module cannot move the expectation with it.
 *   node _vero-xlmath-probe.mjs [rounds]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const MODULE_PATH = process.env.VERO_XLMATH || 'js/xlmath.js';
new Function(readFileSync(MODULE_PATH, 'utf8')).call(globalThis);
const X = globalThis.SwoobahXL;

/* EXPECTATIONS transcribed from the design prose, never read from X */
const D = {
  RUNUP_RUNGS: 40,
  RUNUP_STEP_BPS: 250n,
  RUNUP_TOP_BPS: 10000n,
  RUNUP_TIK_RUNGS: 4,
  RUNUP_TIK_PCT: 0.02,
  ROPE_DROP_DOT: 10,
  DEATH_NUM: 4n, DEATH_DEN: 100n,
  STEP_NUM: 10035n, STEP_DEN: 10000n,
  CUT_RUNGS: 30,
  TIK_PCT: 0.0200,
  CLIMB_PCT_MID: 0.9786,
  BUST_PCT_MID: 0.00144,
  BUST_PCT_FLOOR: 0.0034,
  CAP_RUNG: 2438,
  CAP_BPS: 50000000n,
  BOARD_DOTS: 466,
  BOARDCLEAR_GAME_DOTS: 426,
  BOARDCLEAR_X: 4.429,
  RTP: 0.96,
};
const U = 4294967296n;

let fails = 0; const findings = [];
const say = (s) => console.log(s);
function ok(name, pass, evidence) {
  if (!pass) { fails++; findings.push(name + '  ::  ' + evidence); }
  say((pass ? '  PASS  ' : '  FAIL  ') + name + (evidence ? '   ' + evidence : ''));
}

/* ============ SECTION A - EXACT CHECKS, ZERO SAMPLING ============ */
say('\n============ A . EXACT CHECKS (no sampling) ============\n');

/* A1 run-up meter */
{
  const bad = [];
  for (let r = 0; r <= D.RUNUP_RUNGS; r++) {
    const want = BigInt(r) * D.RUNUP_STEP_BPS;
    if (X.runupValueBps(r) !== want) bad.push(r + ': ' + X.runupValueBps(r) + ' != ' + want);
  }
  ok('A1a run-up meter is 0.025x per rung on all 41 rungs', bad.length === 0, bad.slice(0, 3).join('; '));
  ok('A1b run-up rung 40 is exactly 1.00x', X.runupValueBps(D.RUNUP_RUNGS) === D.RUNUP_TOP_BPS,
     String(X.runupValueBps(D.RUNUP_RUNGS)) + ' bps');
  ok('A1c run-up rung 0 is exactly 0.00x', X.runupValueBps(0) === 0n, String(X.runupValueBps(0)));
  let over = 0;
  for (let r = 0; r < D.RUNUP_RUNGS; r++) if (X.runupValueBps(r) >= D.RUNUP_TOP_BPS) over++;
  ok('A1d no run-up rung below 40 already reads 1.00x', over === 0, over + ' early');
  let oob = false; try { X.runupValueBps(D.RUNUP_RUNGS + 1); } catch (e) { oob = true; }
  ok('A1e run-up meter fails closed past rung 40', oob, '');
}

/* A2 run-up monster tik: minus 4 rungs, clamp at 0 */
{
  const bad = [];
  for (let r = 0; r <= D.RUNUP_RUNGS; r++) {
    const want = Math.max(0, r - D.RUNUP_TIK_RUNGS);
    if (X.runupCutTarget(r) !== want) bad.push(r + '->' + X.runupCutTarget(r) + ' want ' + want);
  }
  ok('A2 run-up monster costs exactly 4 rungs (0.10x), clamped at 0', bad.length === 0, bad.slice(0,3).join('; '));
}

/* A3 the 4/100 coin, EXACT over the whole 2^32 draw space */
{
  let lo = 0n, hi = U - 1n;
  if (!X.runupSurvives(hi)) throw new Error('probe: nobody survives');
  while (lo < hi) { const m = (lo + hi) >> 1n; if (X.runupSurvives(m)) hi = m; else lo = m + 1n; }
  const deadCount = lo;
  const exact4 = D.DEATH_NUM * U;
  const p = Number(deadCount) / Number(U);
  globalThis.__pDeath = p;
  ok('A3a the coin is monotone with a single boundary at u=' + deadCount,
     X.runupSurvives(deadCount) && (deadCount === 0n || !X.runupSurvives(deadCount - 1n)), '');
  ok('A3b death probability is 4/100 to within one draw quantum',
     deadCount * D.DEATH_DEN >= exact4 && (deadCount - 1n) * D.DEATH_DEN < exact4,
     'dead=' + deadCount + '/2^32 = ' + p.toFixed(12));
  ok('A3c death probability is EXACTLY 4/100 as the design claims',
     deadCount * D.DEATH_DEN === exact4,
     'p_death = ' + deadCount + '/4294967296 = ' + p.toFixed(12) +
     ' vs 4/100 = 0.040000000000 -> excess ' + ((p - 0.04) * 1e12).toFixed(3) + 'e-12 (house-favoured)');
}

/* A4 death-dot weights: EXACT bucket widths over 2^32 */
{
  const WSUM = (D.RUNUP_RUNGS * (D.RUNUP_RUNGS + 1)) / 2;
  const bounds = [];
  for (let k = 1; k <= D.RUNUP_RUNGS; k++) {
    let lo = 0n, hi = U;
    while (lo < hi) { const m = (lo + hi) >> 1n; if (X.runupDeathDot(m) > k) hi = m; else lo = m + 1n; }
    bounds.push(lo);
  }
  globalThis.__deathBounds = bounds;
  let prev = 0n; const bad = []; let maxRel = 0;
  const widths = [];
  for (let k = 1; k <= D.RUNUP_RUNGS; k++) {
    const w = bounds[k - 1] - prev; prev = bounds[k - 1]; widths.push(w);
    const wantExact = Number(U) * k / WSUM;
    const rel = Math.abs(Number(w) - wantExact) / wantExact;
    if (rel > maxRel) maxRel = rel;
    if (rel > 1e-6) bad.push('k=' + k + ' width ' + w + ' want ' + wantExact.toFixed(1));
  }
  globalThis.__deathWidths = widths;
  ok('A4a the 40 death buckets tile [0,2^32) with no gap and no overlap', prev === U, 'last bound ' + prev);
  ok('A4b bucket widths follow w(k)=k exactly, max rel dev ' + maxRel.toExponential(2),
     bad.length === 0, bad.slice(0,3).join('; '));
  ok('A4c dot 40 is 40x as likely as dot 1',
     Math.abs(Number(widths[39]) / Number(widths[0]) - 40) < 1e-5,
     'ratio = ' + (Number(widths[39]) / Number(widths[0])).toFixed(6));
  ok('A4d dot 1 is reachable - the Buster is live from the very first dot',
     X.runupDeathDot(0n) === 1 && widths[0] > 0n, 'bucket1 = ' + widths[0] + ' draws');
  const h1 = Number(widths[0]) / Number(U) * 0.04 * 100;
  say('        (unconditional hazard dot 1 = ' + h1.toFixed(5) + '% of all rounds)');
}

/* A5 the ladder ratio, against the DESIGN 10035/10000, independent of the recurrence */
{
  const cap = X.capRung();
  let worst = 0n, worstAt = -1, notInc = 0;
  for (let r = 0; r + 1 < cap; r++) {
    const a = X.multiplierBps(r), b = X.multiplierBps(r + 1);
    if (b <= a) notInc++;
    let d = a * D.STEP_NUM - D.STEP_DEN * b; if (d < 0n) d = -d;
    if (d > worst) { worst = d; worstAt = r + 1; }
  }
  ok('A5a ladder strictly increasing', notInc === 0, notInc + ' non-increasing');
  ok('A5b every rung is L[r]*10035/10000 within the single legal half-ulp (5000)',
     worst <= 5000n, 'worst |L[r]*10035 - 10000*L[r+1]| = ' + worst + ' at rung ' + worstAt);
  const ratio1000 = Number(X.multiplierBps(1000)) / Number(X.multiplierBps(0));
  const want1000 = Math.pow(10035 / 10000, 1000);
  ok('A5c compounded over 1000 rungs the ladder equals 1.0035^1000 to 1e-4',
     Math.abs(ratio1000 / want1000 - 1) < 1e-4,
     'L[1000]/L[0] = ' + ratio1000.toFixed(6) + ' vs 1.0035^1000 = ' + want1000.toFixed(6) + '  (rel ' + (ratio1000/want1000-1).toExponential(3) + ')');
  let drift = 0, driftAt = 0, above = 0, below = 0;
  for (let r = 0; r < cap; r++) {
    const ex = 10000 * Math.pow(1.0035, r), got = Number(X.multiplierBps(r));
    if (got > ex) above++; else if (got < ex) below++;
    const rel = Math.abs(got / ex - 1); if (rel > drift) { drift = rel; driftAt = r; }
  }
  ok('A5d the integer ladder never drifts more than 0.05% from 10000*1.0035^r',
     drift < 5e-4, 'max rel drift ' + drift.toExponential(3) + ' at rung ' + driftAt + ';  ' + above + ' rungs ABOVE the exact curve vs ' + below + ' below (the recurrence rounds HALF-UP, away from the house)');
}

/* A6 the cap */
{
  const cap = X.capRung();
  ok('A6a cap rung is 2438 (design)', cap === D.CAP_RUNG, 'capRung() = ' + cap);
  ok('A6b cap multiplier is exactly 5000.00x', X.multiplierBps(cap) === D.CAP_BPS,
     X.formatMultiplier(X.multiplierBps(cap)) + ' = ' + X.multiplierBps(cap) + ' bps');
  ok('A6c the rung below the cap is below 5000x', X.multiplierBps(cap - 1) < D.CAP_BPS,
     X.formatMultiplier(X.multiplierBps(cap - 1)));
  let threw = false; try { X.outcomeWeights(cap); } catch (e) { threw = true; }
  ok('A6d the cap rung has no outcome (auto-cash)', threw, '');
}

/* A7 board-clear */
{
  const bc = X.multiplierBps(D.BOARDCLEAR_GAME_DOTS);
  const x = Number(bc) / 10000;
  ok('A7 board-clear (426 game dots of pure climb) = 4.429x',
     Math.abs(x - D.BOARDCLEAR_X) < 0.001,
     'L[426] = ' + bc + ' bps = ' + x.toFixed(4) + 'x  (design says 4.429x)');
}

/* A8 PER-DOT PROBABILITIES vs the design's published percentages.
 * RTP cannot see any of these: the bust weight is DERIVED so the martingale
 * holds for any ladder / any CUT_RUNGS / any step. */
{
  const cap = X.capRung();
  const pr = (r) => {
    const w = X.outcomeWeights(r);
    return { climb: Number(w.climb) / Number(w.total),
             cut: Number(w.cut) / Number(w.total),
             bust: Number(w.bust) / Number(w.total) };
  };
  let tikMin = 1, tikMax = 0;
  for (let r = 0; r < cap; r++) { const q = pr(r).cut; if (q < tikMin) tikMin = q; if (q > tikMax) tikMax = q; }
  ok('A8a the ghost tik is 2.00% of dots at every one of the ' + cap + ' rungs',
     Math.abs(tikMin - D.TIK_PCT) < 1e-12 && Math.abs(tikMax - D.TIK_PCT) < 1e-12,
     'tik in [' + (tikMin*100).toFixed(6) + '%, ' + (tikMax*100).toFixed(6) + '%]  design 2.00%');
  const f = pr(0);
  ok('A8b on the floor rung the Buster is 0.34% (design)',
     Math.abs(f.bust - D.BUST_PCT_FLOOR) < 0.00005,
     'measured ' + (f.bust*100).toFixed(4) + '%  design 0.34%');
  /* sweep EVERY rung, do not cherry-pick: report the real spread */
  const bu = [], cl = [];
  for (let r = 31; r < cap - 1; r++) { const q = pr(r); bu.push(q.bust); cl.push(q.climb); }
  const srt = bu.slice().sort((x,y)=>x-y), med = srt[Math.floor(srt.length/2)];
  const bmin = srt[0], bmax = srt[srt.length-1];
  ok('A8c the MEDIAN per-dot Buster over rungs 31..' + (cap-2) + ' is the design 0.144%',
     Math.abs(med - D.BUST_PCT_MID) < 0.00002,
     'median ' + (med*100).toFixed(5) + '%  spread [' + (bmin*100).toFixed(5) + '%, ' + (bmax*100).toFixed(5) + '%]  (ladder-rounding wobble)');
  const cs = cl.slice().sort((x,y)=>x-y), cmed = cs[Math.floor(cs.length/2)];
  ok('A8d the MEDIAN per-dot climb is the design 97.86%',
     Math.abs(cmed - D.CLIMB_PCT_MID) < 0.0002,
     'median ' + (cmed*100).toFixed(5) + '%  spread [' + (cs[0]*100).toFixed(5) + '%, ' + (cs[cs.length-1]*100).toFixed(5) + '%]');
  const last = pr(cap - 1);
  ok('A8g the LAST rung before the cap keeps a positive but much smaller Buster (clamp)',
     last.bust > 0 && last.bust < D.BUST_PCT_MID,
     'rung ' + (cap-1) + ' bust = ' + (last.bust*100).toFixed(5) + '% vs 0.14348% elsewhere - the 5000x clamp shortens the last climb; the design text does not mention it');
  let neg = 0, gap = 0;
  for (let r = 0; r < cap; r++) {
    const w = X.outcomeWeights(r);
    if (w.climb <= 0n || w.cut <= 0n || w.bust <= 0n) neg++;
    if (w.climb + w.cut + w.bust !== w.total) gap++;
  }
  ok('A8e every rung has a strictly positive bust weight', neg === 0, neg + ' bad rungs');
  ok('A8f the three weights tile the denominator at every rung', gap === 0, gap + ' bad rungs');
}

/* A9 the tik target: minus 30 rungs, floor at rung 0 = 1.00x */
{
  const cap = X.capRung();
  const bad = [];
  for (let r = 0; r < cap; r++) {
    const want = Math.max(0, r - D.CUT_RUNGS);
    if (X.cutTarget(r) !== want && bad.length < 4) bad.push(r + '->' + X.cutTarget(r) + ' want ' + want);
  }
  ok('A9a a ghost tik costs exactly 30 rungs, clamped at rung 0', bad.length === 0, bad.join('; '));
  ok('A9b rung 0 is exactly the stake, 1.00x - the floor', X.multiplierBps(0) === 10000n,
     X.formatMultiplier(X.multiplierBps(0)));
  const drop = 1 - Number(X.multiplierBps(X.cutTarget(1000))) / Number(X.multiplierBps(1000));
  ok('A9c a tik costs about 10% of the meter (design)', drop > 0.09 && drop < 0.11,
     'tik at rung 1000 costs ' + (drop * 100).toFixed(3) + '%');
  ok('A9d a tik at or below rung 30 lands exactly on 1.00x, never below',
     X.multiplierBps(X.cutTarget(D.CUT_RUNGS)) === 10000n && X.multiplierBps(X.cutTarget(0)) === 10000n &&
     X.cutTarget(D.CUT_RUNGS) === 0 && X.cutTarget(0) === 0, '');
}

/* A10 outcomeFor band boundaries, re-derived by the verifier from the weights */
{
  const cap = X.capRung();
  const probes = [0, 1, 2, 29, 30, 31, 426, 1219, cap - 2, cap - 1];
  const bad = [];
  for (const r of probes) {
    const w = X.outcomeWeights(r);
    const uc = (w.climb * U + w.total - 1n) / w.total - 1n;
    const ut = ((w.climb + w.cut) * U + w.total - 1n) / w.total - 1n;
    if (X.outcomeFor(uc, r) !== X.CLIMB) bad.push('r' + r + ' climb top');
    if (X.outcomeFor(uc + 1n, r) !== X.CUT) bad.push('r' + r + ' cut start');
    if (X.outcomeFor(ut, r) !== X.CUT) bad.push('r' + r + ' cut top');
    if (X.outcomeFor(ut + 1n, r) !== X.BUST) bad.push('r' + r + ' bust start');
    if (X.outcomeFor(0n, r) !== X.CLIMB) bad.push('r' + r + ' u=0');
    if (X.outcomeFor(U - 1n, r) !== X.BUST) bad.push('r' + r + ' u=max');
  }
  ok('A10a outcomeFor bands sit exactly on the weight boundaries at 10 rungs', bad.length === 0, bad.slice(0,4).join('; '));
  let fc = 0; for (const u of [-1n, U, U + 1n]) { try { X.outcomeFor(u, 0); } catch (e) { fc++; } }
  ok('A10b outcomeFor fails closed on out-of-band draws', fc === 3, fc + '/3');
  let fc2 = 0; for (const v of [0.5, '1', null, undefined, NaN]) { try { X.outcomeFor(v, 0); } catch (e) { fc2++; } }
  ok('A10c outcomeFor fails closed on non-BigInt draws', fc2 === 5, fc2 + '/5');
}

/* A11 settlement floors toward the house at EXACT integer edges */
{
  const S = X.settleLamports;
  const bad = []; let overpay = 0, lost = 0, n = 0;
  for (let w = 1n; w <= 3000n; w++) {
    for (const m of [1n, 9999n, 10000n, 10001n, 19999n, 20000n, 33333n, 50000000n]) {
      n++;
      const got = S(w, m), want = (w * m) / 10000n;
      if (got !== want && bad.length < 3) bad.push('w' + w + ' m' + m);
      if (got * 10000n > w * m) overpay++;
      if (w * m - got * 10000n >= 10000n) lost++;
    }
  }
  ok('A11a settlement is floor(wager*mul/10000) on ' + n + ' exact pairs', bad.length === 0, bad.join('; '));
  ok('A11b settlement NEVER pays more than the exact rational (house-favoured)', overpay === 0, overpay + ' overpays');
  ok('A11c settlement never silently loses a whole lamport', lost === 0, String(lost));
  ok('A11d edge 1 lamport x 0.9999x = 0', S(1n, 9999n) === 0n, String(S(1n, 9999n)));
  ok('A11e edge 1 lamport x 1.0000x = 1', S(1n, 10000n) === 1n, String(S(1n, 10000n)));
  ok('A11f edge 1 lamport x 1.9999x = 1 (not 2)', S(1n, 19999n) === 1n, String(S(1n, 19999n)));
  ok('A11g edge 3 lamports x 3.333x = 0 (9999/10000 floors away)', S(3n, 3333n) === 0n, String(S(3n, 3333n)));
  ok('A11h edge 10 units x 5000.00x is exact', S(10n * X.LAMPORTS_PER_UNIT, D.CAP_BPS) === 50000000000n,
     String(S(10n * X.LAMPORTS_PER_UNIT, D.CAP_BPS)));
  let fcs = 0; for (const pair of [[-1n, 10000n], [1n, -1n], [1, 10000n], [1n, 10000]]) {
    try { S(pair[0], pair[1]); } catch (e) { fcs++; } }
  ok('A11i settlement fails closed on negative / non-BigInt', fcs === 4, fcs + '/4');
  ok('A11j a zero-multiplier bust settles to exactly 0', S(123456789n, 0n) === 0n, String(S(123456789n, 0n)));
}

/* A12 the rope */
ok('A12 the rope falls on dot 10 (design)', X.ROPE_DROP_DOT === D.ROPE_DROP_DOT, 'ROPE_DROP_DOT = ' + X.ROPE_DROP_DOT);

/* A13 no float / no non-determinism in the money path */
{
  const src = readFileSync(MODULE_PATH, 'utf8');
  const hits = [];
  for (const t of ['Math.random', 'parseFloat', 'Date.now', 'crypto.', 'eval(', 'require(']) {
    if (src.indexOf(t) >= 0) hits.push(t);
  }
  ok('A13a no Math.random / parseFloat / Date.now / eval / require in the module', hits.length === 0, hits.join(' '));
  const code = src.replace(/[/][*][^]*?[*][/]/g, '').replace(/^[ 	]*[/][/].*$/gm, '');
  const decim = (code.match(/[^A-Za-z0-9_.]d+[.]d+/g) || []);
  ok('A13b no decimal float literal in the CODE (comments stripped)', decim.length === 0, JSON.stringify(decim.slice(0,6)));
  const num = (src.match(/[^\w$.]Number\(/g) || []);
  ok('A13c the module never converts to Number', num.length === 0, String(num.length));
}

/* ============ SECTION B - MONTE CARLO, VERIFIER'S OWN RNG ============ */
say('\n============ B . MONTE CARLO (verifier RNG, verifier strategies) ============\n');

const ROUNDS = Number(process.argv[2] || 300000);
const FAST = !!process.env.VERO_FAST;   // mutation-sweep mode: same checks, fewer rounds
const UN = 4294967296;
const cap = X.capRung();

/* B0. Build a Number-domain model that is PROVABLY IDENTICAL to X.outcomeFor.
 * For each rung, nClimb = #draws that climb, nCut = #draws that climb-or-tik.
 * Then assert with the real X.outcomeFor on BOTH sides of BOTH boundaries at
 * EVERY rung, which by monotonicity pins the model on all 2^32 draws. */
const nClimb = new Float64Array(cap), nCut = new Float64Array(cap);
const cutT = new Int32Array(cap), gval = new Float64Array(cap + 1);
for (let r = 0; r <= cap; r++) gval[r] = Number(X.multiplierBps(r)) / 10000;
{
  let bad = 0, firstBad = '';
  for (let r = 0; r < cap; r++) {
    const w = X.outcomeWeights(r);
    const bC = (w.climb * U + w.total - 1n) / w.total;
    const bT = ((w.climb + w.cut) * U + w.total - 1n) / w.total;
    nClimb[r] = Number(bC); nCut[r] = Number(bT); cutT[r] = X.cutTarget(r);
    if (X.outcomeFor(bC - 1n, r) !== X.CLIMB || X.outcomeFor(bC, r) !== X.CUT ||
        X.outcomeFor(bT - 1n, r) !== X.CUT || X.outcomeFor(bT, r) !== X.BUST) {
      bad++; if (!firstBad) firstBad = 'rung ' + r;
    }
  }
  ok('B0a the Number model equals X.outcomeFor on both boundaries of all ' + cap + ' rungs',
     bad === 0, bad + ' mismatches ' + firstBad);
}
const runupVal = new Float64Array(D.RUNUP_RUNGS + 1), runupCut = new Int32Array(D.RUNUP_RUNGS + 1);
for (let r = 0; r <= D.RUNUP_RUNGS; r++) { runupVal[r] = Number(X.runupValueBps(r)) / 10000; runupCut[r] = X.runupCutTarget(r); }
let nTikRunup;
{
  let lo = 0n, hi = U;
  while (lo < hi) { const m = (lo + hi) >> 1n; if (m * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * U) lo = m + 1n; else hi = m; }
  nTikRunup = Number(lo);
  ok('B0b run-up monster fires on exactly 2.00% of dots',
     Math.abs(nTikRunup / UN - D.RUNUP_TIK_PCT) < 1e-9, nTikRunup + '/2^32 = ' + (nTikRunup / UN * 100).toFixed(7) + '%');
}
let nDead;
{
  let lo = 0n, hi = U - 1n;
  while (lo < hi) { const m = (lo + hi) >> 1n; if (X.runupSurvives(m)) hi = m; else lo = m + 1n; }
  nDead = Number(lo);
}
const dBounds = globalThis.__deathBounds.map(Number);
function deathDotOf(u) { for (let k = 0; k < 40; k++) if (u < dBounds[k]) return k + 1; return 40; }

/* B0c. an independent PRNG: xoshiro128** seeded by splitmix32.
 * Deliberately NOT the xorshift32 the maker's harness uses. */
function mkRng(seed) {
  let z = seed >>> 0;
  function sm32() {
    z = (z + 0x9e3779b9) >>> 0;
    let t = z;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad) >>> 0;
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97) >>> 0;
    return (t ^ (t >>> 15)) >>> 0;
  }
  let a = sm32(), b = sm32(), c = sm32(), d = sm32();
  const rotl = (x, k) => (((x << k) | (x >>> (32 - k))) >>> 0);
  return function () {
    const r = Math.imul(rotl(Math.imul(b, 5) >>> 0, 7) >>> 0, 9) >>> 0;
    const t = (b << 9) >>> 0;
    c = (c ^ a) >>> 0; d = (d ^ b) >>> 0; b = (b ^ c) >>> 0; a = (a ^ d) >>> 0; c = (c ^ t) >>> 0;
    d = rotl(d, 11);
    return r;
  };
}

/* B1. one round. stop(st, phase, rung, dots, wasCut, tiks, nextU) -> cash now?
 * The rope is enforced: no cash-out before ROPE_DROP_DOT. */
const ROPE = X.ROPE_DROP_DOT;
function play(rng, stop, st, boardDots, statsOut) {
  const alive = rng() >= nDead;
  const deathDot = alive ? -1 : deathDotOf(rng());
  let dots = 0, rung = 0, wasCut = false, tiks = 0;
  while (rung < D.RUNUP_RUNGS) {
    if (dots >= boardDots) return runupVal[rung];
    if (dots >= ROPE && stop(st, 0, rung, dots, wasCut, tiks, 0)) return runupVal[rung];
    dots++;
    if (!alive && dots === deathDot) { if (statsOut) { statsOut.dieRunup++; statsOut.dots.push(dots); } return 0; }
    const u = rng();
    if (u < nTikRunup) { rung = runupCut[rung]; wasCut = true; } else { rung++; wasCut = false; }
  }
  if (statsOut) { statsOut.whole++; statsOut.wholeAt.push(dots); }
  let g = 0;
  for (;;) {
    if (dots >= boardDots) { if (statsOut) { statsOut.cleared++; statsOut.payouts.push(gval[g]); statsOut.tiks += tiks; statsOut.dots.push(dots); } return gval[g]; }
    if (g >= cap) { if (statsOut) { statsOut.capped++; statsOut.payouts.push(gval[cap]); } return gval[cap]; }
    const u = rng();
    if (stop(st, 1, g, dots, wasCut, tiks, u)) { if (statsOut) { statsOut.payouts.push(gval[g]); statsOut.tiks += tiks; statsOut.dots.push(dots); } return gval[g]; }
    dots++;
    if (u < nClimb[g]) { g++; wasCut = false; }
    else if (u < nCut[g]) { g = cutT[g]; wasCut = true; tiks++; }
    else { if (statsOut) { statsOut.dieGame++; statsOut.dots.push(dots); } return 0; }
  }
}

/* B2. THE VERIFIER'S OWN STRATEGIES - none of these is in the maker's list */
const noStop = () => false;
const VS = [
  { id: 'V1', label: 'cash on the 3rd ghost tik',
    init: () => ({}), stop: (s, ph, r, d, c, t) => ph === 1 && t >= 3, board: D.BOARD_DOTS },
  { id: 'V2', label: 'random target rung 0..119, sealed at bet',
    init: (rng) => ({ t: rng() % 120 }), stop: (s, ph, r) => ph === 1 && r >= s.t, board: D.BOARD_DOTS },
  { id: 'V3', label: 'cash when dots eaten hits a multiple of 37',
    init: () => ({}), stop: (s, ph, r, d) => ph === 1 && d % 37 === 0, board: D.BOARD_DOTS },
  { id: 'V4', label: '1-in-7 coin every single dot',
    init: (rng) => ({ rng }), stop: (s, ph) => ph === 1 && (s.rng() % 7) === 0, board: D.BOARD_DOTS },
  { id: 'V5', label: 'ride to rung 300 unless tikked twice, then next fresh climb',
    init: () => ({}), stop: (s, ph, r, d, c, t) => ph === 1 && ((t >= 2 && !c) || r >= 300), board: 1e9 },
  { id: 'V6', label: 'ride to rung 300, no board limit (relight world)',
    init: () => ({}), stop: (s, ph, r) => ph === 1 && r >= 300, board: 1e9 },
  { id: 'V7', label: 'ride to rung 900, no board limit (relight world)',
    init: () => ({}), stop: (s, ph, r) => ph === 1 && r >= 900, board: 1e9 },
];

function measure(strat, rounds, seed, statsOut) {
  const rng = mkRng(seed);
  let sum = 0, sumsq = 0;
  for (let i = 0; i < rounds; i++) {
    const st = strat.init(rng);
    const p = play(rng, strat.stop, st, strat.board, statsOut);
    sum += p; sumsq += p * p;
  }
  const rtp = sum / rounds;
  const v = Math.max(0, sumsq / rounds - rtp * rtp);
  return { rtp, sd: Math.sqrt(v), se: Math.sqrt(v / rounds) };
}

/* B3. RTP battery. z = 3.29 is two-sided 99.9%; with 7 strategies the
 * family-wise false-alarm rate is under 0.7%. A PASS also REQUIRES the interval
 * to be narrow enough to exclude 0.95 and 0.97 - a wide interval that contains
 * everything is a gate measuring nothing. */
const Z = 3.29;
const results = [];
say('   ' + 'strategy'.padEnd(47) + 'rounds        RTP        99.9% CI   excl .95  excl .97');
say('   ' + '-'.repeat(88));
let allIn = true, allTight = true, widest = 0, underpowered = [];
const NEED_CI = 0.006;            // 0.6pp: comfortably excludes 0.95 and 0.97
const MAX_ROUNDS = FAST ? 200000 : 3000000;
for (const s of VS) {
  const t0 = Date.now();
  const pilot = measure(s, FAST ? 4000 : 20000, 0xB101 + s.id.charCodeAt(1));
  let n = Math.ceil(Math.pow(Z * pilot.sd / NEED_CI, 2));
  n = Math.min(MAX_ROUNDS, Math.max(ROUNDS, n));
  const m = measure(s, n, 0x5EED0000 + s.id.charCodeAt(1));
  const ci = Z * m.se;
  if (ci > widest) widest = ci;
  const covers = Math.abs(m.rtp - D.RTP) <= ci;
  const e95 = Math.abs(m.rtp - 0.95) > ci, e97 = Math.abs(m.rtp - 0.97) > ci;
  if (!covers) allIn = false;
  if (!(e95 && e97)) { allTight = false; underpowered.push(s.id); }
  results.push({ id: s.id, label: s.label, rounds: n, rtp: m.rtp, ci, sd: m.sd, e95, e97, covers, secs: (Date.now()-t0)/1000 });
  say('   ' + (s.id + ' ' + s.label).slice(0,46).padEnd(47) + (n/1000).toFixed(0).padStart(6) + 'k' +
      m.rtp.toFixed(6).padStart(11) + ('  +-' + (ci*100).toFixed(4) + 'pp').padStart(14) +
      (e95 ? '     yes' : '      NO') + (e97 ? '       yes' : '        NO') +
      (covers ? '' : '  <-- OUTSIDE 96%') + '  ' + ((Date.now()-t0)/1000).toFixed(0) + 's');
}
say('');
ok('B3a all ' + VS.length + ' verifier strategies cover 96.0000% inside a 99.9% CI', allIn, '');
ok('B3b every one of those intervals is tight enough to EXCLUDE 95% and 97%', allTight,
   'widest CI +-' + (widest*100).toFixed(4) + 'pp' + (underpowered.length ? '  underpowered: ' + underpowered.join(',') : ''));
/* B4. THE TEETH CONTROL. If my harness cannot detect a real edge it is not a
 * harness. This strategy CHEATS: it peeks at the dot's draw and cashes when
 * that draw would have busted. It MUST come out far above 96%. */
{
  const cheat = { id: 'C0', label: 'CHEATER: peeks at the draw and cashes before a bust',
    init: () => ({}), stop: (s, ph, r, d, c, t, u) => ph === 1 && u >= nCut[r], board: D.BOARD_DOTS };
  const m = measure(cheat, FAST ? 40000 : 200000, 0xC0FFEE01);
  const ci = Z * m.se;
  ok('B4 TEETH CONTROL: a peek-ahead cheat is detected (must be well above 96%)',
     m.rtp - ci > 0.96, 'cheater returns ' + m.rtp.toFixed(5) + ' +-' + (ci * 100).toFixed(3) + 'pp');
}

/* B5. EXACT EQUIVALENCE: fast Number model vs the real BigInt X.outcomeFor,
 * driven by the SAME draw sequence, payout-for-payout. */
{
  function playReal(rng, stop, st, boardDots) {
    const alive = X.runupSurvives(BigInt(rng()));
    const deathDot = alive ? -1 : X.runupDeathDot(BigInt(rng()));
    let dots = 0, rung = 0, wasCut = false, tiks = 0;
    while (rung < X.RUNUP_RUNGS) {
      if (dots >= boardDots) return Number(X.runupValueBps(rung)) / 10000;
      if (dots >= X.ROPE_DROP_DOT && stop(st, 0, rung, dots, wasCut, tiks, 0)) return Number(X.runupValueBps(rung)) / 10000;
      dots++;
      if (!alive && dots === deathDot) return 0;
      const u = BigInt(rng());
      if (u * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * X.U_DEN) { rung = X.runupCutTarget(rung); wasCut = true; }
      else { rung++; wasCut = false; }
    }
    let g = 0;
    for (;;) {
      if (dots >= boardDots) return Number(X.multiplierBps(g)) / 10000;
      if (g >= X.capRung()) return Number(X.multiplierBps(X.capRung())) / 10000;
      const un = rng(), u = BigInt(un);
      if (stop(st, 1, g, dots, wasCut, tiks, un)) return Number(X.multiplierBps(g)) / 10000;
      dots++;
      const o = X.outcomeFor(u, g);
      if (o === X.CLIMB) { g++; wasCut = false; }
      else if (o === X.CUT) { g = X.cutTarget(g); wasCut = true; tiks++; }
      else return 0;
    }
  }
  const s = VS[0];
  let mism = 0, n = FAST ? 4000 : 20000;
  const rA = mkRng(0xE1E1E1), rB = mkRng(0xE1E1E1);
  for (let i = 0; i < n; i++) {
    const a = play(rA, s.stop, s.init(rA), s.board);
    const b = playReal(rB, s.stop, s.init(rB), s.board);
    if (a !== b) mism++;
  }
  ok('B5 the fast model reproduces the real BigInt path payout-for-payout over ' + n + ' rounds',
     mism === 0, mism + ' mismatches');
}

/* B6. THE ROPE TRAP - measured, and reported as what it is */
say('');
say('   the rope (design: falls on dot 10, stays down). Leaving early:');
const ropeRows = [];
for (const d of [10, 15, 20, 30, 40]) {
  const st = { id: 'R' + d, label: 'rope at dot ' + d, init: () => ({}),
    stop: (s, ph, r, dd) => ph === 0 && dd >= d, board: D.BOARD_DOTS };
  const m = measure(st, FAST ? 30000 : 150000, 0x50AA0000 + d);
  ropeRows.push({ dot: d, rtp: m.rtp, ci: Z * m.se });
  say('     leave at dot ' + String(d).padEnd(4) + ' returns ' + m.rtp.toFixed(5) +
      ' +-' + (Z * m.se * 100).toFixed(3) + 'pp   (' + ((m.rtp / D.RTP - 1) * 100).toFixed(1) + '% vs the advertised 96%)');
}
ok('B6 a player who takes the rope on dot 10 gets far less than the advertised 96%',
   ropeRows[0].rtp < 0.30, 'dot-10 exit returns ' + ropeRows[0].rtp.toFixed(5) +
   ' - this is a KNOWN OPEN ITEM (HANDOFF section 7/9), not a silent break');

/* B7. death-dot distribution, sampled with MY rng, chi-square vs w(k)=k */
{
  const N = FAST ? 200000 : 2000000, obs = new Float64Array(41);
  const rng = mkRng(0xD0D0D0);
  for (let i = 0; i < N; i++) obs[deathDotOf(rng())]++;
  const WSUM = 820;
  let chi = 0;
  for (let k = 1; k <= 40; k++) { const e = N * k / WSUM; chi += (obs[k] - e) * (obs[k] - e) / e; }
  /* 39 df, upper 0.1% critical value = 72.055 */
  ok('B7 death-dot draws fit w(k)=k, chi-square ' + chi.toFixed(2) + ' on 39 df (crit 72.06 at p=0.001)',
     chi < 72.055, 'N=' + N + ', dot1=' + obs[1] + ' (exp ' + (N / WSUM).toFixed(0) + '), dot40=' + obs[40] + ' (exp ' + (N * 40 / WSUM).toFixed(0) + ')');
  const uniformChi = (function () { let c = 0; for (let k = 1; k <= 40; k++) { const e = N / 40; c += (obs[k] - e) * (obs[k] - e) / e; } return c; })();
  say('        (a UNIFORM hypothesis on the same data scores chi-square ' + uniformChi.toExponential(3) + ' - the linear shape is not an artefact)');
}

/* B8. the shape of a real session, against HANDOFF section 1 */
{
  const S = { dieRunup: 0, whole: 0, dieGame: 0, cleared: 0, capped: 0, tiks: 0, wholeAt: [], payouts: [], dots: [] };
  const ride = { id: 'S', label: 'ride the whole board', init: () => ({}), stop: noStop, board: D.BOARD_DOTS };
  const R = FAST ? 60000 : 300000;
  const m = measure(ride, R, 0x5E551011, S);
  S.wholeAt.sort((a, b) => a - b); S.payouts.sort((a, b) => a - b); S.dots.sort((a, b) => a - b);
  const q = (a, p) => a[Math.floor(a.length * p)];
  const pct = (x) => (x / R * 100).toFixed(2) + '%';
  say('');
  say('   a real session (ride the whole board, never cash), ' + R.toLocaleString('en-US') + ' rounds:');
  say('     RTP                     ' + m.rtp.toFixed(6) + ' +-' + (Z * m.se * 100).toFixed(4) + 'pp');
  say('     dies in the run-up      ' + pct(S.dieRunup) + '   (design table: 3.98%; exact model: 4.00%)');
  say('     becomes whole           ' + pct(S.whole) + '   median dot ' + q(S.wholeAt, 0.5) + ', p90 dot ' + q(S.wholeAt, 0.9) + '   (design: median 45, p90 50)');
  say('     dies in the game        ' + pct(S.dieGame) + '   (design: 47.5%)');
  say('     clears the board        ' + pct(S.cleared) + '   (design: 48.5%)');
  say('     median payout on clear  ' + q(S.payouts, 0.5).toFixed(2) + 'x, p90 ' + q(S.payouts, 0.9).toFixed(2) + 'x, max ' + S.payouts[S.payouts.length - 1].toFixed(3) + 'x   (design: 1.91x / 2.68x / 4.43x)');
  say('     tiks per surviving run  ' + (S.tiks / (S.cleared + S.capped)).toFixed(1) + '   (design: 8.3)');
  say('     median dots eaten       ' + q(S.dots, 0.5) + ' of 466 over ALL rounds   (design says ~447)');
  const seRun = Math.sqrt(0.04 * 0.96 / R);
  ok('B8a run-up deaths are 4.00% of rounds - the entire house edge',
     Math.abs(S.dieRunup / R - 0.04) < 3.29 * seRun, (S.dieRunup / R * 100).toFixed(4) + '% +-' + (3.29 * seRun * 100).toFixed(4) + 'pp');
  ok('B8b board-clear rate matches the design 48.5% within 0.5pp',
     Math.abs(S.cleared / R - 0.485) < 0.005, pct(S.cleared));
  ok('B8c the biggest possible board payout is the board-clear ladder value',
     Math.abs(S.payouts[S.payouts.length - 1] - Number(X.multiplierBps(D.BOARDCLEAR_GAME_DOTS)) / 10000) < 0.02,
     'max seen ' + S.payouts[S.payouts.length - 1].toFixed(3) + 'x, L[426] = ' + (Number(X.multiplierBps(426)) / 10000).toFixed(3) + 'x');
  globalThis.__session = { rtp: m.rtp, ci: Z * m.se, dieRunup: S.dieRunup / R, cleared: S.cleared / R };
}

/* B9. PRECISION PROBE of the 96/100 coin itself */
{
  const N9 = FAST ? 200000 : 10000000;
  const rng = mkRng(0x96C01A);
  let whole = 0, deadButWhole = 0;
  for (let k = 0; k < N9; k++) {
    const alive = rng() >= nDead;
    const deathDot = alive ? -1 : deathDotOf(rng());
    let dots = 0, rung = 0;
    let died = false;
    while (rung < D.RUNUP_RUNGS) {
      dots++;
      if (!alive && dots === deathDot) { died = true; break; }
      const u = rng();
      if (u < nTikRunup) rung = runupCut[rung]; else rung++;
    }
    if (!died) { whole++; if (!alive) deadButWhole++; }
  }
  const p = whole / N9, se = Math.sqrt(p * (1 - p) / N9), ci = Z * se;
  ok('B9a a sealed death ALWAYS fires before the player is whole (' + N9.toLocaleString('en-US') + ' rounds)',
     deadButWhole === 0, deadButWhole + ' rounds were both sealed-dead and whole');
  ok('B9b end-to-end run-up survival is 96.0000%, measured to +-' + (ci*100).toFixed(4) + 'pp',
     Math.abs(p - 0.96) <= ci, 'survival = ' + (p*100).toFixed(5) + '% +-' + (ci*100).toFixed(4) + 'pp' +
     '  -> RTP of cash-when-whole = ' + p.toFixed(6) + ' (excludes 95.95% and 96.05%: ' + (Math.abs(p-0.9595)>ci && Math.abs(p-0.9605)>ci) + ')');
}

/* ============ SUMMARY ============ */
say('');
mkdirSync('output/vero-xlmath', { recursive: true });
writeFileSync('output/vero-xlmath/probe.json', JSON.stringify({
  module: MODULE_PATH, rounds: ROUNDS, fails, findings, strategies: results,
  session: globalThis.__session, pDeath: globalThis.__pDeath,
}, null, 2));
if (fails) { say('  ' + fails + ' VERIFIER CHECKS FAILED:'); for (const f of findings) say('    - ' + f); }
say(fails ? '\n  VERDICT: ' + fails + ' FAILED\n' : '\n  VERDICT: all verifier checks green\n');
process.exit(fails ? 1 : 0);
