/* SWOOBZ GRINDING-MECHANICS QA — IS THE PROGRESSION SURFACE LEGIBLE FROM OUTSIDE THE ENGINE?
 *
 *   node _qa-swoobz-grind.mjs [rounds]
 *
 * READ-ONLY on js/xlmath.js and js/xlround.js. It loads both exactly the way
 * _qa-xl-round.mjs does (new Function + __installSyncDigest seam) and asks ONE
 * question the money gates do not ask:
 *
 *     can a UI that has ONLY the exported surface draw the grind?
 *
 * Five sections, G1..G5. Every number is at a FLAT $10.00 STAKE
 * (SwoobahXLRound.DEFAULT_WAGER = 10000000n). Nothing is converted from
 * another stake.
 *
 * G2's relight detector is deliberately NOT keyed on `boardsCleared` — the
 * variable under test. It is keyed on `dotsLeftOnBoard` JUMPING UP, and the
 * gate keeps its own tally which is then compared to the module's counter.
 * (HANDOFF section 4: a prior gate keyed on boardsCleared observed zero
 * relights and reported green.)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { hash as nodeHash } from 'node:crypto';

const XLMATH_SRC = readFileSync('js/xlmath.js', 'utf8');
/* QA_XLROUND points the WHOLE gate at another copy of the module — the
 * must-fail-control seam, borrowed from _qa-xl-round.mjs. The real module is
 * never edited; a mutant is written to output/swoobzqa/ and pointed at. */
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const XLROUND_SRC = readFileSync(XLROUND_PATH, 'utf8');
new Function(XLMATH_SRC).call(globalThis);
const X = globalThis.SwoobahXL;
function loadRound() {
  const rootObj = { SwoobahXL: X };
  new Function('window', XLROUND_SRC)(rootObj);
  return rootObj.SwoobahXLRound;
}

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
    d = rotl(d, 11); return r;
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

const LINES = [];
const say = (s) => { LINES.push(s); console.log(s); };
let RAN = 0, FAILED = 0;
/* AN ASSERTION THAT NEVER RAN IS NOT A GREEN ONE.
 *
 * The summary said "N assertions ran" against no expected total, so a throw
 * anywhere dropped the rest silently — and on 2026-08-25 one did: `st.sealed`
 * became undefined when the seal moved into a module-private WeakMap, G1 threw
 * on `st.sealed.survivesRunup`, and the process exited 1 having run ZERO of 29
 * assertions with no line saying so. The register is printed from a process
 * 'exit' hook, which runs even on an uncaught throw. */
const REGISTERED = ['G1a', 'G1b', 'G1b2', 'G1c', 'G1d', 'G1d2', 'G1e', 'G1e2', 'G1f', 'G2a', 'G2b', 'G2b2', 'G2b3', 'G2c', 'G2c2', 'G2c3', 'G3a', 'G3a2', 'G3b', 'G3c', 'G3c2', 'G4a', 'G4b', 'G4c', 'G4c2', 'G4d', 'G4d2', 'G5a'];
/* G2c0 is CONDITIONAL BY DESIGN and is deliberately not in REGISTERED: it
 * only fires when the relight is SILENT, which on the real module never
 * happens and under control C5 always does. Registering it would make every
 * healthy run report a missing assertion, and a register that cries wolf is
 * a register nobody reads. */
const CONDITIONAL = ['G2c0'];
const SEEN = new Set();
let SUMMARISED = false;
function ok(id, pass, detail, wouldFail) {
  RAN++; SEEN.add(String(id).trim().split(/\s+/)[0]); if (!pass) FAILED++;
  say((pass ? 'PASS  ' : 'FAIL  ') + id + '  ' + detail);
  say('        would go red if: ' + wouldFail);
}
process.on('exit', (code) => {
  if (SUMMARISED) return;
  const missing = REGISTERED.filter((r) => !SEEN.has(r));
  console.log('\n  !! THE RUN DID NOT REACH ITS SUMMARY. ' + SEEN.size + ' of ' + REGISTERED.length + ' assertions ran');
  if (missing.length) console.log('  !! DID NOT RUN: ' + missing.join(', ') + '   (exit ' + code + ')');
});

/* THE CLIENT SEED THIS GATE PLAYS ON — fixed, and deliberately NOT all-zero.
 * Since 2026-08-25 every draw hashes serverSeed || clientSeed || tag || i. An
 * all-zero client-seed field is byte-identical to no field at all, so a module
 * that had dropped it would produce exactly these rounds and every comparison
 * in this file would still line up. Fixed keeps the traces reproducible;
 * non-zero keeps the field live. */
const CSG = Uint8Array.from([0x9b, 0x4e, 0x00, 0xd1, 0x7c, 0x25, 0xa8, 0x63]);
function note(s) { say('        . ' + s); }

const usd = (lam) => (Number(lam) / 1e6).toFixed(6);
/* BigInt-SAFE STRINGIFY. Added 2026-08-25: the 'relight' payload gained
 * `multiplierBps` (a BigInt) and `phase`, and a bare JSON.stringify of an
 * event now throws "Do not know how to serialize a BigInt" — which killed
 * this gate at G2b, 10 of 29 assertions in. The two new fields are ADDITIVE
 * and G2b's claim is unchanged: it asserts boardsCleared is IN the payload. */
const Jb = (v) => JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? x.toString() + 'n' : x));
const mul = (bps) => (Number(bps) / 10000).toFixed(4) + 'x';
const ROUNDS = Number(process.argv[2] || 60000);
const Z = 3.29;                       // two-sided 99.9%
const STAKE = 10000000n;              // $10.00 — Tim's standing convention

say('SWOOBZ GRINDING-MECHANICS QA — SWOOBAH MAN XL, headless money engine');
say('every money figure below is at a FLAT $10.00 STAKE (wagerLamports = 10000000n)');
say('rounds requested: ' + ROUNDS.toLocaleString('en-US'));
say('module under test: ' + XLROUND_PATH);

/* ══════════════════════════════════════════════════════════════════════════
 * G1 · IS THE METER LEGIBLE FROM THE OUTSIDE?
 * ══════════════════════════════════════════════════════════════════════════ */
say('\n============ G1 . THE METER ============\n');

const M1 = loadRound();
M1.__installSyncDigest(REAL_SHA);

/* pick a seed whose round SURVIVES the run-up, so the trace covers dot 1..45
 * and crosses the whole-dot. survivesRunup is readable straight after commit. */
const rng1 = mkRng(0x6C1D);
let traceSeed = null, st1 = null, tries = 0;
while (tries++ < 500) {
  const seed = seedFrom(rng1);
  const st = M1.makeState();
  st.fakeBusts = false;
  M1.commitSyncWithSeed(st, seed, CSG);
  /* RE-KEYED 2026-08-25: was `st.sealed.survivesRunup`. The seal is no longer a
   * field on the state — it lives in a module-private WeakMap and a page cannot
   * reach it, which is the fix. A HARNESS still may, through __privateSeam(),
   * and that door refuses to exist where a `document` does. Reading it here is
   * seed SELECTION, not a claim: this section needs a round that survives the
   * run-up so the trace covers dot 1..45 and crosses the whole-dot. */
  if (M1.__privateSeam(st).sealed.survivesRunup) { traceSeed = seed; st1 = st; break; }
}
if (!st1) throw new Error('no surviving seed found');
const SEAL1 = M1.__privateSeam(st1).sealed;

const EVENTS = [];
M1.subscribe((s, e) => { EVENTS.push({ e, at: s.dotsEaten }); });

