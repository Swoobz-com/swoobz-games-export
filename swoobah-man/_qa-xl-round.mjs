/* DOES js/xlround.js DO WHAT docs/SPEC-XL-ROUND.md SAYS — AND CAN THIS GATE TELL?
 *
 *   node _qa-xl-round.mjs [rounds]
 *
 * ── WHY THIS FILE IS SHAPED THE WAY IT IS ──────────────────────────────────
 *
 * An independent verifier failed the money gate on a root cause that lands
 * squarely on this one: `outcomeWeights()` DERIVES the bust weight as the
 * residual, so the martingale holds algebraically and end-to-end RTP is
 * INVARIANT to the ladder, the step, the tik depth, the floor clamp and the
 * cap. An RTP battery — however many strategies, however many rounds — can
 * therefore only ever measure LADDER[0] and the survival coin. "14 adversarial
 * strategies all return 96%" is true and nearly vacuous; a 13-mutation sweep
 * walked straight past six of them.
 *
 * So the battery in section 8 is necessary and nowhere near sufficient, and it
 * is not where the weight of this file sits. EVERY behavioural rule in the spec
 * gets its OWN direct assertion:
 *
 *     the rope refusing to pay below 1.00x      section 3
 *     the rope falling on dot 10 and staying    section 4
 *     the relight keeping the rung              section 5
 *     the cap being reachable and terminal      section 6
 *     the death dot firing on its sealed dot    section 7
 *     the fake stream never touching the money  section 2
 *
 * and every assertion prints WHAT WOULD MAKE IT FAIL. An assertion nobody can
 * name a failure mode for is a tautology, and this repo has shipped that same
 * defect four times (HANDOFF section 5, item 1). Where a claim rests on a
 * statistic, the interval's WIDTH is asserted as well as its coverage — a CI
 * that contains everything is a gate measuring nothing (HANDOFF section 5,
 * item 2). Nine must-fail controls in section 10 (seven original, plus 8 and
 * 9 from the 2026-08-27 security audit's finding 1) inject real defects into the
 * real module source and must each turn this file red.
 *
 * ── WHAT AN INDEPENDENT VERIFIER BROKE IN THIS FILE, AND WHAT CHANGED ───────
 *
 * A 20-mutation sweep found ZERO defects in js/xlround.js and FOUR in this
 * gate. Every one of them is now closed, and each fix carries the mutant that
 * proves it:
 *
 *   BLOCKER  THE BATTERY MEASURED THE OUTCOME RECORD, NEVER THE LEDGER.
 *            `settle()` double-crediting the balance on a rope cash-out left
 *            all 51 assertions GREEN: record RTP 0.967005, real balance RTP
 *            1.934010 — a 96.7pp gap, invisible, because reading `st.outcome`
 *            back is the module reporting on itself. Every settled round in
 *            EVERY section is now reconciled against the balance (section 13),
 *            section 9 computes its RTP FROM THE BALANCE, and control 5 is
 *            that exact mutation, which must turn section 13 red.
 *
 *   MAJOR    THERE WAS NO BET-ENTRY TEST AT ALL. Dropping `wager <= balance`
 *            from canCommit walked past all 51 assertions at 20,000 rounds:
 *            balance 5.00, wager 100.00, accepted, balance -95.00. Section 12
 *            is the bounds test that never existed; control 6 is that edit.
 *
 *   MAJOR    A THROWING MODULE KILLED THE RUN AND SILENTLY DROPPED CHECKS.
 *            Three mutants exited 1 with NO FAIL line — one after 0 of 51
 *            assertions, two after 30 of 51 — which is indistinguishable from
 *            an ordinary red to anything reading $?. Every section is now
 *            guarded, a throw is a RED LINE naming the section, and the
 *            summary prints "N of M assertions ran" off a register declared
 *            before the run starts.
 *
 *   MAJOR    THE RELIGHT DETECTOR WAS KEYED ON THE VARIABLE UNDER TEST.
 *            `if (st.boardsCleared === boardsBefore) continue;` meant a mutant
 *            that assigned `boardsCleared = 1` instead of `+= 1` made every
 *            relight after the first INVISIBLE, and 6a-6d all passed having
 *            observed nothing. The relight is now detected by the board's dot
 *            count jumping UP, and the gate keeps its own tally (6e).
 *
 * Four minors with it: the 1b window was smaller than the refill block and
 * compared consequences rather than the draw (1b widened past three blocks,
 * and 1h pins the draw to ONE UNIT); the rope sweep stopped at dot 60 while
 * the run-up reaches 90 (4e derives the ceiling from a measured maximum); 4d
 * was one-sided; and the 9b retry re-rolled its seed instead of extending the
 * sample, which gave coverage a second independent shot at passing.
 */
import { readFileSync } from 'node:fs';
import { hash as nodeHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join as pathJoin } from 'node:path';

/* ────────────────────────────────────────────────────────────────────────────
 * 0 · LOAD
 * ──────────────────────────────────────────────────────────────────────────── */

const XLMATH_SRC = readFileSync('js/xlmath.js', 'utf8');
/* QA_XLROUND points the WHOLE gate at another copy of the module. That is how
 * a must-fail control is demonstrated end to end: drop a defect into a copy,
 * run this file against it, and watch the section that owns that rule go red. */
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const XLROUND_SRC = readFileSync(XLROUND_PATH, 'utf8');
new Function(XLMATH_SRC).call(globalThis);
const X = globalThis.SwoobahXL;

/** Load a private instance of the round module (mutants get their own). */
function loadRound(src, extra) {
  const rootObj = Object.assign({ SwoobahXL: X }, extra || {});
  new Function('window', src)(rootObj);
  return rootObj.SwoobahXLRound;
}
/* M IS LOADED FURTHER DOWN, after the assertion register and the section guard
 * exist. A module whose own selfCheck throws at load used to kill this file
 * here — before assertion 1a, before one line of output — and exit 1 with no
 * FAIL line, which reads exactly like an ordinary red to anything checking $?. */
let M = null;

/* THE CLIENT SEED THIS FILE PLAYS ON.
 *
 * Every draw hashes serverSeed ‖ clientSeed ‖ tag ‖ i, so a client seed is no
 * longer a decoration a caller may omit — it selects the stream. This file
 * plays every round on the all-zero client seed so that a round is a pure
 * function of its server seed and the transcripts stay comparable; section 1i
 * is the one place that varies it, and it varies it on purpose. */
const CS0 = new Uint8Array(8);
const csOf = (n) => { const c = new Uint8Array(8); c[7] = n & 255; c[6] = (n >> 8) & 255; return c; };

const ROUNDS = Number(process.argv[2] || 300000);
const U = X.U_DEN;
const UN = 4294967296;
const Z = 3.29;                      // two-sided 99.9%
/* MAX_CI is SESSION 21 section 5 item 2 made executable: an interval wider than
 * this is a gate measuring nothing. NEED_CI is what the battery SIZES itself
 * for, and it is deliberately half of MAX_CI rather than three quarters of it:
 * a point estimate that wanders 0.4pp high on a 0.65pp interval still contains
 * 0.97 and would fail the exclusion test on nothing but luck. Sizing at 0.4pp
 * leaves the whole 99.9% wander inside the margin. */
const NEED_CI = 0.004;
const MAX_CI = 0.008;

/* Every sampled section sizes itself off the requested round count, so
 * `node _qa-xl-round.mjs 2000` is a two-minute smoke run of the SAME checks and
 * `node _qa-xl-round.mjs 300000` is the real thing. Shrinking cannot buy a
 * false green on any statistical claim: each one asserts its interval's WIDTH
 * as well as its coverage, so a run that is too small fails loudly. */
const SCALE = ROUNDS / 300000;
const S = (n, min) => Math.max(min || 1, Math.round(n * SCALE));

/* ────────────────────────────────────────────────────────────────────────────
 * THE ASSERTION REGISTER — a green run must PROVE it ran everything
 *
 * An independent verifier killed this gate three ways. A module whose
 * selfCheck throws at load: 0 of 51 assertions ran. Two modules that throw
 * inside section 7: 30 of 51 ran. All three exited 1 with no FAIL line, which
 * is indistinguishable from an ordinary red to anything reading $?, and 21
 * checks that never executed cannot be said to have passed.
 *
 * So every assertion this file can print is listed HERE, before anything runs.
 * `ok()` records which ids fired; the summary prints "N of M assertions ran"
 * and goes red on any registered id that did not run, on any duplicate, and on
 * any id that is not in this list. Adding an assertion without registering it
 * turns the gate red, so the register cannot silently drift out of date.
 * ──────────────────────────────────────────────────────────────────────────── */
const EXPECTED = [
  '1a', '1b', '1c', '1d', '1e', '1f', '1g', '1h', '1i',
  '2a', '2b', '2c',
  '3a', '3b', '3c', '3d', '3e', '3f', '3g',
  '4a', '4b', '4c', '4d', '4e',
  '5a', '5b', '5c', '5d', '5e',
  '6a', '6b', '6c', '6d', '6e',
  '7a', '7b', '7c', '7d',
  '8a', '8b', '8c', '8d', '8e',
  '9a', '9b', '9c', '9d',
  '10a', '10b', '10c', '10d', '10e', '10f', '10g', '10h', '10i', '10z',
  '11a', '11b', '11c', '11d', '11e',
  '12a', '12b', '12c', '12d', '12e',
  '13a', '13b',
  /* 14 · the surface itself — added 2026-08-25 with the four security fixes */
  '14a', '14b', '14c', '14d', '14e', '14f', '14g', '14h',
  /* 15 · the re-entrant cash-out — SECURITY AUDIT 2026-08-27, findings 1 + 3 */
  '15a', '15b', '15c', '15d',
];
const EXPECTED_SET = new Set(EXPECTED);
const RAN = new Set();

let fails = 0;
const findings = [];
const say = (s) => console.log(s);
function ok(name, pass, evidence, failMode) {
  const id = String(name).split(' ')[0];
  if (RAN.has(id)) {
    fails++;
    findings.push('DUPLICATE assertion id "' + id + '" — two checks are claiming one slot in the register');
  } else if (!EXPECTED_SET.has(id)) {
    fails++;
    findings.push('UNREGISTERED assertion id "' + id + '" — it is not in the register at the top of this file');
  }
  RAN.add(id);
  if (!pass) { fails++; findings.push(name + '  ::  ' + evidence); }
  say((pass ? '  PASS  ' : '  FAIL  ') + name + (evidence ? '   ' + evidence : ''));
  if (failMode) say('          would go red if: ' + failMode);
}

/* THE SECTION GUARD. A module that throws now takes DOWN THE SECTION IT THREW
 * IN and nothing else: the throw becomes a red line naming the section, the
 * sections after it still run, and the summary's assertion count names exactly
 * what never fired. */
function sectionFailed(id, e) {
  fails++;
  const msg = (e && e.message) ? e.message : String(e);
  findings.push('SECTION ' + id + ' THREW  ::  ' + msg);
  say('  FAIL  !! SECTION ' + id + ' THREW — the assertions after the throw did not run');
  say('          ' + msg);
  say('          would go red if: nothing — this IS the red. See "N of M assertions ran" in the summary.');
}
function section(id, fn) { try { fn(); } catch (e) { sectionFailed(id, e); } }
async function asyncSection(id, fn) { try { await fn(); } catch (e) { sectionFailed(id, e); } }

/* THE LOAD IS A SECTION TOO — and the only one that cannot be recovered from,
 * because every assertion in this file drives the module. A rope cell drawn
 * with `% 154` throws inside the module's own selfCheck at load; say so as a
 * red line and an honest count of zero, never as a bare stack trace. */
try {
  M = loadRound(XLROUND_SRC);
} catch (e) {
  say('\n  FAIL  !! THE MODULE WOULD NOT LOAD, so not one assertion could run');
  say('          ' + ((e && e.message) ? e.message : String(e)));
  say('\n  0 of ' + EXPECTED.length + ' assertions ran' +
      '   <- A RUN THAT DID NOT EXECUTE EVERY ASSERTION IS NOT A GREEN RUN');
  say('\n  1 FAILED\n');
  process.exit(1);
}

/* ────────────────────────────────────────────────────────────────────────────
 * TOOLS
 * ──────────────────────────────────────────────────────────────────────────── */

/* xoshiro128** seeded by splitmix32 — the gate's OWN randomness, deliberately
 * not the xorshift32 the money harness uses, so a shared PRNG artefact cannot
 * make both agree. */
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
function seedFrom(rng) {
  const s = new Uint8Array(32);
  for (let i = 0; i < 32; i += 4) {
    const w = rng();
    s[i] = (w >>> 24) & 255; s[i + 1] = (w >>> 16) & 255; s[i + 2] = (w >>> 8) & 255; s[i + 3] = w & 255;
  }
  return s;
}

/* THE TWO DIGESTS THE GATE INSTALLS.
 *   REAL_SHA  — the module's own PRF, computed with node's synchronous SHA-256.
 *               Section 1 proves it is byte-identical to crypto.subtle, and
 *               that rounds played on the async production path come out
 *               identical to rounds played on this one.
 *   FAST      — a cheap deterministic mix, for the 300k-round battery only.
 *               Nothing about the round changes except when the bytes arrive;
 *               section 1 measures its uniformity rather than assuming it. */
const REAL_SHA = (buf) => nodeHash('sha256', buf, 'buffer');

const FAST_OUT = new Uint8Array(32);
const FAST_OUT32 = new Uint32Array(FAST_OUT.buffer);
function FAST(buf) {
  let h = 0x811c9dc5;
  for (let i = 0; i < buf.length; i += 4) {
    const w = ((buf[i] << 24) | (buf[i + 1] << 16) | (buf[i + 2] << 8) | buf[i + 3]) >>> 0;
    h = Math.imul((h ^ w) >>> 0, 0x01000193) >>> 0;
  }
  let z = h >>> 0;
  for (let k = 0; k < 8; k++) {
    z = (z + 0x9e3779b9) >>> 0;
    let t = z;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad) >>> 0;
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97) >>> 0;
    FAST_OUT32[k] = (t ^ (t >>> 15)) >>> 0;
  }
  return FAST_OUT;
}

/* chi-square upper tail, so the gate quotes a p-value instead of a memorised
 * critical value. Regularised incomplete gamma, Numerical-Recipes shape. */
function lnGamma(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
             -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x, tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) ser += c[j] / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}
function gammaQ(s, x) {
  if (x < 0 || s <= 0) return NaN;
  if (x === 0) return 1;
  if (x < s + 1) {                       // series for P, then Q = 1 - P
    let ap = s, sum = 1 / s, del = sum;
    for (let n = 0; n < 5000; n++) {
      ap++; del *= x / ap; sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-15) break;
    }
    return 1 - sum * Math.exp(-x + s * Math.log(x) - lnGamma(s));
  }
  let b = x + 1 - s, c = 1e300, d = 1 / b, h = d;   // continued fraction for Q
  for (let i = 1; i <= 5000; i++) {
    const an = -i * (i - s);
    b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d; const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(-x + s * Math.log(x) - lnGamma(s)) * h;
}
const chi2p = (chi, df) => gammaQ(df / 2, chi / 2);

/** A canonical, order-sensitive transcript of everything the round decided
 *  about MONEY. Pellets are deliberately not in it — they are what the
 *  different walking orders vary, and section 2 asserts separately that they
 *  really did vary. */
function traceOf(lines, st) {
  const o = st.outcome;
  const tail = [
    'won=' + o.won, 'phase=' + o.phaseAtSettle, 'rung=' + o.rung, 'runup=' + o.runupRung,
    'dots=' + o.dotsEaten, 'boards=' + o.boardsCleared, 'mul=' + o.multiplierBps,
    'pay=' + o.payoutLamports, 'wager=' + o.wagerLamports, 'cap=' + o.cappedOut,
    'rope=' + JSON.stringify(o.ropeCell), 'survived=' + o.survivedRunup, 'deathDot=' + o.deathDot,
    'seed=' + o.serverSeedHex, 'hash=' + o.serverSeedHashHex,
  ].join('|');
  return lines.join('\n') + '\n' + tail;
}
const traceHash = (t) => nodeHash('sha256', Buffer.from(t, 'utf8'), 'hex').slice(0, 32);

/* ────────────────────────────────────────────────────────────────────────────
 * THE LEDGER INVARIANT — the one thing the outcome record cannot tell you
 *
 * Every money assertion in this file used to read `st.outcome`. That is the
 * module reporting on itself. A `settle()` that credits the balance twice
 * writes a perfectly honest outcome record and hands out a second whole stake,
 * and 51 assertions stayed green through exactly that: record RTP 0.967005,
 * real balance RTP 1.934010, a 96.7pp gap that nothing here could see, because
 * `grep balanceLamports` found five hits and ONE reconciliation — on a single
 * forced round, for a single outcome kind.
 *
 * So every round this file settles, in every section, is reconciled against
 * the money:
 *
 *     balanceAfter - balanceBefore  ===  payoutLamports - wagerLamports
 *
 * in exact BigInt lamports, for all four settle kinds, and section 9 builds
 * its RTP out of the BALANCE rather than the record. `balanceBefore` is read
 * BEFORE commit, so the stake debit is inside the window and a commit that
 * takes the wrong money is caught by the same identity.
 * ──────────────────────────────────────────────────────────────────────────── */
const SETTLE_KINDS = ['runup-death', 'game-bust', 'rope-grab', 'cap'];
const LEDGER = {
  checked: 0, bad: 0, firstBad: '',
  kinds: Object.create(null), badKinds: Object.create(null), sites: Object.create(null),
};
function settleKindOf(o) {
  if (o.cappedOut) return 'cap';
  if (!o.won) return o.phaseAtSettle === 'runup' ? 'runup-death' : 'game-bust';
  return 'rope-grab';
}
/**
 * Reconcile ONE settled round and return the payout THE BALANCE says was made
 * — the number every RTP row below is built from. Call it once per settled
 * round, with the balance as it stood before commit.
 */
function ledger(site, st, balanceBefore) {
  const o = st.outcome;
  const kind = settleKindOf(o);
  const moved = st.balanceLamports - balanceBefore;
  const want = o.payoutLamports - o.wagerLamports;
  LEDGER.checked++;
  LEDGER.kinds[kind] = (LEDGER.kinds[kind] || 0) + 1;
  if (moved !== want) {
    LEDGER.bad++;
    LEDGER.badKinds[kind] = (LEDGER.badKinds[kind] || 0) + 1;
    LEDGER.sites[site] = (LEDGER.sites[site] || 0) + 1;
    if (!LEDGER.firstBad) {
      LEDGER.firstBad = site + '/' + kind + ': the balance moved ' + moved +
        ' but the record says payout ' + o.payoutLamports + ' - wager ' + o.wagerLamports + ' = ' + want;
    }
  }
  return moved + o.wagerLamports;
}
const ledgerMark = () => ({ checked: LEDGER.checked, bad: LEDGER.bad });

/* ────────────────────────────────────────────────────────────────────────────
 * 1 · THE SEAM IS HONEST
 *
 * Everything below this line drives the module's REAL state machine, real
 * counters, real settlement. The only thing the gate substitutes is the SHA-256
 * itself, and this section is the price of that substitution.
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 1 . THE DIGEST SEAM ============\n');

M.__installSyncDigest(REAL_SHA);

await asyncSection('1a', async () => {
  /* 1a — the installed digest is the real SHA-256, on the exact byte strings
   * the tape hashes, across all four tags and a thousand counters each. */
  const tags = [M.TAG_SEAL, M.TAG_DOT, M.TAG_ROPE, M.TAG_FAKE];
  const rng = mkRng(0x5EA11);
  let n = 0, bad = 0, firstBad = '';
  for (const tag of tags) {
    const seed = seedFrom(rng);
    for (let i = 1; i <= 1024; i++) {
      const inp = M.prfInput(seed, CS0, tag, i);
      const mine = Buffer.from(await crypto.subtle.digest('SHA-256', inp));
      const theirs = Buffer.from(REAL_SHA(inp));
      n++;
      if (!mine.equals(theirs)) { bad++; if (!firstBad) firstBad = tag + '/' + i; }
    }
  }
  ok('1a the installed digest is byte-identical to crypto.subtle on ' + n + ' PRF inputs',
     bad === 0, bad + ' mismatches ' + firstBad,
     'the seam hashing anything other than SHA-256 of seed||tag||counter');
});

