/* WHAT $10,000 AT $10 A ROUND ACTUALLY DOES — a bankroll study of Swoobah Man XL.
 *
 *   node _qa-xl-bankroll.mjs identity          prove the fast path == the real module
 *   node _qa-xl-bankroll.mjs analytic          the closed-form predictions, alone
 *   node _qa-xl-bankroll.mjs pilot             throughput + per-round variance, for sizing
 *   node _qa-xl-bankroll.mjs run [paths]       the study (default 100,000 bankrolls)
 *   node _qa-xl-bankroll.mjs ruin [paths]      unbounded time-to-ruin sub-study
 *
 * READ-ONLY on the game. It loads js/xlmath.js and js/xlround.js; it never writes them.
 *
 * ── THE STAKE IS $10 AND ONLY $10 (Tim, 2026-08-25) ────────────────────────
 * Every figure this file produces is at a FLAT $10.00 stake = 10000000 lamports
 * = js/xlround.js's published DEFAULT_WAGER. Nothing here varies the stake, so
 * no number ever has to be re-arithmetic'd to be read. The balance is overridden
 * to $10,000 (INITIAL_BALANCE is the Originals' $1,000 mock); the wager is not.
 *
 * ── WHY THERE IS A FAST PATH AT ALL, AND WHAT MAKES IT LEGITIMATE ───────────
 * The shipped round derives every draw from SHA-256 of (seed||tag||counter). A
 * 100,000-bankroll x 1,000-round study is 1e8 rounds and ~3e10 dots; at one
 * SHA-256 per dot that is not a study, it is a geological process.
 *
 * So the study runs a FAST PATH, and the fast path is not a re-implementation of
 * the maths: it reads its ladder and its two per-rung decision thresholds
 * straight out of the real SwoobahXL (outcomeWeights / multiplierBps), and it
 * mirrors js/xlround.js's eatDot ordering line for line. Only two things differ:
 * (a) Number instead of BigInt for comparisons that are exact in doubles anyway
 * (every value < 2^32; the payout product < 2^53, asserted), and (b) a
 * xoshiro128** stream instead of SHA-256 as the SOURCE of the uniforms. SHA-256
 * is there for provable fairness, not for its distribution.
 *
 * `identity` proves (a): 12,500 rounds across five policies played through the
 * REAL module AND through the fast path off the SAME draw stream — re-derived
 * here from the seed with this file's OWN PRF construction, not the module's —
 * compared on won / multiplier / payout in lamports / dots eaten / boards
 * cleared / capped, PLUS the dot tape's own cursor, which is what proves the two
 * consumed the stream in the same places.
 *
 * ── AND THE RUN IS CHECKED AGAINST A CLOSED FORM, NOT JUST AGAINST ITSELF ───
 * `analytic` derives, from the REAL ladder, what the answer MUST be:
 *
 *     P(cash at rung T) = 0.96 * LADDER[0] / LADDER[T]      exactly
 *
 * because after 1.00x the value process is an exact integer martingale and the
 * walk is bounded above by T, so optional stopping is exact, not approximate.
 * With a flat stake the round payout is then BINARY and the final bankroll is
 *
 *     final = $10 * (LADDER[T]/10000) * W,   W ~ Binomial(1000, p)
 *
 * whose quantiles are computed here EXACTLY from the binomial pmf. `run` prints
 * measured beside predicted. A simulation that only agrees with itself is the
 * defect this repo has shipped before (HANDOFF section 5, item 2); a simulation
 * that has to land on a number derived without it is not.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { cpus } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const SELF = fileURLToPath(import.meta.url);

const LAM = 1000000;                    // lamports per dollar
const START_LAM = 10000 * LAM;          // $10,000
const STAKE_LAM = 10 * LAM;             // $10.00 — THE ONLY STAKE IN THIS FILE
const MAX_ROUNDS = 1000;
const CHASE_TRIGGER = 9000 * LAM;       // where the chaser gets greedy
const BOARD_DOTS = 466;

function loadMath() {
  const root = {};
  new Function('window', readFileSync(join(HERE, 'js/xlmath.js'), 'utf8'))(root);
  return root.SwoobahXL;
}
function loadRound(X) {
  const root = { SwoobahXL: X };
  new Function('window', readFileSync(join(HERE, 'js/xlround.js'), 'utf8'))(root);
  return root.SwoobahXLRound;
}

/* ── THE FAST PATH. Every table below is READ OUT OF the real module. ─────── */
function buildFast(X) {
  const U = X.U_DEN;
  const cap = X.capRung();
  const bandClimb = new Float64Array(cap);
  const bandCut = new Float64Array(cap);
  for (let r = 0; r < cap; r++) {
    const w = X.outcomeWeights(r);                                    // the REAL weights
    bandClimb[r] = Number((w.climb * U + w.total - 1n) / w.total);
    bandCut[r] = Number(((w.climb + w.cut) * U + w.total - 1n) / w.total);
  }
  const ladder = new Float64Array(cap + 1);
  for (let r = 0; r <= cap; r++) ladder[r] = Number(X.multiplierBps(r));   // the REAL ladder

  const ceilDiv = (a, b) => (a + b - 1n) / b;
  const survThr = Number(ceilDiv(X.DEATH_NUM * U, X.DEATH_DEN));
  const runupTikThr = Number(ceilDiv(X.RUNUP_GHOST_NUM * U, X.RUNUP_GHOST_DEN));
  const RR = X.RUNUP_RUNGS, RC = X.RUNUP_CUT_RUNGS;
  const deathThr = new Float64Array(RR + 1);
  let cum = 0n;
  for (let k = 1; k <= RR; k++) { cum += BigInt(k); deathThr[k] = Number(ceilDiv(cum * U, X.DEATH_WEIGHT_TOTAL)); }

  /* the fast tables agree with the real functions ON THE EXACT EDGES, both sides */
  for (const r of [0, 1, 30, 31, 500, cap >> 1, cap - 2, cap - 1]) {
    const a = BigInt(bandClimb[r]);
    if (X.outcomeFor(a - 1n, r) !== X.CLIMB || X.outcomeFor(a, r) !== X.CUT) throw new Error('fast: climb band at ' + r);
    const b = BigInt(bandCut[r]);
    if (X.outcomeFor(b - 1n, r) !== X.CUT || X.outcomeFor(b, r) !== X.BUST) throw new Error('fast: cut band at ' + r);
  }
  if (X.runupSurvives(BigInt(survThr)) !== true || X.runupSurvives(BigInt(survThr - 1)) !== false) {
    throw new Error('fast: survival threshold');
  }
  for (let k = 1; k <= RR; k++) {
    if (X.runupDeathDot(BigInt(deathThr[k] - 1)) !== k) throw new Error('fast: death threshold ' + k);
  }
  /* the payout in doubles IS the payout in BigInt, on every rung, at $10 */
  for (let r = 0; r <= cap; r++) {
    if (!Number.isSafeInteger(STAKE_LAM * ladder[r])) throw new Error('fast: payout product left the safe range');
    if (Math.floor(STAKE_LAM * ladder[r] / 10000) !== Number(X.settleLamports(BigInt(STAKE_LAM), X.multiplierBps(r)))) {
      throw new Error('fast: settlement mismatch at rung ' + r);
    }
  }
  return { cap, bandClimb, bandCut, ladder, survThr, runupTikThr, deathThr, RR, RC,
           CUT_RUNGS: X.CUT_RUNGS, BOARD_DOTS };
}

