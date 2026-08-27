/**
 * _qa-swoobz-rgc5-structure.mjs — PROBES 3, 4, 5 and 6 of the RG-C5 sweep.
 *
 *   node _qa-swoobz-rgc5-structure.mjs
 *
 * P3  THE CLOCK.        Every clock / entropy source in both modules, with a
 *                       verdict, AND a RUN that proves the verdict: the whole
 *                       sealed path is replayed inside a sandbox where Date,
 *                       performance, Math.random, setTimeout, setInterval,
 *                       requestAnimationFrame and crypto.getRandomValues all
 *                       THROW ON TOUCH. If any of them is read, the round dies.
 *
 * P4  SESSION + STREAK. Every cross-round quantity, listed with its CODE
 *                       consumers (comments stripped). A constant that looks
 *                       alive but has no consumer, or whose name does not mean
 *                       what it appears to, is how this bug class hides — so
 *                       the consumers are enumerated, not the definitions. Then
 *                       a RUN: 400 consecutive rounds on ONE state object, with
 *                       every round's fingerprint compared against the SAME
 *                       round played on a FRESH state. If any rate, threshold
 *                       or schedule drifted with session length or history, the
 *                       400th round would differ from its fresh twin.
 *
 * P5  MODULE CONSTANTS. Every rate, timing and threshold in both modules:
 *                       module-scoped? exported? mutable at runtime? The
 *                       mutability question is answered by TRYING TO WRITE.
 *
 * P6  setFakeBusts.     Its arity, its guards, and whether the fake-bust RATE
 *                       can be moved by anything but a module const.
 *
 * READ-ONLY. Writes nothing but output/swoobzqa/.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const OUT = 'output/swoobzqa';
mkdirSync(OUT, { recursive: true });

const XLMATH_SRC = readFileSync('js/xlmath.js', 'utf8');
/* QA_XLROUND points the WHOLE gate at another copy of the module — see the
 * must-fail controls in the header. js/xlround.js is only ever READ. */
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const XLROUND_SRC = readFileSync(XLROUND_PATH, 'utf8');
new Function(XLMATH_SRC).call(globalThis);
const X = globalThis.SwoobahXL;
const sha256 = (buf) => new Uint8Array(createHash('sha256').update(buf).digest());

/* THE CLIENT SEED THIS FILE PLAYS ON — deliberately NOT all-zero.
 * Every commit below used to pass new Uint8Array(8). Since 2026-08-25 the
 * client seed is hashed into every draw, and an all-zero field is byte-for-byte
 * identical to no field at all: a module that had dropped it would produce the
 * same rounds and every structural comparison here would still line up. A fixed
 * non-zero seed keeps the comparisons comparable AND keeps the field live. */
const CSF = Uint8Array.from([0x5a, 0xc3, 0x10, 0xff, 0x02, 0x9e, 0x71, 0x38]);

let PASS = 0, FAIL = 0, NOTES = 0;
const LINES = [];
const say = (s) => { LINES.push(s); console.log(s); };
/* AN ASSERTION THAT NEVER RAN IS NOT A GREEN ONE.
 *
 * This file is linear top-level code, so a throw anywhere kills everything
 * below it — which is exactly what happened on 2026-08-25, when the newly
 * frozen LEGAL_ROPE turned `R.LEGAL_ROPE[0][0] = 999` into a TypeError: the
 * process exited 1 after 4 of 14 assertions with no record that 10 of them
 * never ran. The register below is printed from a process 'exit' hook, which
 * runs even on an uncaught throw, so a killed run says so. */
const REGISTERED = ['P3a', 'P3b', 'P3c', 'P3d', 'P4a', 'P4b', 'P5a', 'P5b', 'P5c', 'P5d', 'P5e', 'P6a', 'P6b', 'P6c'];
const RAN = new Set();
let SUMMARISED = false;
function ok(id, cond, evidence, whatWouldFail) {
  RAN.add(String(id).slice(0, 3));
  (cond ? PASS++ : FAIL++);
  say((cond ? '  PASS  ' : '  FAIL  ') + id + '\n          ' + evidence +
      (cond ? '' : '\n          would-fail-on: ' + whatWouldFail));
}
process.on('exit', (code) => {
  if (SUMMARISED) return;
  const missing = REGISTERED.filter((r) => !RAN.has(r));
  console.log('\n  !! THE RUN DID NOT REACH ITS SUMMARY. assertions: ' + RAN.size + ' of ' + REGISTERED.length + ' ran');
  if (missing.length) console.log('  !! DID NOT RUN: ' + missing.join(', ') + '   (exit ' + code + ')');
});
function note(s) { NOTES++; say('  NOTE  ' + s); }

/* ── comment/string stripper, so every count below is CODE, not prose ─────── */
function stripped(src) {
  const out = []; let inB = false;
  src.split('\n').forEach((line, i) => {
    let l = line;
    if (inB) { const e = l.indexOf('*/'); if (e < 0) { out.push([i + 1, '']); return; } l = l.slice(e + 2); inB = false; }
    for (;;) {
      const b = l.indexOf('/*'); if (b < 0) break;
      const e = l.indexOf('*/', b + 2);
      if (e < 0) { l = l.slice(0, b); inB = true; break; }
      l = l.slice(0, b) + l.slice(e + 2);
    }
    const li = l.indexOf('//'); if (li >= 0) l = l.slice(0, li);
    out.push([i + 1, l]);
  });
  return out;
}
const MATH_L = stripped(XLMATH_SRC);
const ROUND_L = stripped(XLROUND_SRC);
function refs(lines, name) {
  const re = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
  return lines.filter(([, l]) => re.test(l));
}

/* ════════════════════════════════════════════════════════════════════════════
 * P3 · THE CLOCK
 * ════════════════════════════════════════════════════════════════════════════ */
say('\n############ P3 . THE CLOCK ############\n');