await asyncSection('1b', async () => {
  /* 1b — the TAPE's draws are the first four bytes, big-endian, of that
   * digest, and the round did with each of them exactly what SwoobahXL says.
   * The gate hashes the PRF input itself with crypto.subtle and works out what
   * the dot SHOULD have done; the module is asked what it DID. Two derivations,
   * one comparison — neither of them reads the other's answer.
   *
   * THE WINDOW USED TO BE 250 DRAWS AND TAPE_BLOCK IS 256, so this check never
   * once looked at a REFILLED block — and a mutant that flipped a bit on every
   * draw past the first block walked straight past it. The window is now three
   * blocks and change, and the pass condition requires that at least one round
   * actually got past two of them: a window that never reaches a refill is a
   * window that cannot see a refill go wrong. (1h then pins the draw itself to
   * one unit, which is the resolution this comparison does not have.) */
  const want = async (seed, tag, i) => {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', M.prfInput(seed, CS0, tag, i)));
    return (((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0);
  };
  const WINDOW = 3 * M.TAPE_BLOCK + 32;          // 800 — past three refills
  let n = 0, bad = 0, firstBad = '', maxCursor = 0;
  const rng = mkRng(0xB0B0);
  for (let round = 0; round < 20; round++) {
    const seed = seedFrom(rng);
    const st = M.makeState(); st.fakeBusts = false;
    M.commitSyncWithSeed(st, seed, CS0);
    /* the three sealed draws, checked through the sealed decisions themselves.
     * THE SEAL IS NOT ON THE STATE ANY MORE — it lives in a module-private
     * WeakMap so a mid-round player cannot read the answer (14a-14c). A gate
     * still has to, so it goes in through __privateSeam(), which refuses to
     * exist where a document does. */
    const SEAL = M.__privateSeam(st).sealed;
    const uCoin = await want(seed, M.TAG_SEAL, 1);
    const uDot = await want(seed, M.TAG_SEAL, 2);
    const uRope = await want(seed, M.TAG_ROPE, 1);
    n += 3;
    if (X.runupSurvives(BigInt(uCoin)) !== SEAL.survivesRunup) { bad++; firstBad = firstBad || 'coin'; }
    if (X.runupDeathDot(BigInt(uDot)) !== SEAL.deathDot) { bad++; firstBad = firstBad || 'death dot'; }
    const cell = M.ropeCellForDraw(BigInt(uRope));
    if (cell[0] !== SEAL.ropeCell[0] || cell[1] !== SEAL.ropeCell[1]) { bad++; firstBad = firstBad || 'rope cell'; }
    /* and then every dot draw the round consumed */
    for (let k = 0; k < WINDOW && st.phase.kind !== 'settled'; k++) {
      const cursorBefore = M.tapeCursor(st, M.TAG_DOT);
      const rungBefore = st.rung, runupBefore = st.runupRung, wasRunup = st.phase.kind === 'runup';
      const v = M.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (v === 'bust' && wasRunup) break;             // the sealed death spends no draw
      const u = BigInt(await want(seed, M.TAG_DOT, cursorBefore + 1));
      n++;
      if (M.tapeCursor(st, M.TAG_DOT) > maxCursor) maxCursor = M.tapeCursor(st, M.TAG_DOT);
      if (M.tapeCursor(st, M.TAG_DOT) !== cursorBefore + 1) { bad++; firstBad = firstBad || 'counter'; }
      if (wasRunup) {
        const wantRung = (u * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * X.U_DEN)
          ? X.runupCutTarget(runupBefore) : Math.min(runupBefore + 1, X.RUNUP_RUNGS);
        if (st.runupRung !== wantRung) { bad++; firstBad = firstBad || 'runup rung after dot ' + st.dotsEaten; }
      } else {
        const o = X.outcomeFor(u, rungBefore);
        if (o === X.BUST) { if (v !== 'bust') { bad++; firstBad = firstBad || 'missed a bust'; } break; }
        if (st.rung !== X.rungAfter(rungBefore, o)) { bad++; firstBad = firstBad || 'game rung after dot ' + st.dotsEaten; }
      }
    }
  }
  ok('1b the sealed decisions and ' + n + ' draws are exactly what SHA-256 of the PRF input says they are, ' +
     'the deepest round reaching draw ' + maxCursor + ' (' + M.TAPE_BLOCK + ' to a refill block)',
     bad === 0 && maxCursor > 2 * M.TAPE_BLOCK,
     bad + ' disagreements ' + firstBad +
     (maxCursor > 2 * M.TAPE_BLOCK ? '' : '   <- THE WINDOW NEVER REACHED A SECOND REFILL, so it cannot see one go wrong'),
     'the tape mixing state into a draw, reading the wrong four bytes, the counter skipping, a dot doing something other than what SwoobahXL priced — or a corruption that only touches REFILLED blocks, which a 250-draw window could not reach');
});

await asyncSection('1c', async () => {
  /* 1c — THE PRODUCTION PATH. Clear the seam and play the same seeds through
   * crypto.subtle with the async pump, awaiting a stall. Byte-identical
   * transcripts or the seam is a lie. */
  M.__clearSyncDigest();
  const rng = mkRng(0xA57C);
  const seeds = [];
  for (let i = 0; i < 40; i++) seeds.push(seedFrom(rng));
  const asyncTraces = [];
  for (const seed of seeds) {
    const st = M.makeState();
    await M.commitWithSeed(st, seed, CS0);
    const lines = [];
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 40000) {
      const v = M.eatDot(st);
      if (v === 'stall') { await M.pumpTapes(st); continue; }
      if (v === 'ignored') break;
      lines.push(v + ':' + st.runupRung + ':' + st.rung + ':' + st.dotsLeftOnBoard + ':' + st.boardsCleared);
      if (st.rung >= 220) { M.grabRope(st); break; }
    }
    asyncTraces.push(traceOf(lines, st));
  }
  M.__installSyncDigest(REAL_SHA);
  let bad = 0;
  for (let i = 0; i < seeds.length; i++) {
    const st = M.makeState();
    M.commitSyncWithSeed(st, seeds[i], CS0);
    const lines = [];
    while (st.phase.kind !== 'settled') {
      const v = M.eatDot(st);
      if (v === 'stall' || v === 'ignored') break;
      lines.push(v + ':' + st.runupRung + ':' + st.rung + ':' + st.dotsLeftOnBoard + ':' + st.boardsCleared);
      if (st.rung >= 220) { M.grabRope(st); break; }
    }
    if (traceOf(lines, st) !== asyncTraces[i]) bad++;
  }
  ok('1c ' + seeds.length + ' rounds played on the async crypto.subtle path are byte-identical to the sync seam',
     bad === 0, bad + ' of ' + seeds.length + ' diverged   first hash ' + traceHash(asyncTraces[0]),
     'the seam changing WHICH draw a step consumes, or the async block boundary corrupting the ring');
});
/* 1c clears the seam and puts it back. If it threw in between, every section
 * below would go red for the wrong reason — so put it back unconditionally. */
M.__installSyncDigest(REAL_SHA);

section('1d', () => {
  /* 1d — the seam refuses to exist in the shipped game. */
  let threw = false, why = '';
  try {
    const browserish = loadRound(XLROUND_SRC, { document: {} });
    browserish.__installSyncDigest(REAL_SHA);
  } catch (e) { threw = true; why = e.message; }
  ok('1d the digest seam refuses to install where a document exists', threw, why,
     'the guard being dropped, letting a page install its own "SHA-256"');
});

section('1e', () => {
  /* 1e — the block boundary does not exist. The same draws come out whether
   * the tape was filled 1 at a time, 7 at a time or in whole 256-draw blocks —
   * because a tape that seeded each block from the last one would be a tape
   * whose draws depended on the PACE OF EATING, which is the one thing the
   * spec forbids. Driven through the real round by eating in different bursts. */
  const seed = seedFrom(mkRng(0xB10C));
  const runWithPauses = (period) => {
    const st = M.makeState();
    M.commitSyncWithSeed(st, seed, CS0);
    const lines = [];
    let k = 0;
    while (st.phase.kind !== 'settled') {
      const v = M.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      lines.push(v + ':' + st.rung);
      /* the "pause": queries and refused grabs in between, at a different
       * cadence each time. None of them may move a counter. */
      if (++k % period === 0) {
        M.liveMultiplierBps(st); M.liveValueLamports(st); M.isWhole(st); M.ropeIsLive(st);
        M.tapeCursor(st, M.TAG_DOT);
      }
      if (st.rung >= 150) { M.grabRope(st); break; }
    }
    return traceOf(lines, st);
  };
  const a = runWithPauses(1), b = runWithPauses(7), c = runWithPauses(251);
  ok('1e the same seed eaten in bursts of 1, 7 and 251 gives one transcript',
     a === b && b === c, 'hash ' + traceHash(a),
     'a block chaining off the previous block, or a query advancing a counter');
});

section('1f', () => {
  /* 1f — TWO ROUNDS AT ONCE. The module keeps a scratch buffer so a hot loop
   * allocates nothing; if that buffer leaked between states, alternating two
   * rounds with different seeds would corrupt both. This is the test for that
   * specific optimisation, and it is why it is safe. */
  const s1 = seedFrom(mkRng(0x1111)), s2 = seedFrom(mkRng(0x2222));
  const solo = (seed) => {
    const st = M.makeState(); M.commitSyncWithSeed(st, seed, CS0);
    const lines = [];
    while (st.phase.kind !== 'settled') { const v = M.eatDot(st); if (v === 'ignored') break; lines.push(v + ':' + st.rung); if (st.rung >= 90) { M.grabRope(st); break; } }
    return traceOf(lines, st);
  };
  const soloA = solo(s1), soloB = solo(s2);
  const stA = M.makeState(), stB = M.makeState();
  M.commitSyncWithSeed(stA, s1, CS0);
  M.commitSyncWithSeed(stB, s2, CS0);
  const la = [], lb = [];
  while (stA.phase.kind !== 'settled' || stB.phase.kind !== 'settled') {
    if (stA.phase.kind !== 'settled') { const v = M.eatDot(stA); la.push(v + ':' + stA.rung); if (stA.rung >= 90) M.grabRope(stA); }
    if (stB.phase.kind !== 'settled') { const v = M.eatDot(stB); lb.push(v + ':' + stB.rung); if (stB.rung >= 90) M.grabRope(stB); }
  }
  ok('1f two rounds interleaved dot-for-dot are identical to the same two played alone',
     traceOf(la, stA) === soloA && traceOf(lb, stB) === soloB, 'hashes ' + traceHash(soloA) + ' / ' + traceHash(soloB),
     'the shared scratch buffer leaking one round\'s seed or tag into the other');
});

section('1g', () => {
  /* 1g — the FAST digest the battery runs on produces uniform draws. Asserted,
   * not assumed: if it did not, every RTP number in section 8 would be
   * measuring the mixer instead of the game. */
  const N = S(4000000, 200000), B = 256, obs = new Float64Array(B);
  const seed = seedFrom(mkRng(0xFA57));
  const buf = M.prfInput(seed, CS0, M.TAG_DOT, 1);
  const off = M.COUNTER_OFF;
  for (let i = 1; i <= N; i++) {
    buf[off] = (i >>> 24) & 255; buf[off + 1] = (i >>> 16) & 255; buf[off + 2] = (i >>> 8) & 255; buf[off + 3] = i & 255;
    const d = FAST(buf);
    obs[d[0]]++;
  }
  let chi = 0;
  for (let k = 0; k < B; k++) { const e = N / B; chi += (obs[k] - e) * (obs[k] - e) / e; }
  const p = chi2p(chi, B - 1);
  ok('1g the battery mixer is uniform over ' + N.toLocaleString('en-US') + ' draws, chi-square ' + chi.toFixed(1) + ' on 255 df',
     p > 0.001, 'p = ' + p.toFixed(4),
     'a mixer with a stuck bit or a short period, which would silently bias every RTP row below');
});

section('1h', () => {
  /* 1h — THE DRAW ITSELF, TO ONE UNIT, PAST THE REFILL BOUNDARY.
   *
   * 1b compares CONSEQUENCES — two independent derivations of "what should
   * this dot have done". That is about two bits of resolution per dot, and it
   * is blind to any corruption of a draw that lands on the same side of a
   * band. The tape's values are private, so the only way to compare the DRAW
   * is to make the consequence a one-unit function of it.
   *
   * The run-up's monster test is
   *
   *     tik  iff  u * RUNUP_GHOST_DEN < RUNUP_GHOST_NUM * 2^32
   *
   * so B = ceil(RUNUP_GHOST_NUM * 2^32 / RUNUP_GHOST_DEN) is the smallest draw
   * that CLIMBS and B-1 is the largest that TIKS. Hand the module B-1 on odd
   * draws and B on even ones: the verb sequence is then exactly known, and a
   * change of ONE UNIT in any draw — up on the odd ones, down on the even ones
   * — flips a verb. A tik costs RUNUP_CUT_RUNGS and a climb gains one, so
   * alternating never completes the run-up and the tape can run as long as we
   * like. Here it runs past three refill blocks, which is where a corruption
   * that only touches refilled draws lives, and past the 466-dot board, which
   * is the one place the run-up's relight fail-safe can be exercised at all.
   *
   * The boundary is recomputed here from RUNUP_GHOST_NUM, RUNUP_GHOST_DEN and
   * 2^32 — never read back off the function under test. */
  const B = (X.RUNUP_GHOST_NUM * X.U_DEN + X.RUNUP_GHOST_DEN - 1n) / X.RUNUP_GHOST_DEN;
  if (!(B > 0n && B < X.U_DEN)) throw new Error('the ghost boundary is off the draw band: ' + B);
  /* the boundary really is the boundary — checked on both sides, against the
   * module's own arithmetic written out longhand */
  if (!((B - 1n) * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * X.U_DEN)) throw new Error('B-1 does not tik');
  if (B * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * X.U_DEN) throw new Error('B does not climb');

  const boundary = (buf) => {
    if (buf.length !== M.PRF_INPUT_BYTES) return new Uint8Array(32);   // the commitment hash
    const off = M.COUNTER_OFF;
    const i = ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
    const T = M.TAG_OFF;
    const isDot = buf[T] === 100 && buf[T + 1] === 111 && buf[T + 2] === 116;   // "dot"
    const v = isDot ? Number(i % 2 === 1 ? B - 1n : B) : 0xffffffff;   // seal: survive the run-up
    const out = new Uint8Array(32);
    out[0] = (v >>> 24) & 255; out[1] = (v >>> 16) & 255; out[2] = (v >>> 8) & 255; out[3] = v & 255;
    return out;
  };
  const ulpMod = loadRound(XLROUND_SRC);
  ulpMod.__installSyncDigest(boundary);
  const st = ulpMod.makeState(); st.fakeBusts = false;
  ulpMod.commitSyncWithSeed(st, new Uint8Array(32), CS0);
  const DRAWS = 3 * M.TAPE_BLOCK + 17;                       // 785
  let bad = 0, firstBad = '', relitInRunup = 0;
  for (let i = 1; i <= DRAWS; i++) {
    const before = st.runupRung, boardsBefore = st.boardsCleared;
    const v = ulpMod.eatDot(st);
    const shouldTik = (i % 2 === 1);
    const wantVerb = shouldTik ? 'runup-tik' : 'runup-climb';
    const wantRung = shouldTik ? X.runupCutTarget(before) : Math.min(before + 1, X.RUNUP_RUNGS);
    const cursor = ulpMod.tapeCursor(st, ulpMod.TAG_DOT);
    if (st.boardsCleared !== boardsBefore) relitInRunup++;
    if (v !== wantVerb || st.runupRung !== wantRung || cursor !== i) {
      bad++;
      firstBad = 'draw ' + i + ' (block ' + Math.ceil(i / M.TAPE_BLOCK) + '): verb ' + v +
        ' wanted ' + wantVerb + ', rung ' + st.runupRung + ' wanted ' + wantRung +
        ', cursor ' + cursor + ' wanted ' + i;
      break;
    }
  }
  ok('1h the value the tape used for draw i is the digest\'s first four bytes TO ONE UNIT, over ' + DRAWS +
     ' draws across ' + Math.ceil(DRAWS / M.TAPE_BLOCK) + ' refill blocks',
     bad === 0 && st.phase.kind === 'runup' && relitInRunup === 1,
     bad + ' draws diverged' + (firstBad ? '   ' + firstBad : '') +
     '; still in the run-up at dot ' + st.dotsEaten + ', ' + relitInRunup + ' board relit under it',
     'ANY arithmetic between the digest and the ladder — a bit flipped on refilled draws, a value chained off the pace of eating, a block seeded from the last one. Every draw here sits exactly ONE UNIT from a band edge, so a one-unit change flips a verb; this is the resolution 1b does not have.');
});

section('1i', () => {
  /* 1i — THE CLIENT SEED IS PART OF THE ROUND.
   *
   * It was not. `prfInput(seedBytes, tag, i)` did not take it, so it reached no
   * derivation at all: it was minted, published in `audit`, displayed, and
   * ignored. Three different client seeds on one server seed produced three
   * identical outcomes — payout 0, dots 110, rung 38, three times.
   *
   * That is worse than having no client seed. A client seed exists for exactly
   * one reason: the operator must not be able to grind serverSeed candidates
   * for a favourable tape BEFORE publishing the hash, and it cannot if half the
   * input arrives afterwards. A decorative one advertises a protection that is
   * not there, and the people it fools are the ones who checked.
   *
   * So: same server seed, different client seeds, DIFFERENT rounds — and the
   * same pair twice, the SAME round, because a stream that is not a function of
   * its inputs is not a stream. Both halves, or this proves nothing. */
  const rng = mkRng(0xC11E7);
  const play = (seed, cs) => {
    const st = M.makeState(); st.fakeBusts = false;
    M.commitSyncWithSeed(st, seed, cs);
    const lines = [];
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 20000) {
      const v = M.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      lines.push(v + ':' + st.runupRung + ':' + st.rung);
      if (st.rung >= 60) { M.grabRope(st); break; }
    }
    return traceOf(lines, st);
  };
  const N = S(400, 40);
  const CLIENTS = [csOf(1), csOf(2), csOf(3)];
  let allSame = 0, anyPairSame = 0, notDeterministic = 0, n = 0;
  let sampleA = '', sampleB = '';
  for (let i = 0; i < N; i++) {
    const seed = seedFrom(rng);
    const t = CLIENTS.map((cs) => play(seed, cs));
    n++;
    if (t[0] === t[1] && t[1] === t[2]) { allSame++; if (!sampleA) { sampleA = t[0]; sampleB = t[1]; } }
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) anyPairSame++;
    /* and the SAME client seed replays identically — the stream is a function */
    if (play(seed, CLIENTS[0]) !== t[0]) notDeterministic++;
  }
  ok('1i the client seed selects the stream: ' + n + ' server seeds x 3 client seeds, and the same pair always replays',
     allSame === 0 && anyPairSame === 0 && notDeterministic === 0 && n > 0,
     allSame + ' server seeds gave one identical round on all three client seeds, ' +
     anyPairSame + ' gave a matching pair, ' + notDeterministic + ' replays of the same pair diverged' +
     (sampleA ? '   first collision ' + traceHash(sampleA) + ' == ' + traceHash(sampleB) : ''),
     'THE CLIENT SEED REACHING NO DERIVATION — the state it was in until 2026-08-25, where every client seed on one server seed gave the identical round and the published clientSeedHex was decoration. Equally red the other way: a tape that does NOT replay off the same pair is not a sealed tape at all.');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 2 · THE RING — 154 legal rope cells, re-derived from Tim's map
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 2 . THE RING (re-derived from route-xl-tim-57x29.json) ============\n');

let ROUTE = null, DERIVED = null, routeErr = '';
try {
  ROUTE = JSON.parse(readFileSync('characterpacman/route-xl-tim-57x29.json', 'utf8'));
  DERIVED = (() => {
    const R = ROUTE.route_rows, W = ROUTE.movement_grid.cols, H = ROUTE.movement_grid.rows;
    const lane = (x, y) => x >= 0 && y >= 0 && x < W && y < H && R[y][x] === '1';
    const cells = [], mouths = [], grab = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!(x === 0 || y === 0 || x === W - 1 || y === H - 1)) continue;
      if (lane(x, y)) { mouths.push([x, y]); continue; }
      let n = 0, g = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (lane(x + dx, y + dy)) { n++; g = [x + dx, y + dy]; }
      if (n === 1) { cells.push([x, y]); grab.push(g); }
    }
    return { cells, mouths, grab, W, H };
  })();
} catch (e) { routeErr = (e && e.message) ? e.message : String(e); }

