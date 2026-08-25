/**
 * _qa-swoobz-rgc5-stake.mjs — THE STAKE-INVARIANCE PROOF.
 *
 *   node _qa-swoobz-rgc5-stake.mjs [seeds]
 *
 * js/xlround.js:77 CLAIMS:
 *   "Two rounds off the same serverSeed with different wagers walk an identical
 *    path and differ only by the linear scale of the payout"
 *
 * That claim IS the RG-C5 property for a headless money engine: it is the
 * structural statement that no rate, threshold, timing or presentation schedule
 * reads the money. This file settles the claim by RUNNING it, not by reading it.
 *
 * WHAT THIS ADDS OVER _qa-xl-round.mjs ASSERTION 3f (which already exists and
 * is green). 3f is a real measurement and it is not enough:
 *   · 3f runs with FAKE BUSTS OFF (`walk()` does `st.fakeBusts = !!(opts &&
 *     opts.fakeBusts)` and 3f passes no such option), so the ONE presentation
 *     schedule in the module — the fake-Buster stream, the thing RG-C5 exists
 *     to protect — is never compared across stakes at all.
 *   · 3f compares a TRACE of returned verbs + state. It never sees the EMITTED
 *     EVENTS: no 'buster', no 'rope-drop', no 'relight', no 'whole', no
 *     'cashout'. The event stream is what the render layer consumes, so it is
 *     the surface RG-C5 is about.
 *   · 3f never compares the TAPE CURSORS. Equal outcomes with unequal draw
 *     consumption means the two stakes agreed BY LUCK, not by construction.
 *   · 3f always cashes at rung 200, so no round ever relights a board, reaches
 *     the cap, or plays to a natural Buster.
 *
 * METHOD. For each seed: play the SAME seed at 1.00 / 10.00 / 100.00 with a
 * policy that cannot see the stake, capture (a) every emitted event, (b) every
 * returned verb, (c) all four tape cursors, (d) the whole final state and
 * outcome record, and diff. Money-valued fields — payoutLamports,
 * wagerLamports, balanceLamports — are excluded from the identity diff and
 * checked SEPARATELY against the exact rational floor(wager*mul/10000) and
 * against the balance ledger.
 *
 * AN IDENTITY TEST WITHOUT CONTROLS IS BLIND. Section C runs four:
 *   MUST-PASS  same seed, same stake, twice -> must be bit-identical, or the
 *              instrument is noisy and every green below is meaningless.
 *   MUST-FAIL A  the fake-Buster RATE scaled by the stake — the canonical
 *              RG-C5 violation for this engine (fanfare frequency escalating
 *              with money). Must be caught by the EVENT diff.
 *   MUST-FAIL B  one extra draw taken from the presentation tape at commit
 *              when the stake is large, with fake busts OFF so NOTHING is
 *              emitted. Event streams stay identical; ONLY the cursor moves.
 *              This is the control that proves the cursor check is
 *              load-bearing rather than decorative.
 *   MUST-FAIL C  the sealed run-up death dot read off the BALANCE. Must be
 *              caught by the outcome diff.
 *
 * Mutants are COPIES written under output/swoobzqa/. js/xlround.js and
 * js/xlmath.js are never touched.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const OUT = 'output/swoobzqa';
mkdirSync(OUT, { recursive: true });

const XLMATH_SRC = readFileSync('js/xlmath.js', 'utf8');
/* QA_XLROUND points the whole gate at another copy of the module. The three
 * must-fail controls at the foot of this file build their own mutants and do
 * not need it; it is here so an outside sweep can point this gate at a mutant
 * the same way it points every other one. js/xlround.js is only ever READ. */
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const XLROUND_SRC = readFileSync(XLROUND_PATH, 'utf8');
new Function(XLMATH_SRC).call(globalThis);
const X = globalThis.SwoobahXL;

/* THE CLIENT SEED THIS GATE PLAYS ON — fixed, and deliberately NOT all-zero.
 * Every draw hashes serverSeed || clientSeed || tag || i since 2026-08-25, and
 * an all-zero client-seed field is byte-identical to no field at all. Fixed
 * because this whole file is a CROSS-STAKE comparison and both sides of every
 * comparison must be the same round; non-zero so the field is actually live. */
const CSS = Uint8Array.from([0x3f, 0x08, 0xbe, 0x41, 0xd7, 0x00, 0x6a, 0x92]);