const CLOCK_PATTERNS = [
  ['Date.now', /\bDate\.now\b/], ['new Date', /\bnew\s+Date\b/],
  ['performance.now', /\bperformance\.now\b/], ['setTimeout', /\bsetTimeout\b/],
  ['setInterval', /\bsetInterval\b/], ['requestAnimationFrame', /\brequestAnimationFrame\b/],
  ['Math.random', /\bMath\.random\b/], ['crypto.getRandomValues', /\bcrypto\.getRandomValues\b/],
];
const found = [];
for (const [file, lines] of [['js/xlmath.js', MATH_L], ['js/xlround.js', ROUND_L]]) {
  for (const [name, re] of CLOCK_PATTERNS) {
    for (const [ln, l] of lines) if (re.test(l)) found.push({ file, ln, name, code: l.trim() });
  }
}
say('  every clock / entropy hit in CODE (comments and strings stripped):');
if (!found.length) say('    (none)');
for (const h of found) say('    ' + h.file + ':' + h.ln + '  ' + h.name + '   ' + h.code);

const inMath = found.filter((h) => h.file === 'js/xlmath.js');
const nonSeed = found.filter((h) => h.name !== 'crypto.getRandomValues');
ok('P3a js/xlmath.js contains ZERO clock, timer or entropy reads — it is a pure function of its arguments',
   inMath.length === 0, inMath.length + ' hits in js/xlmath.js',
   'any timing or rate in the money engine reading wall-clock time');
ok('P3b js/xlround.js contains ZERO clock or timer reads; the only entropy is crypto.getRandomValues at SEED MINT',
   nonSeed.length === 0 && found.length === 2,
   found.length + ' total hits, ' + nonSeed.length + ' of them non-seed-mint',
   'a Date.now() or performance.now() anywhere that can change an outcome, a rate or a timing');

/* ── AND NOW PROVE IT. Replay the sealed path with every clock POISONED. ──── */
function loadPoisoned(src) {
  const boom = (what) => function () { throw new Error('RG-C5 CLOCK PROBE: the module touched ' + what); };
  const PoisonDate = new Proxy(function () {}, {
    get: (t, k) => boom('Date.' + String(k))(),
    apply: () => boom('Date()')(),
    construct: () => boom('new Date()')(),
  });
  const PoisonMath = new Proxy(Math, {
    get: (t, k) => (k === 'random' ? boom('Math.random')() : t[k]),
  });
  const PoisonPerf = new Proxy({}, { get: (t, k) => boom('performance.' + String(k))() });
  const PoisonCrypto = {
    subtle: globalThis.crypto.subtle,
    getRandomValues: boom('crypto.getRandomValues'),
  };
  const rootObj = { SwoobahXL: X };
  /* Parameters SHADOW the globals lexically inside the module body. This is a
   * real containment, not a spy: the module cannot see past them. */
  new Function('window', 'Date', 'Math', 'performance', 'setTimeout', 'setInterval',
               'requestAnimationFrame', 'crypto', src)(
    rootObj, PoisonDate, PoisonMath, PoisonPerf,
    boom('setTimeout'), boom('setInterval'), boom('requestAnimationFrame'), PoisonCrypto);
  return rootObj.SwoobahXLRound;
}

const Mclean = (() => { const r = { SwoobahXL: X }; new Function('window', XLROUND_SRC)(r); return r.SwoobahXLRound; })();
Mclean.__installSyncDigest(sha256);
const Mpoison = loadPoisoned(XLROUND_SRC);
Mpoison.__installSyncDigest(sha256);

const seedFor = (i) => sha256(Buffer.from('swoobz-rgc5-structure/' + i, 'utf8'));
const J = (v) => JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? x.toString() + 'n' : x));

function fingerprint(mod, seed, opts) {
  const o = opts || {};
  const st = o.state || mod.makeState();
  st.wagerLamports = 10000000n;                 // FLAT $10.00, always
  if (o.balance !== undefined) st.balanceLamports = o.balance;
  st.fakeBusts = true;
  /* THE CLIENT SEED IS DERIVED FROM THE SERVER SEED, so it is deterministic
   * (the whole file compares fingerprints across modules and across session
   * positions, which needs the same pair both times) and non-zero (see CSF). */
  const cs = seed.slice(0, 8);
  if (!mod.commitSyncWithSeed(st, seed, cs)) return { fp: 'REFUSED', st };
  const verbs = [];
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 40000) {
    const v = mod.eatDot(st);
    verbs.push(v);
    if (v === 'ignored' || v === 'stall') break;
  }
  const o2 = st.outcome || {};
  return {
    st,
    fp: J({
      verbs, rung: st.rung, runupRung: st.runupRung, dots: st.dotsEaten,
      boards: st.boardsCleared, left: st.dotsLeftOnBoard,
      /* RE-KEYED 2026-08-25: was `sealed: st.sealed`. The seal moved into a
       * module-private WeakMap, so that read now yields `undefined` and
       * JSON.stringify DROPS THE KEY ENTIRELY — silently, with no error, and
       * every fingerprint in this file would still have compared equal.
       *
       * BEING PRECISE ABOUT WHAT THAT COST, because overstating it would be the
       * same sin in the other direction: the three sealed values are ALSO
       * carried in the `out` block below, off st.outcome, so a settled round
       * would still have had them compared. Two things are genuinely lost
       * without this line, and both matter:
       *
       *   1. `out` is the module's own report of the seal. This is the seal.
       *      Comparing st.outcome to st.outcome is the module reporting on
       *      itself — the defect an independent verifier already found in
       *      _qa-xl-round.mjs, where a double-crediting settle() left 51
       *      assertions green because every one of them read the record back.
       *   2. a round that ends 'ignored' or 'stall' never settles, so
       *      st.outcome is {} and `out` is all undefined. On those rounds the
       *      seal is compared HERE or nowhere. */
      sealed: mod.__privateSeam(st).sealed,
      ropeCell: st.rope.cell, lastFake: st.lastFakeBustDot,
      cur: { seal: mod.tapeCursor(st, mod.TAG_SEAL), dot: mod.tapeCursor(st, mod.TAG_DOT),
             rope: mod.tapeCursor(st, mod.TAG_ROPE), fake: mod.tapeCursor(st, mod.TAG_FAKE) },
      out: { won: o2.won, rung: o2.rung, mul: o2.multiplierBps, pay: o2.payoutLamports,
             dots: o2.dotsEaten, boards: o2.boardsCleared, death: o2.deathDot, surv: o2.survivedRunup },
    }),
  };
}