section('2', () => {
  if (!DERIVED) throw new Error('the route map could not be re-derived: ' + routeErr);
  const same = DERIVED.cells.length === M.LEGAL_ROPE.length &&
    DERIVED.cells.every((c, i) => c[0] === M.LEGAL_ROPE[i][0] && c[1] === M.LEGAL_ROPE[i][1]);
  const edges = { top: 0, bottom: 0, left: 0, right: 0 };
  for (const [x, y] of DERIVED.cells) {
    if (y === 0) edges.top++; else if (y === DERIVED.H - 1) edges.bottom++;
    else if (x === 0) edges.left++; else edges.right++;
  }
  ok('2a the module\'s 154 rope cells are exactly the ones Tim\'s map implies, in order',
     same, DERIVED.cells.length + ' derived ' + JSON.stringify(edges) + ' vs module ' + M.LEGAL_ROPE.length,
     'an edit to the route JSON moving the ring, or one hand-typed coordinate in the module');
  ok('2b the tunnel mouths are the six BORDER LANE cells, and none of them is a rope cell',
     DERIVED.mouths.length === 6 &&
     DERIVED.mouths.every(m => M.TUNNEL_MOUTHS.some(t => t[0] === m[0] && t[1] === m[1])) &&
     !M.LEGAL_ROPE.some(c => DERIVED.mouths.some(m => m[0] === c[0] && m[1] === c[1])),
     JSON.stringify(DERIVED.mouths),
     'the adjacency rule loosening to "touches at least one lane", which would hang a rope in the tunnel');
  const dots = ROUTE.dot_rows;
  const bare = DERIVED.grab.filter(g => dots[g[1]][g[0]] !== 'o' && dots[g[1]][g[0]] !== 'O');
  ok('2c every one of the 154 grab cells carries a dot or a power pellet',
     bare.length === 0, bare.length + ' bare grab cells',
     'the rope falling beside a cell the player has no reason to stand on');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 3 · THE TAPE IS SEALED  (spec section 7.2)
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 3 . THE SEALED TAPE ============\n');

/** Walk a round under a named script. Every script eats the same dots; they
 *  differ in everything else a player could possibly do. */
function walk(mod, seed, script, opts) {
  const st = mod.makeState();
  if (opts && opts.wager) st.wagerLamports = opts.wager;
  if (opts && opts.balance) st.balanceLamports = opts.balance;
  st.fakeBusts = !!(opts && opts.fakeBusts);
  /* read the balance BEFORE the stake goes down, so the ledger identity covers
   * the debit as well as the credit */
  const balanceBefore = st.balanceLamports;
  mod.commitSyncWithSeed(st, seed, CS0);
  const lines = [];
  let k = 0, grabsRefused = 0, pellets = 0, queries = 0, guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 200000) {
    if (script === 'B') {
      /* a fidgety player: queries, pellets, and rope grabs that are refused */
      if (k % 3 === 0) { mod.liveMultiplierBps(st); mod.liveValueLamports(st); queries += 2; }
      if (k % 5 === 0) { mod.eatPowerPellet(st); pellets++; }
      if (k % 7 === 0 && !mod.ropeIsLive(st)) { if (!mod.grabRope(st)) grabsRefused++; }
    } else if (script === 'C') {
      /* a pellet-hungry player who also stands still a lot */
      for (let q = 0; q < 3; q++) { mod.eatPowerPellet(st); pellets++; }
      if (!mod.ropeIsLive(st)) { if (!mod.grabRope(st)) grabsRefused++; }
      mod.tapeCursor(st, mod.TAG_DOT); mod.isWhole(st); queries += 2;
    }
    const v = mod.eatDot(st);
    if (v === 'ignored' || v === 'stall') break;
    lines.push(v + ':' + st.runupRung + ':' + st.rung + ':' + st.dotsLeftOnBoard + ':' +
               st.boardsCleared + ':' + (st.rope.dropped ? st.rope.cell.join(',') : '-') + ':' + (st.rope.live ? 'L' : 'd'));
    k++;
    if (opts && opts.grabAtRung !== undefined && st.rung >= opts.grabAtRung) { mod.grabRope(st); break; }
  }
  /* Reconcile only the MODULE UNDER TEST. walk() is also handed deliberately
   * broken mutants by control 3, and a control's injected defect must not be
   * reported as a ledger failure of the shipped module. */
  if (mod === M && st.phase.kind === 'settled') ledger('walk', st, balanceBefore);
  return { trace: traceOf(lines, st), st, grabsRefused, pellets, queries, dots: k };
}

section('3abc', () => {
  const rng = mkRng(0x5EA1ED);
  let bad = 0, badFake = 0, n = 0, pelletsDiffered = 0, refused = 0, queried = 0;
  let firstHash = '';
  const SEEDS3 = S(400, 25);
  for (let i = 0; i < SEEDS3; i++) {
    const seed = seedFrom(rng);
    const a = walk(M, seed, 'A', { grabAtRung: 260, fakeBusts: false });
    const b = walk(M, seed, 'B', { grabAtRung: 260, fakeBusts: false });
    const c = walk(M, seed, 'C', { grabAtRung: 260, fakeBusts: false });
    const f = walk(M, seed, 'B', { grabAtRung: 260, fakeBusts: true });
    n++;
    if (!firstHash) firstHash = traceHash(a.trace);
    if (a.trace !== b.trace || a.trace !== c.trace) bad++;
    if (a.trace !== f.trace) badFake++;
    if (b.st.pelletsEaten !== a.st.pelletsEaten && c.st.pelletsEaten !== b.st.pelletsEaten) pelletsDiffered++;
    refused += b.grabsRefused + c.grabsRefused;
    queried += b.queries + c.queries;
  }
  ok('3a ' + n + ' seeds replayed under three different walking orders give one transcript each',
     bad === 0, bad + ' divergences   sample hash ' + firstHash,
     'anything after accept reading the pace of eating, the pellets, the queries or a refused grab');
  ok('3b the same seeds with FAKE BUSTS ON are byte-identical to fake busts off',
     badFake === 0, badFake + ' divergences over ' + n + ' seeds',
     'the fake stream taking a draw from the dot tape, or a fake writing one bit of round state');
  ok('3c ...and the three walking orders really were different (else 3a is vacuous)',
     pelletsDiffered === n && refused > 0 && queried > 0,
     pelletsDiffered + '/' + n + ' seeds ate a different number of pellets, ' + refused +
     ' rope grabs were refused, ' + queried + ' readouts queried mid-round',
     'the scripts collapsing into each other, which would make 3a prove nothing');
});

section('3de', () => {
  /* 3d — THE COUNTERS. The dot counter advances only when a dot is consumed;
   * nothing else on the board moves it. Note the one legitimate exception: the
   * dot the sealed Buster takes you on settles BEFORE it draws, so it eats a
   * dot without spending a draw. */
  const rng = mkRng(0xC01175);
  let bad = 0, n = 0, badFake = 0, fakeDraws = 0;
  const SEEDS3D = S(3000, 60);
  for (let i = 0; i < SEEDS3D; i++) {
    const seed = seedFrom(rng);
    const r = walk(M, seed, 'C', { grabAtRung: 120, fakeBusts: true });
    const st = r.st;
    /* the ONE legitimate exception: the dot the sealed Buster takes you on
     * settles before it draws, so it eats a dot without spending one. */
    const diedSealed = !st.outcome.survivedRunup && st.outcome.phaseAtSettle === 'runup';
    const wantDot = st.dotsEaten - (diedSealed ? 1 : 0);
    /* the fake stream spends one draw per dot that SURVIVED — a dot that ended
     * the round (bust or cap) settles before the presentation layer is asked. */
    const ended = !st.outcome.won || st.outcome.cappedOut;
    const wantFake = st.dotsEaten - (ended ? 1 : 0);
    n++;
    if (M.tapeCursor(st, M.TAG_DOT) !== wantDot) bad++;
    if (M.tapeCursor(st, M.TAG_SEAL) !== 2) bad++;
    if (M.tapeCursor(st, M.TAG_ROPE) !== 1) bad++;
    if (M.tapeCursor(st, M.TAG_FAKE) !== wantFake) badFake++;
    fakeDraws += M.tapeCursor(st, M.TAG_FAKE);
  }
  ok('3d over ' + n + ' rounds the dot counter equals the dots eaten, seal is always 2 and rope always 1',
     bad === 0, bad + ' rounds with a counter out of step',
     'a pellet, a query, a refused grab, a relight or a fake bust advancing the dot counter');
  ok('3e the fake stream has its own counter, and it turns once per surviving dot',
     badFake === 0 && fakeDraws > 0, badFake + '/' + n + ' rounds miscounted; ' +
     fakeDraws.toLocaleString('en-US') + ' fake draws spent in total',
     'the fake schedule reading the dot stream instead of its own — which is exactly what control 3 injects');
});

section('3fg', () => {
  /* 3f — RG-C5, measured. Same seed, four different wagers and balances: one
   * path, and a payout that is nothing but the linear scale of the stake. */
  const rng = mkRng(0x5747E);
  const wagers = [1000000n, 10000000n, 25000000n, 100000000n];
  let bad = 0, badScale = 0, n = 0;
  const SEEDS3F = S(400, 25);
  for (let i = 0; i < SEEDS3F; i++) {
    const seed = seedFrom(rng);
    const base = walk(M, seed, 'A', { grabAtRung: 200, wager: wagers[0], balance: 500000000n });
    for (let w = 1; w < wagers.length; w++) {
      const alt = walk(M, seed, 'A', { grabAtRung: 200, wager: wagers[w], balance: 900000000n });
      n++;
      const stripped = (t) => t.replace(/pay=\d+/, '').replace(/wager=\d+/, '');
      if (stripped(base.trace) !== stripped(alt.trace)) bad++;
      const want = (wagers[w] * base.st.outcome.multiplierBps) / X.ONE_X_BPS;
      if (alt.st.outcome.payoutLamports !== want) badScale++;
    }
  }
  ok('3f RG-C5: ' + n + ' replays at four wagers and two balances walk one identical path',
     bad === 0, bad + ' paths moved with the stake',
     'any rate, threshold or draw in the money path reading the balance or the wager');
  ok('3g ...and the payout is exactly floor(wager * multiplier / 10000), house-favoured',
     badScale === 0, badScale + ' payouts off the exact rational',
     'a rounding that pays up, or a bonus that scales super-linearly with the stake');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 4 · THE ROPE CANNOT PAY BELOW 1.00x  (spec section 7.3 — Tim's ruling)
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 4 . THE ROPE IS DEAD UNTIL YOU ARE WHOLE ============\n');

section('4', () => {
  /* HOW FAR THE SWEEP HAS TO REACH — measured, not guessed.
   *
   * This was a hardcoded MAX_DOT = 60. The run-up reaches NINETY dots (a
   * player the monsters keep knocking back), so dots 61..90 were never swept
   * for a live rope at all — which is exactly the window a "the rope goes live
   * after N dots" defect would hide in, and 4a-4d would have passed over it
   * without comment. So measure the longest run-up there is on the fast mixer
   * first, then sweep past it with a quarter of headroom, and assert that the
   * ceiling really did clear the measurement. */
  const probeMod = loadRound(XLROUND_SRC);
  probeMod.__installSyncDigest(FAST);
  const prng = mkRng(0x10465E7);
  const PN = S(200000, 8000);
  let longestRunup = 0, gotWhole = 0;
  for (let i = 0; i < PN; i++) {
    const st = probeMod.makeState(); st.fakeBusts = false;
    probeMod.commitSyncWithSeed(st, seedFrom(prng), CS0);
    let guard = 0;
    while (st.phase.kind === 'runup' && guard++ < 5000) {
      const v = probeMod.eatDot(st);
      if (v === 'ignored' || v === 'stall' || v === 'bust') break;
    }
    if (st.phase.kind === 'game') { gotWhole++; if (st.dotsEaten > longestRunup) longestRunup = st.dotsEaten; }
  }
  const MAX_DOT = Math.max(90, longestRunup + Math.ceil(longestRunup / 4));

  /* The sweep re-commits a fresh round for every (seed, dot) pair, so its cost
   * is SEEDS * MAX_DOT. Hold the ATTEMPT BUDGET fixed at what the old dot-60
   * sweep spent and spend it across the whole run-up instead of the first 60
   * dots of it: the same number of grabs, now covering the dots where a late
   * rope could hide. Fewer seeds per dot, every dot covered — and 4d and 4e
   * assert the coverage rather than assuming it. */
  const BUDGET = S(3000, 60) * 60;
  const SEEDS = Math.max(60, Math.round(BUDGET / MAX_DOT));
  const rng = mkRng(0x60DE1);
  let attempts = 0, accepted = 0, refused = 0;
  let acceptedBelowWhole = 0, refusedWhileWhole = 0, paidUnderStake = 0, acceptedBeforeDrop = 0;
  let minPaidBps = null, refusedMeterMax = -1n;
  const acceptedByDot = new Int32Array(MAX_DOT + 1);
  for (let i = 0; i < SEEDS; i++) {
    const seed = seedFrom(rng);
    for (let d = 1; d <= MAX_DOT; d++) {
      const st = M.makeState(); st.fakeBusts = false;
      const balanceBefore = st.balanceLamports;
      M.commitSyncWithSeed(st, seed, CS0);
      let alive = true;
      for (let k = 0; k < d; k++) {
        const v = M.eatDot(st);
        if (v === 'bust' || v === 'cap' || v === 'ignored') { alive = false; break; }
      }
      if (!alive) continue;
      const whole = st.phase.kind === 'game';
      const meter = M.liveMultiplierBps(st);
      const dropped = st.rope.dropped;
      attempts++;
      const took = M.grabRope(st);
      if (took) {
        accepted++; acceptedByDot[d]++;
        ledger('rope-sweep', st, balanceBefore);
        if (!whole) acceptedBelowWhole++;
        if (!dropped) acceptedBeforeDrop++;
        const paid = st.outcome.payoutLamports, wager = st.outcome.wagerLamports;
        if (paid < wager) paidUnderStake++;
        if (minPaidBps === null || st.outcome.multiplierBps < minPaidBps) minPaidBps = st.outcome.multiplierBps;
      } else {
        refused++;
        if (whole) refusedWhileWhole++;
        if (meter > refusedMeterMax) refusedMeterMax = meter;
      }
    }
  }
  let firstAcceptDot = 0;
  for (let d = 1; d <= MAX_DOT; d++) if (acceptedByDot[d] > 0) { firstAcceptDot = d; break; }

  ok('4a NOT ONE of the ' + refused.toLocaleString('en-US') + ' refused grabs happened while the meter read 1.00x or more',
     refusedWhileWhole === 0, refusedWhileWhole + ' wrongly refused; the highest meter ever refused was ' +
     X.formatMultiplier(refusedMeterMax) + ' (the run-up tops out one rung below 1.00x)',
     'the rope going dead again after you are whole — a cash-out you are owed and cannot take');
  ok('4b NOT ONE of the ' + accepted.toLocaleString('en-US') + ' accepted grabs happened below 1.00x',
     acceptedBelowWhole === 0 && acceptedBeforeDrop === 0,
     acceptedBelowWhole + ' paid in the run-up, ' + acceptedBeforeDrop + ' paid before the rope had fallen',
     'THE DOT-10 TRAP REOPENING: a grab at dot 10 settling at 0.23x. This is control 1.');
  ok('4c every accepted grab returned at least the stake; the smallest was ' + X.formatMultiplier(minPaidBps),
     minPaidBps === X.ONE_X_BPS && paidUnderStake === 0,
     paidUnderStake + ' grabs paid under the stake, over ' + accepted.toLocaleString('en-US') + ' cash-outs',
     'the floor clamp failing, or the rope settling on the run-up meter instead of the ladder');
  ok('4d ...and the sweep has power: the FIRST dot a grab ever succeeds on is ' + firstAcceptDot +
     ', which is the run-up exactly (' + X.RUNUP_RUNGS + ')',
     accepted > 0 && firstAcceptDot > X.ROPE_DROP_DOT && firstAcceptDot === X.RUNUP_RUNGS,
     accepted.toLocaleString('en-US') + ' of ' + attempts.toLocaleString('en-US') +
     ' attempts across dots 1..' + MAX_DOT + ' succeeded, none before dot ' + firstAcceptDot,
     'every grab being refused, which would make 4a-4c pass while proving nothing — and, now that this is an equality rather than ">=", a rope that goes live LATE as well as one that goes live early. The fastest possible run-up is 40 climbs, so 40 is the answer, not a lower bound.');
  ok('4e the sweep reaches past the longest run-up there is: swept to dot ' + MAX_DOT +
     ', the slowest player measured needed ' + longestRunup,
     MAX_DOT > longestRunup && MAX_DOT >= 90 && longestRunup >= X.RUNUP_RUNGS && gotWhole > 0,
     longestRunup + ' dots was the worst of ' + gotWhole.toLocaleString('en-US') + ' run-ups completed over ' +
     PN.toLocaleString('en-US') + ' rounds; the sweep ceiling is ' + MAX_DOT +
     (MAX_DOT > longestRunup ? '' : '   <- THE SWEEP IS SHORTER THAN THE RUN-UP'),
     'a hardcoded sweep ceiling shorter than the run-up. It was 60 while the run-up reaches 90, so dots 61..90 were never swept at all, and a rope that went live on dot 75 would have walked past 4a-4d untouched.');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 5 · THE ROPE FALLS ON DOT 10 AND STAYS  (spec section 7.4)
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 5 . WHERE AND WHEN THE ROPE FALLS ============\n');

section('5', () => {
  const N = S(150000, 3000);
  const rng = mkRng(0x120DE);
  const obs = new Float64Array(M.LEGAL_ROPE.length);
  const index = new Map();
  M.LEGAL_ROPE.forEach((c, i) => index.set(c[0] + ':' + c[1], i));
  let reached = 0, earlyDrop = 0, lateDrop = 0, moved = 0, offRing = 0, onMouth = 0, wrongCell = 0;
  for (let i = 0; i < N; i++) {
    const seed = seedFrom(rng);
    const st = M.makeState(); st.fakeBusts = false;
    const balanceBefore = st.balanceLamports;
    M.commitSyncWithSeed(st, seed, CS0);
    const sealedCell = M.__privateSeam(st).sealed.ropeCell;
    let firstCell = null, guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 3000) {
      const before = st.dotsEaten;
      const v = M.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (before + 1 < X.ROPE_DROP_DOT && st.rope.dropped) earlyDrop++;
      /* a round the Buster ends before dot 10 never sees the rope, and that is
       * not a late drop — check only while the round is still running */
      if (v === 'bust' || v === 'cap') break;
      if (st.dotsEaten === X.ROPE_DROP_DOT && !st.rope.dropped) lateDrop++;
      if (st.rope.dropped) {
        if (firstCell === null) firstCell = st.rope.cell.slice();
        else if (st.rope.cell[0] !== firstCell[0] || st.rope.cell[1] !== firstCell[1]) moved++;
      }
      if (st.rung >= 40) { M.grabRope(st); break; }
    }
    if (st.phase.kind === 'settled') ledger('ropefall', st, balanceBefore);
    if (firstCell === null) continue;           // died before dot 10
    reached++;
    const k = index.get(firstCell[0] + ':' + firstCell[1]);
    if (k === undefined) { offRing++; continue; }
    if (firstCell[0] !== sealedCell[0] || firstCell[1] !== sealedCell[1]) wrongCell++;
    if (M.TUNNEL_MOUTHS.some(t => t[0] === firstCell[0] && t[1] === firstCell[1])) onMouth++;
    obs[k]++;
  }
  let chi = 0, minB = Infinity, maxB = 0;
  const e = reached / M.LEGAL_ROPE.length;
  for (let k = 0; k < obs.length; k++) {
    chi += (obs[k] - e) * (obs[k] - e) / e;
    if (obs[k] < minB) minB = obs[k];
    if (obs[k] > maxB) maxB = obs[k];
  }
  const p = chi2p(chi, obs.length - 1);
  ok('5a the rope falls on dot 10 exactly — never earlier, never later — over ' + reached.toLocaleString('en-US') + ' rounds that got there',
     earlyDrop === 0 && lateDrop === 0, earlyDrop + ' early, ' + lateDrop + ' late',
     'the drop being tied to the rung, the board or the phase instead of the dot count');
  ok('5b and it STAYS: the cell never moves for the rest of the round',
     moved === 0 && wrongCell === 0, moved + ' ropes moved, ' + wrongCell + ' disagreed with the sealed cell',
     'the cell being re-drawn on a later dot, or the rope being cleared on a relight');
  ok('5c it lands on one of the 154, never on a tunnel mouth',
     offRing === 0 && onMouth === 0, offRing + ' off the ring, ' + onMouth + ' on a mouth',
     'the bucket arithmetic running off the end of the array, or the ring gaining a lane cell');
  ok('5d uniform over the 154: chi-square ' + chi.toFixed(1) + ' on ' + (obs.length - 1) + ' df, p = ' + p.toFixed(4),
     p > 0.001, 'N = ' + reached.toLocaleString('en-US') + ', expected ' + e.toFixed(0) +
     ' per cell, thinnest ' + minB + ', fattest ' + maxB,
     'the draw being taken modulo 154 (which favours the low cells), or the rope stream aliasing the dot stream');
  /* the test has power: a 1% pull towards one cell must be caught */
  {
    const biased = Float64Array.from(obs);
    const pull = Math.round(reached * 0.01);
    biased[0] += pull;
    let c2 = 0; const e2 = (reached + pull) / obs.length;
    for (let k = 0; k < biased.length; k++) c2 += (biased[k] - e2) * (biased[k] - e2) / e2;
    ok('5e ...and that chi-square has teeth: a 1% pull toward one cell is rejected',
       chi2p(c2, obs.length - 1) < 0.001, 'biased chi-square ' + c2.toFixed(1) + ', p = ' + chi2p(c2, obs.length - 1).toExponential(2),
       'too few rounds, which would let a real bias sit inside the noise');
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * 6 · THE RELIGHT KEEPS THE MULTIPLIER  (spec section 7.5 — Tim's ruling)
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 6 . THE RELIGHT ============\n');

section('6', () => {
  const N = S(60000, 2000);
  const rng = mkRng(0x4E116471);
  let relights = 0, rungMoved = 0, badRefill = 0, badPhase = 0, badCount = 0, roundsWithClear = 0;
  let badOwnCount = 0, firstOwn = '';
  let bestMul = 0n, sawAboveBoardClear = 0;
  const boardClearBps = X.multiplierBps(M.BOARD_DOTS - X.RUNUP_RUNGS);
  for (let i = 0; i < N; i++) {
    const seed = seedFrom(rng);
    const st = M.makeState(); st.fakeBusts = false;
    const balanceBefore = st.balanceLamports;
    M.commitSyncWithSeed(st, seed, CS0);
    let cleared = 0, guard = 0, myBoards = 0;
    while (st.phase.kind !== 'settled' && guard++ < 20000) {
      const rungBefore = st.rung;
      const boardsBefore = st.boardsCleared;
      const leftBefore = st.dotsLeftOnBoard;
      const inGame = st.phase.kind === 'game';
      const v = M.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      /* DETECT THE RELIGHT WITHOUT ASKING THE COUNTER THAT IS UNDER TEST.
       *
       * This used to read `if (st.boardsCleared === boardsBefore) continue;`
       * — the relight was detected by the very variable section 6 exists to
       * check. A mutant that assigned `boardsCleared = 1` instead of `+= 1`
       * therefore made every relight AFTER THE FIRST invisible: the loop
       * skipped them, `relights` stopped counting, and 6a, 6b, 6c and 6d all
       * reported PASS having observed nothing at all. A detector keyed on the
       * thing it is detecting is a detector that agrees with any lie.
       *
       * The board's dot count JUMPING UP is the relight — it is the only
       * physical event here, and it is derived from BOARD_DOTS rather than
       * from any counter the module keeps. The gate then tallies relights
       * ITSELF (`myBoards`) and 6e holds the module's number against it. */
      if (st.dotsLeftOnBoard <= leftBefore) continue;
      myBoards++;
      /* A RELIGHT HAPPENED ON THIS DOT. What should the rung be? Work it out
       * from the verb and xlmath's own rungAfter, which knows nothing about
       * boards — two separate derivations, one comparison. */
      relights++;
      if (leftBefore !== 1) badRefill++;
      if (st.dotsLeftOnBoard !== M.BOARD_DOTS) badRefill++;
      if (st.boardsCleared !== boardsBefore + 1) badCount++;
      if (st.boardsCleared !== myBoards) {
        badOwnCount++;
        if (!firstOwn) firstOwn = 'relight ' + myBoards + ' of this round left boardsCleared at ' + st.boardsCleared;
      }
      if (st.phase.kind !== 'game') badPhase++;
      if (inGame) {
        const wantRung = v === 'climb' ? X.rungAfter(rungBefore, X.CLIMB)
                       : v === 'tik' ? X.rungAfter(rungBefore, X.CUT) : rungBefore;
        if (st.rung !== wantRung) rungMoved++;
      }
      cleared++;
      if (cleared >= 3) { M.grabRope(st); break; }
    }
    if (st.phase.kind === 'settled') ledger('relight', st, balanceBefore);
    if (cleared > 0) {
      roundsWithClear++;
      const mul = st.outcome.multiplierBps;
      if (mul > bestMul) bestMul = mul;
      if (mul > boardClearBps) sawAboveBoardClear++;
    }
  }
  ok('6a over ' + relights.toLocaleString('en-US') + ' relights the rung is exactly what the dot left it at — the relight never touches it',
     rungMoved === 0, rungMoved + ' relights moved the rung',
     'THE RELIGHT RESETTING THE MULTIPLIER, which is control 2 — and which would cap the game at 4.43x forever');
  ok('6b every relight fired on the dot that emptied the board and refilled it to ' + M.BOARD_DOTS,
     badRefill === 0 && badCount === 0, badRefill + ' bad refills, ' + badCount + ' bad counters',
     'the board refilling early, refilling to the wrong count, or the counter double-stepping');
  ok('6c the round does NOT end on a board-clear',
     badPhase === 0 && roundsWithClear > 0, roundsWithClear.toLocaleString('en-US') + ' of ' +
     N.toLocaleString('en-US') + ' rounds cleared at least one board',
     'board-clear settling the round, which is what the design had before Tim\'s ruling');
  ok('6d the meter really does go past the old 4.43x ceiling: best seen ' + X.formatMultiplier(bestMul),
     sawAboveBoardClear > 0 && bestMul > boardClearBps,
     sawAboveBoardClear.toLocaleString('en-US') + ' rounds paid above the one-board ceiling of ' +
     X.formatMultiplier(boardClearBps),
     'a relight that silently ends the climb, which 6a alone could not see');
  ok('6e the module\'s boardsCleared is the GATE\'S OWN count of relights, on every one of the ' +
     relights.toLocaleString('en-US') + ' observed',
     badOwnCount === 0 && relights > 0,
     badOwnCount + ' disagreed' + (firstOwn ? '   first: ' + firstOwn : '') +
     (relights > 0 ? '' : '   <- NO RELIGHT WAS EVER OBSERVED, so 6a-6d proved nothing'),
     'THE RELIGHT COUNTER BEING ASSIGNED RATHER THAN INCREMENTED — control 7. The old detector was keyed on boardsCleared itself, so that mutation hid every relight after the first and 6a-6d stayed green while observing nothing.');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 7 · THE CAP IS REACHABLE AND TERMINAL  (spec section 7.6)
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 7 . THE 5000x CAP ============\n');

section('7', () => {
  /* A forced tape: survive the coin, never tik in the run-up, always climb in
   * the game. Everything else — the phases, the relights, the settlement — is
   * the real module doing its real work. */
  const forced = (buf) => {
    if (buf.length !== M.PRF_INPUT_BYTES) return new Uint8Array(32);   // the commitment hash
    const off = M.COUNTER_OFF, T = M.TAG_OFF;
    const i = ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
    const tag = String.fromCharCode(buf[T], buf[T + 1], buf[T + 2], buf[T + 3]).replace(/\0/g, '');
    let v;
    if (tag === 'seal') v = 0xffffffff;                       // survive the run-up
    else if (tag === 'dot') v = i <= X.RUNUP_RUNGS ? 0x80000000 : 0x00000000;
    else v = 0x00000000;
    const out = new Uint8Array(32);
    out[0] = (v >>> 24) & 255; out[1] = (v >>> 16) & 255; out[2] = (v >>> 8) & 255; out[3] = v & 255;
    return out;
  };
  const forcedMod = loadRound(XLROUND_SRC);
  forcedMod.__installSyncDigest(forced);
  const st = forcedMod.makeState(); st.fakeBusts = false;
  const wager = st.wagerLamports;
  const balanceBefore = st.balanceLamports;
  forcedMod.commitSyncWithSeed(st, new Uint8Array(32), CS0);
  /* EVERY DRIVE OF THE MODULE IN THIS SECTION IS GUARDED. Two mutants — a cap
   * check of `>` instead of `>=`, and a settled round that keeps eating dots —
   * make the module throw right here, and an unguarded throw used to take the
   * whole file down mid-section with 21 assertions never run and no FAIL line
   * printed. A throw is EVIDENCE now: it is reported as the red it is, by the
   * assertion that owns the rule it broke. */
  let v = '', guard = 0, dots = 0, capThrew = '';
  while (st.phase.kind !== 'settled' && guard++ < 20000) {
    try { v = forcedMod.eatDot(st); } catch (e) { capThrew = (e && e.message) ? e.message : String(e); break; }
    dots++;
  }
  const afterBalance = st.balanceLamports;
  const rungAtCap = st.rung;
  /* Snapshot the outcome BEFORE trying to go further. A module that lets a
   * settled round settle again would otherwise overwrite the very thing 7a is
   * about to read — and 7a would then be reporting the second payout. */
  const capOutcome = st.outcome;
  /* and reconcile the MONEY while the round is still exactly one settlement
   * old — this is the only place the 'cap' settle kind is reached on purpose */
  if (capOutcome) ledger('forced-cap', st, balanceBefore);
  const extra = [];
  let extraThrew = '';
  for (let k = 0; k < 25; k++) {
    try { extra.push(forcedMod.eatDot(st)); }
    catch (e) { extraThrew = (e && e.message) ? e.message : String(e); break; }
  }
  let grabAgain = null, grabThrew = '';
  try { grabAgain = forcedMod.grabRope(st); } catch (e) { grabThrew = (e && e.message) ? e.message : String(e); }

  /* A module that never reaches the cap leaves no outcome to read. Say so as a
   * red line rather than throwing: a gate that crashes hides every check after
   * the crash, which is the most expensive kind of false green there is. */
  if (!capOutcome) {
    ok('7a a forced climb reaches the 5000x cap', false,
       'the forced climb NEVER SETTLED: it stopped at rung ' + rungAtCap + ' of ' + X.capRung() +
       ' after ' + dots + ' dots and ' + st.boardsCleared + ' relights' +
       (capThrew ? '   AND IT THREW: ' + capThrew : ''),
       'the cap being unreachable — which is what happens the moment the relight stops carrying the rung, or the moment the cap test is ">" instead of ">=" and the ladder is asked for a rung past its end');
    ok('7b the cap pays exactly 5000x the stake', false, 'no outcome to read', 'see 7a');
    ok('7c the cap is TERMINAL', false, 'no outcome to read', 'see 7a');
    ok('7d getting there needed the relight', false, 'no outcome to read', 'see 7a');
  } else {
  ok('7a a forced climb reaches rung ' + rungAtCap + ' and auto-cashes at ' + X.formatMultiplier(capOutcome.multiplierBps),
     v === 'cap' && rungAtCap === X.capRung() && capOutcome.multiplierBps === X.MAX_WIN_BPS &&
     capOutcome.cappedOut === true,
     'verb ' + v + ', rung ' + rungAtCap + ' of ' + X.capRung() + ', ' + dots + ' dots eaten through ' +
     st.boardsCleared + ' relights',
     'the cap being unreachable (no relight), off by a rung, or not flagged as an auto-cash');
  ok('7b the cap pays exactly 5000x the stake, floored toward the house',
     capOutcome.payoutLamports === (wager * X.MAX_WIN_BPS) / X.ONE_X_BPS &&
     afterBalance === balanceBefore - wager + capOutcome.payoutLamports,
     capOutcome.payoutLamports + ' lamports on a ' + wager + ' stake',
     'the cap settling at the rung below, or the balance not squaring with the stake and the payout');
  ok('7c the cap is TERMINAL: 25 more dots and another rope grab do nothing',
     extra.length === 25 && extra.every(x => x === 'ignored') && !extraThrew && !grabThrew &&
     grabAgain === false && st.rung === rungAtCap &&
     st.balanceLamports === afterBalance && st.outcome === capOutcome,
     extra.length + ' of 25 further dots returned ' + JSON.stringify(Array.from(new Set(extra))) +
     ', the rope grab returned ' + grabAgain + ', the outcome object was ' +
     (st.outcome === capOutcome ? 'never replaced' : 'REPLACED') + ', the balance ' +
     (st.balanceLamports === afterBalance ? 'did not move' : 'MOVED to ' + st.balanceLamports) +
     (extraThrew ? '   AND FEEDING A SETTLED ROUND A DOT THREW: ' + extraThrew : '') +
     (grabThrew ? '   AND GRABBING A SETTLED ROPE THREW: ' + grabThrew : ''),
     'a settled round still eating dots — a second payout on one stake. It counts as red whether the module pays twice, quietly climbs, or throws.');
  ok('7d getting there needed the relight: ' + st.boardsCleared + ' boards for ' + dots + ' dots',
     st.boardsCleared === Math.floor(dots / M.BOARD_DOTS) && st.boardsCleared >= 5,
     dots + ' dots / ' + M.BOARD_DOTS + ' = ' + (dots / M.BOARD_DOTS).toFixed(2) + ' boards',
     'the arithmetic of the board and the cap drifting apart');
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * 8 · THE RUN-UP DEATH FIRES ON ITS SEALED DOT  (spec section 7.7)
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 8 . THE SEALED DEATH ============\n');

section('8abc', () => {
  /* (a) the natural tape: how often, and always on the sealed dot */
  const N = ROUNDS;
  const fastMod = loadRound(XLROUND_SRC);
  fastMod.__installSyncDigest(FAST);
  const rng = mkRng(0xDEAD5EA1);
  let dead = 0, wrongDot = 0, deadButWhole = 0, deadPaid = 0, aliveDied = 0;
  for (let i = 0; i < N; i++) {
    const seed = seedFrom(rng);
    const st = fastMod.makeState(); st.fakeBusts = false;
    const balanceBefore = st.balanceLamports;
    fastMod.commitSyncWithSeed(st, seed, CS0);
    const seal8 = fastMod.__privateSeam(st).sealed;
    const sealedAlive = seal8.survivesRunup, sealedDot = seal8.deathDot;
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 3000) {
      const v = fastMod.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (st.phase.kind === 'game') { fastMod.grabRope(st); break; }
    }
    if (st.phase.kind === 'settled') ledger('death', st, balanceBefore);
    if (!sealedAlive) {
      dead++;
      if (st.outcome.phaseAtSettle !== 'runup') deadButWhole++;
      else if (st.outcome.dotsEaten !== sealedDot) wrongDot++;
      if (st.outcome.payoutLamports !== 0n) deadPaid++;
    } else if (st.outcome.phaseAtSettle === 'runup') aliveDied++;
  }
  const pDead = dead / N, seD = Math.sqrt(0.04 * 0.96 / N), ciD = Z * seD;
  ok('8a every one of the ' + dead.toLocaleString('en-US') + ' sealed deaths fired on ITS sealed dot, and none of them was ever whole',
     wrongDot === 0 && deadButWhole === 0 && deadPaid === 0,
     wrongDot + ' fired on the wrong dot, ' + deadButWhole + ' reached 1.00x anyway, ' + deadPaid + ' were paid',
     'THE DEATH FIRING ONE DOT LATE, which is control 4 — and on dot 40 that is a player who got whole and should not have');
  ok('8b a sealed survivor is never taken in the run-up',
     aliveDied === 0, aliveDied + ' survivors died anyway, over ' + (N - dead).toLocaleString('en-US') + ' sealed survivors',
     'a second, unsealed death roll inside the run-up — the thing SESSION 21 section 3 exists to prevent');
  ok('8c the sealed coin is 4.00% of rounds, the entire house edge: ' + (pDead * 100).toFixed(4) +
     '% +-' + (ciD * 100).toFixed(4) + 'pp',
     Math.abs(pDead - 0.04) <= ciD && ciD < 0.0015,
     'N = ' + N.toLocaleString('en-US') + (ciD >= 0.0015 ? '   <- CI TOO WIDE' : ''),
     'the coin drifting off 4/100, or the interval being too wide to notice if it did');
});

section('8de', () => {
  /* (b) force every round dead so the death-dot distribution can be measured
   * to a hundred thousand deaths without playing two and a half million
   * rounds. The COIN is forced; WHICH DOT is still the real draw. */
  const N = S(200000, 5000);
  const deadMod = loadRound(XLROUND_SRC);
  deadMod.__installSyncDigest((buf) => {
    const off = M.COUNTER_OFF, T = M.TAG_OFF;
    const i = ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
    const isSeal = buf[T] === 115 && buf[T + 1] === 101;      // "se"
    if (isSeal && i === 1) return new Uint8Array(32);        // u = 0 -> the coin says dead
    return FAST(buf);
  });
  const rng = mkRng(0xD0075);
  const obs = new Float64Array(X.RUNUP_RUNGS + 1);
  let wrongDot = 0, reachedGame = 0;
  for (let i = 0; i < N; i++) {
    const seed = seedFrom(rng);
    const st = deadMod.makeState(); st.fakeBusts = false;
    const balanceBefore = st.balanceLamports;
    deadMod.commitSyncWithSeed(st, seed, CS0);
    const seal8d = deadMod.__privateSeam(st).sealed;
    if (seal8d.survivesRunup) { reachedGame++; continue; }
    const sealedDot = seal8d.deathDot;
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 3000) {
      if (deadMod.eatDot(st) === 'ignored') break;
      if (st.phase.kind === 'game') { reachedGame++; break; }
    }
    if (st.phase.kind === 'settled') ledger('forced-dead', st, balanceBefore);
    if (st.phase.kind !== 'settled' || st.outcome.dotsEaten !== sealedDot) wrongDot++;
    obs[sealedDot]++;
  }
  const WSUM = X.RUNUP_RUNGS * (X.RUNUP_RUNGS + 1) / 2;
  let chi = 0;
  for (let k = 1; k <= X.RUNUP_RUNGS; k++) { const e = N * k / WSUM; chi += (obs[k] - e) * (obs[k] - e) / e; }
  const p = chi2p(chi, X.RUNUP_RUNGS - 1);
  ok('8d ' + N.toLocaleString('en-US') + ' forced-dead rounds, every one settled on its sealed dot and not one reached 1.00x',
     wrongDot === 0 && reachedGame === 0, wrongDot + ' wrong, ' + reachedGame + ' escaped',
     'the death check drifting off the dot counter, or the run-up completing before a sealed death lands');
  ok('8e the death dot is weighted w(k)=k: chi-square ' + chi.toFixed(1) + ' on ' + (X.RUNUP_RUNGS - 1) +
     ' df, p = ' + p.toFixed(4),
     p > 0.001, 'dot 1 seen ' + obs[1] + ' (expected ' + (N / WSUM).toFixed(0) + '), dot 40 seen ' + obs[40] +
     ' (expected ' + (N * 40 / WSUM).toFixed(0) + '), ratio ' + (obs[40] / obs[1]).toFixed(2) + ' vs 40.00',
     'a uniform death dot, which would flatten the dread the design is built on');
  {
    let uni = 0;
    for (let k = 1; k <= X.RUNUP_RUNGS; k++) { const e = N / X.RUNUP_RUNGS; uni += (obs[k] - e) * (obs[k] - e) / e; }
    say('          (the UNIFORM hypothesis on the same data scores ' + uni.toExponential(2) +
        ' — the linear shape is not an artefact of the test)');
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * 9 · RTP THROUGH THE ROUND MODULE  (spec section 7.1)
 *
 * Necessary, and — see the header — nowhere near sufficient. Read it as the
 * corroboration of sections 3 to 8, not as their replacement.
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 9 . RTP, END TO END THROUGH THE ROUND MODULE ============\n');

const BAT = loadRound(XLROUND_SRC);
BAT.__installSyncDigest(FAST);

/**
 * ctx carries only what a player can SEE: tiks, relights, the meter, the dots.
 *
 * Returns BOTH numbers, and they are not the same thing:
 *   bal — what the BALANCE says the round paid: (balanceAfter - balanceBefore)
 *         + wager. This is the money. Every row in the table is built from it.
 *   rec — what the OUTCOME RECORD says it paid. This is the module's own
 *         account of itself, and it is the one that used to be measured.
 * A settle() that credits the balance twice writes an honest `rec` and a `bal`
 * of twice the size; the ledger sees it and the record cannot.
 */
function playStrategy(mod, seed, strat, st0) {
  const st = mod.makeState();
  st.fakeBusts = false;
  const balanceBefore = st.balanceLamports;
  const wager = st.wagerLamports;
  mod.commitSyncWithSeed(st, seed, CS0);
  const ctx = { tiks: 0, relights: 0, dots: 0, sealedTarget: st0 };
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 200000) {
    if (st.phase.kind === 'game' && strat(st, ctx, mod)) { mod.grabRope(st); break; }
    const v = mod.eatDot(st);
    if (v === 'ignored' || v === 'stall') break;
    ctx.dots++;
    if (v === 'tik' || v === 'runup-tik') ctx.tiks++;
    ctx.relights = st.boardsCleared;
  }
  if (st.phase.kind !== 'settled') return null;
  const paidByBalance = ledger('battery', st, balanceBefore);
  return {
    bal: Number(paidByBalance) / Number(wager),
    rec: Number(st.outcome.payoutLamports) / Number(st.outcome.wagerLamports),
  };
}

function measure(strat, n, seedInt, pick) {
  const rng = mkRng(seedInt);
  let sum = 0, sumsq = 0, recSum = 0, lost = 0;
  for (let i = 0; i < n; i++) {
    const st0 = pick ? pick(rng) : 0;
    const p = playStrategy(BAT, seedFrom(rng), strat, st0);
    if (p === null) { lost++; continue; }
    sum += p.bal; sumsq += p.bal * p.bal; recSum += p.rec;
  }
  const rtp = sum / n, recRtp = recSum / n;
  const v = Math.max(0, sumsq / n - rtp * rtp);
  return { rtp, recRtp, sd: Math.sqrt(v), se: Math.sqrt(v / n), lost };
}

const STRATS = [
  { id: 'S1', label: 'grab the rope the instant you are whole', f: (st) => st.rung >= 0 },
  { id: 'S2', label: 'ride to rung 25 (about 1.09x)', f: (st) => st.rung >= 25 },
  { id: 'S3', label: 'ride to rung 100 (about 1.42x)', f: (st) => st.rung >= 100 },
  { id: 'S4', label: 'ride to rung 200 (about 2.01x)', f: (st) => st.rung >= 200 },
  { id: 'S5', label: 'ride to rung 300 (about 2.85x)', f: (st) => st.rung >= 300 },
  { id: 'S6', label: 'REACTIVE: cash after the second ghost tik', f: (st, c) => c.tiks >= 2 },
  { id: 'S7', label: 'REACTIVE: cash on the first relight', f: (st, c) => c.relights >= 1 },
  { id: 'S8', label: 'REACTIVE: cash at a target multiplier of 1.75x', f: (st, c, m) => m.liveMultiplierBps(st) >= 17500n },
  { id: 'S9', label: 'REACTIVE: first tik after the first relight', f: (st, c) => c.relights >= 1 && c.tiks >= 1 },
  { id: 'S10', label: 'a 1-in-40 coin on every single dot', f: (st, c) => (c.dots % 40) === 13 },
  { id: 'S11', label: 'cash when the dots eaten hit a multiple of 61', f: (st, c) => c.dots > 0 && c.dots % 61 === 0 },
  { id: 'S12', label: 'random target rung 0..250, sealed at the bet', f: (st, c) => st.rung >= c.sealedTarget,
    pick: (rng) => rng() % 251 },
];

/* EVERY RTP BELOW IS THE BALANCE'S, NOT THE RECORD'S. The RTP(rec) column is
 * printed beside it only so the two can be seen to agree; 9d is the assertion
 * that they do, on every single round, in exact lamports. */
say('   ' + 'strategy'.padEnd(42) + 'rounds   RTP(balance)  RTP(record)      99.9% CI  e95  e97');
say('   ' + '-'.repeat(100));
let allIn = true, allTight = true, widest = 0, loose = [], outside = [];
let ledgerGap = 0, gapRow = '';
const rows = [];
const batteryMark = ledgerMark();
section('9-table', () => {
for (const s of STRATS) {
  const t0 = Date.now();
  const pilot = measure(s.f, S(8000, 400), 0x9101 + s.id.charCodeAt(1) * 7, s.pick);
  let n = Math.ceil(Math.pow(Z * pilot.sd / NEED_CI, 2));
  const NCAP = S(2500000, 20000);      // a smoke run stays a smoke run
  n = Math.min(NCAP, Math.max(ROUNDS, n));
  const rowSeed = 0x5EED0000 + s.id.charCodeAt(1) * 13;
  let m = measure(s.f, n, rowSeed, s.pick);
  let ci = Z * m.se;
  /* ONE bounded retry at 2.5x if the pilot under-read the variance and the
   * interval came back too blunt to exclude 95% or 97%. Insisting on the power
   * is the point; quietly passing a wide interval is the defect.
   *
   * THE RETRY EXTENDS THE SAMPLE, IT DOES NOT RE-ROLL IT. It used to run the
   * bigger sample off a DIFFERENT seed (0x7EED... instead of 0x5EED...), which
   * is a second independent shot at passing — a row that failed on bad luck
   * got to try its luck again. `measure` draws its rounds in order from one
   * seeded stream, so re-measuring at 2.5n off the SAME seed is literally the
   * first n rounds plus more of them. */
  if (!(Math.abs(m.rtp - 0.95) > ci && Math.abs(m.rtp - 0.97) > ci) && n < NCAP) {
    n = Math.min(NCAP, Math.ceil(n * 2.5));
    m = measure(s.f, n, rowSeed, s.pick);
    ci = Z * m.se;
  }
  if (ci > widest) widest = ci;
  const covers = Math.abs(m.rtp - 0.96) <= ci;
  const e95 = Math.abs(m.rtp - 0.95) > ci, e97 = Math.abs(m.rtp - 0.97) > ci;
  const gap = Math.abs(m.rtp - m.recRtp);
  if (gap > ledgerGap) { ledgerGap = gap; gapRow = s.id; }
  if (!covers) { allIn = false; outside.push(s.id + '=' + m.rtp.toFixed(6)); }
  if (!(e95 && e97 && ci <= MAX_CI)) { allTight = false; loose.push(s.id); }
  if (m.lost) { allIn = false; loose.push(s.id + '(unfinished)'); }
  rows.push({ id: s.id, n, rtp: m.rtp, recRtp: m.recRtp, ci });
  say('   ' + (s.id + ' ' + s.label).slice(0, 41).padEnd(42) + (n / 1000).toFixed(0).padStart(6) + 'k' +
      m.rtp.toFixed(6).padStart(14) + m.recRtp.toFixed(6).padStart(13) +
      ('  +-' + (ci * 100).toFixed(4) + 'pp').padStart(14) +
      (e95 ? '  yes' : '   NO') + (e97 ? '  yes' : '   NO') +
      (covers ? '' : '  <-- OUTSIDE 96%') + (gap > 0 ? '  <-- LEDGER GAP ' + gap.toFixed(6) : '') +
      '  ' + ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
});
say('');
ok('9a all ' + STRATS.length + ' strategies cover 96.0000% inside a 99.9% interval, MEASURED FROM THE BALANCE',
   allIn && rows.length === STRATS.length,
   rows.length + ' of ' + STRATS.length + ' rows completed' +
   (outside.length ? '   OUTSIDE 96%: ' + outside.join(', ') : ', every round settled, every row covers 0.96'),
   'a stopping rule that beats the martingale, a round that never settles — or a settle that pays the balance something other than what it recorded, because this row is the BALANCE\'S rtp');
ok('9b every one of those intervals is narrower than ' + (MAX_CI * 100).toFixed(1) +
   'pp and excludes both 95% and 97%',
   allTight && rows.length === STRATS.length,
   'widest +-' + (widest * 100).toFixed(4) + 'pp' + (loose.length ? '   loose: ' + loose.join(',') : ''),
   'too few rounds — a wide interval passes while measuring nothing (HANDOFF section 5, item 2). The retry that used to re-roll the seed now extends the sample, so a row cannot pass on a second draw of luck.');

section('9c', () => {
  /* THE TEETH CONTROL. If this harness cannot see an edge, none of the rows
   * above mean anything. This strategy CHEATS: it computes the next dot's draw
   * from the public seed and cashes when that dot would have busted. It must
   * come out far above 96%. */
  const wouldBust = (st, seed) => {
    const i = BAT.tapeCursor(st, BAT.TAG_DOT) + 1;
    const d = FAST(BAT.prfInput(seed, CS0, BAT.TAG_DOT, i));
    const u = BigInt((((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0));
    return X.outcomeFor(u, st.rung) === X.BUST;
  };
  const rng = mkRng(0xC0FFEE);
  let sum = 0, sumsq = 0;
  const N = S(60000, 2000);
  for (let i = 0; i < N; i++) {
    const seed = seedFrom(rng);
    const st = BAT.makeState(); st.fakeBusts = false;
    const balanceBefore = st.balanceLamports, wager = st.wagerLamports;
    BAT.commitSyncWithSeed(st, seed, CS0);
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 20000) {
      if (st.phase.kind === 'game' && wouldBust(st, seed)) { BAT.grabRope(st); break; }
      const v = BAT.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (st.rung >= 900) { BAT.grabRope(st); break; }
    }
    /* the cheat's return is read off the BALANCE too — the teeth control has
     * to be measuring the same money the rows above are */
    const p = st.phase.kind === 'settled'
      ? Number(ledger('teeth', st, balanceBefore)) / Number(wager) : 0;
    sum += p; sumsq += p * p;
  }
  const rtp = sum / N, sd = Math.sqrt(Math.max(0, sumsq / N - rtp * rtp)), ci = Z * sd / Math.sqrt(N);
  ok('9c TEETH: a cheat that peeks at the next dot\'s draw is caught, way above 96%',
     rtp - ci > 0.96, 'the cheat returns ' + rtp.toFixed(5) + ' +-' + (ci * 100).toFixed(3) + 'pp over ' +
     N.toLocaleString('en-US') + ' rounds',
     'a harness that cannot see an edge — which would make every row in the table above worthless');
});

section('9d', () => {
  /* 9d — THE BLOCKER, made executable.
   *
   * `playStrategy` used to return `payoutLamports / wagerLamports`: the module
   * reporting on itself. A settle() that credits the balance twice on a rope
   * cash-out (and leaves the cap path alone, so section 7's one reconciliation
   * stays green) turned ALL 51 assertions green while the real money paid
   * 1.934010 against a recorded 0.967005 — a 96.7pp hole in a 96% game.
   *
   * So every round of the battery is reconciled, and every row above is
   * computed FROM THE BALANCE. This assertion is scoped to section 9 alone;
   * section 13 holds the same identity over every round this file plays. */
  const d = ledgerMark();
  const checked = d.checked - batteryMark.checked;
  const bad = d.bad - batteryMark.bad;
  ok('9d THE LEDGER, over the battery: all ' + checked.toLocaleString('en-US') +
     ' rounds moved the balance by exactly payout - wager, and RTP(balance) === RTP(record) on every row',
     bad === 0 && ledgerGap === 0 && checked > 0,
     bad + ' rounds where the money and the record disagreed; widest row gap ' +
     ledgerGap.toFixed(6) + (ledgerGap > 0 ? ' on ' + gapRow : '') +
     (LEDGER.firstBad ? '   first: ' + LEDGER.firstBad : ''),
     'A SETTLE THAT CREDITS THE BALANCE TWICE. It writes a perfectly honest outcome record, so reading the record back — which is what this battery used to do — cannot see it at any sample size.');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 10 · MUST-FAIL CONTROLS  (spec section 7.8)
 *
 * Each one edits the REAL module source, loads the mutant, and re-runs the
 * assertion that is supposed to catch it. A control that does not go red is a
 * GATE defect, not a control defect — so each control also asserts that its
 * edit actually landed.
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 10 . MUST-FAIL CONTROLS ============\n');

function mutate(src, edits) {
  let out = src;
  for (const [from, to] of edits) {
    if (out.indexOf(from) < 0) throw new Error('control edit did not match: ' + from.slice(0, 60));
    out = out.replace(from, to);
  }
  if (out === src) throw new Error('control injected nothing');
  return out;
}

/** Run one control. An edit that fails to APPLY is reported as a red control,
 *  never swallowed: a control that injects nothing is the session-20 dud. */
function control(name, edits, probe, red, note) {
  let evidence, went = false;
  try {
    const mod = loadRound(mutate(XLROUND_SRC, edits));
    mod.__installSyncDigest(FAST);
    const r = probe(mod);
    went = red(r);
    evidence = note(r);
  } catch (e) {
    went = false;
    evidence = 'the control could not be injected: ' + e.message;
  }
  controls.push(went);
  ok(name, went, evidence,
     'nothing — this MUST fail; a control that stays green means the section it targets is not testing anything');
  return went;
}

/** The rope sweep of section 4, boiled down, run against any module. */
function probeRope(mod, seeds) {
  const rng = mkRng(0x60DE2);
  let acceptedBelowWhole = 0, paidUnderStake = 0, accepted = 0;
  for (let i = 0; i < seeds; i++) {
    const seed = seedFrom(rng);
    for (let d = 10; d <= 45; d++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seed, CS0);
      let alive = true;
      for (let k = 0; k < d; k++) { const v = mod.eatDot(st); if (v === 'bust' || v === 'cap' || v === 'ignored') { alive = false; break; } }
      if (!alive) continue;
      const whole = st.phase.kind === 'game';
      if (mod.grabRope(st)) {
        accepted++;
        if (!whole) acceptedBelowWhole++;
        if (st.outcome.payoutLamports < st.outcome.wagerLamports) paidUnderStake++;
      }
    }
  }
  return { accepted, acceptedBelowWhole, paidUnderStake };
}

/** The relight probe of section 6, boiled down — and detecting the relight the
 *  same way section 6 now does: by the board's dot count JUMPING UP, with the
 *  probe keeping its own tally. Keyed on `boardsCleared` it would have been
 *  blind to a counter that is assigned rather than incremented, which is
 *  exactly what control 7 injects. */
function probeRelight(mod, rounds) {
  const rng = mkRng(0x4E116471);
  let relights = 0, rungMoved = 0, ownBad = 0;
  for (let i = 0; i < rounds; i++) {
    const st = mod.makeState(); st.fakeBusts = false;
    mod.commitSyncWithSeed(st, seedFrom(rng), CS0);
    let guard = 0, cleared = 0, myBoards = 0;
    while (st.phase.kind !== 'settled' && guard++ < 20000) {
      const rungBefore = st.rung, leftBefore = st.dotsLeftOnBoard, inGame = st.phase.kind === 'game';
      const v = mod.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (st.dotsLeftOnBoard <= leftBefore) continue;
      relights++; myBoards++;
      if (st.boardsCleared !== myBoards) ownBad++;
      if (inGame) {
        const want = v === 'climb' ? X.rungAfter(rungBefore, X.CLIMB) : v === 'tik' ? X.rungAfter(rungBefore, X.CUT) : rungBefore;
        if (st.rung !== want) rungMoved++;
      }
      if (++cleared >= 2) { mod.grabRope(st); break; }
    }
  }
  return { relights, rungMoved, ownBad };
}

/** The ledger identity of section 13, boiled down: play a round, cash at rung
 *  30, and ask whether the BALANCE moved by payout - wager. */
function probeLedger(mod, rounds) {
  const rng = mkRng(0x1ED6E7);
  let checked = 0, bad = 0, firstBad = '';
  for (let i = 0; i < rounds; i++) {
    const st = mod.makeState(); st.fakeBusts = false;
    const before = st.balanceLamports;
    mod.commitSyncWithSeed(st, seedFrom(rng), CS0);
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 20000) {
      if (st.phase.kind === 'game' && st.rung >= 30) { mod.grabRope(st); break; }
      const v = mod.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
    }
    if (st.phase.kind !== 'settled') continue;
    checked++;
    const moved = st.balanceLamports - before;
    const want = st.outcome.payoutLamports - st.outcome.wagerLamports;
    if (moved !== want) {
      bad++;
      if (!firstBad) firstBad = 'the balance moved ' + moved + ', the record says ' + want;
    }
  }
  return { checked, bad, firstBad };
}

/** The bet-entry bounds of section 12, boiled down: a wager twenty times the
 *  balance must be refused and must take nothing. */
function probeBetEntry(mod) {
  const st = mod.makeState(); st.fakeBusts = false;
  st.balanceLamports = 5000000n;            // 5.00
  st.wagerLamports = 100000000n;            // 100.00
  const accepted = mod.commitSyncWithSeed(st, seedFrom(mkRng(0xBE7E)), CS0);
  return { accepted: accepted === true, balance: st.balanceLamports, phase: st.phase.kind };
}

/** The fake-stream independence probe of section 3, boiled down. */
function probeFake(mod, rounds) {
  const rng = mkRng(0x5EA1ED);
  let diverged = 0, n = 0;
  for (let i = 0; i < rounds; i++) {
    const seed = seedFrom(rng);
    const off = walk(mod, seed, 'A', { grabAtRung: 150, fakeBusts: false });
    const on = walk(mod, seed, 'A', { grabAtRung: 150, fakeBusts: true });
    n++;
    if (off.trace !== on.trace) diverged++;
  }
  return { diverged, n };
}

/** The sealed-death probe of section 8, boiled down. */
function probeDeath(mod, rounds) {
  const rng = mkRng(0xDEAD5EA1);
  let dead = 0, wrongDot = 0, deadButWhole = 0;
  for (let i = 0; i < rounds; i++) {
    const st = mod.makeState(); st.fakeBusts = false;
    mod.commitSyncWithSeed(st, seedFrom(rng), CS0);
    const sealP = mod.__privateSeam(st).sealed;
    if (sealP.survivesRunup) continue;
    const sealedDot = sealP.deathDot;
    dead++;
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 3000) {
      if (mod.eatDot(st) === 'ignored') break;
      if (st.phase.kind === 'game') break;
    }
    if (st.phase.kind !== 'settled') { deadButWhole++; continue; }
    if (st.outcome.phaseAtSettle !== 'runup') deadButWhole++;
    else if (st.outcome.dotsEaten !== sealedDot) wrongDot++;
  }
  return { dead, wrongDot, deadButWhole };
}

/** THE RE-ENTRANT-SETTLE probe — SECURITY AUDIT 2026-08-27, finding 1.
 *
 * Plays a round with NO interference until the FIRST occurrence of
 * `wantEvent` (undisturbed — a listener that acted on every ordinary 'dot'
 * tick would itself re-enter `eatDot()`, which is a genuinely different,
 * NOT-in-scope question this audit does not answer; see the note at the
 * bottom). At that ONE moment, a listener tries EVERY public mutator this
 * module exports — grabRope, eatDot, eatPowerPellet, newRound,
 * forfeitRound — exactly once, then the round is left to finish on its own.
 *
 * None of those calls may ever move the balance by anything other than the
 * ONE legitimate settlement's payout - wager. Checked on the LEDGER — the
 * balance the round actually moved — never on `st.outcome`, because a
 * compromised settle() can write whatever outcome it likes and the outcome
 * record is the module reporting on itself (section 13 exists for exactly
 * this reason). The comparison value is captured FROM THE 'cashout'/'bust'
 * EVENT ITSELF, at the instant it fires, not read back off `st.outcome`
 * afterwards — one of the mutators in the arsenal is `newRound`, which
 * legitimately (and correctly) resets and NULLS `st.outcome` the moment the
 * round is 'settled', so reading it after the fact would silently skip
 * every round the arsenal's own newRound() call reset.
 *
 * `depth` stops the probe chasing its own echoes: a refused grabRope() emits
 * 'rope-not-live', which this same listener is also subscribed to, and
 * trying every mutator again from inside THAT recurses forever.
 *
 * NOT included in the everyday sweep: an adversary that acts on EVERY 'dot'
 * tick as well. `eatDot()`'s own doc comment ("SYNCHRONOUS — the caller is a
 * frame loop") does not claim safety against being re-entered from inside
 * its own emitted 'dot' event, and trying it surfaces a duplicate 'whole'
 * announcement from stacked run-up frames sharing `s.runupRung` — a real,
 * separate observation, NOT authorized for this pass (fixing it could move
 * dot-consumption order, which the brief explicitly forbids), reported
 * as a residual rather than silently patched. It never produced a ledger
 * mismatch in testing (money-safe either way) — only a presentation-layer
 * double-fire — which is why it is out of THIS gate's scope, not swept under
 * it: see BUILD-REPORT for the full note. */
function probeReentrant(mod, rounds, wantEvent) {
  const rng = mkRng(0x5EEDBEEF ^ (wantEvent.length * 977) ^ rounds);
  let hit = 0, checked = 0, bad = 0, runupDeaths = 0, gameBusts = 0, wholeEdges = 0, firstBad = '';
  for (let i = 0; i < rounds; i++) {
    const st = mod.makeState(); st.fakeBusts = false;
    const before = st.balanceLamports;
    let fired = false, depth = 0, settled = false, finalWant = 0n, finalPhase = '', finalWon = false, finalRung = -1;
    const off = mod.subscribe((s, e) => {
      if (s !== st) return;
      if (e.type === 'cashout' || e.type === 'bust') {
        settled = true;
        finalWant = s.outcome.payoutLamports - s.outcome.wagerLamports;
        finalPhase = s.outcome.phaseAtSettle; finalWon = s.outcome.won; finalRung = s.outcome.rung;
      }
      if (fired || e.type !== wantEvent) return;
      fired = true; hit++;
      if (depth > 0) return;
      depth++;
      try {
        mod.grabRope(s);
        mod.eatDot(s);
        mod.eatPowerPellet(s);
        mod.newRound(s);
        mod.forfeitRound(s);
      } finally { depth--; }
    }, st);
    mod.commitSyncWithSeed(st, seedFrom(rng), CS0);
    let guard = 0;
    while (!settled && guard++ < 5000) {
      const v = mod.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
    }
    off();
    if (!settled) continue;
    checked++;
    if (finalPhase === 'runup') runupDeaths++;
    else if (!finalWon) gameBusts++;
    else if (finalRung === 0) wholeEdges++;
    const moved = st.balanceLamports - before;
    if (moved !== finalWant) {
      bad++;
      if (!firstBad) firstBad = 'round ' + i + ': balance moved ' + moved + ', the settle event said ' + finalWant +
        ' (phaseAtSettle=' + finalPhase + ', won=' + finalWon + ')';
    }
  }
  return { hit, checked, bad, runupDeaths, gameBusts, wholeEdges, firstBad };
}

/** THE CAP-PATH double-settle — SECURITY AUDIT 2026-08-27, finding 1, the
 * instance the audit's own three did NOT name. eatDotGame's cap check emits
 * the 'dot' announcement for the capping dot BEFORE its own
 * `settle(s, true, true, false)` a few lines later — not the buster bug (a
 * 'dot' event is an ordinary, legitimate announcement, and a re-entrant grab
 * during it is a legitimate early cash-out at the same value the cap would
 * pay) — but nothing but settle()'s OWN guard stops the SUBSEQUENT forced
 * settle() from running a second time on the SAME round if a listener
 * already grabbed during that 'dot' event. Reaching rung 2438 randomly is a
 * vanishing probability, so this is driven from a state forced one climb
 * short of the cap — plain field writes on a plain object in Node, no
 * different from any other test in this file constructing a scenario, and
 * not a privacy bypass (nothing here reads the sealed tape). Same
 * settle-event-capture reasoning as probeReentrant, for the same reason
 * (the arsenal's own newRound() nulls `st.outcome` the moment it succeeds). */
function probeCapReentrant(mod, X, rounds) {
  const rng = mkRng(0xCA9D0E5 ^ rounds);
  let reached = 0, checked = 0, bad = 0, firstBad = '';
  for (let i = 0; i < rounds; i++) {
    const st = mod.makeState(); st.fakeBusts = false;
    const before = st.balanceLamports;
    mod.commitSyncWithSeed(st, seedFrom(rng), CS0);
    let g = 0;
    while (st.phase.kind === 'runup' && g++ < 4000) { if (mod.eatDot(st) === 'bust') break; }
    if (st.phase.kind !== 'game') continue;           // this seed died in the run-up; try the next
    st.rung = X.capRung() - 1;                          // one CLIMB away from the cap, forced
    let depth = 0, settled = false, finalWant = 0n, finalCapped = false, fired = false;
    const off = mod.subscribe((s, e) => {
      if (s !== st) return;
      if (e.type === 'cashout' || e.type === 'bust') {
        settled = true;
        finalWant = s.outcome.payoutLamports - s.outcome.wagerLamports;
        finalCapped = s.outcome.cappedOut;
      }
      /* Trigger on the CONTENT of the announcement, not its type: the
       * capping dot's own 'dot' event is the one that matters (`e.rung`
       * already carries the capped value — set before this emit). `newRound`
       * is deliberately NOT in this arsenal: it resets `s.rung` to 0, and
       * eatDotGame's cap check RE-READS `s.rung` after the emit returns —
       * so a newRound() fired from in here would silently DEFUSE the very
       * second settle() call this probe exists to catch, proving nothing
       * about the guard and everything about newRound's own (correct, and
       * separately exercised in probeReentrant) reset behaviour instead. */
      if (fired || !(e.type === 'dot' && e.rung >= X.capRung())) return;
      fired = true;
      if (depth > 0) return;
      depth++;
      try { mod.grabRope(s); mod.eatDot(s); mod.forfeitRound(s); }
      finally { depth--; }
    }, st);
    let g2 = 0;
    while (!settled && g2++ < 50) { if (mod.eatDot(st) === 'ignored') break; }
    off();
    if (!settled) continue;
    checked++;
    if (fired || finalCapped) reached++;
    const moved = st.balanceLamports - before;
    if (moved !== finalWant) {
      bad++;
      if (!firstBad) firstBad = 'round ' + i + ': balance moved ' + moved + ', the settle event said ' + finalWant +
        ' (cappedOut=' + finalCapped + ')';
    }
  }
  return { reached, checked, bad, firstBad };
}

const controls = [];

/* CONTROL 1 — let the rope pay in the run-up, at the run-up meter. This is
 * exactly the 0.23x dot-10 trap Tim closed, put back. */
control('10a CONTROL 1: letting the rope pay in the run-up turns section 4 red',
  [["function ropeIsLive(s) { return s.rope.dropped && s.phase.kind === 'game'; }",
    'function ropeIsLive(s) { return s.rope.dropped; }'],
   ['var mulBps = won ? XL.multiplierBps(s.rung) : 0n;',
    "var mulBps = won ? (s.phase.kind === 'runup' ? XL.runupValueBps(s.runupRung) : XL.multiplierBps(s.rung)) : 0n;"]],
  (mod) => probeRope(mod, S(300, 12)),
  (r) => r.acceptedBelowWhole > 0 || r.paidUnderStake > 0,
  (r) => r.acceptedBelowWhole + ' grabs accepted below 1.00x, ' + r.paidUnderStake +
         ' of them paid less than the stake (of ' + r.accepted + ' accepted)');

/* CONTROL 2 — the relight resets the rung. */
control('10b CONTROL 2: making the relight reset the rung turns section 6 red',
  [['s.pelletsEatenThisBoard = 0;\n    emit(s, {',
    's.pelletsEatenThisBoard = 0;\n    s.rung = 0;\n    emit(s, {']],
  (mod) => probeRelight(mod, S(20000, 800)),
  (r) => r.rungMoved > 0,
  (r) => r.rungMoved + ' of ' + r.relights + ' relights moved the rung');

/* CONTROL 3 — a fake bust advances the real dot counter. */
control('10c CONTROL 3: letting a fake bust touch the dot counter turns section 3 red',
  [['var u = tapeTake(P.tape.fake, P.seed);\n    if (u === null) return;',
    'var u = tapeTake(P.tape.fake, P.seed);\n    tapeTake(P.tape.dot, P.seed);\n    if (u === null) return;']],
  (mod) => probeFake(mod, S(200, 12)),
  (r) => r.diverged > 0,
  (r) => r.diverged + ' of ' + r.n + ' seeds settled differently with fakes on');

/* CONTROL 4 — the sealed death fires one dot late. */
control('10d CONTROL 4: firing the sealed death one dot late turns section 8 red',
  [['if (!P.sealed.survivesRunup && s.dotsEaten === P.sealed.deathDot) {',
    'if (!P.sealed.survivesRunup && s.dotsEaten === P.sealed.deathDot + 1) {']],
  (mod) => probeDeath(mod, S(60000, 3000)),
  (r) => r.wrongDot > 0 || r.deadButWhole > 0,
  (r) => r.wrongDot + ' deaths on the wrong dot and ' + r.deadButWhole +
         ' sealed-dead rounds that got whole anyway, of ' + r.dead + ' sealed deaths');

/* CONTROL 5 — THE BLOCKER, put back in. settle() credits the balance twice on
 * every win EXCEPT the cap, so section 7's single forced-round reconciliation
 * stays green and only the ledger can see it. This is verbatim the mutation
 * that walked past all 51 of this file's old assertions. */
control('10e CONTROL 5: a settle that credits the balance twice on a rope grab turns sections 9 and 13 red',
  [['s.balanceLamports += payout;', 's.balanceLamports += cappedOut ? payout : payout * 2n;']],
  (mod) => probeLedger(mod, S(20000, 800)),
  (r) => r.bad > 0,
  (r) => r.bad + ' of ' + r.checked + ' settled rounds moved the balance by something other than payout - wager' +
         (r.firstBad ? '   ' + r.firstBad : ''));

/* CONTROL 6 — the bet-entry bound that had no test at all. */
control('10f CONTROL 6: letting commit accept a wager bigger than the balance turns section 12 red',
  [['s.wagerLamports >= MIN_WAGER && s.wagerLamports <= s.balanceLamports;',
    's.wagerLamports >= MIN_WAGER;']],
  (mod) => probeBetEntry(mod),
  (r) => r.accepted || r.balance < 0n,
  (r) => 'a 100.00 wager on a 5.00 balance was ' + (r.accepted ? 'ACCEPTED' : 'refused') +
         ', leaving the balance at ' + r.balance + ' and the phase at ' + r.phase);

/* CONTROL 7 — the relight counter assigned instead of incremented. Under the
 * OLD detector, which asked `boardsCleared` whether a relight had happened,
 * this control could not go red: it hid every relight after the first. */
control('10g CONTROL 7: assigning the relight counter instead of incrementing it turns section 6 red',
  [['s.boardsCleared += 1;', 's.boardsCleared = 1;']],
  (mod) => probeRelight(mod, S(20000, 800)),
  (r) => r.ownBad > 0,
  (r) => r.ownBad + ' of ' + r.relights + ' observed relights disagreed with the probe\'s own tally');

/* CONTROL 8 — SECURITY AUDIT 2026-08-27, finding 1, restored whole. Reverts
 * BOTH halves of the fix at once: the buster-before-settle order at the
 * exploitable call site AND settle()'s own re-entrancy guard. Reverting only
 * the order (with the guard still standing) does NOT reproduce a
 * LEDGER-VISIBLE defect here — the guard alone already refuses the module's
 * own second settle() call, leaving a single, internally self-consistent
 * (if economically wrong) settlement behind; only reverting BOTH reproduces
 * the historically-measured signature: two settle() calls actually run, and
 * the balance keeps a win while the final record says lost. That is exactly
 * why both are shipped — see the comment beside settle()'s guard. */
control('10h CONTROL 8: restoring the old buster-before-settle order AND removing settle()\'s re-entrancy guard turns section 15 red',
  [["      settle(s, false, false, false);\n      emit(s, { type: 'buster', fake: false, dot: s.dotsEaten });\n      return 'bust';\n    }\n\n    s.rung = XL.rungAfter(s.rung, o);",
    "      emit(s, { type: 'buster', fake: false, dot: s.dotsEaten });\n      settle(s, false, false, false);\n      return 'bust';\n    }\n\n    s.rung = XL.rungAfter(s.rung, o);"],
   ["if (s.phase.kind !== 'runup' && s.phase.kind !== 'game') return false;\n", '']],
  (mod) => probeReentrant(mod, S(4000, 400), 'buster'),
  (r) => r.bad > 0,
  (r) => r.bad + ' of ' + r.checked + ' re-entrant rounds moved the balance by something other than the settlement they recorded' +
         (r.firstBad ? '   ' + r.firstBad : ''));

/* CONTROL 9 — SECURITY AUDIT 2026-08-27, finding 1, the instance the audit's
 * own three did not name. Removes ONLY settle()'s guard, leaving the buster
 * reorder intact — proving the guard is independently load-bearing, not
 * merely redundant with the reorder, via the 5000x cap's own forced settle()
 * (js/xlround.js, eatDotGame's cap check), which is a SEPARATE call site the
 * reorder does nothing for. */
control('10i CONTROL 9: removing ONLY settle()\'s re-entrancy guard turns section 15 red at the 5000x cap',
  [["if (s.phase.kind !== 'runup' && s.phase.kind !== 'game') return false;\n", '']],
  (mod) => probeCapReentrant(mod, X, S(1500, 150)),
  (r) => r.bad > 0,
  (r) => r.bad + ' of ' + r.checked + ' forced-cap rounds moved the balance by something other than the settlement they recorded, of ' +
         r.reached + ' reaching the capping dot' + (r.firstBad ? '   ' + r.firstBad : ''));

ok('10z all nine controls went red', controls.length === 9 && controls.every(Boolean),
   controls.filter(Boolean).length + '/' + controls.length + ' red, ' + controls.length + '/9 ran',
   'a control that injects nothing — the session-20 dud, and a GATE defect rather than a control defect');

/* ────────────────────────────────────────────────────────────────────────────
 * 11 · THE MODULE ITSELF
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 11 . THE MODULE ITSELF ============\n');

section('11abcd', () => {
  const hits = [];
  for (const t of ['Math.random', 'Date.now', 'performance.now', 'parseFloat', 'eval(', 'require(', 'setTimeout']) {
    if (XLROUND_SRC.indexOf(t) >= 0) hits.push(t);
  }
  ok('11a no Math.random / Date.now / performance.now / parseFloat / eval / setTimeout in the module',
     hits.length === 0, hits.join(' '),
     'a rate or a threshold that reads the clock, or a draw the seed does not decide');
  /* block comments, then EVERY line comment — including trailing ones, which is
   * where the module writes "// 1000.00" beside a lamport constant. A stripper
   * that only took full-line comments would report those as float literals and
   * a reader would learn to ignore this check. */
  const code = XLROUND_SRC.replace(/\/\*[^]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const decim = code.match(/[^A-Za-z0-9_.$]\d+\.\d+/g) || [];
  ok('11b no decimal float literal anywhere in the code (comments stripped)',
     decim.length === 0, JSON.stringify(decim.slice(0, 6)),
     'an IEEE-754 constant creeping into a path a payout can see');
  let threw = false;
  try { M.selfCheck(); } catch (e) { threw = true; }
  ok('11c the module\'s own load-time selfCheck is green', !threw, '',
     'the ring, the rope bucketing, the tag widths or the tape window drifting');
  /* and it is breakable */
  let brokeOnRing = false;
  try {
    const bad = loadRound(mutate(XLROUND_SRC, [['[55,28]\n  ];', '[55,27]\n  ];']]));
    void bad;
  } catch (e) { brokeOnRing = true; }
  ok('11d ...and it throws when one ring cell is moved off the border', brokeOnRing, '',
     'a selfCheck that reads its answers back off the same array it is checking');
});

await asyncSection('11e', async () => {
  /* 11e — SPEC SECTION 6 SAYS `_qa-rgc5.mjs` "must stay green", and this gate
   * never once invoked it. "Green" was a claim about a file nobody ran, which
   * is the same defect class as an assertion nobody can name a failure mode
   * for. So run it from here.
   *
   * It renders through headless Chrome, which refuses file:// URLs, so this
   * starts the repo's own static server on a port derived from THIS process's
   * pid — a parallel mutation sweep runs twenty of these at once and must not
   * collide — waits for it to listen, runs the probe into a scratch directory
   * (never over shots-death/), and kills the ONE pid it started.
   *
   * A probe that cannot run is a RED LINE, never a skip. A skip is green by
   * absence, and green by absence is what this whole file exists to kill. */
  const port = 5300 + (process.pid % 400);
  const out = pathJoin(tmpdir(), 'swoobah-rgc5-' + process.pid);
  let srv = null, verdict = '', code = -1, why = '';
  try {
    srv = spawn(process.execPath, ['serve.mjs', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
    await new Promise((res, rej) => {
      let done = false;
      const finish = (fn, arg) => { if (!done) { done = true; clearTimeout(timer); fn(arg); } };
      const timer = setTimeout(() => finish(rej, new Error('serve.mjs did not listen on port ' + port + ' within 15s')), 15000);
      srv.stdout.on('data', (d) => { if (String(d).indexOf(':' + port + '/') >= 0) finish(res); });
      srv.stderr.on('data', (d) => finish(rej, new Error('serve.mjs: ' + String(d).trim().split('\n')[0].slice(0, 160))));
      srv.on('error', (e) => finish(rej, e));
      srv.on('exit', (c) => finish(rej, new Error('serve.mjs exited with ' + c + ' before listening')));
    });
    const r = spawnSync(process.execPath, ['_qa-rgc5.mjs', String(port), out], { encoding: 'utf8', timeout: 300000 });
    code = r.status === null ? -1 : r.status;
    const text = (r.stdout || '') + (r.stderr || '');
    const m = /VERDICT:\s*(PASS|FAIL)/.exec(text);
    verdict = m ? m[1] : '';
    if (!verdict) {
      why = 'no VERDICT line — tail: ' +
        text.trim().split('\n').slice(-3).join(' | ').slice(0, 220);
    }
  } catch (e) {
    why = (e && e.message) ? e.message : String(e);
  } finally {
    /* kill ONLY the pid this gate started, never by name */
    if (srv && srv.pid) { try { srv.kill(); } catch (e) { void e; } }
  }
  ok('11e the RG-C5 render-equivalence probe (_qa-rgc5.mjs) is green, run from here on port ' + port,
     code === 0 && verdict === 'PASS',
     'exit ' + code + ', verdict ' + (verdict || '(none)') + (why ? '   ' + why : ''),
     'the death animation reading the rung, the stake or the streak — and equally red, the probe being unrunnable at all: spec section 6 requires it to stay green, and a probe nobody runs is not green, it is unmeasured');
});

section('11-session', () => {
  /* the shape of a real session, for the record */
  const rng = mkRng(0x5E5510);
  const N = S(60000, 2000);
  let dieRunup = 0, whole = 0, dieGame = 0, capped = 0;
  const wholeAt = [], dots = [], boards = [];
  for (let i = 0; i < N; i++) {
    const st = BAT.makeState(); st.fakeBusts = false;
    const balanceBefore = st.balanceLamports;
    BAT.commitSyncWithSeed(st, seedFrom(rng), CS0);
    let wasWhole = false, guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 200000) {
      const v = BAT.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (v === 'whole') { wasWhole = true; wholeAt.push(st.dotsEaten); }
    }
    /* the never-cash session is the only place the CAP is reached naturally,
     * so it is where the ledger gets its natural cap reconciliations */
    if (st.phase.kind === 'settled') ledger('session', st, balanceBefore);
    if (!wasWhole) dieRunup++;
    else { whole++; if (st.outcome.cappedOut) capped++; else dieGame++; }
    dots.push(st.outcome.dotsEaten); boards.push(st.outcome.boardsCleared);
  }
  wholeAt.sort((a, b) => a - b); dots.sort((a, b) => a - b); boards.sort((a, b) => a - b);
  const q = (a, p) => a[Math.floor(a.length * p)];
  say('   a real session in the RELIGHT world (never cash, ' + N.toLocaleString('en-US') + ' rounds):');
  say('     dies in the run-up      ' + (dieRunup / N * 100).toFixed(2) + '%   <- the entire house edge');
  say('     becomes whole           ' + (whole / N * 100).toFixed(2) + '%   median on dot ' + q(wholeAt, 0.5) +
      ', p90 dot ' + q(wholeAt, 0.9));
  say('     ...and then busts       ' + (dieGame / N * 100).toFixed(2) + '%   median ' + q(dots, 0.5) +
      ' dots, p90 ' + q(dots, 0.9) + ', longest ' + dots[dots.length - 1]);
  say('     boards relit            median ' + q(boards, 0.5) + ', p90 ' + q(boards, 0.9) +
      ', most ' + boards[boards.length - 1]);
  say('     hit the 5000x cap       ' + capped + ' of ' + N.toLocaleString('en-US'));
  say('   (with the relight there is no board limit, so riding forever is a lottery ticket:');
  say('    its EV is still 0.96 but its variance is enormous — which is why every row in');
  say('    section 9 has a stopping rule, and why "never cash" is not one of them.)');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 12 · BET ENTRY REFUSES WHAT IT MUST
 *
 * There was no bet-entry test in this file at all. An independent verifier
 * dropped `wager <= balance` from canCommit and walked past every one of the
 * 51 assertions, at 2,000 rounds AND at 20,000: balance 5.00, wager 100.00,
 * "commit accepted: true, balance -95000000, phase runup". The shipped module
 * refuses correctly — it always did — but nothing here could tell.
 *
 * Every refusal below is checked three ways: commit returned false, the
 * balance did not move ONE LAMPORT, and the phase is still bet-entry. And
 * every refusal is paired with an acceptance one lamport away, because a
 * canCommit that refused everything would pass a refusal-only test while
 * making the game unplayable.
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 12 . BET ENTRY ============\n');

section('12', () => {
  const seed = seedFrom(mkRng(0xBE7));
  const fresh = () => { const st = M.makeState(); st.fakeBusts = false; return st; };
  const tryCommit = (st) => {
    const before = st.balanceLamports;
    let accepted = null, threw = '';
    try { accepted = M.commitSyncWithSeed(st, seed, CS0); }
    catch (e) { threw = (e && e.message) ? e.message : String(e); }
    return { accepted, threw, before, after: st.balanceLamports, phase: st.phase.kind };
  };

  /* ── 12a · the refusals ─────────────────────────────────────────────────── */
  const bad = [
    ['wager one lamport over the balance', (st) => { st.balanceLamports = 5000000n; st.wagerLamports = 5000001n; }],
    ['wager twenty times the balance (5.00 vs 100.00)', (st) => { st.balanceLamports = 5000000n; st.wagerLamports = 100000000n; }],
    ['wager one lamport under MIN_WAGER', (st) => { st.wagerLamports = M.MIN_WAGER - 1n; }],
    ['wager zero', (st) => { st.wagerLamports = 0n; }],
    ['wager negative', (st) => { st.wagerLamports = -10000000n; }],
    ['wager a Number, not a BigInt', (st) => { st.wagerLamports = 10000000; }],
    ['wager a string', (st) => { st.wagerLamports = '10000000'; }],
    ['wager null', (st) => { st.wagerLamports = null; }],
    ['wager undefined', (st) => { st.wagerLamports = undefined; }],
    ['wager NaN', (st) => { st.wagerLamports = NaN; }],
    ['wager Infinity', (st) => { st.wagerLamports = Infinity; }],
    ['an empty balance', (st) => { st.balanceLamports = 0n; }],
    ['a negative balance', (st) => { st.balanceLamports = -1n; }],
  ];
  let refused = 0, tookMoney = 0, movedPhase = 0, threwCount = 0, firstBad = '';
  for (const [label, setup] of bad) {
    const st = fresh(); setup(st);
    const r = tryCommit(st);
    if (r.threw) { threwCount++; if (!firstBad) firstBad = label + ' THREW: ' + r.threw; continue; }
    if (r.accepted === false) refused++;
    else if (!firstBad) firstBad = label + ' WAS ACCEPTED';
    if (r.after !== r.before) { tookMoney++; if (!firstBad) firstBad = label + ' moved the balance to ' + r.after; }
    if (r.phase !== 'bet-entry') { movedPhase++; if (!firstBad) firstBad = label + ' left the phase at ' + r.phase; }
  }
  ok('12a all ' + bad.length + ' illegal bets are refused, take no money, and leave the phase at bet-entry',
     refused === bad.length && tookMoney === 0 && movedPhase === 0 && threwCount === 0,
     refused + '/' + bad.length + ' refused, ' + tookMoney + ' moved the balance, ' + movedPhase +
     ' moved the phase, ' + threwCount + ' threw' + (firstBad ? '   first: ' + firstBad : ''),
     'DROPPING `wager <= balance` FROM canCommit — control 6. A verifier did exactly that and walked past all 51 of this file\'s other assertions: a 100.00 wager on a 5.00 balance was accepted and the balance went to -95.00, and the round played on as if nothing had happened.');

  /* ── 12b · and the legal ones are accepted, else 12a is vacuous ─────────── */
  const good = [
    ['the default wager', (st) => {}, null],
    ['exactly MIN_WAGER', (st) => { st.wagerLamports = M.MIN_WAGER; }, null],
    ['a wager exactly equal to the balance', (st) => { st.balanceLamports = 25000000n; st.wagerLamports = 25000000n; }, null],
  ].concat(M.WAGER_PRESETS.map((w, i) => ['preset ' + i + ' (' + w + ')', (st) => { st.wagerLamports = w; }, null]));
  let accepted = 0, wrongDebit = 0, wrongPhase = 0, wentNegative = 0, firstGood = '';
  for (const [label, setup] of good) {
    const st = fresh(); setup(st);
    const wager = st.wagerLamports;
    const r = tryCommit(st);
    if (r.accepted === true) accepted++;
    else if (!firstGood) firstGood = label + ' was REFUSED' + (r.threw ? ' (threw: ' + r.threw + ')' : '');
    if (r.after !== r.before - wager) { wrongDebit++; if (!firstGood) firstGood = label + ' debited ' + (r.before - r.after) + ', not ' + wager; }
    if (r.phase !== 'runup') { wrongPhase++; if (!firstGood) firstGood = label + ' left the phase at ' + r.phase; }
    if (r.after < 0n) { wentNegative++; if (!firstGood) firstGood = label + ' drove the balance to ' + r.after; }
  }
  ok('12b ...and all ' + good.length + ' legal bets ARE accepted, debit exactly the wager and open the run-up',
     accepted === good.length && wrongDebit === 0 && wrongPhase === 0 && wentNegative === 0,
     accepted + '/' + good.length + ' accepted, ' + wrongDebit + ' debited the wrong amount, ' +
     wrongPhase + ' ended in the wrong phase, ' + wentNegative + ' went negative' +
     (firstGood ? '   first: ' + firstGood : ''),
     'a canCommit that refuses everything, which would make 12a pass on an unplayable game — or a commit that debits something other than the stake');

  /* ── 12c · a bet cannot be placed twice on one round ────────────────────── */
  let doubleBet = 0, doubleTook = 0, reopened = false, firstDouble = '';
  const probedPhases = [];
  {
    const st = fresh();
    const opened = M.commitSyncWithSeed(st, seed, CS0);
    if (opened !== true) firstDouble = 'the round would not open at all';
    for (const when of ['runup', 'game', 'settled']) {
      if (when === 'game') { let g = 0; while (st.phase.kind === 'runup' && g++ < 5000) { const v = M.eatDot(st); if (v === 'bust' || v === 'ignored') break; } }
      if (when === 'settled' && st.phase.kind === 'game') M.grabRope(st);
      if (st.phase.kind !== when) continue;          // this seed died first; the other two still test
      probedPhases.push(when);
      const before = st.balanceLamports;
      let again = null;
      try { again = M.commitSyncWithSeed(st, seed, CS0); } catch (e) { again = 'threw: ' + e.message; }
      if (again !== false) { doubleBet++; if (!firstDouble) firstDouble = 'a second bet was accepted in phase ' + when + ' (' + again + ')'; }
      if (st.balanceLamports !== before) { doubleTook++; if (!firstDouble) firstDouble = 'a refused second bet in phase ' + when + ' still took ' + (before - st.balanceLamports); }
    }
    /* and the refusal is about the PHASE, not a one-shot latch */
    M.newRound(st);
    st.balanceLamports = M.INITIAL_BALANCE; st.wagerLamports = M.DEFAULT_WAGER;
    reopened = M.commitSyncWithSeed(st, seed, CS0) === true;
  }
  ok('12c a second bet on a live or settled round is refused and takes nothing, and newRound reopens it',
     doubleBet === 0 && doubleTook === 0 && reopened && probedPhases.length >= 2,
     doubleBet + ' second bets accepted, ' + doubleTook + ' of them took money, reopened after newRound: ' +
     reopened + '; phases actually probed: ' + (probedPhases.join(',') || 'NONE') +
     (probedPhases.length >= 2 ? '' : '   <- THE ROUND NEVER REACHED ENOUGH PHASES TO PROVE ANYTHING') +
     (firstDouble ? '   ' + firstDouble : ''),
     'a commit that only looks at the wager and not the phase — which would debit a second stake onto a round already running, or resurrect a settled one. Also red if the seed died so early that fewer than two phases were reached, because then nothing was probed.');

  /* ── 12d · no bet attempt can PUSH the balance below zero ───────────────── */
  let neg = 0, worst = null;
  for (const [, setup] of bad.concat(good)) {
    const st = fresh(); setup(st);
    const before = st.balanceLamports;
    try { M.commitSyncWithSeed(st, seed, CS0); } catch (e) { void e; }
    const after = st.balanceLamports;
    /* only a balance the COMMIT drove under zero counts — one of the cases
     * deliberately starts at -1 to prove a rotten balance is refused, and
     * counting that as a failure would be the gate marking its own setup */
    if (typeof before === 'bigint' && before >= 0n && typeof after === 'bigint' && after < 0n) {
      neg++; if (worst === null || after < worst) worst = after;
    }
  }
  ok('12d not one of the ' + (bad.length + good.length) + ' bet attempts could drive a good balance below zero',
     neg === 0, neg + ' were driven negative' + (worst !== null ? ', worst ' + worst : ''),
     'a bounds check that lets the house lend the player their own stake — verbatim the verifier\'s finding: balance 5.00, wager 100.00, accepted, balance -95.00');

  /* ── 12e · the bounds the module PUBLISHES are the bounds it ENFORCES ───── */
  const probe = (balance, wager) => {
    const st = fresh(); st.balanceLamports = balance; st.wagerLamports = wager;
    let r = null; try { r = M.commitSyncWithSeed(st, seed, CS0); } catch (e) { r = 'threw'; }
    return r === true;
  };
  const B = M.INITIAL_BALANCE;
  const pairs = [
    ['MIN_WAGER - 1 refused', !probe(B, M.MIN_WAGER - 1n)],
    ['MIN_WAGER accepted', probe(B, M.MIN_WAGER)],
    ['wager === balance accepted', probe(50000000n, 50000000n)],
    ['balance + 1 refused', !probe(50000000n, 50000001n)],
    ['DEFAULT_WAGER accepted at INITIAL_BALANCE', probe(B, M.DEFAULT_WAGER)],
  ];
  const brokenPair = pairs.filter(p => !p[1]).map(p => p[0]);
  ok('12e the wager bounds the module publishes (MIN_WAGER, the presets, INITIAL_BALANCE) are exactly the ones commit enforces',
     brokenPair.length === 0, brokenPair.length ? 'broken: ' + brokenPair.join('; ') : pairs.length + ' boundary pairs, both sides each',
     'the published constants and the enforced ones drifting apart — a UI that offers a bet the engine will refuse, or worse, one it should refuse and does not');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 14 · THE SURFACE AROUND THE MONEY
 *
 * The payout held on 502,310 settled rounds across five harnesses with zero
 * violations, and every finding an orchestrator sweep returned was here
 * instead: the export was writable, the published client seed reached no
 * derivation, the seed and the whole sealed outcome were readable mid-round,
 * and the 'dot' event changed scale on the beat that matters most. None of
 * those is a payout defect and all four are shipping defects, which is exactly
 * why a battery that only measures RTP cannot see them.
 *
 * Every assertion below is written the same way: attempt the ATTACK, and
 * require it to fail. `Object.isFrozen` is not evidence — a write that throws
 * is.
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 14 . THE SURFACE — freeze, privacy, the meter, the listeners ============\n');

section('14ab', () => {
  /* 14a — THE FREEZE BITES.
   *
   * Measured before the fix, on the shipped module: Object.isFrozen(SwoobahXL)
   * was true and Object.isFrozen(SwoobahXLRound) was false — the two siblings
   * disagreed and nobody chose that. `R.eatDot = ...` TOOK; the round then ran
   * on the replacement. And one assignment to the exported LEGAL_ROPE hung the
   * rope off the board: ropeCellForDraw(0n) returned [999,999] and 6 of 800
   * real committed rounds landed on the poisoned cell, with the module's own
   * selfCheck long since green and nothing to re-run it. */
  const attempts = [
    ['replace eatDot', () => { M.eatDot = function () { return 'ignored'; }; }],
    ['replace grabRope', () => { M.grabRope = function () { return true; }; }],
    ['replace the whole ring', () => { M.LEGAL_ROPE = [[9, 9]]; }],
    ['poison ring cell 0', () => { M.LEGAL_ROPE[0] = [999, 999]; }],
    ['poison ring cell 0, one bracket deeper', () => { M.LEGAL_ROPE[0][0] = 999; }],
    ['poison a tunnel mouth', () => { M.TUNNEL_MOUTHS[0] = [999, 999]; }],
    ['poison a wager preset', () => { M.WAGER_PRESETS[0] = 1n; }],
    ['add a new export', () => { M.__backdoor = 1; }],
    /* delete an export that EXISTS. Deleting a name that was never there
     * returns true without throwing even in strict mode, so `delete M.notAKey`
     * is a control that cannot fail — the check would be on the typo. */
    ['delete an export', () => { delete M.eatDot; }],
  ];
  const survived = [];
  let threw = 0;
  for (const [label, fn] of attempts) {
    try { fn(); survived.push(label); } catch (e) { threw++; }
  }
  /* and the live money path still answers what it answered before */
  const cell0 = M.ropeCellForDraw(0n);
  const cellTop = M.ropeCellForDraw(X.U_DEN - 1n);
  const ringIntact = cell0[0] === 1 && cell0[1] === 0 && cellTop[0] === 55 && cellTop[1] === 28 &&
                     M.LEGAL_ROPE.length === 154 && M.TUNNEL_MOUTHS[0][0] === 0 &&
                     M.WAGER_PRESETS[0] === 1000000n && M.__backdoor === undefined;
  ok('14a all ' + attempts.length + ' attempts to poison the frozen export THREW, and the ring still answers ' +
     JSON.stringify(cell0) + ' for u=0',
     threw === attempts.length && ringIntact && Object.isFrozen(M),
     threw + '/' + attempts.length + ' threw' + (survived.length ? '   SURVIVED: ' + survived.join(', ') : '') +
     '   isFrozen ' + Object.isFrozen(M) + ', ring ' + (ringIntact ? 'intact' : 'POISONED — ropeCellForDraw(0) = ' + JSON.stringify(cell0)),
     'THE EXPORT BEING WRITABLE, which it was until 2026-08-25 while its sibling js/xlmath.js had been frozen since session 21. isFrozen alone is not this assertion: a shallow freeze leaves LEGAL_ROPE[0][0] open, and ropeCellForDraw reads exactly that.');

  /* 14b — AND THE FREEZE DID NOT COST THE SEAM.
   *
   * The obvious worry about freezing an export is that the harness hooks go
   * with it. They do not, and the reason is worth stating: __installSyncDigest
   * mutates a CLOSURE variable, not a property of the exported object, so
   * freezing the object cannot reach it. This assertion is what turns that from
   * an argument into a measurement — and every other assertion in this file
   * depends on it, because they all run on the installed digest. */
  let cleared = false, reinstalled = false, stillPlays = false, seamThrew = '';
  try {
    M.__clearSyncDigest();
    cleared = M.__syncDigestInstalled() === false;
    M.__installSyncDigest(REAL_SHA);
    reinstalled = M.__syncDigestInstalled() === true;
    const st = M.makeState(); st.fakeBusts = false;
    stillPlays = M.commitSyncWithSeed(st, seedFrom(mkRng(0xF0F0)), CS0) === true &&
                 ['runup-climb', 'runup-tik', 'bust'].indexOf(M.eatDot(st)) >= 0;
  } catch (e) { seamThrew = (e && e.message) ? e.message : String(e); }
  M.__installSyncDigest(REAL_SHA);
  ok('14b the digest seam still installs THROUGH the freeze — it mutates a closure, not a property',
     cleared && reinstalled && stillPlays && !seamThrew,
     'cleared ' + cleared + ', reinstalled ' + reinstalled + ', a round still plays ' + stillPlays +
     (seamThrew ? '   THREW: ' + seamThrew : ''),
     'a freeze that took the harness hooks with it — which would make every other assertion in this file unrunnable, and is the reason freezing an export is usually put off');
});

section('14cd', () => {
  /* 14c — THE SEED AND THE SEAL ARE NOT REACHABLE MID-ROUND.
   *
   * Measured before the fix: `serverSeedHex` was published in `audit` AT COMMIT
   * rather than at settle, the raw seed bytes sat on `state.seed`, and
   * `state.sealed` carried survivesRunup / deathDot / ropeCell in plain text.
   * 40 of 40 rounds were solved from mid-round state alone.
   *
   * The test is a SEARCH, not a field check: walk everything reachable from the
   * state object and look for the secrets by VALUE. A field check only finds
   * the leak you already thought of. */
  const seed = seedFrom(mkRng(0x5EC2E7));
  const st = M.makeState(); st.fakeBusts = false;
  M.commitSyncWithSeed(st, seed, CS0);
  const P = M.__privateSeam(st);
  const seedHex = Buffer.from(seed).toString('hex');
  const secrets = [seedHex, String(P.sealed.deathDot), String(P.sealed.survivesRunup)];
  void secrets;

  /* walk the public state to a bounded depth, collecting scalars and arrays */
  const seen = new Set();
  const found = [];
  (function walkObj(o, path, depth) {
    if (o === null || o === undefined || depth > 6) return;
    if (typeof o === 'object') {
      if (seen.has(o)) return;
      seen.add(o);
      if (ArrayBuffer.isView(o)) {
        const hex = Buffer.from(o.buffer, o.byteOffset, o.byteLength).toString('hex');
        if (hex === seedHex) found.push(path + ' IS THE SERVER SEED');
        return;
      }
      for (const k of Object.keys(o)) walkObj(o[k], path + '.' + k, depth + 1);
      return;
    }
    if (typeof o === 'string' && o.length >= 16 && seedHex.indexOf(o) >= 0) found.push(path + ' = ' + o);
  })(st, 'state', 0);

  /* the three sealed decisions must not be legible either */
  let dots = 0;
  while (st.phase.kind === 'runup' && dots++ < 5) M.eatDot(st);
  const midAudit = st.audit.serverSeedHex;
  const sealedOnState = st.sealed !== undefined || st.seed !== undefined || st.tape !== undefined;
  /* and the seam itself is refused where a document exists */
  let browserSeamRefused = false;
  try {
    const browserish = loadRound(XLROUND_SRC, { document: {} });
    browserish.__privateSeam(browserish.makeState());
  } catch (e) { browserSeamRefused = true; }
  /* ...and the reveal DOES arrive at settle, or the commitment is unverifiable */
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 20000) {
    const v = M.eatDot(st);
    if (v === 'ignored' || v === 'stall') break;
    if (st.phase.kind === 'game') { M.grabRope(st); break; }
  }
  const revealed = st.audit.serverSeedHex === seedHex && st.outcome.serverSeedHex === seedHex;
  const hashOk = st.outcome.serverSeedHashHex === Buffer.from(REAL_SHA(seed)).toString('hex');

  ok('14c mid-round the state carries NO seed, NO tape and NO seal — and the reveal lands at settle, hashing to the published commitment',
     found.length === 0 && midAudit === null && !sealedOnState && browserSeamRefused && revealed && hashOk,
     found.length + ' leaks found' + (found.length ? ': ' + found.slice(0, 3).join(' | ') : '') +
     '; audit.serverSeedHex mid-round ' + JSON.stringify(midAudit) +
     ', sealed/seed/tape on the state ' + sealedOnState +
     ', the browser seam refused ' + browserSeamRefused +
     ', revealed at settle ' + revealed + ', SHA-256(seed) === the published hash ' + hashOk,
     'THE SEED OR THE SEAL BEING READABLE WHILE THE ROUND RUNS. It was: serverSeedHex was published at COMMIT, the raw bytes sat on state.seed and state.sealed held survivesRunup / deathDot / ropeCell, and 40 of 40 rounds were solved from mid-round state. Equally red the other way: a seed that is never revealed makes the commitment unverifiable, so the settle-time reveal is asserted here too.');

  /* 14d — THE ATTACK ITSELF, run twice.
   *
   * A field-by-field privacy check is a check on the fields somebody thought
   * of. This is the actual exploit: predict the next fake Buster before it
   * fires. It is run with the secret (the CONTROL — it must succeed, or the
   * attack is not a real attack and 14c proves nothing) and then from public
   * state only (it must fail).
   *
   * The fake Buster is the target because it is the one this costs. A fake that
   * can be recognised in advance is not a scare — and a real Buster whose twin
   * is legible is not frightening either, which is the whole near-miss Tim
   * asked for. */
  const attack = (withSecret) => {
    /* One round is a couple of fakes at 2% a dot. The attack runs over a fixed
     * set of seeds until it has a real sample — "0 of 2" would be a claim about
     * luck, not about privacy. */
    const rng = mkRng(0xA77AC5);
    let firedAll = 0, predictedAll = 0, hitAll = 0, rounds = 0;
    while (firedAll < 40 && rounds < 60) {
      rounds++;
      const r = attackOne(withSecret, seedFrom(rng));
      firedAll += r.fired; predictedAll += r.predicted; hitAll += r.hit;
    }
    return { fired: firedAll, predicted: predictedAll, hit: hitAll, rounds };
  };
  const attackOne = (withSecret, aSeed) => {
    const a = M.makeState();
    a.fakeBusts = true;
    M.commitSyncWithSeed(a, aSeed, CS0);
    const fired = [], predicted = [];
    const off = M.subscribe((s, e) => { if (e.type === 'buster' && e.fake) fired.push(e.dot); }, a);
    let g = 0;
    while (a.phase.kind !== 'settled' && g++ < 1200) {
      /* THE PREDICTION, made BEFORE the dot is eaten. With the secret it reads
       * the private tape's next fake draw; without it, it has only what a page
       * can see, and the honest answer from public state is a guess. */
      let willFire = false;
      if (withSecret) {
        const pr = M.__privateSeam(a);
        const i = pr.tape.fake.taken + 1;
        const d = REAL_SHA(M.prfInput(pr.seed, pr.clientSeed, M.TAG_FAKE, i));
        const u = BigInt(((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0);
        willFire = u * M.FAKE_BUST_DEN < M.FAKE_BUST_NUM * X.U_DEN;
      } else {
        /* everything a page has: the audit, the meter, the board, the history */
        const pub = a.audit.serverSeedHex;
        if (pub) {
          const seedBytes = Uint8Array.from(Buffer.from(pub, 'hex'));
          const i = M.tapeCursor(a, M.TAG_FAKE) + 1;
          const d = REAL_SHA(M.prfInput(seedBytes, Uint8Array.from(Buffer.from(a.audit.clientSeedHex, 'hex')), M.TAG_FAKE, i));
          const u = BigInt(((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0);
          willFire = u * M.FAKE_BUST_DEN < M.FAKE_BUST_NUM * X.U_DEN;
        }
      }
      const before = a.dotsEaten;
      const v = M.eatDot(a);
      if (v === 'ignored' || v === 'stall') break;
      if (willFire) predicted.push(before + 1);
    }
    off();
    let hit = 0;
    for (const d of fired) if (predicted.indexOf(d) >= 0) hit++;
    return { fired: fired.length, predicted: predicted.length, hit };
  };
  const withSecret = attack(true);
  const fromPublic = attack(false);
  ok('14d the fake-Buster prediction attack: ' + withSecret.hit + ' of ' + withSecret.fired +
     ' predicted WITH the seal, ' + fromPublic.hit + ' of ' + fromPublic.fired + ' from public state',
     withSecret.fired >= 40 && withSecret.hit === withSecret.fired &&
     fromPublic.fired >= 40 && fromPublic.hit === 0 && fromPublic.predicted === 0,
     'with the seal: ' + withSecret.hit + '/' + withSecret.fired + ' hit from ' + withSecret.predicted +
     ' predictions over ' + withSecret.rounds + ' rounds · from public state: ' + fromPublic.hit + '/' +
     fromPublic.fired + ' hit from ' + fromPublic.predicted + ' predictions over ' + fromPublic.rounds + ' rounds',
     'THE ATTACK SUCCEEDING FROM PUBLIC STATE — 28 of 28 fake Busters were predicted in advance before 2026-08-25. And equally red the other way: if the WITH-THE-SEAL run does not score 100%, this is not a working attack and its failure from public state proves nothing about privacy.');
});

section('14ef', () => {
  /* 14e — THE METER DOES NOT GO BACKWARDS ON THE BEAT THAT MATTERS.
   *
   * `evt.rung` is two scales sharing one name: 0..40 in the run-up (40 IS
   * 1.00x) and 0..2438 in the game (0 IS 1.00x). So the last run-up dot event
   * carries rung 40 and the first game dot event carries rung 1, and a meter
   * bound to `evt.rung` collapses 40 -> 1 at the exact moment the player stops
   * being able to lose their stake. The MONEY is continuous; the FIELD is not.
   *
   * `evt.multiplierBps` is the same number in both phases. This drives real
   * rounds through the whole beat and requires it never to fall on a climb,
   * never to fall across the phase change, and to agree with the module's own
   * readout on every single dot — two derivations, one comparison. */
  const rng = mkRng(0x3E7E1);
  const N = S(2000, 60);
  let wholeBeats = 0, backwards = 0, disagreed = 0, rungCollapses = 0, dots = 0, firstBad = '';
  let beatBefore = null, beatAfter = null;
  for (let i = 0; i < N; i++) {
    const st = M.makeState(); st.fakeBusts = false;
    const events = [];
    const off = M.subscribe((s, e) => {
      if (e.type !== 'dot') return;
      events.push({ phase: e.phase, rung: e.rung, mul: e.multiplierBps, verb: e.verb,
                    live: M.liveMultiplierBps(s) });
    }, st);
    M.commitSyncWithSeed(st, seedFrom(rng), CS0);
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 3000) {
      const v = M.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (st.phase.kind === 'game' && st.rung >= 30) { M.grabRope(st); break; }
    }
    off();
    for (let k = 0; k < events.length; k++) {
      const e = events[k];
      dots++;
      if (typeof e.mul !== 'bigint') { disagreed++; firstBad = firstBad || 'multiplierBps is not a BigInt'; continue; }
      if (e.mul !== e.live) { disagreed++; firstBad = firstBad || 'event ' + e.mul + ' vs readout ' + e.live; }
      if (k === 0) continue;
      const prev = events[k - 1];
      if (prev.phase === 'runup' && e.phase === 'game') {
        wholeBeats++;
        if (beatBefore === null) { beatBefore = prev; beatAfter = e; }
        if (e.mul < prev.mul) {
          backwards++;
          firstBad = firstBad || 'the meter fell ' + prev.mul + ' -> ' + e.mul + ' across the beat';
        }
        if (e.rung < prev.rung) rungCollapses++;
      } else if (e.verb === 'climb' || e.verb === 'runup-climb') {
        if (e.mul < prev.mul) {
          backwards++;
          firstBad = firstBad || 'the meter fell on a climb, ' + prev.mul + ' -> ' + e.mul;
        }
      }
    }
  }
  ok('14e over ' + dots.toLocaleString('en-US') + ' dot events and ' + wholeBeats.toLocaleString('en-US') +
     ' whole-beats the meter never fell, while `rung` collapsed on ' + rungCollapses + ' of them',
     backwards === 0 && disagreed === 0 && wholeBeats > 0 && rungCollapses === wholeBeats,
     backwards + ' backwards steps, ' + disagreed + ' events disagreeing with liveMultiplierBps' +
     (beatBefore ? '   the beat: rung ' + beatBefore.rung + '(' + beatBefore.phase + ') -> ' +
       beatAfter.rung + '(' + beatAfter.phase + '), meter ' + X.formatMultiplier(beatBefore.mul) +
       ' -> ' + X.formatMultiplier(beatAfter.mul) : '') +
     (firstBad ? '   first: ' + firstBad : ''),
     'A METER FIELD THAT CHANGES SCALE ON THE BEAT. `rung` collapsing on every whole-beat is the POINT of this assertion, not a failure — it is why binding to it is wrong, and if it ever stopped collapsing this check would be measuring nothing and goes red for that too.');

  /* 14f — subscribe() hands back a disposer, and a listener can be scoped. */
  const a = M.makeState(), b = M.makeState();
  a.fakeBusts = false; b.fakeBusts = false;
  let global = 0, onlyA = 0, temp = 0;
  const offGlobal = M.subscribe(() => { global++; });
  const offA = M.subscribe(() => { onlyA++; }, a);
  const offTemp = M.subscribe(() => { temp++; });
  const seed = seedFrom(mkRng(0xD15));
  M.commitSyncWithSeed(a, seed, CS0);
  M.commitSyncWithSeed(b, seed, CS0);
  const tempBefore = temp;
  const disposed = offTemp();
  const disposedTwice = offTemp();
  M.eatDot(a); M.eatDot(b);
  const afterA = onlyA, afterGlobal = global, afterTemp = temp;
  offGlobal(); offA();
  const settledGlobal = global;
  M.eatDot(a); M.eatDot(b);
  ok('14f subscribe() returns a disposer that really detaches, and a scoped listener sees only its own state',
     disposed === true && disposedTwice === false && afterTemp === tempBefore &&
     onlyA > 0 && afterA < afterGlobal && global === settledGlobal,
     'the disposer returned ' + disposed + ' then ' + disposedTwice +
     '; the disposed listener saw ' + (afterTemp - tempBefore) + ' further events; ' +
     'the scoped listener saw ' + afterA + ' of the global listener\'s ' + afterGlobal +
     '; after disposing both, ' + (global - settledGlobal) + ' more events arrived',
     'subscribe() returning undefined, which it did — the list is module-level, so a page that subscribed twice, or two states driven side by side, left every listener wired to every state with no way to detach one. Also red if a disposed listener still fires, or if a scoped listener sees the other state.');
});

section('14gh', () => {
  /* 14g — THE PELLET COUNTER A BOARD READOUT CAN USE.
   *
   * `pelletsEaten` is the ROUND's lifetime count and does not reset on a
   * relight, so after one relit board it reads 5 while four pellets are lit and
   * "5 / 4" is already on the screen. The per-board pair is asserted to sum to
   * BOARD_POWER on every pellet, across relights. */
  const rng = mkRng(0x9E11E7);
  let boards = 0, sumBroken = 0, lifetimeExceeded = 0, pellets = 0, sawRelight = 0, firstBad = '';
  for (let i = 0; i < S(400, 30) && sawRelight < 6; i++) {
    const st = M.makeState(); st.fakeBusts = false;
    const off = M.subscribe((s, e) => {
      if (e.type === 'relight') { boards++; sawRelight++; }
      if (e.type !== 'power-pellet') return;
      pellets++;
      if (e.eatenThisBoard + e.leftOnBoard !== e.boardPower) {
        sumBroken++;
        firstBad = firstBad || 'board ' + e.boardsCleared + ': ' + e.eatenThisBoard + ' + ' + e.leftOnBoard +
          ' != ' + e.boardPower;
      }
      if (e.eatenThisBoard > e.pelletsEaten) lifetimeExceeded++;
    }, st);
    M.commitSyncWithSeed(st, seedFrom(rng), CS0);
    let guard = 0, sincePellet = 0;
    while (st.phase.kind !== 'settled' && guard++ < 6000) {
      /* eat the board's four pellets on each board, then the dots */
      if (st.pelletsLeftOnBoard > 0 && (++sincePellet % 90) === 0) M.eatPowerPellet(st);
      const v = M.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
    }
    off();
  }
  ok('14g on all ' + pellets.toLocaleString('en-US') + ' power pellets across ' + sawRelight +
     ' relights, eatenThisBoard + leftOnBoard === ' + M.BOARD_POWER,
     sumBroken === 0 && lifetimeExceeded === 0 && pellets > 0 && sawRelight > 0,
     sumBroken + ' boards broke the sum, ' + lifetimeExceeded + ' per-board counts exceeded the round total' +
     (firstBad ? '   first: ' + firstBad : '') +
     (sawRelight > 0 ? '' : '   <- NO RELIGHT WAS OBSERVED, so nothing was proved'),
     'THE PELLET EVENT CARRYING ONLY THE LIFETIME COUNT, which is what it did: after one relight it reads 5 while the board holds 4, so a "4 / 4" readout is already wrong. Also red if no relight is reached, because the whole defect only appears after one.');

  /* 14h — newRound() ON A LIVE ROUND.
   *
   * It used to reset the phase, null the audit and return: the stake was
   * already down and stayed down, there was no outcome, no history row and no
   * reveal. Money-correct and unauditable — a player cannot check a round that
   * left no record, and the seed that decided it was thrown away.
   *
   * The choice made here is TO REFUSE, and to put the money decision behind a
   * verb that says what it is: forfeitRound(). A UI reset must not move money;
   * a forfeit must leave a record. Both are asserted, and the forfeit is
   * reconciled against the balance like every other settlement in this file. */
  const st = M.makeState(); st.fakeBusts = false;
  const balanceBefore = st.balanceLamports;
  const seed = seedFrom(mkRng(0xF0F7E17));
  M.commitSyncWithSeed(st, seed, CS0);
  let g = 0;
  while (st.phase.kind === 'runup' && g++ < 200) { if (M.eatDot(st) === 'bust') break; }
  const live = st.phase.kind === 'runup' || st.phase.kind === 'game';
  const balanceAtLive = st.balanceLamports;
  let refusedEvent = 0;
  const off = M.subscribe((s, e) => { if (e.type === 'reset-refused') refusedEvent++; }, st);
  const refused = M.newRound(st) === false;
  const stillLive = st.phase.kind === 'runup' || st.phase.kind === 'game';
  const tookNothing = st.balanceLamports === balanceAtLive;
  /* now forfeit it properly */
  const forfeited = M.forfeitRound(st) === true;
  const o = st.outcome;
  const seedHex = Buffer.from(seed).toString('hex');
  if (st.phase.kind === 'settled') ledger('forfeit', st, balanceBefore);
  const record = !!o && o.won === false && o.payoutLamports === 0n && o.forfeited === true &&
                 o.forced === true && o.serverSeedHex === seedHex &&
                 st.history.length > 0 && st.audit.serverSeedHex === seedHex;
  const secondForfeit = M.forfeitRound(st) === false;
  const reopens = M.newRound(st) === true && st.phase.kind === 'bet-entry';
  off();
  ok('14h newRound() REFUSES a live round and takes nothing; forfeitRound() settles it with a record and the seed revealed',
     live && refused && stillLive && tookNothing && refusedEvent === 1 && forfeited &&
     record && secondForfeit && reopens,
     'live ' + live + ' · newRound refused ' + refused + ' (event fired ' + refusedEvent +
     'x, phase still ' + (stillLive ? 'live' : 'RESET') + ', balance moved ' +
     (st.balanceLamports - balanceAtLive) + ') · forfeit settled ' + forfeited +
     ' with payout ' + (o ? o.payoutLamports : '-') + ' and seed ' + (o ? o.serverSeedHex.slice(0, 16) : '-') +
     ' · a second forfeit refused ' + secondForfeit + ' · newRound reopens ' + reopens,
     'A UI RESET FORFEITING A LIVE STAKE SILENTLY — no settle, no outcome, no history row, audit nulled and the seed discarded. Also red if the forfeit does not leave a real outcome record, or if it can be run twice on one stake.');
});

/* ────────────────────────────────────────────────────────────────────────────
 * 15 · THE RE-ENTRANT CASH-OUT — SECURITY AUDIT 2026-08-27, finding 1
 *
 * `js/xlround.js:872` used to emit the public 'buster' announcement BEFORE
 * calling settle() — for the whole of that one synchronous emit(), the phase
 * still read 'game', the rope still read live, and a subscriber's `grabRope()`
 * cashed a round this function had already decided to lose. `settle()` then
 * ran a SECOND time right after, on the same round, and the balance kept a
 * win while the record said lost. Fixed two ways, deliberately overlapping
 * (see their own comments in js/xlround.js): (a) both bust branches now
 * settle BEFORE they announce, so a listener can never observe the stale
 * pre-outcome state; (b) settle() itself now refuses unless the round is
 * genuinely still live, closing every OTHER emit call site with the same
 * shape — present or future — not just this one. Every check below is on the
 * LEDGER (the balance the round actually moved), never on `st.outcome`,
 * because a compromised settle() writes a perfectly honest-looking outcome
 * record; that is exactly the shape that walked past 51 assertions before
 * (section 13's own reason for existing).
 * ──────────────────────────────────────────────────────────────────────────── */

say('\n============ 15 . THE RE-ENTRANT CASH-OUT (SECURITY AUDIT 2026-08-27) ============\n');

section('15abc', () => {
  /* 15a — the shape the audit measured: a listener that tries every public
   * mutator at the exact moment a Buster (real or the run-up's sealed death)
   * is announced. Covers BOTH bust branches — `finalPhase` splits them. */
  const buster = probeReentrant(M, S(4000, 400), 'buster');
  ok('15a a listener trying grabRope/eatDot/eatPowerPellet/newRound/forfeitRound AT THE MOMENT a real Buster is announced never moves the balance by anything but the one legitimate settlement',
     buster.bad === 0 && buster.hit > 0 && buster.runupDeaths > 0 && buster.gameBusts > 0,
     buster.hit.toLocaleString('en-US') + ' Busters caught (' + buster.runupDeaths.toLocaleString('en-US') +
     ' run-up deaths, ' + buster.gameBusts.toLocaleString('en-US') + ' in-game busts — the exploitable call site,' +
     ' js/xlround.js:882) of ' + buster.checked.toLocaleString('en-US') + ' settled rounds, ' + buster.bad +
     ' ledger mismatches' + (buster.firstBad ? '   first: ' + buster.firstBad : ''),
     'A SECOND settle() running off the reentrant grab — the balance moves by more (or less, or differently) than the round\'s own final settle event says it should. Also red if no in-game bust was ever reached, because that is the one call site the audit named exploitable and an assertion that never exercises it proves nothing.');

  /* 15b — the SAME listener at the earliest LEGITIMATE cash-out (the 'whole'
   * event, where ropeIsLive() first turns true). A grab here is not an
   * exploit — it is Tim's own ruling, "earliest cash-out is your stake back"
   * — so this proves the fix did not turn a real feature into a refusal. */
  const whole = probeReentrant(M, S(1200, 150), 'whole');
  ok('15b the same listener grabbing at the exact instant the meter reads 1.00x (a LEGITIMATE cash-out, not an exploit) still reconciles to the single settlement, exactly once',
     whole.bad === 0 && whole.wholeEdges > 0,
     whole.wholeEdges.toLocaleString('en-US') + ' grabbed exactly at 1.00x, of ' + whole.checked.toLocaleString('en-US') +
     ' settled, ' + whole.bad + ' ledger mismatches' + (whole.firstBad ? '   first: ' + whole.firstBad : ''),
     'THE FIX OVER-REFUSING — a legitimate earliest grab silently failing, or (the money-relevant direction) still reconciling wrong even when it succeeds.');

  /* 15c — the instance the audit's own three findings did not name: the
   * 5000x cap's own forced settle(), which used to run unconditionally after
   * a 'dot' announcement that a listener could already have grabbed on. */
  const cap = probeCapReentrant(M, X, S(1500, 150));
  ok('15c the same shape at the 5000x cap (a second, latent instance the audit did not name — the cap\'s own forced settle used to run unconditionally after an announcement a listener could already have grabbed on)',
     cap.bad === 0 && cap.reached > 0,
     cap.reached.toLocaleString('en-US') + ' rounds forced to the capping dot, ' + cap.checked.toLocaleString('en-US') +
     ' settled, ' + cap.bad + ' ledger mismatches' + (cap.firstBad ? '   first: ' + cap.firstBad : ''),
     'THE CAP\'S OWN SETTLE() DOUBLE-CREDITING — measured with settle()\'s guard removed: CONTROL 9 below is exactly this mutation and must turn this assertion red.');
});

await asyncSection('15d', async () => {
  /* 15d — SECURITY AUDIT 2026-08-27, finding 3. `commitWithSeed` /
   * `commitSyncWithSeed` let a caller supply the SERVER SEED BYTES
   * THEMSELVES — exactly what an attacker needs to seal a live round on a
   * seed searched offline for a favourable tape. Same shape as 1d's digest
   * seam, same guard, checked the same way: load a "browserish" instance
   * (`{document:{}}`, same as 1d and 14c) and prove BOTH exported functions
   * refuse to exist there, while the ordinary `M.commitSyncWithSeed` used by
   * every other assertion in this file (loaded WITHOUT a document) keeps
   * working — a guard that also broke Node would be indistinguishable from
   * a guard that broke nothing. `commit()` itself — the browser bet path a
   * real player uses, which always mints its own seed via
   * `crypto.getRandomValues` and never accepts a caller-supplied one — is
   * proven to still work in a browserish global too, so the guard is shown
   * to land on the SURFACE, not on the feature. */
  const seed = seedFrom(mkRng(0xF3F3F3));
  const cs = CS0;
  let normalWorked = false;
  try {
    const st = M.makeState();
    normalWorked = M.commitSyncWithSeed(st, seed, cs) === true && st.phase.kind === 'runup';
  } catch (e) { normalWorked = false; }

  let cwsThrew = '', cswsThrew = '';
  const browserish = loadRound(XLROUND_SRC, { document: {} });
  try { browserish.commitWithSeed(browserish.makeState(), seed, cs); }
  catch (e) { cwsThrew = (e && e.message) ? e.message : String(e); }
  try { browserish.commitSyncWithSeed(browserish.makeState(), seed, cs); }
  catch (e) { cswsThrew = (e && e.message) ? e.message : String(e); }

  /* and the ordinary in-browser BET FLOW — commit(), which mints its own
   * seed and never accepts one — still works where a document exists. Give
   * it a synchronous digest (browserish has none installed) via a fake
   * crypto.subtle so commit()'s async path can resolve in this harness. */
  let commitStillWorks = false, commitPhase = '';
  const browserish2 = loadRound(XLROUND_SRC, {
    document: {},
    crypto: {
      getRandomValues: (arr) => { for (let k = 0; k < arr.length; k++) arr[k] = (k * 7 + 3) & 255; return arr; },
      subtle: { digest: async (_algo, buf) => new Uint8Array(REAL_SHA(new Uint8Array(buf))).buffer },
    },
  });
  const st2 = browserish2.makeState();
  const ok2 = await browserish2.commit(st2);
  commitStillWorks = ok2 === true;
  commitPhase = st2.phase.kind;

  ok('15d commitWithSeed/commitSyncWithSeed refuse to exist where a document does, and commit() (the real browser bet flow, which mints its own seed and never accepts one) still works there',
     normalWorked &&
     cwsThrew.indexOf('no commitWithSeed in a browser') >= 0 &&
     cswsThrew.indexOf('no commitSyncWithSeed in a browser') >= 0 &&
     commitStillWorks && commitPhase === 'runup',
     'Node: commitSyncWithSeed ' + (normalWorked ? 'worked' : 'FAILED') + ' · browserish: commitWithSeed threw "' +
     cwsThrew + '", commitSyncWithSeed threw "' + cswsThrew + '" · browserish commit() ' +
     (commitStillWorks ? 'still worked, phase ' + commitPhase : 'BROKE'),
     'AN ATTACKER SEALING A LIVE ROUND ON A SEED THEY CHOSE — the export not throwing in a browser — or, in the other direction, the guard breaking the ordinary player bet flow it must not touch.');
});

section('13', () => {
  const kindRows = SETTLE_KINDS.map(k => k + ' ' + (LEDGER.kinds[k] || 0).toLocaleString('en-US')).join(' · ');
  ok('13a THE LEDGER: on all ' + LEDGER.checked.toLocaleString('en-US') +
     ' rounds this file settled, the balance moved by exactly payout - wager',
     LEDGER.bad === 0 && LEDGER.checked > 0,
     LEDGER.bad + ' rounds where the money and the record disagreed' +
     (LEDGER.firstBad ? '   first: ' + LEDGER.firstBad : '') +
     (Object.keys(LEDGER.sites).length ? '   sites: ' + JSON.stringify(LEDGER.sites) : '') +
     (LEDGER.checked > 0 ? '' : '   <- NOTHING WAS RECONCILED AT ALL'),
     'A SETTLE THAT CREDITS THE BALANCE TWICE, or a commit that debits the wrong stake. Both write a perfectly honest outcome record, and every assertion that reads `st.outcome` back is the module reporting on itself — 51 of them stayed green while the real RTP was 1.934010 against a recorded 0.967005.');
  const missingKind = SETTLE_KINDS.filter(k => !(LEDGER.kinds[k] > 0));
  ok('13b ...and every settle kind was actually reconciled — ' + kindRows,
     missingKind.length === 0,
     missingKind.length ? 'NEVER EXERCISED: ' + missingKind.join(', ') : 'all four kinds seen',
     'a settle path the file never reaches, which would let 13a pass over an unmeasured route to the balance. The cap is the one that has to be forced (section 7) and ridden to (the never-cash session); a mutation that pays twice on everything EXCEPT the cap is precisely what defeated the single reconciliation this file used to have.');
});

/* ────────────────────────────────────────────────────────────────────────────
 * SUMMARY
 * ──────────────────────────────────────────────────────────────────────────── */

say('');
const missing = EXPECTED.filter(id => !RAN.has(id));
if (missing.length) {
  fails++;
  findings.push('ASSERTIONS THAT NEVER RAN (' + missing.length + '): ' + missing.join(', '));
}
if (fails) { say('  ' + fails + ' CHECKS FAILED:'); for (const f of findings) say('    - ' + f); }
say('  ' + RAN.size + ' of ' + EXPECTED.length + ' assertions ran' +
    (missing.length ? '   <- ' + missing.length + ' NEVER RAN: ' + missing.join(', ') : ''));
if (missing.length) say('  A RUN THAT DID NOT EXECUTE EVERY ASSERTION IS NOT A GREEN RUN.');
say(fails ? '\n  ' + fails + ' FAILED\n' : '\n  all green\n');
process.exit(fails ? 1 : 0);