say('stake ' + usd(st1.wagerLamports) + '  balance ' + usd(st1.balanceLamports) +
    '  sealed.survivesRunup=' + SEAL1.survivesRunup + '  sealed.deathDot=' + SEAL1.deathDot +
    '   (read through __privateSeam — the state does not carry the seal, and a page cannot reach it)');
say('');
say(' dot | phase | evt.rung | liveMultiplierBps | as x    | liveValue $ | isWhole | ropeIsLive | dotsLeft | verb');
say('-----+-------+----------+-------------------+---------+-------------+---------+------------+----------+------------');

const trace = [];
for (let d = 1; d <= 45; d++) {
  if (st1.phase.kind === 'settled') break;
  const before = EVENTS.length;
  const verb = M1.eatDot(st1);
  const evs = EVENTS.slice(before);
  const dotEv = evs.find((r) => r.e.type === 'dot');
  const lm = M1.liveMultiplierBps(st1);
  const lv = M1.liveValueLamports(st1);
  const row = {
    dot: st1.dotsEaten,
    phase: dotEv ? dotEv.e.phase : st1.phase.kind,
    evRung: dotEv ? dotEv.e.rung : null,
    liveMultiplierBps: lm,
    liveValueLamports: lv,
    isWhole: M1.isWhole(st1),
    ropeIsLive: M1.ropeIsLive(st1),
    dotsLeftOnBoard: st1.dotsLeftOnBoard,
    verb,
    otherEvents: evs.filter((r) => r.e.type !== 'dot').map((r) => r.e.type),
  };
  trace.push(row);
  say(' ' + String(row.dot).padStart(3) + ' | ' + row.phase.padEnd(5) + ' | ' +
      String(row.evRung).padStart(8) + ' | ' + String(lm).padStart(17) + ' | ' +
      mul(lm).padStart(7) + ' | ' + usd(lv).padStart(11) + ' | ' +
      String(row.isWhole).padStart(7) + ' | ' + String(row.ropeIsLive).padStart(10) + ' | ' +
      String(row.dotsLeftOnBoard).padStart(8) + ' | ' + verb +
      (row.otherEvents.length ? '  <- ' + row.otherEvents.join(',') : ''));
}

/* G1a — question (a)+(b): a multiplier and a money figure on EVERY dot. */
const badMul = trace.filter((r) => typeof r.liveMultiplierBps !== 'bigint');
const badVal = trace.filter((r) => typeof r.liveValueLamports !== 'bigint');
ok('G1a  liveMultiplierBps + liveValueLamports answer on all ' + trace.length + ' traced dots, both BigInt',
   badMul.length === 0 && badVal.length === 0,
   badMul.length + ' dots had no multiplier, ' + badVal.length + ' had no money figure',
   'either readout returning undefined/NaN, or a float leaking into the money path');

/* G1b — THE RUN-UP METER IS THE HIGH-RISK CLAIM. Does liveMultiplierBps move
 * DURING the run-up, i.e. is the 0.00x->1.00x fill reachable at all? A module
 * that reported the LADDER multiplier in the run-up would be pinned at 1.00x
 * for all 40 dots and the run-up meter could not be drawn. */
const runupRows = trace.filter((r) => r.phase === 'runup');
const distinctRunup = new Set(runupRows.map((r) => String(r.liveMultiplierBps)));
const runupMin = runupRows.length ? runupRows.reduce((a, r) => (r.liveMultiplierBps < a ? r.liveMultiplierBps : a), 999999n) : -1n;
ok('G1b  the run-up meter FILLS: ' + distinctRunup.size + ' distinct values over ' + runupRows.length +
   ' run-up dots, from ' + mul(runupMin) + ' up to 1.0000x',
   distinctRunup.size >= 20 && runupMin < 10000n,
   'distinct=' + distinctRunup.size + ' min=' + mul(runupMin),
   'liveMultiplierBps returning XL.multiplierBps(s.rung) in the run-up phase — it would read a flat 1.0000x on every one of the 40 dots and THE RUN-UP METER COULD NOT BE DRAWN');

/* G1b2 — the raw rung is also on the wire, so a UI can draw 17/40 not only a value. */
const rungOnWire = runupRows.every((r) => Number.isInteger(r.evRung));
ok('G1b2 the run-up RUNG is on the \'dot\' event on every run-up dot (0..' + X.RUNUP_RUNGS + ')',
   rungOnWire && runupRows.some((r) => r.evRung > 0),
   'rungOnWire=' + rungOnWire,
   'the dot event dropping its rung field, or emitting the ladder rung during the run-up');

/* G1c — is the meter CONTINUOUS across the whole-dot? A UI that binds to
 * evt.rung sees 40 -> 0. A UI that binds to liveMultiplierBps sees 1.0000x ->
 * 1.0000x. Prove both, because the render agent has to be told which to use. */
const wholeIdx = trace.findIndex((r) => r.otherEvents.includes('whole'));
let rungJump = null, mulJump = null;
if (wholeIdx >= 0) {
  const at = trace[wholeIdx], nxt = trace[wholeIdx + 1];
  rungJump = { runupRungAtWhole: at.evRung, ladderRungNext: nxt ? nxt.evRung : null };
  mulJump = { atWhole: at.liveMultiplierBps, next: nxt ? nxt.liveMultiplierBps : null };
  note('the whole-dot is dot ' + at.dot + ': evt.rung ' + at.evRung + ' (run-up scale) then ' +
       (nxt ? nxt.evRung : '?') + ' (ladder scale) on the next dot — THE SAME KEY, TWO SCALES');
  note('liveMultiplierBps across the same boundary: ' + mul(at.liveMultiplierBps) + ' -> ' +
       (nxt ? mul(nxt.liveMultiplierBps) : '?') + ' — continuous');
}
ok('G1c  runupValueBps(' + X.RUNUP_RUNGS + ') === multiplierBps(0) === 1.0000x, so the value meter is CONTINUOUS at the hand-over',
   X.runupValueBps(X.RUNUP_RUNGS) === X.multiplierBps(0) && X.multiplierBps(0) === 10000n,
   'runupValueBps(40)=' + X.runupValueBps(X.RUNUP_RUNGS) + ' multiplierBps(0)=' + X.multiplierBps(0),
   'the run-up ending on 0.96x (Tim\'s refuted first instinct) — the meter would visibly SNAP at the hand-over');

/* G1d — question (c): am I whole, and HOW FAR OFF? isWhole is a boolean; the
 * DISTANCE is only derivable from runupRung vs RUNUP_RUNGS. Prove both halves
 * are reachable from the exported surface. */
const distanceReachable = runupRows.every((r) => Number.isInteger(r.evRung)) &&
                          typeof X.RUNUP_RUNGS === 'number';
ok('G1d  "how far off whole" is derivable: RUNUP_RUNGS(' + X.RUNUP_RUNGS + ') - evt.rung, on every run-up dot',
   distanceReachable,
   'RUNUP_RUNGS=' + X.RUNUP_RUNGS + ' typeof=' + typeof X.RUNUP_RUNGS,
   'RUNUP_RUNGS falling out of the xlmath export list — the UI could then show a fill but not a "17 of 40"');
ok('G1d2 but there is NO exported readout that ANSWERS it — no rungsToWhole()/progress(); the UI must do the subtraction itself',
   typeof M1.rungsToWhole === 'undefined' && typeof M1.runupProgress === 'undefined',
   'M1.rungsToWhole=' + typeof M1.rungsToWhole,
   'somebody adding that readout (which would be an improvement, not a regression) — this assertion is a WATCH, flip it then');