function loadRound(src) {
  const rootObj = { SwoobahXL: X };
  new Function('window', src)(rootObj);
  return rootObj.SwoobahXLRound;
}
const sha256 = (buf) => new Uint8Array(createHash('sha256').update(buf).digest());

const M = loadRound(XLROUND_SRC);
M.__installSyncDigest(sha256);

const SEEDS = Number(process.argv[2] || 250);
/* THE THREE STAKES THE BRIEF NAMES. Never converted from one another. */
const W1 = 1000000n;        // $1.00
const W10 = 10000000n;      // $10.00   <- every money figure reported is this one
const W100 = 100000000n;    // $100.00
const STAKES = [W1, W10, W100];
/* Two balances as well, so "balance" is separated from "stake": a module that
 * read the BALANCE rather than the wager would survive a wager-only sweep. */
const BAL_A = 1000000000n;  // 1000.00
const BAL_B = 987654321n;   // an ugly number, deliberately not a round one

const seedFor = (i) => sha256(Buffer.from('swoobz-rgc5-stake/' + i, 'utf8'));

const J = (v) => JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? x.toString() + 'n' : x));

/* Fields that are ALLOWED to differ: they are the money. Everything else in
 * the outcome record must be bit-identical across stakes. */
const MONEY_FIELDS = new Set(['payoutLamports', 'wagerLamports']);

/**
 * Play one round. The policy cannot see the stake: `grabAtDot` is a fixed
 * number chosen by the caller, identical for all three stakes of a seed.
 */
function play(mod, seed, wager, balance, opts) {
  const o = opts || {};
  const st = mod.makeState();
  st.wagerLamports = wager;
  st.balanceLamports = balance;
  st.fakeBusts = o.fakeBusts !== false;

  /* ONE listener per module, installed once (see armModule): `subscribe` has
   * no unsubscribe, so a listener per round would make emit() quadratic and
   * this file would never finish. */
  const events = [];
  SINK.set(mod, events);

  const balanceBefore = st.balanceLamports;
  const okCommit = mod.commitSyncWithSeed(st, seed, CSS);
  if (!okCommit) throw new Error('commit refused: wager ' + wager + ' balance ' + balance);

  const verbs = [];
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 40000) {
    const v = mod.eatDot(st);
    verbs.push(v);
    if (v === 'ignored' || v === 'stall') break;
    if (o.grabAtDot !== undefined && st.dotsEaten >= o.grabAtDot && mod.ropeIsLive(st)) {
      mod.grabRope(st);
      verbs.push('grab');
      break;
    }
  }
  SINK.set(mod, null);          // stop recording

  const cursors = {
    seal: mod.tapeCursor(st, mod.TAG_SEAL),
    dot: mod.tapeCursor(st, mod.TAG_DOT),
    rope: mod.tapeCursor(st, mod.TAG_ROPE),
    fake: mod.tapeCursor(st, mod.TAG_FAKE),
  };
  const shape = {
    dotsEaten: st.dotsEaten,
    pelletsEaten: st.pelletsEaten,
    runupRung: st.runupRung,
    rung: st.rung,
    boardsCleared: st.boardsCleared,
    dotsLeftOnBoard: st.dotsLeftOnBoard,
    pelletsLeftOnBoard: st.pelletsLeftOnBoard,
    /* RE-KEYED 2026-08-25: was `sealed: st.sealed`. The seal moved into a
     * module-private WeakMap, so that read silently became `undefined` and
     * JSON.stringify DROPPED THE KEY — every cross-stake fingerprint in this
     * file would have gone on comparing equal while no longer comparing the
     * sealed coin, the sealed death dot or the sealed rope cell at all. Those
     * three are precisely what control C injects a stake/balance dependency
     * into, so the narrowing would have been invisible AND load-bearing.
     * Read through the harness seam, which refuses where a document exists. */
    sealed: mod.__privateSeam(st).sealed,
    ropeCell: st.rope.cell,
    ropeDropped: st.rope.dropped,
    lastFakeBustDot: st.lastFakeBustDot,
    phase: st.phase.kind,
  };
  const outcomeNonMoney = {};
  if (st.outcome) {
    for (const k of Object.keys(st.outcome)) {
      if (!MONEY_FIELDS.has(k)) outcomeNonMoney[k] = st.outcome[k];
    }
  }
  return {
    st, events, verbs, cursors, shape, outcomeNonMoney,
    balanceBefore, balanceAfter: st.balanceLamports,
    payout: st.outcome ? st.outcome.payoutLamports : null,
    mulBps: st.outcome ? st.outcome.multiplierBps : null,
    /* the identity fingerprint — everything that is NOT money */
    fp: J({ e: events, v: verbs, c: cursors, s: shape, o: outcomeNonMoney }),
    fpEventsOnly: J(events),
    fpCursorsOnly: J(cursors),
  };
}