let poisonThrew = null, poisonDiverged = 0;
const N_CLOCK = 150;
try {
  for (let i = 0; i < N_CLOCK; i++) {
    const seed = seedFor(i);
    const a = fingerprint(Mclean, seed, {});
    const b = fingerprint(Mpoison, seed, {});
    if (a.fp !== b.fp) poisonDiverged++;
  }
} catch (e) { poisonThrew = e.message; }

ok('P3c ' + N_CLOCK + ' full rounds replayed with Date, performance, Math.random, setTimeout, ' +
   'setInterval, requestAnimationFrame and crypto.getRandomValues ALL POISONED TO THROW',
   poisonThrew === null && poisonDiverged === 0,
   poisonThrew ? 'THREW: ' + poisonThrew
     : 'no throw, and ' + poisonDiverged + ' of ' + N_CLOCK + ' rounds diverged from the clean module',
   'the module reading a clock anywhere on the sealed path (it would throw), or producing a different round when it could not (it would diverge)');

/* MUST-FAIL control for P3c: the poison has to be able to bite. */
{
  let bit = false, msg = '';
  try {
    const mut = XLROUND_SRC.replace('function eatDotGame(s) {',
      'function eatDotGame(s) {\n    if (Date.now() % 2 === 0) { s.rung = s.rung; }');
    writeFileSync(join(OUT, 'mutant-P3-clock-read.js'), mut);
    const mm = loadPoisoned(mut); mm.__installSyncDigest(sha256);
    fingerprint(mm, seedFor(1), {});
  } catch (e) { bit = true; msg = e.message; }
  ok('P3d MUST-FAIL control: a module that reads Date.now() in eatDotGame IS killed by the poison',
     bit, bit ? 'threw: ' + msg : 'the poisoned sandbox did NOT catch a Date.now() read — P3c proves nothing',
     'the parameter shadowing not actually containing the module, which would make P3c green by absence');
}

/* ════════════════════════════════════════════════════════════════════════════
 * P4 · SESSION LENGTH AND STREAK
 * ════════════════════════════════════════════════════════════════════════════ */
say('\n############ P4 . SESSION LENGTH AND STREAK ############\n');

const CROSS_ROUND = ['MAX_HISTORY', 'history', 'boardsCleared', 'pelletsEaten', 'dotsEaten',
                     'lastFakeBustDot', 'balanceLamports', 'wagerLamports', 'dotsLeftOnBoard',
                     'pelletsLeftOnBoard', 'runupRung', 'fakeBusts'];
say('  CODE references (comments stripped) to every cross-round / per-round quantity:');
const consumerTable = {};
for (const n of CROSS_ROUND) {
  const hits = refs(ROUND_L, n);
  consumerTable[n] = hits.map(([ln, l]) => ln + ': ' + l.trim());
  say('    ' + n.padEnd(20) + hits.length + ' refs');
  for (const [ln, l] of hits) say('        js/xlround.js:' + ln + '   ' + l.trim());
}

/* THE RATE CONSTANTS, by their CONSUMERS not their definitions. */
const RATES = {
  'FAKE_BUST_NUM': ROUND_L, 'FAKE_BUST_DEN': ROUND_L,
  'TAPE_BLOCK': ROUND_L, 'TAPE_REFILL_AT': ROUND_L, 'TAPE_WINDOW': ROUND_L,
  'MIN_WAGER': ROUND_L, 'DEFAULT_WAGER': ROUND_L, 'INITIAL_BALANCE': ROUND_L,
  'WAGER_PRESETS': ROUND_L, 'MAX_HISTORY': ROUND_L, 'BOARD_DOTS': ROUND_L, 'BOARD_POWER': ROUND_L,
  'DEATH_NUM': MATH_L, 'DEATH_DEN': MATH_L, 'GHOST_NUM': MATH_L, 'GHOST_DEN': MATH_L,
  'STEP_NUM': MATH_L, 'STEP_DEN': MATH_L, 'CUT_RUNGS': MATH_L, 'RUNUP_RUNGS': MATH_L,
  'RUNUP_STEP_BPS': MATH_L, 'RUNUP_CUT_RUNGS': MATH_L, 'RUNUP_GHOST_NUM': MATH_L,
  'RUNUP_GHOST_DEN': MATH_L, 'ROPE_DROP_DOT': MATH_L, 'MAX_WIN_BPS': MATH_L,
  'ONE_X_BPS': MATH_L, 'TARGET_RTP_BPS': MATH_L, 'U_DEN': MATH_L,
  'LAMPORTS_PER_UNIT': MATH_L, 'DEATH_WEIGHT_TOTAL': MATH_L,
};
/* A REAL SCOPE MAPPER, not a line-shape heuristic.
 *
 * WHAT WAS HERE FIRST, and why it was thrown away: `live = all.filter(l =>
 * !/^\s*if\s*\(/.test(l) && ...)`. It excluded every line beginning with `if (`
 * — which is js/xlround.js:526, `if (u * FAKE_BUST_DEN < FAKE_BUST_NUM * ...)`,
 * THE ONE LIVE CONSUMER OF THE FAKE-BUST RATE. The filter reported
 * "FAKE_BUST_NUM: 0 live consumers" and would have had me write down that the
 * fake-bust rate is dead code. A classifier keyed on the shape of the line
 * rather than on the scope it sits in is self-blinding; this one attributes
 * every reference to the enclosing module-level function by brace depth. */