/* G1e — question (d): what just happened on that dot? */
const verbs = new Set(trace.map((r) => r.verb));
const evVerbs = new Set(EVENTS.filter((r) => r.e.type === 'dot').map((r) => r.e.verb));
note('eatDot() return verbs seen in the trace: ' + [...verbs].join(', '));
note('\'dot\' EVENT verbs seen in the trace:   ' + [...evVerbs].join(', '));
ok('G1e  every dot carries a verb both as a return value AND on the \'dot\' event',
   trace.every((r) => typeof r.verb === 'string' && r.verb.length > 0) && evVerbs.size >= 1,
   'verbs=' + [...verbs].join('|'),
   'eatDot returning undefined, or the dot event dropping `verb`');
const wholeDotEvVerb = wholeIdx >= 0
  ? EVENTS.filter((r) => r.e.type === 'dot' && r.at === trace[wholeIdx].dot)[0].e.verb : '?';
ok('G1e2 THE VERBS DISAGREE at the whole-dot: eatDot() returns \'whole\' but the \'dot\' event for that same dot carries verb \'' +
   wholeDotEvVerb + '\'',
   wholeIdx >= 0 && trace[wholeIdx].verb === 'whole' &&
     EVENTS.filter((r) => r.e.type === 'dot' && r.at === trace[wholeIdx].dot)[0].e.verb !== 'whole',
   wholeIdx < 0 ? 'no whole-dot in the trace' :
     'return=' + trace[wholeIdx].verb + ' event.verb=' +
     EVENTS.filter((r) => r.e.type === 'dot' && r.at === trace[wholeIdx].dot)[0].e.verb,
   'the two being reconciled — flip this assertion then. An EVENT-ONLY subscriber never sees the verb \'whole\' on a dot; it must listen for the separate {type:\'whole\'} event.');

/* G1f — the state object handed to every listener carries the board counters,
 * so they ARE reachable even though there is no readout function for them. */
let sawState = null;
M1.subscribe((s) => { sawState = s; });
ok('G1f  emit(s, evt) hands the listener the LIVE state, so dotsLeftOnBoard / pelletsLeftOnBoard / boardsCleared / runupRung are reachable without a readout fn',
   trace.length > 0 && typeof st1.dotsLeftOnBoard === 'number' &&
     typeof st1.pelletsLeftOnBoard === 'number' && typeof st1.boardsCleared === 'number',
   'dotsLeftOnBoard=' + typeof st1.dotsLeftOnBoard,
   'makeState dropping any of those fields, or emit passing a copy that omits them');

/* G1g — the exported readout list, printed so the render agent can see the
 * whole surface at a glance. */
note('SwoobahXLRound readouts exported: ' +
     Object.keys(M1).filter((k) => typeof M1[k] === 'function').join(', '));
note('state fields a listener can read: ' + Object.keys(st1).join(', '));

/* ══════════════════════════════════════════════════════════════════════════
 * G2 · THE RELIGHT — VISIBLE AND COUNTABLE?
 * ══════════════════════════════════════════════════════════════════════════ */
say('\n============ G2 . THE RELIGHT ============\n');

const M2 = loadRound();
M2.__installSyncDigest(FAST);

/* THE DETECTOR IS `dotsLeftOnBoard` JUMPING UP — NEVER `boardsCleared`.
 * The gate keeps its OWN tally and only afterwards compares it to the module's
 * counter, which is the variable under test.
 *
 * THE BEFORE/AFTER PAIR FOR "THE MULTIPLIER SURVIVED" IS EVENT-BASED, and it
 * has to be: the relight fires INSIDE the same eatDot() call that just climbed
 * the rung, so sampling s.rung before eatDot() measures the climb, not the
 * relight (my first pass did exactly that and reported a false red). The
 * module emits the 'dot' event with the post-climb rung and THEN calls
 * refillIfCleared, which emits 'relight'. Comparing those two events is
 * therefore a clean read of exactly the window refillIfCleared owns — and it
 * is the same pair of numbers a subscribing UI would see. */
function attachRelightProbe(mod) {
  const rec = { lastDotRung: null, lastDotMul: null, lastDotVal: null, pairs: [] };
  mod.subscribe((s, e) => {
    if (e.type === 'dot') {
      rec.lastDotRung = e.rung;
      rec.lastDotMul = mod.liveMultiplierBps(s);
      rec.lastDotVal = mod.liveValueLamports(s);
    } else if (e.type === 'relight') {
      rec.pairs.push({
        atDot: s.dotsEaten,
        rungOnDotEvent: rec.lastDotRung,
        rungOnRelightEvent: e.rung,
        mulBefore: rec.lastDotMul, mulAfter: mod.liveMultiplierBps(s),
        valBefore: rec.lastDotVal, valAfter: mod.liveValueLamports(s),
        moduleCounter: e.boardsCleared,
      });
    }
  });
  return rec;
}
function driveNoCash(mod, seed, maxDots, rec) {
  const st = mod.makeState();
  st.fakeBusts = false;
  if (rec) rec.pairs.length = 0;
  mod.commitSyncWithSeed(st, seed, CSG);
  const balBefore = st.balanceLamports;
  let myRelights = 0, guard = 0;
  const relights = [];
  let prevLeft = st.dotsLeftOnBoard;
  while (st.phase.kind !== 'settled' && guard++ < maxDots) {
    const v = mod.eatDot(st);
    if (v === 'ignored' || v === 'stall') break;
    if (st.dotsLeftOnBoard > prevLeft) {            // <- INDEPENDENT SIGNAL
      myRelights++;
      relights.push({
        atDot: st.dotsEaten,
        leftBefore: prevLeft, leftAfter: st.dotsLeftOnBoard,
        moduleCounter: st.boardsCleared,
        pelletsLeftAfter: st.pelletsLeftOnBoard,
      });
    }
    prevLeft = st.dotsLeftOnBoard;
  }
  return { st, myRelights, relights, balBefore, pairs: rec ? rec.pairs.slice() : [] };
}

/* G2a — find a real round with at least one relight and quote it. */
const rec2 = attachRelightProbe(M2);
const rng2 = mkRng(0xB0A2D);
let hit = null, seen = 0;
while (seen++ < 4000 && !hit) {
  const r = driveNoCash(M2, seedFrom(rng2), 20000, rec2);
  if (r.myRelights >= 1) hit = r;
}
if (!hit) throw new Error('G2: no relight found in 4000 rounds — that is itself the finding');
const R0 = hit.relights[0];
/* A SILENT RELIGHT MUST BE A RED LINE, NOT A CRASH. My first pass indexed
 * hit.pairs[0] straight away; control C5 (the board refills but no 'relight'
 * event is emitted) made this file THROW, exit 1 with no FAIL line, and the
 * control could not tell that from an ordinary red. This is HANDOFF section 4
 * item 3 happening to my own gate. */
const SILENT = hit.pairs.length === 0;
if (SILENT) {
  ok('G2c0 THE RELIGHT IS SILENT: the board refilled (dotsLeftOnBoard jumped ' + R0.leftBefore +
     ' -> ' + R0.leftAfter + ') and NO \'relight\' event was emitted. No UI could draw the one thing Tim ruled on.',
     false, '0 relight events across ' + hit.myRelights + ' detected refills',
     'refillIfCleared not emitting — which is control C5');
}
const P0 = SILENT
  ? { atDot: R0.atDot, rungOnDotEvent: 'no event', rungOnRelightEvent: 'no event', mulBefore: -1n, mulAfter: -2n, valBefore: -1n, valAfter: -2n }
  : hit.pairs[0];