/* one record for the whole run — no per-round allocation */
const R = { won: 0, mul: 0, dots: 0, boards: 0, capped: 0 };

/* kind 0 = cash at targetRung · 1 = cash on the first relight · 2 = never.
 * The ordering mirrors js/xlround.js eatDot exactly:
 *   run-up : sealed death -> draw -> tik/climb -> whole? -> relight?
 *   game   : draw -> bust? -> move -> cap? -> relight?
 * and the policy fires where eatDot's CALLER fires: after it returns. */
function playRound(F, uCoin, uDeath, nextDot, kind, targetRung) {
  const survives = uCoin >= F.survThr;
  let deathDot = F.RR;
  for (let k = 1; k <= F.RR; k++) { if (uDeath < F.deathThr[k]) { deathDot = k; break; } }
  let dots = 0, left = F.BOARD_DOTS, rrung = 0, rung = 0, boards = 0, phase = 0;
  const cap = F.cap, bc = F.bandClimb, bt = F.bandCut, CR = F.CUT_RUNGS, RC = F.RC, RR = F.RR;
  for (;;) {
    dots++; left--;
    if (phase === 0) {
      if (!survives && dots === deathDot) { R.won = 0; R.mul = 0; R.dots = dots; R.boards = boards; R.capped = 0; return; }
      const u = nextDot();
      if (u < F.runupTikThr) rrung = rrung <= RC ? 0 : rrung - RC;
      else if (rrung < RR) rrung++;
      if (rrung === RR) { phase = 1; rung = 0; }
      if (left === 0) { boards++; left = F.BOARD_DOTS; }
    } else {
      const u = nextDot();
      if (u < bc[rung]) rung = rung + 1;
      else if (u < bt[rung]) rung = rung <= CR ? 0 : rung - CR;
      else { R.won = 0; R.mul = 0; R.dots = dots; R.boards = boards; R.capped = 0; return; }
      if (rung >= cap) { R.won = 1; R.mul = F.ladder[cap]; R.dots = dots; R.boards = boards; R.capped = 1; return; }
      if (left === 0) { boards++; left = F.BOARD_DOTS; }
    }
    if (phase === 1 && (kind === 0 ? rung >= targetRung : (kind === 1 ? boards >= 1 : false))) {
      R.won = 1; R.mul = F.ladder[rung]; R.dots = dots; R.boards = boards; R.capped = 0; return;
    }
  }
}