/* ONE listener per module for the whole run, writing into whatever array SINK
 * currently points at. NOTE: this monkey-patch is only possible because
 * `root.SwoobahXLRound` is NOT frozen (js/xlround.js:934) — its sibling
 * js/xlmath.js:573 IS. That asymmetry is a finding in its own right; here it is
 * merely convenient. */
const SINK = new Map();
function armModule(mod) {
  mod.subscribe(function (s, evt) {
    const sink = SINK.get(mod);
    if (sink) sink.push(evt);
  });
}
armModule(M);

/* ────────────────────────────────────────────────────────────────────────────
 * REPORTING
 * ──────────────────────────────────────────────────────────────────────────── */
let PASS = 0, FAIL = 0;
const LINES = [];
/* AN ASSERTION THAT NEVER RAN IS NOT A GREEN ONE. Added 2026-08-25 with the
 * re-key, because this file's own failure mode proved the need: mutant()
 * throws on a missing anchor, so when the tape moved into a private WeakMap
 * control B's anchor went stale, the file died at C2, and it exited 1 having
 * run 11 of 13 assertions with nothing saying which two never ran. The register
 * prints from a process 'exit' hook, which runs even on an uncaught throw. */
const REGISTERED = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'B1', 'B2', 'C0', 'C1', 'C2', 'C3'];
const SEEN = new Set();
let SUMMARISED = false;
process.on('exit', (code) => {
  if (SUMMARISED) return;
  const missing = REGISTERED.filter((r) => !SEEN.has(r));
  console.log('\n  !! THE RUN DID NOT REACH ITS SUMMARY. ' + SEEN.size + ' of ' + REGISTERED.length + ' assertions ran');
  if (missing.length) console.log('  !! DID NOT RUN: ' + missing.join(', ') + '   (exit ' + code + ')');
});
function ok(id, cond, evidence, whatWouldFail) {
  SEEN.add(String(id).trim().split(/\s+/)[0]);
  (cond ? PASS++ : FAIL++);
  const line = (cond ? '  PASS  ' : '  FAIL  ') + id + '\n          ' + evidence +
               (cond ? '' : '\n          would-fail-on: ' + whatWouldFail);
  LINES.push(line);
  console.log(line);
}
const say = (s) => { LINES.push(s); console.log(s); };

/* ────────────────────────────────────────────────────────────────────────────
 * A · THE PROOF — natural termination (Buster or cap), fake busts ON
 * ──────────────────────────────────────────────────────────────────────────── */
say('\n=========== A . STAKE INVARIANCE, PLAYED TO A NATURAL END ===========\n');
say('  policy: eat every dot, never grab; the round ends on the Buster or the');
say('  5000x cap. FAKE BUSTS ON, so the presentation stream is in the diff.\n');

let divFp = 0, divEvents = 0, divCursor = 0, divShape = 0, divOutcome = 0;
let badScale = 0, badLedger = 0;
let dotsTotal = 0, bustCount = 0, capCount = 0, runupDeaths = 0, relights = 0;
let fakeBusterEvents = 0, realBusterEvents = 0;
const firstDivergence = [];