say('a REAL relit round, stake $10.000000, driven with NO cash-out:');
say('  relight #1 fires on dot ' + R0.atDot);
say('    dotsLeftOnBoard  ' + R0.leftBefore + '  ->  ' + R0.leftAfter + '   (the independent detector: it JUMPED UP)');
say('    ladder rung, \'dot\' event just before  ->  \'relight\' event just after: ' +
    P0.rungOnDotEvent + '  ->  ' + P0.rungOnRelightEvent);
say('    liveMultiplier   ' + mul(P0.mulBefore) + '  ->  ' + mul(P0.mulAfter));
say('    liveValue        $' + usd(P0.valBefore) + '  ->  $' + usd(P0.valAfter));
say('    pelletsLeftOnBoard after the relight: ' + R0.pelletsLeftAfter + ' of ' + M2.BOARD_POWER);
say('    module boardsCleared after: ' + R0.moduleCounter + '   (my own tally at that point: 1)');
say('  this round: my tally ' + hit.myRelights + ' relights, module says boardsCleared=' + hit.st.boardsCleared +
    ', settled ' + hit.st.outcome.won + ' at ' + mul(hit.st.outcome.multiplierBps) +
    ' after ' + hit.st.outcome.dotsEaten + ' dots');

ok('G2a  THE MULTIPLIER SURVIVES THE RELIGHT — rung ' + P0.rungOnDotEvent + ' -> ' + P0.rungOnRelightEvent +
   ', value $' + usd(P0.valBefore) + ' -> $' + usd(P0.valAfter) + ' across the board refill',
   P0.rungOnDotEvent === P0.rungOnRelightEvent && P0.mulBefore === P0.mulAfter && P0.valBefore === P0.valAfter,
   'rung ' + P0.rungOnDotEvent + '->' + P0.rungOnRelightEvent + ' mul ' + P0.mulBefore + '->' + P0.mulAfter,
   'refillIfCleared touching s.rung — which is exactly Tim\'s ruling being broken, and the ONLY reason the 5000x cap is reachable');

/* G2b — the relight EVENT actually carries what a UI needs. */
const M2b = loadRound();
M2b.__installSyncDigest(FAST);
const relightEvents = [];
let evStateLeft = [];
M2b.subscribe((s, e) => {
  if (e.type === 'relight') relightEvents.push({ e, dotsLeftOnBoard: s.dotsLeftOnBoard, pelletsLeft: s.pelletsLeftOnBoard, mul: M2b.liveMultiplierBps(s), val: M2b.liveValueLamports(s) });
});
const rng2b = mkRng(0xB0A2D);
let found2b = 0, guard2b = 0;
while (guard2b++ < 4000 && found2b === 0) {
  driveNoCash(M2b, seedFrom(rng2b), 20000, null);
  found2b = relightEvents.length;
}
const RE0 = relightEvents[0] || { e: { NO_RELIGHT_EVENT_EVER_EMITTED: true }, dotsLeftOnBoard: null, pelletsLeft: null, mul: 0n, val: 0n };
say('');
say('the \'relight\' event as a subscriber receives it: ' + Jb(RE0.e));
say('  + from the state handed with it: dotsLeftOnBoard=' + RE0.dotsLeftOnBoard +
    ' pelletsLeftOnBoard=' + RE0.pelletsLeft +
    ' liveMultiplier=' + mul(RE0.mul) + ' liveValue=$' + usd(RE0.val));
ok('G2b  the relight event answers (b) how many boards cleared — `boardsCleared` is IN the payload',
   Number.isInteger(RE0.e.boardsCleared) && RE0.e.boardsCleared >= 1,
   Jb(RE0.e),
   'the payload dropping boardsCleared, or the event never being emitted at all (control C5)');
/* RE-AIMED 2026-08-25. THE OLD CLAIM, WORD FOR WORD:
 *
 *   "G2b2 the relight event does NOT carry a multiplier or a money figure —
 *    only a raw ladder `rung`. The UI must call XL.multiplierBps(rung) itself"
 *   — and its own would-go-red line: "somebody adding multiplierBps to the
 *     payload — WHICH IS THE FIX; flip this assertion then."
 *
 * Somebody did. The payload now carries `multiplierBps` and `phase`, so the
 * assertion is flipped rather than deleted, and it gets teeth it could not have
 * had before: the multiplier in the payload is checked to be the RIGHT one, by
 * recomputing it from the rung the same payload carries. A field that is
 * present but wrong is worse than one that is absent, because a UI will draw
 * it. `phase` is required with it — `rung` is two different scales sharing one
 * name (0..40 in the run-up where 40 IS 1.00x, 0..2438 in the game where 0 IS
 * 1.00x), so a payload carrying rung without phase cannot be read at all. */
const wantMul = RE0.e.phase === 'runup' ? X.runupValueBps(RE0.e.rung)
              : Number.isInteger(RE0.e.rung) ? X.multiplierBps(RE0.e.rung) : null;
ok('G2b2 the relight event CARRIES the multiplier, and it is the right one: multiplierBps === ' +
   (RE0.e.phase === 'runup' ? 'XL.runupValueBps' : 'XL.multiplierBps') + '(rung) recomputed from the same payload = ' +
   (wantMul === null ? '???' : mul(wantMul)) + ', with `phase` present so `rung` can be read on the right scale',
   typeof RE0.e.multiplierBps === 'bigint' && wantMul !== null && RE0.e.multiplierBps === wantMul &&
     (RE0.e.phase === 'runup' || RE0.e.phase === 'game') && Number.isInteger(RE0.e.rung) &&
     typeof RE0.e.payoutLamports === 'undefined',
   Jb(RE0.e) + '   recomputed from rung=' + RE0.e.rung + ' phase=' + RE0.e.phase + ' -> ' + (wantMul === null ? '???' : wantMul + 'n'),
   'multiplierBps leaving the payload again (the UI is back to computing money itself), or — worse — STAYING and being ' +
   'wrong: a payload whose multiplier disagrees with its own rung, or one that drops `phase` so a reader cannot tell ' +
   'which of the two rung scales it is on. payoutLamports must stay ABSENT: the stake is not the event\'s business.');
ok('G2b3 "how many dots are left on THIS board" has NO event and NO readout function — it is only s.dotsLeftOnBoard on the state object, and BOARD_DOTS(' +
   M2b.BOARD_DOTS + ') is exported so the UI can render N/' + M2b.BOARD_DOTS,
   typeof M2b.dotsLeftOnBoard === 'undefined' && typeof M2b.BOARD_DOTS === 'number' &&
     Number.isInteger(RE0.dotsLeftOnBoard),
   'BOARD_DOTS=' + M2b.BOARD_DOTS,
   'BOARD_DOTS leaving the export list — the board-progress ring would then have no denominator');

/* G2c — the counter is TRUSTWORTHY: my independent tally must equal
 * boardsCleared on every round of a real sample. This is the check the old
 * gate could not make because it keyed on the variable under test. */