/* ── the uniform source for the study: xoshiro128** ───────────────────────── */
function splitmix32(a) {
  return function () {
    a |= 0; a = (a + 0x9e3779b9) | 0;
    let t = a ^ (a >>> 16); t = Math.imul(t, 0x21f0aaad);
    t = t ^ (t >>> 15); t = Math.imul(t, 0x735a2d97);
    return ((t = t ^ (t >>> 15)) >>> 0);
  };
}
function makeRng(seed) {
  const sm = splitmix32(seed);
  let s0 = sm(), s1 = sm(), s2 = sm(), s3 = sm();
  return function () {
    const m = Math.imul(s1, 5);
    const r = Math.imul(((m << 7) | (m >>> 25)) >>> 0, 9) >>> 0;
    const t = (s1 << 9) >>> 0;
    s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3; s2 ^= t;
    s3 = ((s3 << 11) | (s3 >>> 21)) >>> 0;
    return r;
  };
}

/* ── THE IDENTITY PROOF ───────────────────────────────────────────────────── */
/* This file's OWN construction, deliberately re-derived rather than imported --
 * that independence is the whole point of the identity proof below.
 *
 * 2026-08-25: the layout grew from 44 to 52 bytes when the CLIENT SEED was mixed
 * in. Before that it was published but reached no derivation, so three different
 * client seeds on one server seed produced three identical rounds -- a
 * commit-reveal that only looked like one. The client-seed field is fixed-width
 * and always present, which is what keeps the tag at a fixed offset so that
 * prf("do", 11) cannot alias prf("do1", 1).
 *
 *   serverSeed(32) || clientSeed(8) || tag(8) || counter(4)  =  52 bytes
 *
 * This harness always commits with an all-zero client seed, so bytes 32..39 stay
 * zero here -- but the field must exist or every offset after it is wrong. */