for (let i = 0; i < SEEDS; i++) {
  const seed = seedFor(i);
  const runs = STAKES.map((w) => play(M, seed, w, BAL_A, {}));
  /* and the SAME stake at a DIFFERENT balance, to separate the two */
  runs.push(play(M, seed, W10, BAL_B, {}));

  const base = runs[0];
  dotsTotal += base.shape.dotsEaten;
  if (base.outcomeNonMoney.won === false && base.outcomeNonMoney.survivedRunup === false) runupDeaths++;
  if (base.outcomeNonMoney.won === false) bustCount++;
  if (base.outcomeNonMoney.cappedOut) capCount++;
  relights += base.shape.boardsCleared;
  for (const e of base.events) {
    if (e.type === 'buster') (e.fake ? fakeBusterEvents++ : realBusterEvents++);
  }

  for (let r = 1; r < runs.length; r++) {
    const alt = runs[r];
    if (alt.fp !== base.fp) {
      divFp++;
      if (firstDivergence.length < 3) {
        firstDivergence.push({
          seed: i, stake: alt.st.outcome ? String(alt.st.outcome.wagerLamports) : '?',
          eventsDiffer: alt.fpEventsOnly !== base.fpEventsOnly,
          cursorsDiffer: alt.fpCursorsOnly !== base.fpCursorsOnly,
          shapeDiffer: J(alt.shape) !== J(base.shape),
        });
      }
    }
    if (alt.fpEventsOnly !== base.fpEventsOnly) divEvents++;
    if (alt.fpCursorsOnly !== base.fpCursorsOnly) divCursor++;
    if (J(alt.shape) !== J(base.shape)) divShape++;
    if (J(alt.outcomeNonMoney) !== J(base.outcomeNonMoney)) divOutcome++;
    /* the money, checked separately and exactly */
    const want = (alt.st.outcome.wagerLamports * alt.mulBps) / X.ONE_X_BPS;
    if (alt.payout !== want) badScale++;
    if (alt.balanceAfter - alt.balanceBefore !== alt.payout - alt.st.outcome.wagerLamports) badLedger++;
  }
  const wantB = (base.st.outcome.wagerLamports * base.mulBps) / X.ONE_X_BPS;
  if (base.payout !== wantB) badScale++;
  if (base.balanceAfter - base.balanceBefore !== base.payout - base.st.outcome.wagerLamports) badLedger++;
}

const COMPARISONS = SEEDS * 3;
ok('A1 ' + COMPARISONS + ' cross-stake comparisons over ' + SEEDS +
   ' seeds are bit-identical on EVERYTHING that is not money',
   divFp === 0,
   divFp + ' divergent fingerprints; ' + dotsTotal.toLocaleString('en-US') +
   ' dots walked at the base stake' + (firstDivergence.length ? '  first: ' + J(firstDivergence) : ''),
   'any rate, threshold, schedule or draw reading the wager or the balance');

ok('A2 ...the EMITTED EVENT STREAM is identical (the surface the render layer sees)',
   divEvents === 0, divEvents + ' divergent event streams; ' + realBusterEvents +
   ' real Busters and ' + fakeBusterEvents + ' fake ones fired at the base stake',
   'the fake-Buster schedule, the rope drop, the relight or the whole/cashout event moving with the money');

ok('A3 ...and ALL FOUR TAPE CURSORS agree (equal outcomes on unequal draw consumption is luck, not proof)',
   divCursor === 0, divCursor + ' divergent cursor sets over ' + COMPARISONS + ' comparisons',
   'a stake-keyed branch that consumes a draw it did not need — invisible to any outcome comparison');

ok('A4 ...the whole round SHAPE agrees (rung, run-up rung, boards cleared, rope cell, sealed death dot)',
   divShape === 0 && divOutcome === 0,
   divShape + ' shape divergences, ' + divOutcome + ' outcome-record divergences',
   'the sealed draws or the board state reading the money');

ok('A5 the payout is EXACTLY floor(wager * multiplier / 10000) at every stake, house-favoured',
   badScale === 0, badScale + ' payouts off the exact rational over ' + (COMPARISONS + SEEDS) + ' settled rounds',
   'a rounding that pays up, or any term in the payout that is not linear in the stake');

ok('A6 the LEDGER squares on every settled round: balanceAfter - balanceBefore === payout - wager',
   badLedger === 0, badLedger + ' ledger mismatches over ' + (COMPARISONS + SEEDS) + ' settled rounds',
   'a double credit or a debit of something other than the stake — the defect that left 51 assertions green in the sibling gate');

ok('A7 ...and the sample is not vacuous: it really did play to natural ends',
   /* `relights >= 0` was written here first and is a TAUTOLOGY — a counter can
    * never be negative. It is `> 0`: the round really must have cleared a board
    * and relit it, or A1-A4 never exercised the relight at all. */
   bustCount > 0 && dotsTotal > SEEDS * 100 && relights > 0 && fakeBusterEvents > 0,
   bustCount + '/' + SEEDS + ' rounds ended on a Buster, ' + capCount + ' hit the 5000x cap, ' +
   runupDeaths + ' died inside the run-up, ' + relights + ' board relights, ' +
   Math.round(dotsTotal / SEEDS) + ' dots a round on average',
   'a policy that ends every round on dot 1, which would make A1-A4 prove nothing');