const M2c = loadRound();
M2c.__installSyncDigest(FAST);
const rec2c = attachRelightProbe(M2c);
const rng2c = mkRng(0x5EED2C);
const N2 = Math.min(ROUNDS, 60000);
let mismatch = 0, firstMismatch = '', relitRounds = 0, totalRelights = 0;
const boardsHist = [];
let capHits = 0, bestMul = 0n, rungSurvivedAll = 0, rungBrokeAll = 0;
for (let i = 0; i < N2; i++) {
  const r = driveNoCash(M2c, seedFrom(rng2c), 20000, rec2c);
  if (r.myRelights !== r.st.boardsCleared) {
    mismatch++;
    if (!firstMismatch) firstMismatch = 'round ' + i + ': my tally ' + r.myRelights + ' vs module ' + r.st.boardsCleared;
  }
  if (r.myRelights > 0) relitRounds++;
  totalRelights += r.myRelights;
  boardsHist.push(r.myRelights);
  for (const p of r.pairs) {
    if (p.rungOnDotEvent === p.rungOnRelightEvent && p.mulBefore === p.mulAfter && p.valBefore === p.valAfter) rungSurvivedAll++;
    else rungBrokeAll++;
  }
  if (r.st.outcome && r.st.outcome.cappedOut) capHits++;
  if (r.st.outcome && r.st.outcome.multiplierBps > bestMul) bestMul = r.st.outcome.multiplierBps;
}
boardsHist.sort((a, b) => a - b);
const q = (p) => boardsHist[Math.min(boardsHist.length - 1, Math.floor(p * boardsHist.length))];
const pRelit = relitRounds / N2;
const ciRelit = Z * Math.sqrt(pRelit * (1 - pRelit) / N2);
say('');
say(N2.toLocaleString('en-US') + ' NEVER-CASHING rounds at $10.00 (this is NOT typical play — it is the HANDOFF\'s own ride-forever population):');
say('  clears at least one board: ' + relitRounds.toLocaleString('en-US') + ' = ' +
    (pRelit * 100).toFixed(2) + '%  (99.9% CI +/- ' + (ciRelit * 100).toFixed(2) + 'pp, WIDTH ' + (2 * ciRelit * 100).toFixed(2) + 'pp)');
say('  boards relit: median ' + q(0.5) + ' . p90 ' + q(0.9) + ' . p99 ' + q(0.99) + ' . most ' + boardsHist[boardsHist.length - 1]);
say('  total relights observed: ' + totalRelights.toLocaleString('en-US'));
say('  highest payout multiplier seen: ' + mul(bestMul) + '  . cap hits: ' + capHits + ' of ' + N2.toLocaleString('en-US'));
ok('G2c  my INDEPENDENT relight tally equals the module\'s boardsCleared on all ' + N2.toLocaleString('en-US') + ' rounds',
   mismatch === 0,
   mismatch + ' mismatches, first: ' + firstMismatch,
   '`boardsCleared = 1` instead of `+= 1` (HANDOFF section 4\'s mutant) — my tally counts dot-count jumps, so it keeps counting past the first');
ok('G2c2 the rung AND the money survived every one of the ' + rungSurvivedAll.toLocaleString('en-US') +
   ' relights observed (\'dot\' event rung === \'relight\' event rung, same liveMultiplierBps, same liveValueLamports), and broke on 0',
   rungBrokeAll === 0 && rungSurvivedAll > 0,
   rungBrokeAll + ' relights moved the rung or the value',
   'any edit to refillIfCleared that resets, clamps or advances s.rung');
ok('G2c3 the \'relight\' EVENT count equals my dot-count-jump tally: ' + rungSurvivedAll.toLocaleString('en-US') +
   ' events vs ' + totalRelights.toLocaleString('en-US') + ' detected refills — two independent signals agreeing',
   rungSurvivedAll + rungBrokeAll === totalRelights,
   'events=' + (rungSurvivedAll + rungBrokeAll) + ' detector=' + totalRelights,
   'refillIfCleared refilling the board without emitting (a silent relight the UI could not draw), or emitting without refilling');

/* ══════════════════════════════════════════════════════════════════════════
 * G3 · THE FOUR POWER PELLETS — the dead-wired-power-up risk, sized
 * ══════════════════════════════════════════════════════════════════════════ */
say('\n============ G3 . THE POWER PELLETS ============\n');

const M3 = loadRound();
M3.__installSyncDigest(REAL_SHA);
const st3 = M3.makeState();
st3.fakeBusts = false;
M3.commitSyncWithSeed(st3, traceSeed, CSG);
/* walk to the game phase so the pellet is eaten where money exists */
let g3 = 0;
while (st3.phase.kind === 'runup' && g3++ < 500) M3.eatDot(st3);
for (let i = 0; i < 30 && st3.phase.kind === 'game'; i++) M3.eatDot(st3);

const pelletEvents = [];
M3.subscribe((s, e) => { if (e.type === 'power-pellet') pelletEvents.push(e); });

const snapBefore = {
  phase: st3.phase.kind,
  rung: st3.rung,
  runupRung: st3.runupRung,
  mul: M3.liveMultiplierBps(st3),
  val: M3.liveValueLamports(st3),
  bal: st3.balanceLamports,
  dotsEaten: st3.dotsEaten,
  dotsLeftOnBoard: st3.dotsLeftOnBoard,
  pelletsEaten: st3.pelletsEaten,
  pelletsLeftOnBoard: st3.pelletsLeftOnBoard,
  dotCursor: M3.tapeCursor(st3, M3.TAG_DOT),
  fakeCursor: M3.tapeCursor(st3, M3.TAG_FAKE),
};
const ret3 = M3.eatPowerPellet(st3);
const snapAfter = {
  phase: st3.phase.kind,
  rung: st3.rung,
  runupRung: st3.runupRung,
  mul: M3.liveMultiplierBps(st3),
  val: M3.liveValueLamports(st3),
  bal: st3.balanceLamports,
  dotsEaten: st3.dotsEaten,
  dotsLeftOnBoard: st3.dotsLeftOnBoard,
  pelletsEaten: st3.pelletsEaten,
  pelletsLeftOnBoard: st3.pelletsLeftOnBoard,
  dotCursor: M3.tapeCursor(st3, M3.TAG_DOT),
  fakeCursor: M3.tapeCursor(st3, M3.TAG_FAKE),
};
say('ONE eatPowerPellet() in the GAME phase at $10.00 stake, return value: \'' + ret3 + '\'');
say('  field                | before          | after');
say('  ---------------------+-----------------+----------------');
for (const k of Object.keys(snapBefore)) {
  say('  ' + k.padEnd(20) + ' | ' + String(snapBefore[k]).padEnd(15) + ' | ' + String(snapAfter[k]));
}
say('  event emitted: ' + JSON.stringify(pelletEvents[0]));

ok('G3a  the pellet moves NO MONEY and NO RUNG: rung, liveMultiplierBps, liveValueLamports ($' +
   usd(snapBefore.val) + '), balance and the dot tape cursor are all unchanged',
   snapAfter.rung === snapBefore.rung && snapAfter.mul === snapBefore.mul &&
   snapAfter.val === snapBefore.val && snapAfter.bal === snapBefore.bal &&
   snapAfter.dotCursor === snapBefore.dotCursor && snapAfter.dotsEaten === snapBefore.dotsEaten &&
   snapAfter.dotsLeftOnBoard === snapBefore.dotsLeftOnBoard,
   JSON.stringify({ before: String(snapBefore.mul), after: String(snapAfter.mul) }),
   'the deferred bonus being wired to the ladder without re-doing the RTP — HANDOFF 7.3 says a ladder jump is REAL MONEY and has to be paid for elsewhere');
ok('G3a2 the ONLY thing it moves is the two pellet counters and the event',
   snapAfter.pelletsEaten === snapBefore.pelletsEaten + 1 &&
   snapAfter.pelletsLeftOnBoard === snapBefore.pelletsLeftOnBoard - 1 &&
   pelletEvents.length === 1,
   JSON.stringify(pelletEvents),
   'eatPowerPellet not emitting, which would remove the ONLY hook the deferred bonus has');

/* G3b — the relight refills all four. Detected, again, by the DOT count
 * jumping up, and the pellet count is read afterwards. */