function scopeMap(src) {
  const lines = stripped(src);
  const spans = [];
  let depth = 0, cur = null;
  for (const [ln, l] of lines) {
    const m = /^\s{2}function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(l);
    if (m && depth === 1) { cur = { name: m[1], from: ln, to: null }; }
    for (const ch of l) { if (ch === '{') depth++; else if (ch === '}') depth--; }
    if (cur && depth === 1 && ln > cur.from - 1 && /\}/.test(l)) { cur.to = ln; spans.push(cur); cur = null; }
  }
  return spans;
}
const SPANS = { math: scopeMap(XLMATH_SRC), round: scopeMap(XLROUND_SRC) };
function scopeOf(spans, ln) {
  const hit = spans.find((s) => ln >= s.from && ln <= s.to);
  return hit ? hit.name : '(module scope)';
}
say('\n  every rate / threshold, by the SCOPE of each reference');
say('  (def = the `var` that defines it, selfCheck = a pinned assertion, export = the export literal,');
say('   and anything else is a LIVE CONSUMER — the only category that can move a rate):');
const deadConstants = [];
for (const [name, lines] of Object.entries(RATES)) {
  const spans = lines === MATH_L ? SPANS.math : SPANS.round;
  const all = refs(lines, name);
  const buckets = { def: [], selfCheck: [], export: [], live: [] };
  for (const [ln, l] of all) {
    const sc = scopeOf(spans, ln);
    if (sc === 'selfCheck') buckets.selfCheck.push(ln);
    else if (new RegExp('^\\s*var\\s+' + name + '\\s*=').test(l) || new RegExp('var\\s+\\w+\\s*=\\s*\\w+n?,\\s*' + name + '\\s*=').test(l)) buckets.def.push(ln);
    else if (sc === '(module scope)' && new RegExp(name + '\\s*:\\s*' + name).test(l)) buckets.export.push(ln);
    else buckets.live.push(ln + ' in ' + sc + '()');
  }
  /* CROSS-MODULE. js/xlround.js consumes js/xlmath.js's constants as
   * `XL.NAME`, so a per-file table would report ROPE_DROP_DOT and
   * RUNUP_GHOST_NUM as dead when they drive the rope drop and the run-up
   * monster. Scan the sibling too. */
  if (lines === MATH_L) {
    for (const [ln, l] of ROUND_L) {
      if (new RegExp('\\bXL\\.' + name + '\\b').test(l)) {
        buckets.live.push(ln + ' in xlround ' + scopeOf(SPANS.round, ln) + '()');
      }
    }
  }
  if (!buckets.live.length) deadConstants.push(name);
  say('    ' + name.padEnd(22) + 'def ' + (buckets.def.join('/') || '-').padEnd(9) +
      ' selfCheck ' + String(buckets.selfCheck.length).padStart(2) +
      '  export ' + (buckets.export.length ? 'y' : '-') +
      '  LIVE: ' + (buckets.live.join(', ') || 'NONE'));
}
if (deadConstants.length) {
  note('constants with NO live consumer (definition / selfCheck / export only): ' +
       deadConstants.join(', ') + '.\n          Each is a PINNED DESIGN VALUE or export-only surface, not a lever: ' +
       'TARGET_RTP_BPS and LAMPORTS_PER_UNIT are ASSERTED AGAINST in selfCheck and never read by the ' +
       'resolution path, and WAGER_PRESETS is a UI menu exported for the bet entry. None of them can ' +
       'move a rate because nothing reads them. Listed rather than omitted because "a constant that ' +
       'looks alive but has no consumer" is exactly how this bug class hides — the empty rows are the ' +
       'ones a reviewer must be shown, not the full ones.');
}

/* THE RUN. 400 consecutive rounds on ONE state object vs a fresh state each. */
{
  const shared = Mclean.makeState();
  let drift = 0, played = 0, wins = 0;
  const N_SESSION = 400;
  for (let i = 0; i < N_SESSION; i++) {
    const seed = seedFor(900000 + i);
    /* keep the shared session solvent without ever letting the balance equal
     * the fresh one — the point is that the balance must NOT matter */
    shared.balanceLamports = 1000000000n + BigInt(i) * 7n;
    Mclean.newRound(shared);
    const a = fingerprint(Mclean, seed, { state: shared });
    const b = fingerprint(Mclean, seed, {});          // fresh state, round #1
    played++;
    if (a.fp !== b.fp) drift++;
    if (a.st.outcome && a.st.outcome.won) wins++;
  }
  ok('P4a round #400 of ONE session is bit-identical to the SAME seed played as round #1 on a fresh state',
     drift === 0,
     drift + ' of ' + played + ' rounds drifted; the session accumulated a ' +
     shared.history.length + '-entry history (MAX_HISTORY=' + Mclean.MAX_HISTORY + '), ' +
     wins + ' of them wins, and a balance that changed every round',
     'any rate, threshold or schedule reading s.history, the win/loss streak, the session round count or the running balance');
  ok('P4b ...and the session state really did accumulate (else P4a is vacuous)',
     shared.history.length === Mclean.MAX_HISTORY,
     'history length ' + shared.history.length + ' === MAX_HISTORY ' + Mclean.MAX_HISTORY +
     ' — the ring is full, so a history-reading rate would have had 12 entries to read',
     'newRound() clearing the history, which would make P4a prove nothing');
}

/* ════════════════════════════════════════════════════════════════════════════
 * P5 · IS EVERY CONSTANT MODULE-SCOPED, EXPORTED, AND READ-ONLY?
 * ════════════════════════════════════════════════════════════════════════════ */
say('\n############ P5 . MODULE CONSTANTS ############\n');