/* ────────────────────────────────────────────────────────────────────────────
 * B · THE CASH-OUT PATH at all three stakes
 * ──────────────────────────────────────────────────────────────────────────── */
say('\n=========== B . THE SAME, BUT CASHING OUT (the rope) ===========\n');

let bDivFp = 0, bDivCursor = 0, bBadScale = 0, bBadLedger = 0, bCashouts = 0;
const payoutsAt10 = [];
const GRAB_AT = 300;         // a fixed dot number, identical for every stake
for (let i = 0; i < SEEDS; i++) {
  const seed = seedFor(100000 + i);
  const runs = STAKES.map((w) => play(M, seed, w, BAL_A, { grabAtDot: GRAB_AT }));
  const base = runs[0];
  if (base.outcomeNonMoney.won) bCashouts++;
  for (let r = 1; r < runs.length; r++) {
    const alt = runs[r];
    if (alt.fp !== base.fp) bDivFp++;
    if (alt.fpCursorsOnly !== base.fpCursorsOnly) bDivCursor++;
    const want = (alt.st.outcome.wagerLamports * alt.mulBps) / X.ONE_X_BPS;
    if (alt.payout !== want) bBadScale++;
    if (alt.balanceAfter - alt.balanceBefore !== alt.payout - alt.st.outcome.wagerLamports) bBadLedger++;
  }
  if (runs[1].outcomeNonMoney.won) payoutsAt10.push(runs[1].payout);
}
ok('B1 ' + (SEEDS * 2) + ' cross-stake comparisons on the CASH-OUT path are bit-identical',
   bDivFp === 0 && bDivCursor === 0,
   bDivFp + ' fingerprint divergences, ' + bDivCursor + ' cursor divergences; ' +
   bCashouts + '/' + SEEDS + ' seeds reached the rope by dot ' + GRAB_AT,
   'the rope cell, the rope going live, or the grab itself reading the stake');
ok('B2 ...and every cash-out pays the exact rational and squares with the ledger',
   bBadScale === 0 && bBadLedger === 0,
   bBadScale + ' scale errors, ' + bBadLedger + ' ledger mismatches',
   'a cash-out bonus that is not linear in the stake');
if (payoutsAt10.length) {
  const tot = payoutsAt10.reduce((a, b) => a + b, 0n);
  say('  every money figure below is at a FLAT $10.00 stake (10000000 lamports):');
  say('    cash-outs: ' + payoutsAt10.length + ',  total paid ' + tot + ' lamports' +
      '  (mean ' + (tot / BigInt(payoutsAt10.length)) + ' lamports = ' +
      (Number(tot / BigInt(payoutsAt10.length)) / 1e6).toFixed(6) + ')');
}

/* ────────────────────────────────────────────────────────────────────────────
 * C · CONTROLS — one must-pass, three must-fail
 * ──────────────────────────────────────────────────────────────────────────── */
say('\n=========== C . CONTROLS (an identity test without them is blind) ===========\n');

/* MUST-PASS: the instrument is not noisy */
{
  let noisy = 0;
  for (let i = 0; i < 25; i++) {
    const seed = seedFor(500000 + i);
    const a = play(M, seed, W10, BAL_A, {});
    const b = play(M, seed, W10, BAL_A, {});
    if (a.fp !== b.fp) noisy++;
  }
  ok('C0 MUST-PASS control: same seed, same stake, played twice -> bit-identical 25/25',
     noisy === 0, noisy + ' of 25 replays disagreed with themselves',
     'a hidden global (the SCRATCH cache, the listener list) leaking between rounds — if this is red, every green above is meaningless');
}

function mutant(name, find, replace) {
  if (XLROUND_SRC.indexOf(find) < 0) throw new Error('mutant ' + name + ': anchor not found: ' + find);
  const src = XLROUND_SRC.replace(find, replace);
  const p = join(OUT, 'mutant-' + name + '.js');
  writeFileSync(p, src);
  const mod = loadRound(src);
  mod.__installSyncDigest(sha256);
  armModule(mod);
  return { mod, path: p };
}