function prfInputLocal(seed, tag, i) {
  const b = new Uint8Array(52);
  b.set(seed, 0);
  for (let k = 0; k < 8; k++) b[40 + k] = k < tag.length ? tag.charCodeAt(k) : 0;
  b[48] = (i >>> 24) & 255; b[49] = (i >>> 16) & 255; b[50] = (i >>> 8) & 255; b[51] = i & 255;
  return b;
}
function drawLocal(seed, tag, i) {
  const d = createHash('sha256').update(prfInputLocal(seed, tag, i)).digest();
  return (((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0);
}

function firstRungAtLeast(F, bps) {
  for (let r = 0; r <= F.cap; r++) if (F.ladder[r] >= bps) return r;
  throw new Error('no rung reaches ' + bps);
}

function identity(X, F) {
  const M = loadRound(X);
  M.__installSyncDigest((buf) => createHash('sha256').update(buf).digest());
  const policies = [
    { name: 'cash 1.00x', kind: 0, target: 10000 },
    { name: 'cash 1.50x', kind: 0, target: 15000 },
    { name: 'cash 3.00x', kind: 0, target: 30000 },
    { name: 'board clear', kind: 1, target: 0 },
    { name: 'never cash', kind: 2, target: 0 },
  ];
  const seeds = 2500;
  let compared = 0, mismatches = 0;
  const lines = [];
  for (const p of policies) {
    const targetRung = p.kind === 0 ? firstRungAtLeast(F, p.target) : 0;
    let n = 0, wins = 0, before = mismatches;
    for (let s = 0; s < seeds; s++) {
      const seed = createHash('sha256').update('bankroll-identity|' + p.name + '|' + s).digest();
      const st = M.makeState();
      st.balanceLamports = BigInt(START_LAM) * 1000n;
      st.wagerLamports = BigInt(STAKE_LAM);
      M.setFakeBusts(st, (s & 1) === 0);                 // on for half — proves it is inert
      if (!M.commitSyncWithSeed(st, seed, new Uint8Array(8))) throw new Error('identity: commit refused');
      for (;;) {
        const v = M.eatDot(st);
        if (v === 'stall') continue;
        if (v === 'bust' || v === 'cap') break;
        if (st.phase.kind === 'game') {
          const cash = p.kind === 0 ? st.rung >= targetRung : (p.kind === 1 ? st.boardsCleared >= 1 : false);
          if (cash) { M.grabRope(st); break; }
        }
      }
      const o = st.outcome, cursor = M.tapeCursor(st, M.TAG_DOT);
      let di = 0;
      const nextDot = () => drawLocal(seed, 'dot', ++di);
      playRound(F, drawLocal(seed, 'seal', 1), drawLocal(seed, 'seal', 2), nextDot, p.kind, targetRung);
      const fastPay = R.won ? Math.floor(STAKE_LAM * R.mul / 10000) : 0;
      compared++; n++; if (R.won) wins++;
      if ((!!R.won !== !!o.won) || (R.mul !== Number(o.multiplierBps)) ||
          (fastPay !== Number(o.payoutLamports)) || (R.dots !== o.dotsEaten) ||
          (R.boards !== o.boardsCleared) || (!!R.capped !== !!o.cappedOut) || (di !== cursor)) {
        mismatches++;
        if (mismatches <= 5) {
          lines.push('  MISMATCH ' + p.name + ' seed#' + s +
            ' real{won:' + o.won + ',mul:' + o.multiplierBps + ',pay:' + o.payoutLamports + ',dots:' + o.dotsEaten +
            ',boards:' + o.boardsCleared + ',cursor:' + cursor + '} fast{won:' + R.won + ',mul:' + R.mul +
            ',pay:' + fastPay + ',dots:' + R.dots + ',boards:' + R.boards + ',draws:' + di + '}');
        }
      }
    }
    lines.push('  ' + p.name.padEnd(12) + String(n).padStart(6) + ' rounds, ' + String(wins).padStart(6) +
               ' won, ' + (mismatches === before ? 'IDENTICAL' : 'MISMATCHES'));
  }
  M.__clearSyncDigest();
  return { compared, mismatches, lines };
}

/* ── SCENARIOS. Stake is $10 in every one of them. ────────────────────────── */
function scenarioTable(F) {
  const t = (bps) => firstRungAtLeast(F, bps);
  const S = [
    { id: 'S1',  name: 'cautious - cash at 1.00x',       kind: 0, bps: 10000,  chaseBps: 0,     stopWin: 0 },
    { id: 'S2',  name: 'cash at 1.25x',                  kind: 0, bps: 12500,  chaseBps: 0,     stopWin: 0 },
    { id: 'S3',  name: 'cash at 1.50x',                  kind: 0, bps: 15000,  chaseBps: 0,     stopWin: 0 },
    { id: 'S4',  name: 'cash at 2.00x',                  kind: 0, bps: 20000,  chaseBps: 0,     stopWin: 0 },
    { id: 'S5',  name: 'cash at 3.00x',                  kind: 0, bps: 30000,  chaseBps: 0,     stopWin: 0 },
    { id: 'S6',  name: 'cash at 10.00x',                 kind: 0, bps: 100000, chaseBps: 0,     stopWin: 0 },
    { id: 'S7',  name: 'clear the board, then cash',     kind: 1, bps: 0,      chaseBps: 0,     stopWin: 0 },
    { id: 'S8',  name: 'never cash - bust or cap',       kind: 2, bps: 0,      chaseBps: 0,     stopWin: 0 },
    /* THE CHASE, at a flat $10. The stake does not move — the TARGET does: down
     * $1,000 the player stops taking 1.50x and holds out for 3.00x to win it
     * back in one. Same money in, greedier exit. */
    { id: 'S9',  name: 'chase - 1.50x, 3.00x under $9k', kind: 0, bps: 15000,  chaseBps: 30000, stopWin: 0 },
    { id: 'S10', name: 'stop-win - 2.00x, quit at $12k', kind: 0, bps: 20000,  chaseBps: 0,     stopWin: 12000 * LAM },
  ];
  return S.map((s) => ({
    ...s,
    targetRung: s.kind === 0 ? t(s.bps) : 0,
    chaseRung: s.chaseBps ? t(s.chaseBps) : 0,
    payMul: s.kind === 0 ? F.ladder[t(s.bps)] : 0,
  }));
}

function runSessions(F, sc, nPaths, maxRounds, rngSeed, acc) {
  const rng = makeRng(rngSeed);
  const finals = new Float64Array(nPaths), roundsArr = new Float64Array(nPaths);
  const dotsArr = new Float64Array(nPaths), ruinAt = new Float64Array(nPaths);
  const kind = sc.kind, tR = sc.targetRung, cR = sc.chaseRung;
  for (let b = 0; b < nPaths; b++) {
    let bank = START_LAM, rounds = 0, dots = 0, ruined = -1;
    let sR = 0, sR2 = 0;                       // two-level summation: session, then global
    for (; rounds < maxRounds; ) {
      if (bank < STAKE_LAM) { ruined = rounds; break; }
      bank -= STAKE_LAM;
      rounds++;
      const target = (cR && bank + STAKE_LAM < CHASE_TRIGGER) ? cR : tR;
      const uCoin = rng(), uDeath = rng();
      rng();                                   // the rope draw, consumed to keep the order
      playRound(F, uCoin, uDeath, rng, kind, target);
      const pay = R.won ? Math.floor(STAKE_LAM * R.mul / 10000) : 0;
      bank += pay; dots += R.dots;
      const r = pay / STAKE_LAM;
      sR += r; sR2 += r * r;
      if (pay > acc.maxPay) { acc.maxPay = pay; acc.maxMul = R.mul; }
      if (R.capped) acc.caps++;
      if (bank < STAKE_LAM) { ruined = rounds; break; }
      if (sc.stopWin && bank >= sc.stopWin) break;
    }
    finals[b] = bank; roundsArr[b] = rounds; dotsArr[b] = dots; ruinAt[b] = ruined;
    acc.nRounds += rounds; acc.sR += sR; acc.sR2 += sR2; acc.dots += dots;
  }
  return { finals, roundsArr, dotsArr, ruinAt };
}

function newAcc() { return { nRounds: 0, sR: 0, sR2: 0, dots: 0, maxPay: 0, maxMul: 0, caps: 0 }; }
function mergeAcc(a, b) {
  a.nRounds += b.nRounds; a.sR += b.sR; a.sR2 += b.sR2; a.dots += b.dots; a.caps += b.caps;
  if (b.maxPay > a.maxPay) { a.maxPay = b.maxPay; a.maxMul = b.maxMul; }
  return a;
}

/* ── worker ───────────────────────────────────────────────────────────────── */
if (!isMainThread) {
  const F = buildFast(loadMath());
  const acc = newAcc();
  const out = runSessions(F, workerData.sc, workerData.nPaths, workerData.maxRounds, workerData.seed, acc);
  parentPort.postMessage({ acc, finals: out.finals, roundsArr: out.roundsArr, dotsArr: out.dotsArr, ruinAt: out.ruinAt },
    [out.finals.buffer, out.roundsArr.buffer, out.dotsArr.buffer, out.ruinAt.buffer]);
}

/* ── THE CLOSED FORM ──────────────────────────────────────────────────────── */
/** Binomial(n, p) pmf, iterated. Exact enough for n = 1000 to ~1e-13. */
function binomPmf(n, p) {
  const pm = new Float64Array(n + 1);
  pm[0] = Math.exp(n * Math.log1p(-p));
  const odds = p / (1 - p);
  for (let k = 0; k < n; k++) pm[k + 1] = pm[k] * ((n - k) / (k + 1)) * odds;
  return pm;
}
function binomQuantile(pm, q) {
  let c = 0;
  for (let k = 0; k < pm.length; k++) { c += pm[k]; if (c >= q) return k; }
  return pm.length - 1;
}
function binomTailGT(pm, x) {           // P(W > x)
  let c = 0;
  for (let k = Math.floor(x) + 1; k < pm.length; k++) c += pm[k];
  return c;
}
/** Everything a flat-stake, fixed-target policy must produce, from the REAL ladder.
 *
 * kind 2 (never cash) is ALSO exact and is included: its only exit above zero is
 * the cap, so it is the target policy with T = capRung(). kind 1 (board clear)
 * is NOT — its payout is the rung the 466th dot happened to leave you on, which
 * is a distribution, not a number, and no closed form is offered for it here.
 * A scenario with a bankroll-dependent target (the chase) or an early session
 * stop is excluded for the same reason: the ROUNDS are still each worth exactly
 * 0.96, but the bankroll shape is not binomial. */
function analytic(F, sc) {
  if (sc.kind === 1 || sc.chaseRung || sc.stopWin) return null;
  const T = sc.kind === 2 ? F.cap : sc.targetRung;
  const mul = F.ladder[T] / 10000;                             // the REAL rung, not a guess
  const p = 0.96 * (F.ladder[0] / F.ladder[T]);                // optional stopping, exact
  const pm = binomPmf(MAX_ROUNDS, p);
  const cash = (W) => (STAKE_LAM * F.ladder[T] / 10000) * W / LAM;
  const needAhead = START_LAM / (STAKE_LAM * mul);             // wins needed to end > $10,000
  const needHalf = START_LAM / 2 / (STAKE_LAM * mul);
  return {
    rung: T, mul, p, ev: p * mul,
    median: cash(binomQuantile(pm, 0.5)),
    p5: cash(binomQuantile(pm, 0.05)), p25: cash(binomQuantile(pm, 0.25)),
    p75: cash(binomQuantile(pm, 0.75)), p95: cash(binomQuantile(pm, 0.95)),
    mean: MAX_ROUNDS * p * mul * (STAKE_LAM / LAM),
    pAhead: binomTailGT(pm, needAhead), pHalf: binomTailGT(pm, needHalf),
  };
}

/* ── main ─────────────────────────────────────────────────────────────────── */
function q(sorted, p) {
  const n = sorted.length; if (!n) return NaN;
  const i = p * (n - 1), lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
const usd = (l) => l / LAM;
const money = (x) => '$' + x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function runScenarioParallel(sc, nPaths, maxRounds, workers, seedBase) {
  const per = Math.ceil(nPaths / workers), jobs = [];
  for (let w = 0; w < workers; w++) {
    const n = Math.min(per, nPaths - w * per);
    if (n <= 0) continue;
    jobs.push(new Promise((res, rej) => {
      const wk = new Worker(SELF, { workerData: { sc, nPaths: n, maxRounds, seed: (seedBase + w * 7919) | 0 } });
      wk.on('message', (m) => { res(m); wk.terminate(); });
      wk.on('error', rej);
    }));
  }
  const parts = await Promise.all(jobs);
  const acc = newAcc();
  let total = 0;
  for (const p of parts) { mergeAcc(acc, p.acc); total += p.finals.length; }
  const finals = new Float64Array(total), roundsArr = new Float64Array(total),
        dotsArr = new Float64Array(total), ruinAt = new Float64Array(total);
  let o = 0;
  for (const p of parts) {
    finals.set(p.finals, o); roundsArr.set(p.roundsArr, o); dotsArr.set(p.dotsArr, o); ruinAt.set(p.ruinAt, o);
    o += p.finals.length;
  }
  return { acc, finals, roundsArr, dotsArr, ruinAt };
}

function summarise(sc, res, F, Z) {
  const { acc } = res;
  const finals = Float64Array.from(res.finals).sort();
  const rounds = Float64Array.from(res.roundsArr).sort();
  const dots = Float64Array.from(res.dotsArr).sort();
  const n = finals.length;
  const ruinList = [];
  for (let i = 0; i < res.ruinAt.length; i++) if (res.ruinAt[i] >= 0) ruinList.push(res.ruinAt[i]);
  ruinList.sort((a, b) => a - b);
  let ahead = 0, half = 0, mean = 0;
  for (let i = 0; i < n; i++) {
    if (finals[i] > START_LAM) ahead++;
    if (finals[i] > START_LAM / 2) half++;
    mean += finals[i] / n;
  }
  const rtp = acc.sR / acc.nRounds;
  const varR = Math.max(acc.sR2 / acc.nRounds - rtp * rtp, 0);
  const ci = Z * Math.sqrt(varR / acc.nRounds);
  const a = analytic(F, sc);
  return {
    id: sc.id, name: sc.name, stake: '$10.00', paths: n, rounds: acc.nRounds,
    targetRung: sc.targetRung, payMul: sc.payMul / 10000,
    median: usd(q(finals, 0.5)), mean: usd(mean),
    p5: usd(q(finals, 0.05)), p25: usd(q(finals, 0.25)), p75: usd(q(finals, 0.75)), p95: usd(q(finals, 0.95)),
    best: usd(finals[n - 1]), worst: usd(finals[0]),
    pRuin: ruinList.length / n,
    ruinMedian: ruinList.length ? ruinList[Math.floor(ruinList.length * 0.5)] : null,
    ruinP10: ruinList.length ? ruinList[Math.floor(ruinList.length * 0.10)] : null,
    pAhead: ahead / n, pHalf: half / n,
    medRounds: q(rounds, 0.5), medDotsSession: q(dots, 0.5), dotsPerRound: acc.dots / acc.nRounds,
    maxPayUsd: usd(acc.maxPay), maxMul: acc.maxMul / 10000, caps: acc.caps,
    rtp, ci, ciWidthPP: 2 * ci * 100,
    excl95: (rtp - ci > 0.95) || (rtp + ci < 0.95),
    excl97: (rtp - ci > 0.97) || (rtp + ci < 0.97),
    houseTakeUsd: usd(START_LAM) - usd(mean),
    predicted: a,
  };
}

async function main() {
  const X = loadMath();
  const F = buildFast(X);
  const mode = process.argv[2] || 'run';
  const Z = 3.29;                                   // two-sided 99.9%, this project's convention
  const nCpu = cpus().length;
  console.log('node ' + process.version + ' · ' + nCpu + ' cores · cap rung ' + F.cap + ' = ' +
              (F.ladder[F.cap] / 10000).toFixed(2) + 'x · STAKE $10.00 FLAT · bankroll $10,000 · 1,000 rounds');

  if (mode === 'identity') {
    console.log('\nIDENTITY — fast path vs the REAL js/xlround.js + js/xlmath.js, shared draw stream');
    const t0 = Date.now();
    const r = identity(X, F);
    for (const l of r.lines) console.log(l);
    console.log('  ' + r.compared + ' rounds compared, ' + r.mismatches + ' mismatches, ' +
                ((Date.now() - t0) / 1000).toFixed(1) + 's');
    if (r.mismatches) { console.log('IDENTITY FAILED'); process.exit(1); }
    console.log('IDENTITY PASS');
    return;
  }

  const scs = scenarioTable(F);

  if (mode === 'analytic') {
    console.log('\nCLOSED FORM — what the run MUST land on. Stake $10.00.');
    console.log('  id   policy                          rung     mul     P(win)   EV/round   median      p5        p95      P(ahead)');
    for (const sc of scs) {
      const a = analytic(F, sc);
      if (!a) { console.log('  ' + sc.id.padEnd(5) + sc.name.padEnd(32) + ' needs a run (payout is not binary)'); continue; }
      console.log('  ' + sc.id.padEnd(5) + sc.name.padEnd(32) + String(a.rung).padStart(5) +
        a.mul.toFixed(5).padStart(9) + (a.p * 100).toFixed(4).padStart(10) + '%' +
        a.ev.toFixed(6).padStart(11) + money(a.median).padStart(12) + money(a.p5).padStart(11) +
        money(a.p95).padStart(12) + (a.pAhead * 100).toFixed(3).padStart(9) + '%');
    }
    console.log('\n  the cap, reached only by never cashing: P = 0.96 * 10000/50000000 = ' + (0.96 / 5000).toExponential(6));
    console.log('  P(no cap in 1,000 rounds) = ' + Math.pow(1 - 0.96 / 5000, 1000).toFixed(6) +
                '  -> P(never-cash session ends at $0) = same number');
    return;
  }

  if (mode === 'pilot') {
    console.log('\nPILOT — 300 bankrolls x 1,000 rounds per scenario, single core');
    for (let i = 0; i < scs.length; i++) {
      const sc = scs[i], acc = newAcc(), t0 = Date.now();
      runSessions(F, sc, 300, MAX_ROUNDS, 991 + i * 104729, acc);
      const secs = Math.max((Date.now() - t0) / 1000, 1e-6);
      const rtp = acc.sR / acc.nRounds;
      const sd = Math.sqrt(Math.max(acc.sR2 / acc.nRounds - rtp * rtp, 0));
      console.log('  ' + sc.id.padEnd(5) + sc.name.padEnd(34) +
        'dots/round ' + (acc.dots / acc.nRounds).toFixed(0).padStart(5) +
        '  sd(return) ' + sd.toFixed(3).padStart(8) +
        '  rounds for +-0.20pp ' + Math.pow(Z * sd / 0.002, 2).toExponential(2) +
        '  1 core @100k paths ' + ((100000 / 300) * secs / 60).toFixed(1) + ' min');
    }
    return;
  }

  if (mode === 'ruin') {
    const paths = Number(process.argv[3] || 2000);
    const capRounds = Number(process.argv[4] || 80000);
    const which = (process.argv[5] || 'S1,S4,S6,S7,S8').split(',');
    console.log('\nTIME TO RUIN — no 1,000-round ceiling, ' + paths + ' paths, hard stop at ' + capRounds + ' rounds');
    const out = [];
    for (const sc of scs) {
      if (!which.includes(sc.id)) continue;
      const t0 = Date.now();
      const res = await runScenarioParallel(sc, paths, capRounds, Math.max(1, Math.min(nCpu - 1, 10)), 777001 + paths);
      const r = [];
      let censored = 0;
      for (let i = 0; i < res.ruinAt.length; i++) { if (res.ruinAt[i] >= 0) r.push(res.ruinAt[i]); else censored++; }
      r.sort((a, b) => a - b);
      const row = { id: sc.id, name: sc.name, stake: '$10.00', paths, capRounds, ruined: r.length, censored,
        medianRoundsToRuin: r.length ? r[Math.floor(r.length * 0.5)] : null,
        p10: r.length ? r[Math.floor(r.length * 0.1)] : null,
        p90: r.length ? r[Math.floor(r.length * 0.9)] : null,
        medianDots: q(Float64Array.from(res.dotsArr).sort(), 0.5), secs: (Date.now() - t0) / 1000 };
      out.push(row);
      console.log('  ' + sc.id.padEnd(5) + sc.name.padEnd(34) + 'ruined ' + r.length + '/' + paths +
        (row.medianRoundsToRuin === null ? '' : ('  median ' + row.medianRoundsToRuin.toLocaleString() +
        ' rounds  p10 ' + row.p10.toLocaleString() + '  p90 ' + row.p90.toLocaleString())) +
        '  (' + row.secs.toFixed(0) + 's)');
    }
    mkdirSync(join(HERE, 'output/bankroll'), { recursive: true });
    writeFileSync(join(HERE, 'output/bankroll/ruin.json'), JSON.stringify(out, null, 2));
    return;
  }

  const nPaths = Number(process.argv[3] || 100000);
  const only = process.argv[4] ? process.argv[4].split(',') : null;
  const workers = Math.max(1, Math.min(nCpu - 1, 10));
  console.log('\nTHE STUDY — ' + nPaths.toLocaleString() + ' bankrolls per scenario, ' + workers +
              ' workers, z=' + Z + ' (99.9%)');
  const rows = [];
  mkdirSync(join(HERE, 'output/bankroll'), { recursive: true });
  for (const sc of scs) {
    if (only && !only.includes(sc.id)) continue;
    const t0 = Date.now();
    const res = await runScenarioParallel(sc, nPaths, MAX_ROUNDS, workers, 424242 + sc.id.charCodeAt(1) * 131 + sc.id.length);
    const s = summarise(sc, res, F, Z);
    s.secs = (Date.now() - t0) / 1000;
    rows.push(s);
    const pred = s.predicted ? ('  [closed form: RTP 0.960000, median ' + money(s.predicted.median) +
                                ', P(ahead) ' + (s.predicted.pAhead * 100).toFixed(3) + '%]') : '';
    console.log('  ' + s.id.padEnd(5) + s.name.padEnd(34) + s.rounds.toLocaleString().padStart(12) + ' rounds  RTP ' +
      (s.rtp * 100).toFixed(4) + '% +-' + (s.ci * 100).toFixed(4) + 'pp  excl95 ' + (s.excl95 ? 'y' : 'N') +
      ' excl97 ' + (s.excl97 ? 'y' : 'N') + '  median ' + money(s.median) + '  (' + s.secs.toFixed(0) + 's)' + pred);
    writeFileSync(join(HERE, 'output/bankroll/results.json'), JSON.stringify(rows, null, 2));
  }
  console.log('\nwrote output/bankroll/results.json  ·  every figure at a flat $10.00 stake');
}

if (isMainThread) main().catch((e) => { console.error(e); process.exit(1); });