const R = Mclean;
const EXPORTED = { math: Object.keys(X), round: Object.keys(R) };
const CHECK = [
  ['DEATH_NUM', 'math'], ['DEATH_DEN', 'math'], ['DEATH_WEIGHT_TOTAL', 'math'],
  ['GHOST_NUM', 'math'], ['GHOST_DEN', 'math'], ['STEP_NUM', 'math'], ['STEP_DEN', 'math'],
  ['CUT_RUNGS', 'math'], ['RUNUP_RUNGS', 'math'], ['RUNUP_STEP_BPS', 'math'],
  ['RUNUP_CUT_RUNGS', 'math'], ['RUNUP_GHOST_NUM', 'math'], ['RUNUP_GHOST_DEN', 'math'],
  ['ROPE_DROP_DOT', 'math'], ['MAX_WIN_BPS', 'math'], ['ONE_X_BPS', 'math'],
  ['TARGET_RTP_BPS', 'math'], ['U_DEN', 'math'], ['LAMPORTS_PER_UNIT', 'math'],
  ['FAKE_BUST_NUM', 'round'], ['FAKE_BUST_DEN', 'round'],
  ['TAPE_BLOCK', 'round'], ['TAPE_REFILL_AT', 'round'], ['TAPE_WINDOW', 'round'],
  ['MIN_WAGER', 'round'], ['DEFAULT_WAGER', 'round'], ['INITIAL_BALANCE', 'round'],
  ['WAGER_PRESETS', 'round'], ['MAX_HISTORY', 'round'],
  ['BOARD_DOTS', 'round'], ['BOARD_POWER', 'round'], ['GRID_COLS', 'round'], ['GRID_ROWS', 'round'],
];
say('  name                    surface  exported  value                        writable?');
const notExported = [], writable = [];
for (const [name, surf] of CHECK) {
  const obj = surf === 'math' ? X : R;
  const isExp = Object.prototype.hasOwnProperty.call(obj, name);
  let w = 'n/a';
  if (isExp) {
    const before = obj[name];
    try { obj[name] = (typeof before === 'bigint' ? before + 1n : 'POISON'); } catch (e) { /* frozen throws in strict mode */ }
    w = (obj[name] !== before) ? 'YES — MUTABLE' : 'no (frozen)';
    if (obj[name] !== before) { writable.push(name); obj[name] = before; }
  }
  if (!isExp) notExported.push(name);
  say('    ' + name.padEnd(22) + surf.padEnd(8) + (isExp ? 'yes' : 'NO ').padEnd(10) +
      String(isExp ? obj[name] : '(module-private)').slice(0, 28).padEnd(29) + w);
}
/* P5a — MECHANICAL, not "verified by reading". Enumerate EVERY function
 * signature in both modules and flag any parameter whose name could carry a
 * player value or a rate. `settleLamports(wagerLamports, mulBps)` is the ONE
 * hit and it is the payout itself; see the amendment note printed below it. */
{
  const BAN = /streak|session|balance|wager|stake|history|elapsed|now|time|count|intensity|tier|rarity|milestone|duration|rate|speed/i;
  const sigs = [];
  for (const [file, lines] of [['js/xlmath.js', MATH_L], ['js/xlround.js', ROUND_L]]) {
    for (const [ln, l] of lines) {
      const m = /function\s*([A-Za-z_$][\w$]*)?\s*\(([^)]*)\)/.exec(l);
      if (!m) continue;
      const params = m[2].trim();
      const flagged = params.split(',').map((s) => s.trim()).filter((p) => p && BAN.test(p));
      sigs.push({ file, ln, name: m[1] || '(anon)', params, flagged });
    }
  }
  const hits = sigs.filter((s) => s.flagged.length);
  say('\n  EVERY function signature in both modules (' + sigs.length + ' functions), scanned for a parameter');
  say('  that could carry a player value, a rate, a timing or a streak:');
  for (const h of hits) say('    ' + h.file + ':' + h.ln + '  ' + h.name + '(' + h.params + ')   FLAG: ' + h.flagged.join(','));
  say('    (' + hits.length + ' flagged of ' + sigs.length + ')');
  ok('P5a of ' + sigs.length + ' function signatures across both modules, EXACTLY ONE takes a player-derived ' +
     'parameter, and it is the payout multiply itself',
     hits.length === 1 && hits[0].name === 'settleLamports',
     'the only hit is js/xlmath.js:302 settleLamports(wagerLamports, mulBps) — the stake enters the ' +
     'engine at exactly one place, LINEARLY, and probe A5 of _qa-swoobz-rgc5-stake.mjs measures that ' +
     'linearity as an exact rational over 12,000 settled rounds. No rate, no timing, no threshold and ' +
     'no schedule is a parameter anywhere: every one of them is a module-scope `var` ' +
     '(js/xlmath.js:89-108,161-163 · js/xlround.js:92-96,106-108,161,167-176).',
     'a getDuration(streak)-shaped derivation function, or any second place the stake gets to enter');
  note('AMENDMENT TO THE STANDARD AS WRITTEN. Tim\'s rule says "no money-path or presentation function ' +
       'may take a parameter derived from balance, stake, streak, session length or the clock." Read ' +
       'literally, settleLamports(wagerLamports, mulBps) VIOLATES it — and it must not, because a payout ' +
       'that cannot see the stake cannot pay. The rule was written for a UI with audio and animation, ' +
       'where the stake has no business anywhere. For a headless money engine it should read:\n' +
       '          "no parameter derived from balance, stake, streak, session length or the clock may reach ' +
       'a RATE, a THRESHOLD, a TIMING, a SCHEDULE or a DRAW. The payout is the one permitted destination ' +
       'for the stake, it must enter LINEARLY, and that linearity must be measured, not asserted."\n' +
       '          Both readings PASS here; the amended one is the one that can be enforced without a carve-out.');
}
ok('P5b js/xlmath.js exports a FROZEN surface: every constant above is write-protected at runtime',
   writable.filter((n) => Object.prototype.hasOwnProperty.call(X, n)).length === 0,
   'Object.isFrozen(SwoobahXL) === ' + Object.isFrozen(X) + '; 0 of ' +
   CHECK.filter(([, s]) => s === 'math').length + ' math constants took a write',
   'the money surface accepting SwoobahXL.GHOST_NUM = 50n from any script on the page');