const M3b = loadRound();
M3b.__installSyncDigest(FAST);
const rng3b = mkRng(0xFEED3B);
let refillProof = null, g3b = 0;
while (g3b++ < 4000 && !refillProof) {
  const st = M3b.makeState(); st.fakeBusts = false;
  M3b.commitSyncWithSeed(st, seedFrom(rng3b), CSG);
  let prevLeft = st.dotsLeftOnBoard, guard = 0, ate = 0;
  while (st.phase.kind !== 'settled' && guard++ < 20000) {
    /* eat all four pellets early, so the refill is provably a REFILL */
    if (st.phase.kind === 'game' && ate < M3b.BOARD_POWER) { M3b.eatPowerPellet(st); ate++; continue; }
    const v = M3b.eatDot(st);
    if (v === 'ignored' || v === 'stall') break;
    if (st.dotsLeftOnBoard > prevLeft) {
      refillProof = { pelletsLeftAtRelight: st.pelletsLeftOnBoard, pelletsEaten: st.pelletsEaten, dot: st.dotsEaten, ate };
      break;
    }
    prevLeft = st.dotsLeftOnBoard;
  }
}
say('');
say('a round where all 4 pellets were eaten BEFORE the board cleared:');
say('  at the relight (dot ' + refillProof.dot + '): pelletsLeftOnBoard = ' + refillProof.pelletsLeftAtRelight +
    ' (refilled to BOARD_POWER=' + M3b.BOARD_POWER + '), lifetime pelletsEaten = ' + refillProof.pelletsEaten);
ok('G3b  a relight REFILLS all ' + M3b.BOARD_POWER + ' pellets (Tim ratified, HANDOFF 7.2)',
   refillProof.pelletsLeftAtRelight === M3b.BOARD_POWER && refillProof.ate === M3b.BOARD_POWER,
   JSON.stringify(refillProof),
   'refillIfCleared not resetting pelletsLeftOnBoard — the bonus would be once-per-round instead of once-per-board');

/* G3c — the 4/4 readout. pelletsEaten is a LIFETIME counter, NOT per-board.
 * A UI that renders `pelletsEaten + "/4"` is wrong from the second board on,
 * and wrong immediately if the render layer ever double-fires the call. */
say('');
say('  pelletsEaten across the relight above: ' + refillProof.pelletsEaten +
    '  — rendering "' + refillProof.pelletsEaten + '/' + M3b.BOARD_POWER + '" would already be wrong');
ok('G3c  pelletsEaten is a LIFETIME counter and the \'power-pellet\' event carries ONLY that one. The per-board number a 4/4 readout needs is s.pelletsLeftOnBoard, which the event does NOT carry',
   typeof pelletEvents[0].pelletsLeftOnBoard === 'undefined' &&
     Number.isInteger(pelletEvents[0].pelletsEaten),
   JSON.stringify(pelletEvents[0]),
   'the event gaining pelletsLeftOnBoard — that IS the fix; flip this assertion then');

/* G3c2 — the engine cannot refuse a pellet that is not there. */
const M3c = loadRound();
M3c.__installSyncDigest(REAL_SHA);
const st3c = M3c.makeState(); st3c.fakeBusts = false;
M3c.commitSyncWithSeed(st3c, traceSeed, CSG);
let g3c = 0; while (st3c.phase.kind === 'runup' && g3c++ < 500) M3c.eatDot(st3c);
const rets = [];
for (let i = 0; i < 9; i++) rets.push(M3c.eatPowerPellet(st3c));
say('  nine eatPowerPellet() calls on ONE board (only ' + M3c.BOARD_POWER + ' pellets exist):');
say('    returns: ' + rets.join(', '));
say('    pelletsEaten = ' + st3c.pelletsEaten + '   pelletsLeftOnBoard = ' + st3c.pelletsLeftOnBoard);
ok('G3c2 the engine ACCEPTS 9 pellets on a 4-pellet board — every call returns \'power-pellet\' and pelletsEaten reaches ' +
   st3c.pelletsEaten + '. It cannot refuse a pellet that is not there, so a render-layer double-fire is invisible to the money layer AND corrupts a pelletsEaten-based readout',
   rets.every((r) => r === 'power-pellet') && st3c.pelletsEaten === 9 && st3c.pelletsLeftOnBoard === 0,
   'returns=' + rets.join('|') + ' eaten=' + st3c.pelletsEaten + ' left=' + st3c.pelletsLeftOnBoard,
   'eatPowerPellet gaining a `if (s.pelletsLeftOnBoard === 0) return \'ignored\'` guard — that is the fix; flip this assertion then. NOTE: no money moves either way, so this is a LEGIBILITY defect, not a payout one.');

/* ══════════════════════════════════════════════════════════════════════════
 * G4 · IS THE GRIND'S SHAPE HONEST?
 * ══════════════════════════════════════════════════════════════════════════ */
say('\n============ G4 . THE SHAPE OF THE GRIND ============\n');

/* (a) ALGEBRA, not simulation: the ladder is a deterministic array, so the
 * rung at which each milestone is first met is a search over LADDER. A dot
 * that CLIMBS advances exactly one rung, so the rung index IS the minimum dot
 * count to reach it. */
const capR = X.capRung();
function firstRungAtLeast(x) {
  const want = BigInt(Math.round(x * 10000));
  for (let r = 0; r <= capR; r++) if (X.multiplierBps(r) >= want) return r;
  return -1;
}
const MILE = [1.5, 2, 5, 10, 100, 1000, 5000];
say('METHOD: ALGEBRA (a search over the frozen LADDER array). No simulation used for this table.');
say('stake $10.00 flat.');
say('');
say('  target   | rung  | exact multiplier | cash-out value | MIN dots after 1.00x | MIN dots from dot 1 | MIN boards');
say('  ---------+-------+------------------+----------------+----------------------+---------------------+-----------');
const shape = [];
for (const m of MILE) {
  const r = firstRungAtLeast(m);
  const bps = X.multiplierBps(r);
  const val = X.settleLamports(STAKE, bps);
  const minDotsAfter = r;                       // one climb = one rung
  const minDotsTotal = X.RUNUP_RUNGS + r;       // + the 40-dot minimum run-up
  const boards = minDotsTotal / M1.BOARD_DOTS;
  shape.push({ target: m, rung: r, bps, val, minDotsAfter, minDotsTotal, boards });
  say('  ' + (m + 'x').padStart(8) + ' | ' + String(r).padStart(5) + ' | ' + mul(bps).padStart(16) +
      ' | $' + usd(val).padStart(13) + ' | ' + String(minDotsAfter).padStart(20) +
      ' | ' + String(minDotsTotal).padStart(19) + ' | ' + boards.toFixed(2).padStart(9));
}
ok('G4a  the cap is rung ' + capR + ' = ' + mul(X.multiplierBps(capR)) + ' = $' + usd(X.settleLamports(STAKE, X.multiplierBps(capR))) + ' on a $10.00 stake',
   X.multiplierBps(capR) === X.MAX_WIN_BPS && X.MAX_WIN_BPS === 50000000n,
   'capRung=' + capR + ' mul=' + X.multiplierBps(capR),
   'the ladder step or the cap constant moving — the whole grind table above rescales');

/* (b) board clears for the cap — the run-up costs 40 dots and a board is 466. */
const capMinDots = X.RUNUP_RUNGS + capR;
const capBoards = capMinDots / M1.BOARD_DOTS;
const capRelights = Math.ceil(capMinDots / M1.BOARD_DOTS) - 1;
say('');
say('  (b) THE CAP IN BOARDS, best case (every single dot climbs, zero tiks):');
say('      ' + X.RUNUP_RUNGS + ' run-up dots + ' + capR + ' ladder rungs = ' + capMinDots +
    ' dots = ' + capBoards.toFixed(3) + ' boards of ' + M1.BOARD_DOTS);