/* MUST-FAIL A — the fake-Buster RATE scales with the stake.
 * The canonical RG-C5 violation for a headless engine: the scare fires more
 * often when there is more money on the table. Nothing about the payout moves;
 * only the fanfare frequency does. */
{
  const mA = mutant('A-fake-rate-scales-with-stake',
    'if (u * FAKE_BUST_DEN < FAKE_BUST_NUM * XL.U_DEN) {',
    'var esc = s.wagerLamports >= 50000000n ? 3n : 1n;\n' +
    '    if (u * FAKE_BUST_DEN < FAKE_BUST_NUM * esc * XL.U_DEN) {');
  /* RE-FORMULATED 2026-08-25, AND THIS IS A STRENGTHENING, NOT A LOWERED BAR.
   *
   * It used to require `caught === 40` — every one of 40 seeds must diverge
   * across stakes on the mutant. That conflates two different things: whether
   * the GATE can see the defect, and whether the DEFECT SHOWED UP on that seed.
   * On three of these forty it does not show up at all: seeds #15, #26 and #36
   * are short rounds (38, 53 and 16 dots) where tripling the fake-Buster
   * threshold reclassifies no draw, and the mutant is BYTE-IDENTICAL to the
   * clean module at $100. There is nothing on those seeds to catch, and scoring
   * them as misses measures the seeds rather than the gate.
   *
   * So the seed is first asked whether the defect MANIFESTS — mutant vs CLEAN
   * module, same seed, same high stake — and the requirement is that every seed
   * where it manifests is caught. That is a strictly harder claim than the old
   * one in the direction that matters (a single manifesting-but-missed seed is
   * now a red that `caught === 40` would have let through if some other seed
   * happened to diverge), plus a NEW requirement the old assertion never made:
   * the manifest count must be high enough that the control is not hollow. A
   * control whose mutant is dormant on 39 of 40 seeds proves nothing, and
   * nothing in the old form would have said so. */
  let caught = 0, eventsCaught = 0, manifest = 0, dormant = 0, missed = [];
  for (let i = 0; i < 40; i++) {
    const seed = seedFor(600000 + i);
    const a = play(mA.mod, seed, W10, BAL_A, {});
    const b = play(mA.mod, seed, W100, BAL_A, {});
    /* does the injected defect do ANYTHING on this seed? */
    const cleanHi = play(M, seed, W100, BAL_A, {});
    const shows = cleanHi.fp !== b.fp;
    if (shows) manifest++; else dormant++;
    if (a.fp !== b.fp) caught++; else if (shows) missed.push('#' + i);
    if (a.fpEventsOnly !== b.fpEventsOnly) eventsCaught++;
  }
  ok('C1 MUST-FAIL control A: the fake-Buster rate scaled by the stake is caught on EVERY seed where it manifests (' +
     caught + '/' + manifest + ')',
     manifest >= 30 && caught === manifest && eventsCaught === manifest && missed.length === 0,
     caught + ' of the ' + manifest + ' seeds where the mutant actually differs from the CLEAN module were caught by the full ' +
     'fingerprint, ' + eventsCaught + ' by the EVENT diff alone; ' + dormant + ' of 40 seeds are DORMANT (the mutant is ' +
     'byte-identical to clean there, so there is nothing to catch) and are excluded from the denominator, not from the run.' +
     (missed.length ? '   MISSED WHILE MANIFEST: ' + missed.join(',') : '') + '   mutant: ' + mA.path,
     'the gate not looking at the emitted event stream — which is exactly the hole in assertion 3f of _qa-xl-round.mjs, ' +
     'whose walk() runs with fake busts OFF. It also goes red if the mutant goes DORMANT on more than a quarter of the ' +
     'seeds, because a control that mostly injects nothing is a green that measured nothing.');
}