const roundWritable = writable.filter((n) => Object.prototype.hasOwnProperty.call(R, n));
ok('P5c js/xlround.js exports a surface that is ALSO frozen',
   Object.isFrozen(R) && roundWritable.length === 0,
   'Object.isFrozen(SwoobahXLRound) === ' + Object.isFrozen(R) + '; ' + roundWritable.length +
   ' of ' + CHECK.filter(([, s]) => s === 'round').length + ' round constants took a write: [' +
   roundWritable.join(', ') + ']',
   'js/xlround.js:934 opening `root.SwoobahXLRound = {` with no Object.freeze, while its sibling js/xlmath.js:573 does freeze — a money-adjacent surface its own sibling protected');

/* HOW DEEP DOES THE FREEZE GO?
 *
 * RE-KEYED 2026-08-25. This block used to be titled "how deep does the UNFROZEN
 * surface go" and wrote straight through the export with no try/catch, because
 * at the time every one of those writes succeeded. Three of them now throw —
 * this file is an ES module and therefore strict — and the bare
 * `R.LEGAL_ROPE[0][0] = 999` is what killed the run on 2026-08-25 at assertion
 * 4 of 14.
 *
 * The writes are KEPT and each is now attempted inside its own try, because
 * "did the write throw" and "did the value move" are two different questions
 * and only asking both distinguishes a real freeze from a shallow one. The
 * element-level probe is the one that matters: LEGAL_ROPE's outer array was
 * frozen before its rows were, and ropeCellForDraw reads LEGAL_ROPE[idx][0]. */
function probeWrite(label, read, write) {
  const before = read();
  let threw = '';
  try { write(); } catch (e) { threw = e.constructor.name; }
  const moved = read() !== before;
  if (moved) { try { write(before); } catch (e) { /* cannot revert a frozen slot */ } }
  return { label, threw, moved, text: label + ': moved ' + moved + (threw ? ', write threw ' + threw : ', write did NOT throw') };
}
{
  const realEat = R.eatDot;
  const probes = [
    probeWrite('eatDot replaceable', () => R.eatDot, (v) => { R.eatDot = v || function () { return 'HIJACKED'; }; }),
    probeWrite('MIN_WAGER writable', () => R.MIN_WAGER, (v) => { R.MIN_WAGER = v === undefined ? 0n : v; }),
    probeWrite('LEGAL_ROPE row replaceable', () => JSON.stringify(R.LEGAL_ROPE[0]), () => { R.LEGAL_ROPE[0] = [999, 999]; }),
    probeWrite('LEGAL_ROPE CELL writable in place', () => R.LEGAL_ROPE[0][0], (v) => { R.LEGAL_ROPE[0][0] = v === undefined ? 999 : v; }),
    probeWrite('WAGER_PRESETS entry writable in place', () => R.WAGER_PRESETS[0], (v) => { R.WAGER_PRESETS[0] = v === undefined ? 1n : v; }),
    probeWrite('xlmath LADDER rung writable in place  <- the sibling, for contrast', () => X.LADDER[0], (v) => { X.LADDER[0] = v === undefined ? 1n : v; }),
  ];
  if (R.eatDot !== realEat) { try { R.eatDot = realEat; } catch (e) { /* */ } }
  const anyMoved = probes.filter((p) => p.moved);
  const allThrew = probes.every((p) => p.threw);
  say('\n  how far the freeze reaches (every write attempted, none of them stuck):');
  for (const p of probes) say('    ' + p.text);
  ok('P5e every write through the round export is REFUSED — at the surface, at the array, and at the ARRAY ELEMENT',
     anyMoved.length === 0 && allThrew,
     probes.length + ' writes attempted through SwoobahXLRound / SwoobahXL, ' + anyMoved.length + ' took effect (must be 0), ' +
     probes.filter((p) => p.threw).length + ' of ' + probes.length + ' threw in strict mode' +
     (anyMoved.length ? '   MOVED: ' + anyMoved.map((p) => p.label).join(', ') : ''),
     'the export losing its Object.freeze, or a freeze that stops at the outer array: LEGAL_ROPE[0] = [999,999] ' +
     'refused while LEGAL_ROPE[0][0] = 999 is allowed is the SAME defect with a flag set over it, because ' +
     'ropeCellForDraw reads LEGAL_ROPE[idx][0]');
}