say('      => AT LEAST ' + capRelights + ' RELIGHTS. Without the relight the cap is UNREACHABLE:');
const oneBoardRung = M1.BOARD_DOTS - X.RUNUP_RUNGS;
say('      one board alone tops out at rung ' + oneBoardRung + ' = ' + mul(X.multiplierBps(oneBoardRung)) +
    ' = $' + usd(X.settleLamports(STAKE, X.multiplierBps(oneBoardRung))) + ' on $10.00');
ok('G4b  the relight is LOAD-BEARING for the ceiling: one board caps at ' + mul(X.multiplierBps(oneBoardRung)) +
   ', the advertised ceiling is ' + mul(X.MAX_WIN_BPS) + ', so the cap needs >= ' + capRelights + ' relights',
   X.multiplierBps(oneBoardRung) < X.MAX_WIN_BPS && capRelights >= 5,
   'oneBoard=' + X.multiplierBps(oneBoardRung) + ' capRelights=' + capRelights,
   'BOARD_DOTS or the ladder step changing so one board reaches the cap — the relight would stop being the ceiling');

/* (c) DOES A REAL PLAYER EVER SEE BOARD 2? Simulation, because the tik makes
 * dots-to-a-rung a random walk. Three stopping rules, all at $10.00. */
say('');
say('  (c) WHO EVER SEES BOARD 2? METHOD: SIMULATION (the tik makes dots-to-rung a random walk).');
const M4 = loadRound();
M4.__installSyncDigest(FAST);
function battery(label, stopAtBps, n, seedInt) {
  const rng = mkRng(seedInt);
  let staked = 0n, paid = 0n, relit = 0, reached2 = 0, wholeN = 0, ledgerBad = 0;
  const dotsArr = [];
  for (let i = 0; i < n; i++) {
    const st = M4.makeState(); st.fakeBusts = false;
    /* THE LEDGER BASELINE IS TAKEN BEFORE commit — commit itself debits the
     * wager, so a baseline taken after it makes the invariant fail on every
     * round (my first pass did exactly that: 8000 of 8000 "broke it"). */
    const balBefore = st.balanceLamports;
    M4.commitSyncWithSeed(st, seedFrom(rng), CSG);
    staked += st.wagerLamports;
    let prevLeft = st.dotsLeftOnBoard, guard = 0, myRelights = 0;
    while (st.phase.kind !== 'settled' && guard++ < 20000) {
      const v = M4.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (st.dotsLeftOnBoard > prevLeft) myRelights++;
      prevLeft = st.dotsLeftOnBoard;
      if (st.phase.kind === 'game' && stopAtBps !== null && X.multiplierBps(st.rung) >= stopAtBps) { M4.grabRope(st); break; }
    }
    if (st.phase.kind !== 'settled') continue;
    const moved = st.balanceLamports - balBefore;
    if (moved !== st.outcome.payoutLamports - st.outcome.wagerLamports) ledgerBad++;
    paid += st.outcome.payoutLamports;
    if (st.outcome.won) wholeN++;
    if (myRelights > 0) relit++;
    if (st.outcome.multiplierBps >= 20000n) reached2++;
    dotsArr.push(st.outcome.dotsEaten);
  }
  dotsArr.sort((a, b) => a - b);
  const qq = (p) => dotsArr[Math.min(dotsArr.length - 1, Math.floor(p * dotsArr.length))];
  const rtp = Number(paid) / Number(staked);
  /* per-round return is bounded by 5000x, so a normal CI on the mean needs the
   * sample sd, not a binomial. Compute the sd of the per-round return. */
  return { label, n, staked, paid, rtp, relit, reached2, wholeN, ledgerBad,
           medianDots: qq(0.5), p90Dots: qq(0.9), maxDots: dotsArr[dotsArr.length - 1] };
}
const N4 = Math.min(ROUNDS, 40000);
const rows4 = [
  battery('cash at 1.00x (the first instant you are whole)', 10000n, N4, 0xC451),
  battery('cash at 2.00x', 20000n, N4, 0xC452),
  battery('cash at 10.00x', 100000n, N4, 0xC453),
  battery('never cash (ride to the bust or the cap)', null, N4, 0xC454),
];
say('');
say('  ' + N4.toLocaleString('en-US') + ' rounds per row, stake $10.00 flat, payout read off the BALANCE LEDGER');
say('  stopping rule                                   | median dots | p90 dots | max dots | ever relit | RTP (balance)');
say('  ------------------------------------------------+-------------+----------+----------+------------+--------------');
for (const r of rows4) {
  say('  ' + r.label.padEnd(47) + ' | ' + String(r.medianDots).padStart(11) + ' | ' +
      String(r.p90Dots).padStart(8) + ' | ' + String(r.maxDots).padStart(8) + ' | ' +
      (((r.relit / r.n) * 100).toFixed(3) + '%').padStart(10) + ' | ' + (r.rtp * 100).toFixed(4) + '%');
}
const ledgerBadTotal = rows4.reduce((a, r) => a + r.ledgerBad, 0);
ok('G4c  the ledger invariant balanceAfter-balanceBefore === payout-wager held on every settled round of all four rows',
   ledgerBadTotal === 0,
   ledgerBadTotal + ' rounds broke it',
   'settle() double-crediting — HANDOFF section 4 item 2, the mutant that left 51 assertions green');
/* MY OWN HYPOTHESIS WAS WRONG AND THE MEASUREMENT SAYS SO. I predicted "a
 * player with a sane stopping rule never sees board 2" and asserted <1%. The
 * cash-at-2.00x row measured ~22%. The honest assertion is the SHAPE the
 * numbers actually have: the relight is invisible at the bottom of the ladder
 * and common in the middle of it. */
const cheap = rows4[0], sane = rows4[1], greedy = rows4[2];
const pS = sane.relit / sane.n, ciS = Z * Math.sqrt(pS * (1 - pS) / sane.n);
ok('G4c2 THE RELIGHT IS INVISIBLE AT 1.00x AND COMMON BY 2.00x: cash-at-1.00x relit ' +
   ((cheap.relit / cheap.n) * 100).toFixed(3) + '% (median ' + cheap.medianDots + ' dots), ' +
   'cash-at-2.00x relit ' + (pS * 100).toFixed(2) + '% (99.9% CI +/- ' + (ciS * 100).toFixed(2) +
   'pp, WIDTH ' + (2 * ciS * 100).toFixed(2) + 'pp, median ' + sane.medianDots + ' dots), ' +
   'cash-at-10.00x relit ' + ((greedy.relit / greedy.n) * 100).toFixed(2) + '% (median ' + greedy.medianDots + ' dots)',
   cheap.relit / cheap.n < 0.001 && pS > 0.10 && pS < 0.35 &&
     cheap.medianDots < sane.medianDots && sane.medianDots < greedy.medianDots,
   'cheap=' + ((cheap.relit / cheap.n) * 100).toFixed(3) + '% sane=' + (pS * 100).toFixed(2) +
     '% greedy=' + ((greedy.relit / greedy.n) * 100).toFixed(2) + '%',
   'the board size or the ladder step moving — either would slide the relight out of the 2.00x player\'s session, and the relight is the ONLY ceiling this game has');