/* MUST-FAIL B — CURSOR ONLY. One extra draw off the presentation tape at
 * commit when the stake is large, with fake busts OFF so nothing is ever
 * emitted. Every event, every verb, every rung, the whole outcome record:
 * identical. Only `tapeCursor(st,'fake')` moves. This is the control that
 * proves the cursor check is load-bearing rather than decorative. */
{
  /* RE-KEYED 2026-08-25: the injected line read `s.tape.fake`. The tape moved
   * into the module-private WeakMap, so that anchor produced a mutant that
   * THREW ("Cannot read properties of undefined") instead of one that leaked —
   * a must-fail control that cannot run is worse than none, because it looks
   * like a red. Inside seal() the private record is already bound as `P`. */
  const mB = mutant('B-cursor-only-stake-leak',
    "    s.phase = { kind: 'runup' };",
    "    if (s.wagerLamports >= 50000000n) { fillSync(P.tape.fake, seedBytes, 1); tapeTake(P.tape.fake, seedBytes); }\n" +
    "    s.phase = { kind: 'runup' };");
  let caughtFull = 0, caughtByCursor = 0, missedByEvents = 0;
  for (let i = 0; i < 40; i++) {
    const seed = seedFor(700000 + i);
    const a = play(mB.mod, seed, W10, BAL_A, { fakeBusts: false });
    const b = play(mB.mod, seed, W100, BAL_A, { fakeBusts: false });
    if (a.fp !== b.fp) caughtFull++;
    if (a.fpCursorsOnly !== b.fpCursorsOnly) caughtByCursor++;
    if (a.fpEventsOnly === b.fpEventsOnly) missedByEvents++;
  }
  ok('C2 MUST-FAIL control B: a stake-keyed draw that emits NOTHING is caught ' + caughtFull +
     '/40 — and ONLY by the cursor',
     caughtFull === 40 && caughtByCursor === 40 && missedByEvents === 40,
     caughtFull + '/40 caught overall, ' + caughtByCursor + '/40 by the cursor, and the event stream was ' +
     missedByEvents + '/40 IDENTICAL (i.e. an event-only gate would have reported PASS)   mutant: ' + mB.path,
     'the cursor comparison being decorative — if missedByEvents is 40 and caughtByCursor is 0, the leak ships invisibly');
}

/* MUST-FAIL C — the sealed run-up death dot read off the BALANCE. */
{
  /* RE-KEYED 2026-08-25: the anchor read `s.sealed.deathDot`. The seal is built
   * as a local `sealed` inside seal() and handed to the private record, so the
   * old anchor no longer existed and mutant() threw on it — killing this file
   * before C3 ran. Same defect injected, at the line it now lives on. */
  const mC = mutant('C-death-dot-reads-balance',
    'sealed.deathDot = XL.runupDeathDot(uDot);',
    'sealed.deathDot = XL.runupDeathDot((uDot + s.balanceLamports) % XL.U_DEN);');
  let caught = 0;
  for (let i = 0; i < 40; i++) {
    const seed = seedFor(800000 + i);
    const a = play(mC.mod, seed, W10, BAL_A, {});
    const b = play(mC.mod, seed, W10, BAL_B, {});
    if (a.fp !== b.fp) caught++;
  }
  ok('C3 MUST-FAIL control C: the sealed death dot reading the BALANCE is caught ' + caught + '/40',
     caught > 0,
     caught + '/40 of the balance-keyed seeds diverged. A PARTIAL catch is the CORRECT result and here is the arithmetic, because "some caught" is otherwise indistinguishable from a flaky gate: the mutant offsets the death draw by the balance, the two balances differ by ' +
     (BAL_A - BAL_B) + ' lamports, and a death-dot bucket is on average 2^32/40 = 107,374,182 wide — so the offset crosses a bucket boundary about 11.5% of the time, and ~11.5% of 40 is ~5. Anything non-zero here means the gate varies the balance independently of the wager; ZERO would mean it does not.   mutant: ' + mC.path,
     'the gate never varying the balance independently of the wager');
}

/* ────────────────────────────────────────────────────────────────────────────
 * SUMMARY
 * ──────────────────────────────────────────────────────────────────────────── */
say('\n============================================================');
SUMMARISED = true;
const notRun = REGISTERED.filter((r) => !SEEN.has(r));
if (notRun.length) { FAIL++; say('  DID NOT RUN: ' + notRun.join(', ')); }
say('  assertions: ' + SEEN.size + ' of ' + REGISTERED.length + ' ran');
say('  ' + PASS + ' passed, ' + FAIL + ' failed   (' + SEEDS + ' seeds, ' +
    (COMPARISONS + SEEDS * 2) + ' cross-stake comparisons)');
say('  VERDICT: ' + (FAIL === 0 ? 'PASS — js/xlround.js:77 is TRUE, measured.' : 'FAIL'));
say('============================================================\n');
writeFileSync(join(OUT, 'rgc5-stake.txt'), LINES.join('\n') + '\n');
process.exit(FAIL === 0 ? 0 : 1);