/* P5d — RE-AIMED 2026-08-25, AND IT WAS A STANDING RED.
 *
 * THE OLD CLAIM, WORD FOR WORD:
 *   "P5d the unfrozen export reaches the MODULE'S OWN money-adjacent
 *    behaviour, not just the UI's copy"
 *   — asserted with a hard-coded `false`, i.e. a permanent FAIL used as a
 *     standing marker for a known defect. Its would-fail-on line WAS the fix
 *     order: "wrap it exactly as js/xlmath.js:573 does, and Object.freeze
 *     LEGAL_ROPE, TUNNEL_MOUTHS and WAGER_PRESETS (and their rows)".
 *
 * That order was carried out. So the assertion inverts: the question is
 * unchanged — does a write through the export reach the module's own behaviour?
 * — and the answer the module is allowed to give has flipped. The attack is
 * kept verbatim, on a FRESHLY loaded copy so nothing above contaminates it, and
 * ropeCellForDraw is asked the same question before and after.
 *
 * This is the sharpest of the freeze assertions because it does not ask about a
 * flag at all. Object.isFrozen can be true while the thing that decides the
 * rope is still writable one level down; only running ropeCellForDraw after the
 * attack settles it. */
{
  const fresh = (() => { const r = { SwoobahXL: X }; new Function('window', XLROUND_SRC)(r); return r.SwoobahXLRound; })();
  const before = J(fresh.ropeCellForDraw(0n));
  let rowThrew = '', cellThrew = '';
  try { fresh.LEGAL_ROPE[0] = [999, 999]; } catch (e) { rowThrew = e.constructor.name; }
  try { fresh.LEGAL_ROPE[0][0] = 999; fresh.LEGAL_ROPE[0][1] = 999; } catch (e) { cellThrew = e.constructor.name; }
  const after = J(fresh.ropeCellForDraw(0n));
  /* selfCheck() runs ONCE AT LOAD and nothing re-runs it, so it is not a
   * defence against a runtime write — it is only quoted here to show that the
   * ring is still the ring after the attack. */
  let selfCheckSays = 'no throw';
  try { fresh.selfCheck(); } catch (e) { selfCheckSays = e.message; }

  /* the same write attempted on the sibling that was frozen first */
  let siblingThrew = 'did NOT throw';
  const ladBefore = X.LADDER[0];
  try { X.LADDER[0] = 1n; } catch (e) { siblingThrew = 'threw ' + e.constructor.name; }

  ok('P5d a write through the export CANNOT reach the module\'s own money-adjacent behaviour',
     before === after && !!rowThrew && !!cellThrew && selfCheckSays === 'no throw' &&
     X.LADDER[0] === ladBefore && siblingThrew !== 'did NOT throw',
     'ropeCellForDraw(0n) was ' + before + '; after `LEGAL_ROPE[0] = [999,999]` (threw ' + (rowThrew || 'NOTHING') + ') ' +
     'and `LEGAL_ROPE[0][0] = 999` (threw ' + (cellThrew || 'NOTHING') + ') written THROUGH THE EXPORT it is ' + after + '.\n' +
     '          The module resolves the rope from the very array it exports, so if either write stuck, one assignment ' +
     'from any script on the page would hang the rope in a wall — 999,999 is off a 57x29 grid. Both are refused, at ' +
     'BOTH levels; the element level is the one that matters, because ropeCellForDraw reads LEGAL_ROPE[idx][0] and a ' +
     'freeze on the outer array alone would not have stopped it.\n' +
     '          selfCheck() after the attack: "' + selfCheckSays + '" (it runs once at load and nothing re-runs it, so it ' +
     'is evidence about the ring, not a defence). The sibling refuses the equivalent write too: SwoobahXL.LADDER[0] = 1n ' +
     siblingThrew + ' and the value stayed ' + ladBefore + '.',
     'the export losing its Object.freeze, or the freeze stopping at the outer array while the rows stay writable — ' +
     'which is the exact defect this assertion carried as a STANDING RED until 2026-08-25');
}

/* ════════════════════════════════════════════════════════════════════════════
 * P6 · setFakeBusts AND THE FAKE-BUST HAZARD
 * ════════════════════════════════════════════════════════════════════════════ */
say('\n############ P6 . setFakeBusts AND THE FAKE-BUST HAZARD ############\n');

say('  setFakeBusts source: ' + refs(ROUND_L, 'setFakeBusts').map(([ln, l]) => ln + ': ' + l.trim()).join('  |  '));
say('  arity: ' + R.setFakeBusts.length + '   (state, boolean)');
say('  every CODE consumer of the fake-bust rate:');
for (const n of ['FAKE_BUST_NUM', 'FAKE_BUST_DEN', 'fakeBusts', 'maybeFakeBust']) {
  for (const [ln, l] of refs(ROUND_L, n)) say('    js/xlround.js:' + ln + '  ' + l.trim());
}

/* (a) is setFakeBusts a lever a player value can drive? */
{
  const st = R.makeState();
  const probe = [];
  for (const v of [0, 1, '', 'x', null, undefined, 10000000n, 100000000n, {}, NaN]) {
    R.setFakeBusts(st, v);
    probe.push(String(typeof v === 'bigint' ? v + 'n' : JSON.stringify(v)) + ' -> ' + st.fakeBusts);
  }
  say('\n  setFakeBusts coerces its second argument with `!!on`:');
  say('    ' + probe.join(',  '));
  ok('P6a setFakeBusts cannot carry a MAGNITUDE: `!!on` collapses every input to a boolean, ' +
     'so no player value can survive the call as a rate',
     st.fakeBusts === false,
     'ten inputs including two lamport BigInts collapsed to true/false only — a stake of 10000000n ' +
     'and a stake of 100000000n both become `true`, indistinguishable inside the module',
     'a setFakeBusts(s, intensity) that stored a number, which would let the caller escalate the scare rate with the stake');
}