say('');
say('  ^ the never-cash row pays ~nothing because ride-forever busts with ~96% certainty and the ONLY');
say('    payer is the 5000x cap (14 in 60,000 per the HANDOFF). Its RTP is not a defect and not a');
say('    number to quote — it is the martingale being honest. Every row with a stopping rule pays ~96%.');
say('  ^ NOTE ON THE HANDOFF FIGURES (48.2% clear a board, median 451 dots, p90 1570, longest 7010):');
say('    those are the NEVER-CASH row and nothing else. The row above reproduces them.');
say('    They are NOT typical play and must never be quoted as such.');

/* G4d — one RTP row at $10.00 with a stated CI WIDTH, computed from the
 * balance ledger, on the CHEAPEST-VARIANCE stopping rule (cash at 1.00x),
 * because ride-forever's variance makes any CI useless. */
const r1 = rows4[0];
/* cash-at-1.00x pays exactly 0 or exactly 1.0000x the stake, so the per-round
 * return is Bernoulli and a binomial CI is exact for it. */
const pWin = r1.wholeN / r1.n;
const seR = Math.sqrt(pWin * (1 - pWin) / r1.n);
const ciR = Z * seR;
say('');
say('  RTP at a $10.00 stake, rule "cash the instant you are whole" (per-round return is exactly 0 or exactly 1.0000x, so the CI is exact):');
say('    staked $' + usd(r1.staked) + '  paid $' + usd(r1.paid));
say('    RTP = ' + (r1.rtp * 100).toFixed(4) + '%   99.9% CI +/- ' + (ciR * 100).toFixed(4) +
    'pp  ->  WIDTH ' + (2 * ciR * 100).toFixed(4) + 'pp  ->  [' +
    ((r1.rtp - ciR) * 100).toFixed(4) + '%, ' + ((r1.rtp + ciR) * 100).toFixed(4) + '%]');
ok('G4d  that interval contains the designed 96.0000% and its WIDTH is under 1.50pp (an interval that contains everything measures nothing)',
   Math.abs(r1.rtp - 0.96) < ciR && 2 * ciR < 0.015,
   'rtp=' + r1.rtp.toFixed(6) + ' ci=' + ciR.toFixed(6),
   'the run-up coin drifting off 96/100, or the sample being too small to say anything — the WIDTH clause makes a tiny run go red rather than green-by-vagueness');
ok('G4d2 NO BOOST/BONUS-BUY EXISTS TO RE-RUN THE RTP WITH: eatPowerPellet moves no money (G3a), so there is no boosted-RTP number to compute and the casino-fairness cross-flag is VACUOUS TODAY',
   snapAfter.mul === snapBefore.mul && snapAfter.bal === snapBefore.bal,
   'the pellet moved money',
   'the deferred bonus landing — at which point this assertion MUST be replaced by a real boosted-RTP battery');

/* ══════════════════════════════════════════════════════════════════════════
 * G5 · WHAT IS DEFERRED, BY NAME
 * ══════════════════════════════════════════════════════════════════════════ */
say('\n============ G5 . DEFERRED, BY NAME ============\n');
const DEFERRED = [
  ['upgrade-effect visibility (pixel-diff tier1/2/3)', 'the FEATURE does not exist (G5a: no `upgrade` field) — the render surface does exist since 0c2ba68', 'a persistent upgrade that this game does not have'],
  ['tier-unlock celebration (RG-C5 tier-coded not streak-coded)', 'the FEATURE does not exist (G5a: no `tier`/`streak` field). A HUD now exists — js/xlplay.js hud()', 'a tier system that this game does not have'],
  ['ownership-points float (1.0x win / 1.5x loss)', 'the FEATURE does not exist (G5a: no `ownershipPoints`/`points` field)', 'an ownership-points model, which xlround.js has no field for'],
  ['BONUS BUY / DETONATOR / BOOST START catalogue affordance', 'the FEATURE does not exist BY DESIGN (see G4d2)', 'a per-round purchasable, which the money design deliberately has none of'],
  ['thumb-zone reachability of any grinding CTA', 'there is no grinding CTA to reach, and no lobby', 'a built mobile lobby card'],
  ['lobby thumbnail conveys the mechanic at glance', 'no LOBBY exists (the board does)', 'lobby art, which does not exist yet'],
  ['does the meter FEEL good', 'the playable build EXISTS (boardxl.html + P.hud()); the other half is a human', 'Tim, at the board. Not automatable — correctly deferred'],
  ['fake-vs-real Buster indistinguishability at the pixels', 'NOT BLOCKED ANY MORE — OWNED BY _qa-xl-play.mjs (assertion 13k + control tintfake)', 'nothing. The render layer landed 2026-08-25 at 0c2ba68. This gate is pure-node and cannot hold a 2D context, so the pixel diff belongs where the Chrome harness already lives'],
];
for (const [what, why, needs] of DEFERRED) {
  say('  DEFERRED  ' + what);
  say('            reason: ' + why);
  say('            needs:  ' + needs);
}
say('');
say('  js/xlplay.js (the playable circles layer) LANDED on 2026-08-25 at 0c2ba68 and is driven live in');
say('  Chrome by _qa-xl-play.mjs. The text that stood here until 2026-08-28 still said it "is being');
say('  written by another agent and was NOT read" — it had been false for three days, and it asserted a');
say('  re-run obligation nobody discharged. THE LESSON, kept deliberately: a deferral is a CLAIM, and a');
say('  claim with no expiry rots into a lie that reads exactly like a considered decision.');
say('  Every reason above is now the real blocker (the missing FEATURE, which G5a proves), not a missing');
say('  surface. The one probe the render layer actually unblocked moved to _qa-xl-play.mjs, where the');
say('  Chrome harness lives — this file is pure-node and cannot hold a canvas context.');

const FIELDS_ABSENT = ['ownershipPoints', 'points', 'tier', 'streak', 'upgrade', 'boost', 'bonusBuy', 'detonator'];
const present = FIELDS_ABSENT.filter((k) => k in st1 || k in M1);
ok('G5a  the engine has NO ownership-points / tier / streak / upgrade / boost / bonus-buy field at all — the Swoobz grinding vocabulary is ABSENT, not broken',
   present.length === 0,
   'found: ' + present.join(', '),
   'any of those fields appearing — at which point every deferred probe above becomes runnable and MUST be run');

say('\n============ SUMMARY ============\n');
SUMMARISED = true;
const notRun = REGISTERED.filter((r) => !SEEN.has(r));
if (notRun.length) { FAILED++; say('DID NOT RUN: ' + notRun.join(', ')); }
say(SEEN.size + ' of ' + REGISTERED.length + ' registered assertions ran');
say(RAN + ' assertions ran, ' + (RAN - FAILED) + ' green, ' + FAILED + ' red');
say('A RUN THAT DID NOT EXECUTE EVERY ASSERTION IS NOT A GREEN RUN.');
writeFileSync('output/swoobzqa/grind-run.txt', LINES.join('\n') + '\n');
writeFileSync('output/swoobzqa/grind-trace.json', JSON.stringify({
  stakeLamports: String(STAKE),
  trace: trace.map((r) => ({ ...r, liveMultiplierBps: String(r.liveMultiplierBps), liveValueLamports: String(r.liveValueLamports) })),
  relight: { detector: R0, eventPair: { ...P0, mulBefore: String(P0.mulBefore), mulAfter: String(P0.mulAfter), valBefore: String(P0.valBefore), valAfter: String(P0.valAfter) } },
  shape: shape.map((s) => ({ ...s, bps: String(s.bps), val: String(s.val) })),
  batteries: rows4.map((r) => ({ ...r, staked: String(r.staked), paid: String(r.paid) })),
}, null, 2));
process.exit(FAILED ? 1 : 0);