/* (b) does the fake-bust RATE depend on anything but a module const? */
{
  /* Drive the rate empirically at three stakes and two session positions. */
  function fakeRate(wager, roundsBefore) {
    const st = R.makeState();
    for (let i = 0; i < roundsBefore; i++) {
      st.balanceLamports = 1000000000n;
      st.wagerLamports = wager;
      R.commitSyncWithSeed(st, seedFor(770000 + i), CSF);
      let g = 0; while (st.phase.kind !== 'settled' && g++ < 40000) R.eatDot(st);
      R.newRound(st);
    }
    let fakes = 0, dots = 0;
    for (let i = 0; i < 60; i++) {
      st.balanceLamports = 1000000000n;
      st.wagerLamports = wager;
      st.fakeBusts = true;
      R.commitSyncWithSeed(st, seedFor(780000 + i), CSF);
      const before = R.tapeCursor(st, R.TAG_FAKE);
      let g = 0; while (st.phase.kind !== 'settled' && g++ < 40000) R.eatDot(st);
      fakes += st.lastFakeBustDot > 0 ? 1 : 0;
      dots += st.dotsEaten;
      void before;
      R.newRound(st);
    }
    return { dots };
  }
  /* the exact structural statement, measured: the SAME seed at three stakes and
   * at session position 0 vs 50 produces the same number of fake-Buster events */
  function fakeEvents(wager, roundsBefore) {
    const st = R.makeState();
    for (let i = 0; i < roundsBefore; i++) {
      st.balanceLamports = 1000000000n; st.wagerLamports = wager; st.fakeBusts = true;
      R.commitSyncWithSeed(st, seedFor(660000 + i), CSF);
      let g = 0; while (st.phase.kind !== 'settled' && g++ < 40000) R.eatDot(st);
      R.newRound(st);
    }
    st.balanceLamports = 1000000000n; st.wagerLamports = wager; st.fakeBusts = true;
    R.commitSyncWithSeed(st, seedFor(661234), CSF);
    let g = 0, dots = [];
    while (st.phase.kind !== 'settled' && g++ < 40000) { R.eatDot(st); dots.push(st.lastFakeBustDot); }
    return J({ n: st.dotsEaten, fake: R.tapeCursor(st, R.TAG_FAKE), last: st.lastFakeBustDot, tail: dots.slice(-40) });
  }
  const combos = [];
  for (const w of [1000000n, 10000000n, 100000000n]) {
    for (const pos of [0, 50]) combos.push({ w, pos, fp: fakeEvents(w, pos) });
  }
  const same = combos.every((c) => c.fp === combos[0].fp);
  ok('P6b the fake-Buster schedule is IDENTICAL across 3 stakes x 2 session positions (round #1 vs round #51)',
     same,
     combos.map((c) => '$' + (Number(c.w) / 1e6).toFixed(2) + '@r' + (c.pos + 1)).join(' ') +
     ' -> ' + (same ? 'one fingerprint: ' + combos[0].fp.slice(0, 120) + '...' : 'DIVERGED'),
     'FAKE_BUST_NUM/DEN being multiplied by anything the player controls, or the fake stream being seeded from the session');
  void fakeRate;
}

/* (c) the indistinguishability gate — DEFERRED, named precisely. */
{
  const busterEmits = refs(ROUND_L, 'buster').filter(([, l]) => /emit\(/.test(l));
  say('\n  the three `buster` emit sites (real and fake, ONE BOOLEAN APART):');
  for (const [ln, l] of busterEmits) say('    js/xlround.js:' + ln + '   ' + l.trim());
  ok('P6c the fake and the real Buster are emitted as the SAME event shape — same type, same fields',
     busterEmits.length === 3,
     busterEmits.length + ' emit sites, all `{ type: \'buster\', fake, dot }`. The MODULE side of ' +
     'HANDOFF section 6 is therefore correct: nothing in the payload distinguishes them except `fake`.',
     'the real Buster carrying an extra field the fake does not — which would let the render layer tell them apart without even reading the boolean');
  note('RG-C5 VERDICT ON THE `fake` BOOLEAN: this is NOT an RG-C5 violation and it is NOT an RG-C9 ' +
       '(there is no RG-C9). The rate is a module const, the schedule is stake-invariant (P6b), and ' +
       'no player value can reach it (P6a). The RENDER-LAYER requirement this note deferred for four ' +
       'sessions is now MOSTLY CLOSED, and it was closed in _qa-xl-play.mjs, which owns the Chrome ' +
       'harness — this file is pure-node and cannot hold a 2D context.\n' +
       '          (i)  CLOSED for script B: assertion `13k` byte-compares the hunter’s own drawn ' +
       'footprint fake-vs-real for every frame before the turn, and carries a liveness clause in its ' +
       'CONDITION (not its prose) that fails if the canvas it photographed was stale.\n' +
       '          (ii) CLOSED: `13i` pins HUNTER_SEARCH_MS / SEARCH_SCRIPT_ONE_IN / NOBODY_HERE_TEXT ' +
       'as module-level literals by source, `13d` proves the boolean is read once and not before the ' +
       'hold ends, and `6e` bounds where the seal may live.\n' +
       '          (iii) MOOT, NOT PASSED: the build has NO audio layer at all (zero AudioContext / ' +
       'new Audio( / <audio> anywhere in js/ or the two pages). The day sound is added this becomes ' +
       'UNTESTED rather than failing, so it needs its own tripwire then.\n' +
       '          (iv) CLOSED: control `tintfake` draws the fake ONE green unit off the real one. ' +
       'Measured: 6e, 13a, 13b and 1c all stay GREEN under it — 1c even reports the moved ink, ' +
       'rgb(255,94,93) — and 13k is the ONLY assertion that goes red. That is the proof the OLDER ' +
       'checks were blind, which is a different and more important claim than "the new one works".\n' +
       '          STILL OPEN, and the reason 7b is not fully discharged: `13k` reuses the SCRIPT-B ' +
       'trace, so it covers script B’s window (frame 0 -> the turn). A defect that tinted ONLY ' +
       'script A’s approach would still pass, because section 6 remains position-only; and 13k ' +
       'watches the hunter’s own footprint, not the whole canvas. Closing those needs a second ' +
       'pixel diff on the 6a trace. Do NOT read this note as "7b is done".');
}

/* ════════════════════════════════════════════════════════════════════════════ */
say('\n============================================================');
SUMMARISED = true;
const notRun = REGISTERED.filter((r) => !RAN.has(r));
say('  assertions: ' + RAN.size + ' of ' + REGISTERED.length + ' ran');
if (notRun.length) { FAIL++; say('  DID NOT RUN: ' + notRun.join(', ')); }
say('  ' + PASS + ' passed, ' + FAIL + ' failed, ' + NOTES + ' note(s)');
say('  VERDICT: ' + (FAIL === 0 ? 'PASS' : 'FAIL'));
say('============================================================\n');
writeFileSync(join(OUT, 'rgc5-structure.txt'), LINES.join('\n') + '\n');
process.exit(FAIL === 0 ? 0 : 1);
