/* SWOOBZ GAME-FLOW QA — THE PHASE MACHINE AS A PLAYER JOURNEY
 *
 *   node _qa-swoobz-journey.mjs [rounds]
 *
 * The DOM half of the Studio Quality Bar cannot run: there is no rendered
 * player yet. What CAN run is the journey itself, headless, through
 * js/xlround.js — bet-entry -> runup -> game -> settled -> bet-entry — and
 * every way out of it. A dead end in the state machine is a dead end in the
 * game.
 *
 * READ-ONLY on the module. Every figure is at a FLAT $10.00 stake
 * (DEFAULT_WAGER = 10000000n). Nothing here edits a shipped file.
 *
 *   F1  every exit route reaches 'settled' with an outcome object
 *   F2  no dead end, no soft lock — and the 'stall' verb is RECOVERABLE
 *   F3  the rope's two-stage rule, end to end
 *   F4  bet entry and its refusals
 *   F5  the ledger across the journey + the double-settle guard
 *   FX  extras a render agent will trip over
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { hash as nodeHash } from 'node:crypto';

const ROUNDS = Number(process.argv[2] || 20000);
const OUTDIR = 'output/swoobzqa';
mkdirSync(OUTDIR, { recursive: true });

/* ── LOAD ─────────────────────────────────────────────────────────────────── */
const XLMATH_SRC = readFileSync('js/xlmath.js', 'utf8');
/* QA_XLROUND points this whole file at ANOTHER COPY of the module. That is how
 * a must-fail control is demonstrated end to end: drop one real defect into a
 * copy under output/swoobzqa/mutants/, run this file against it, and watch the
 * check that owns that rule go red. A gate that has never been red measures
 * nothing (HANDOFF section 5). js/xlround.js itself is never written to. */
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const XLROUND_SRC = readFileSync(XLROUND_PATH, 'utf8');
new Function(XLMATH_SRC).call(globalThis);
const X = globalThis.SwoobahXL;
function loadRound(src) {
  const rootObj = { SwoobahXL: X };
  new Function('window', src)(rootObj);
  return rootObj.SwoobahXLRound;
}
const REAL_SHA = (buf) => nodeHash('sha256', buf, 'buffer');

const STAKE = 10000000n;                 // $10.00 — Tim's standing convention
const Z = 3.29;                          // two-sided 99.9%

/* THE CLIENT SEED THIS GATE PLAYS ON — fixed, and deliberately NOT all-zero.
 * Since 2026-08-25 every draw hashes serverSeed || clientSeed || tag || i, and
 * an all-zero client-seed field is byte-for-byte identical to no field at all:
 * on CS0 this whole battery would produce identical numbers on a module that
 * had dropped the field, so nothing here would notice. Fixed keeps the journey
 * reproducible; non-zero keeps the field live. */
const CSJ = Uint8Array.from([0x71, 0xd4, 0x2b, 0x00, 0xef, 0x86, 0x1a, 0x5f]);

/* THE FORCED-TAPE DECODER, IN ONE PLACE.
 *
 * Two sections install a synthetic digest through __installSyncDigest to force
 * a route that no natural seed reaches in reasonable time (the 5000x cap, and a
 * board clear with pellets left). Both decoded the PRF input by hand, and both
 * broke SILENTLY on 2026-08-25 when the input grew from 44 to 52 bytes:
 *
 *   F1d  read `const off = 32 + 8` for the counter and bytes 32..35 for the
 *        tag. 40 is now the TAG offset and 32..35 is now the CLIENT SEED — so
 *        the tag decoded to the empty string, every branch fell through to
 *        v = 0, and the "forced" tape forced nothing.
 *   FX4  guarded on `buf.length !== 44` and returned a zero digest, so every
 *        single call returned zeros.
 *
 * Neither threw. Both would have gone on producing a round and a number. The
 * offsets are read from the module's own exported constants now — this is a
 * FORCING harness, not an independent re-derivation of the spec (that is
 * _qa-swoobz-determ.mjs D7 and _qa-swoobz-receipt.mjs, which hard-code the
 * layout on purpose), so following the module is the correct behaviour here.
 * And every caller asserts that the forcing BIT: F1d requires cappedOut, FX4
 * requires the relight. A forcing that goes inert must fail loudly. */
function decodeForced(M, buf) {
  if (buf.length !== M.PRF_INPUT_BYTES) return null;             // the commitment hash
  const o = M.COUNTER_OFF;
  const i = ((buf[o] << 24) | (buf[o + 1] << 16) | (buf[o + 2] << 8) | buf[o + 3]) >>> 0;
  let tag = '';
  for (let k = 0; k < M.TAG_FIELD_BYTES; k++) { const c = buf[M.TAG_OFF + k]; if (c !== 0) tag += String.fromCharCode(c); }
  return { i, tag };
}
function forcedDigest(v) {
  const out = new Uint8Array(32);
  out[0] = (v >>> 24) & 255; out[1] = (v >>> 16) & 255; out[2] = (v >>> 8) & 255; out[3] = v & 255;
  return out;
}

/* ── ASSERTION REGISTER ───────────────────────────────────────────────────── */
const RESULTS = [];
let PASS = 0, FAIL = 0;
const say = (s) => console.log(s);
function ok(id, msg, cond, detail, breaks) {
  if (cond) { PASS++; say('  PASS  ' + id + '  ' + msg); }
  else { FAIL++; say('  FAIL  ' + id + '  ' + msg + '\n        -> ' + detail); }
  RESULTS.push({ id, msg, pass: !!cond, detail: detail || '', breaks: breaks || '' });
}
function section(name, fn) {
  try { return fn(); }
  catch (e) { FAIL++; say('  FAIL  ' + name + ' THREW: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
              RESULTS.push({ id: name, msg: 'section threw', pass: false, detail: String(e) }); }
}
async function sectionAsync(name, fn) {
  try { return await fn(); }
  catch (e) { FAIL++; say('  FAIL  ' + name + ' THREW: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
              RESULTS.push({ id: name, msg: 'section threw', pass: false, detail: String(e) }); }
}

/* ── SEEDS ────────────────────────────────────────────────────────────────── */
function mkRng(seed) {
  let s = seed >>> 0;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; };
}
function seedFrom(rng) {
  const b = new Uint8Array(32);
  for (let i = 0; i < 32; i += 4) { const v = rng(); b[i] = v >>> 24; b[i+1] = (v >>> 16) & 255; b[i+2] = (v >>> 8) & 255; b[i+3] = v & 255; }
  return b;
}
const money = (n) => (Number(n) / 1e6).toFixed(2);
const J = (o) => JSON.stringify(o, (k, v) => (typeof v === 'bigint' ? String(v) : v));

/* ── THE LEDGER INVARIANT, asserted on EVERY settled round anywhere here ──── */
const LED = { n: 0, bad: 0, byKind: {}, firstBad: null, ropes: 0, ropeUnderStake: 0, ropeMinPay: null, ropeMinMulBps: null };
function ledger(tag, st, balanceBefore) {
  const o = st.outcome;
  LED.n++;
  const kind = o.cappedOut ? 'cap' : (o.won ? 'rope' : (o.phaseAtSettle === 'runup' ? 'runup-death' : 'game-bust'));
  LED.byKind[kind] = (LED.byKind[kind] || 0) + 1;
  const delta = st.balanceLamports - balanceBefore;
  const want = o.payoutLamports - o.wagerLamports;
  if (delta !== want) { LED.bad++; if (!LED.firstBad) LED.firstBad = { tag, kind, delta: String(delta), want: String(want) }; }
  if (o.won && !o.cappedOut) {
    LED.ropes++;
    if (o.payoutLamports < o.wagerLamports) LED.ropeUnderStake++;
    if (LED.ropeMinPay === null || o.payoutLamports < LED.ropeMinPay) LED.ropeMinPay = o.payoutLamports;
    if (LED.ropeMinMulBps === null || o.multiplierBps < LED.ropeMinMulBps) LED.ropeMinMulBps = o.multiplierBps;
  }
  return kind;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * F1 · EVERY EXIT ROUTE REACHES 'settled'
 * ═════════════════════════════════════════════════════════════════════════ */
say('\n============ F1 . EVERY EXIT ROUTE REACHES settled ============\n');

const EXITS = {};

section('F1', () => {
  const M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(REAL_SHA);

  /* --- (a) SEALED RUN-UP DEATH — natural seed, no forcing --------------- */
  {
    const r = mkRng(0xD0075EA);
    let found = null, tries = 0;
    while (!found && tries < 5000) {
      tries++;
      const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
      const b0 = st.balanceLamports;
      M.commitSyncWithSeed(st, seedFrom(r), CSJ);
      /* RE-KEYED 2026-08-25: was `st.sealed.survivesRunup`. The seal moved into
       * a module-private WeakMap and a page cannot reach it — which is the fix.
       * A harness still may, through __privateSeam(), and that door refuses to
       * exist where a `document` does. This is seed SELECTION, not a claim:
       * section (a) needs a round that DIES in the run-up. */
      if (M.__privateSeam(st).sealed.survivesRunup) continue;
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 5000) { if (M.eatDot(st) === 'ignored') break; }
      ledger('F1a', st, b0);
      found = { st, b0, tries };
    }
    const st = found.st, o = st.outcome;
    EXITS['sealed run-up death'] = { phase: st.phase.kind, o, delta: st.balanceLamports - found.b0 };
    say('  [a] SEALED RUN-UP DEATH (natural seed, ' + found.tries + ' seeds tried)');
    say('      terminal phase = ' + JSON.stringify(st.phase.kind) + '   phase.outcome present = ' + (!!st.phase.outcome));
    say('      outcome = won:' + o.won + ' phaseAtSettle:' + o.phaseAtSettle + ' runupRung:' + o.runupRung +
        ' dotsEaten:' + o.dotsEaten + ' deathDot:' + o.deathDot + ' mulBps:' + o.multiplierBps +
        ' payout:$' + money(o.payoutLamports) + ' wager:$' + money(o.wagerLamports));
    say('      balance delta = $' + money(st.balanceLamports - found.b0));
    ok('F1a', 'sealed run-up death terminates in settled with an outcome',
       st.phase.kind === 'settled' && !!st.outcome && !!st.phase.outcome && o.phaseAtSettle === 'runup' &&
       o.won === false && o.payoutLamports === 0n && o.dotsEaten === o.deathDot,
       JSON.stringify({ phase: st.phase.kind, won: o.won, dots: o.dotsEaten, death: o.deathDot }),
       'a death that leaves the phase in runup, or one that pays');
  }

  /* --- (b) GAME BUST — natural seed ------------------------------------- */
  {
    const r = mkRng(0xB005712);
    let found = null, tries = 0;
    while (!found && tries < 20000) {
      tries++;
      const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
      const b0 = st.balanceLamports;
      M.commitSyncWithSeed(st, seedFrom(r), CSJ);
      let g = 0, v = '';
      while (st.phase.kind !== 'settled' && g++ < 200000) { v = M.eatDot(st); if (v === 'ignored') break; }
      const k = ledger('F1b', st, b0);
      if (k === 'game-bust') found = { st, b0, tries, v };
    }
    const st = found.st, o = st.outcome;
    EXITS['game bust (Buster)'] = { phase: st.phase.kind, o, delta: st.balanceLamports - found.b0 };
    say('\n  [b] GAME BUST (natural seed, ride-forever strategy, ' + found.tries + ' seeds tried)');
    say('      last eatDot verb = ' + JSON.stringify(found.v) + '   terminal phase = ' + JSON.stringify(st.phase.kind));
    say('      outcome = won:' + o.won + ' phaseAtSettle:' + o.phaseAtSettle + ' rung:' + o.rung +
        ' dotsEaten:' + o.dotsEaten + ' boardsCleared:' + o.boardsCleared + ' mulBps:' + o.multiplierBps +
        ' payout:$' + money(o.payoutLamports) + ' wager:$' + money(o.wagerLamports));
    say('      balance delta = $' + money(st.balanceLamports - found.b0));
    ok('F1b', 'game bust terminates in settled with an outcome',
       st.phase.kind === 'settled' && !!st.phase.outcome && o.phaseAtSettle === 'game' &&
       o.won === false && o.payoutLamports === 0n && found.v === 'bust',
       JSON.stringify({ phase: st.phase.kind, won: o.won, verb: found.v }),
       'a Buster in the game phase that does not settle');
  }

  /* --- (c) ROPE GRAB — natural seed, the cash-out ------------------------ */
  {
    const r = mkRng(0x20DE9AB);
    let tries = 0, grabbed = false, st = null;
    while (!grabbed && tries < 5000) {
      tries++;
      st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
      const b0 = st.balanceLamports;
      M.commitSyncWithSeed(st, seedFrom(r), CSJ);
      let g = 0;
      while (st.phase.kind === 'runup' && g++ < 5000) M.eatDot(st);
      if (st.phase.kind !== 'game') continue;
      /* ride 250 dots then walk to the rope */
      let d = 0;
      while (st.phase.kind === 'game' && d++ < 250) M.eatDot(st);
      if (st.phase.kind !== 'game') continue;
      grabbed = M.grabRope(st);
      if (grabbed) { ledger('F1c', st, b0); EXITS['rope grab (cash-out)'] = { phase: st.phase.kind, o: st.outcome, delta: st.balanceLamports - b0 }; }
    }
    const o = st.outcome;
    say('\n  [c] ROPE GRAB / CASH-OUT (natural seed, ride 250 game dots, ' + tries + ' rounds tried)');
    say('      grabRope() returned = ' + grabbed + '   terminal phase = ' + JSON.stringify(st.phase.kind));
    say('      outcome = won:' + o.won + ' phaseAtSettle:' + o.phaseAtSettle + ' rung:' + o.rung +
        ' dotsEaten:' + o.dotsEaten + ' mulBps:' + o.multiplierBps + ' (' + X.formatMultiplier(o.multiplierBps) + ')' +
        ' payout:$' + money(o.payoutLamports) + ' wager:$' + money(o.wagerLamports));
    ok('F1c', 'rope grab terminates in settled with a winning outcome at or above the stake',
       grabbed === true && st.phase.kind === 'settled' && !!st.phase.outcome && o.won === true &&
       o.payoutLamports >= o.wagerLamports && o.cappedOut === false,
       JSON.stringify({ grabbed, phase: st.phase.kind, pay: String(o.payoutLamports) }),
       'a grab that returns true without settling, or one that pays under the stake');
  }

  /* --- (d) THE CAP — forced tape through the sync-digest seam ------------ */
  {
    const forced = (buf) => {
      const d = decodeForced(M, buf);
      if (!d) return new Uint8Array(32);                           // the commitment hash
      if (d.tag === 'seal') return forcedDigest(0xffffffff);       // survive the run-up coin
      if (d.tag === 'dot') return forcedDigest(d.i <= X.RUNUP_RUNGS ? 0x80000000 : 0x00000000); // never tik, always climb
      return forcedDigest(0x00000000);
    };
    const F = loadRound(XLROUND_SRC);
    F.__installSyncDigest(forced);
    const st = F.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
    const b0 = st.balanceLamports;
    F.commitSyncWithSeed(st, new Uint8Array(32), CSJ);
    let v = '', g = 0, dots = 0, threw = '';
    while (st.phase.kind !== 'settled' && g++ < 20000) {
      try { v = F.eatDot(st); } catch (e) { threw = String(e && e.message || e); break; }
      dots++;
    }
    const o = st.outcome;
    ledger('F1d', st, b0);
    EXITS['cap (5000.00x auto-cash)'] = { phase: st.phase.kind, o, delta: st.balanceLamports - b0 };
    say('\n  [d] THE CAP (forced tape via the __installSyncDigest seam: survive the coin, never tik, always climb)');
    say('      dots eaten = ' + dots + '   last verb = ' + JSON.stringify(v) + '   threw = ' + JSON.stringify(threw));
    say('      terminal phase = ' + JSON.stringify(st.phase.kind));
    say('      outcome = won:' + o.won + ' rung:' + o.rung + '/' + X.capRung() + ' boardsCleared:' + o.boardsCleared +
        ' cappedOut:' + o.cappedOut + ' mulBps:' + o.multiplierBps + ' (' + X.formatMultiplier(o.multiplierBps) + ')' +
        ' payout:$' + money(o.payoutLamports) + ' wager:$' + money(o.wagerLamports));
    /* and it must be TERMINAL */
    const oid = st.outcome, bAfter = st.balanceLamports, hist = st.history.length;
    const more = F.eatDot(st), grabAgain = F.grabRope(st);
    ok('F1d', 'the cap terminates in settled at exactly 5000.00x and is terminal',
       st.phase.kind === 'settled' && !!st.phase.outcome && o.won === true && o.cappedOut === true &&
       o.multiplierBps === X.MAX_WIN_BPS && o.rung === X.capRung() && v === 'cap' && threw === '' &&
       more === 'ignored' && grabAgain === false && st.outcome === oid && st.balanceLamports === bAfter && st.history.length === hist,
       JSON.stringify({ phase: st.phase.kind, mul: String(o.multiplierBps), more, grabAgain }),
       'a cap that keeps climbing, or one a second grab can settle again');
  }
});

say('\n  --- THE FOUR EXITS, terminal phase + outcome (flat $10.00 stake) ---');
for (const k of Object.keys(EXITS)) {
  const e = EXITS[k];
  say('   ' + k.padEnd(26) + ' phase=' + e.phase.padEnd(9) +
      ' won=' + String(e.o.won).padEnd(5) + ' mul=' + X.formatMultiplier(e.o.multiplierBps).padEnd(9) +
      ' payout=$' + money(e.o.payoutLamports).padStart(10) + ' balanceDelta=$' + money(e.delta));
}
ok('F1e', 'all four exit routes were reached and all four are settled with an outcome object',
   Object.keys(EXITS).length === 4 && Object.values(EXITS).every((e) => e.phase === 'settled' && e.o),
   'reached ' + Object.keys(EXITS).length + ' of 4',
   'any route that cannot terminate — the CRITICAL finding class in this discipline');

/* ═══════════════════════════════════════════════════════════════════════════
 * F2 · NO DEAD END, NO SOFT LOCK — and the 'stall' verb is RECOVERABLE
 * ═════════════════════════════════════════════════════════════════════════ */
say('\n============ F2 . NO DEAD END, NO SOFT LOCK ============\n');

section('F2-post-settle', () => {
  const M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(REAL_SHA);
  const rng = mkRng(0x0FF7E12);
  const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
  const b0 = st.balanceLamports;
  M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
  let g = 0;
  while (st.phase.kind === 'runup' && g++ < 5000) M.eatDot(st);
  const settledOk = st.phase.kind === 'game';
  const bBeforeGrab = st.balanceLamports;
  const grab1 = M.grabRope(st);
  const o1 = st.outcome, bal1 = st.balanceLamports, hist1 = st.history.length;
  const eat1 = M.eatDot(st), pel1 = M.eatPowerPellet(st), grab2 = M.grabRope(st);
  say('  post-settle probes: eatDot=' + JSON.stringify(eat1) + '  eatPowerPellet=' + JSON.stringify(pel1) +
      '  second grabRope=' + grab2);
  say('  balance after 1st grab $' + money(bal1) + ' -> after the extra calls $' + money(st.balanceLamports) +
      '   history ' + hist1 + ' -> ' + st.history.length + '   outcome identity preserved = ' + (st.outcome === o1));
  ok('F2a', "after settle eatDot returns 'ignored' and consumes nothing",
     eat1 === 'ignored' && pel1 === 'ignored' && st.dotsEaten === o1.dotsEaten,
     JSON.stringify({ eat1, pel1, dots: st.dotsEaten, oDots: o1.dotsEaten }),
     'a settled round that keeps eating dots and moving the rung');
  ok('F2b', 'a second grabRope on a settled round is refused and cannot settle twice',
     grab2 === false && st.balanceLamports === bal1 && st.history.length === hist1 && st.outcome === o1,
     JSON.stringify({ grab2, bal: String(st.balanceLamports), hist: st.history.length, sameOutcome: st.outcome === o1 }),
     'the phase term dropped from ropeIsLive — 300 of 300 rounds double-settled in a prior audit');

  /* newRound -> bet-entry, balance intact */
  const balBeforeReset = st.balanceLamports, histBefore = st.history.length;
  const t0 = process.hrtime.bigint();
  M.newRound(st);
  const t1 = process.hrtime.bigint();
  say('  newRound(): phase=' + JSON.stringify(st.phase) + '  balance $' + money(st.balanceLamports) +
      '  wager $' + money(st.wagerLamports) + '  dotsEaten=' + st.dotsEaten + '  rung=' + st.rung +
      '  runupRung=' + st.runupRung + '  boardsCleared=' + st.boardsCleared +
      '  dotsLeftOnBoard=' + st.dotsLeftOnBoard + '  rope=' + JSON.stringify(st.rope) +
      '  outcome=' + st.outcome + '  history kept=' + st.history.length +
      '  took ' + (Number(t1 - t0) / 1e6).toFixed(3) + 'ms');
  /* RE-KEYED 2026-08-25. The old assertion required `st.tape === null &&
   * st.seed === null`. Those two fields no longer EXIST on the state — the
   * seed, the client seed and the derived tape moved into a module-private
   * WeakMap — so both reads yield `undefined`, `undefined === null` is false,
   * and the assertion went red on a module that had just been made safer.
   *
   * It is re-aimed, and the new claim is the stronger one. It used to check
   * that two fields had been nulled; it now checks BOTH halves of the reset:
   *   PUBLIC  — the fields are ABSENT from the state, not merely null. There is
   *             nothing stale left mounted because there is nothing there.
   *   PRIVATE — the private record really was cleared: seed, clientSeed and
   *             tape are null and the seal is back to its fresh value. That is
   *             the half the old assertion could see and the one that matters,
   *             because a newRound() that left the previous round's tape in the
   *             WeakMap would carry it into the next commit, invisibly. */
  const PRESET = M.__privateSeam(st);
  const privCleared = PRESET.seed === null && PRESET.clientSeed === null && PRESET.tape === null &&
                      PRESET.sealed.survivesRunup === false && PRESET.sealed.deathDot === 0 && PRESET.sealed.ropeCell === null;
  const fieldsAbsent = !('tape' in st) && !('seed' in st) && !('sealed' in st) && !('clientSeed' in st);
  say('    private record after newRound(): seed=' + PRESET.seed + ' clientSeed=' + PRESET.clientSeed +
      ' tape=' + PRESET.tape + ' sealed=' + JSON.stringify(PRESET.sealed) +
      '   |  fields absent from the state (tape/seed/sealed/clientSeed): ' + fieldsAbsent);
  ok('F2c', 'newRound returns cleanly to bet-entry with the balance intact, no stale PUBLIC state and no stale PRIVATE tape',
     st.phase.kind === 'bet-entry' && st.phase.outcome === undefined &&
     st.balanceLamports === balBeforeReset && st.dotsEaten === 0 && st.rung === 0 && st.runupRung === 0 &&
     st.boardsCleared === 0 && st.dotsLeftOnBoard === M.BOARD_DOTS && st.rope.dropped === false &&
     st.rope.cell === null && st.rope.live === false && st.outcome === null &&
     fieldsAbsent && privCleared &&
     st.audit === null && st.history.length === histBefore,
     JSON.stringify({ phase: st.phase.kind, bal: String(st.balanceLamports), dots: st.dotsEaten,
                      fieldsAbsent, privCleared, priv: { seed: PRESET.seed, tape: PRESET.tape, sealed: PRESET.sealed } }),
     'a restart that keeps the prior round mounted — the RESTART JANK class; or, now, a restart that clears the ' +
     'VISIBLE state and leaves the previous round\'s seed and tape sitting in the private record, which is the same ' +
     'defect one layer down and invisible to any check that only reads the state object');
  /* and the loop closes: a second commit works */
  const okAgain = M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
  say('  re-commit after newRound = ' + okAgain + '  phase=' + st.phase.kind);
  ok('F2d', 'the loop closes: bet-entry accepts a second wager after a settled round',
     okAgain === true && st.phase.kind === 'runup' && settledOk && grab1 === true,
     JSON.stringify({ okAgain, phase: st.phase.kind }),
     'a settled round that can never be re-bet — the play-again dead end');
});

/* ── THE FORCED STALL. Real async crypto.subtle path, no digest seam. ────── */
await sectionAsync('F2-stall', async () => {
  /* A stall can ONLY happen on the shipped async path: with a synchronous
   * digest installed tapeTake refills itself and tapeReady is never false.
   * So this drives the module through crypto.subtle exactly as the browser
   * will, and eats dots in ONE synchronous burst so no refill can land. */
  const A = loadRound(XLROUND_SRC);                 // no digest installed
  const S = loadRound(XLROUND_SRC);                 // the sync twin, for the trace
  S.__installSyncDigest(REAL_SHA);
  const rng = mkRng(0xCA11ED);

  let seed = null, stalled = null;
  for (let attempt = 0; attempt < 60 && !stalled; attempt++) {
    const cand = seedFrom(rng);
    const st = A.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
    const okc = await A.commitWithSeed(st, cand, CSJ);
    if (!okc) continue;
    /* burst-eat with NO await: the async refill physically cannot land */
    const verbs = [];
    let v = '';
    for (let i = 0; i < 4000; i++) {
      v = A.eatDot(st);
      verbs.push(v);
      if (v === 'stall' || v === 'ignored') break;
    }
    if (v !== 'stall') continue;
    seed = cand;
    stalled = { st, verbs, dotsAtStall: st.dotsEaten, snapshot: {
      dotsEaten: st.dotsEaten, dotsLeftOnBoard: st.dotsLeftOnBoard, rung: st.rung,
      runupRung: st.runupRung, phase: st.phase.kind, balance: st.balanceLamports,
      boardsCleared: st.boardsCleared, dotCursor: A.tapeCursor(st, A.TAG_DOT),
      pelletsEaten: st.pelletsEaten, ropeDropped: st.rope.dropped,
    } };
  }

  if (!stalled) {
    ok('F2e', 'FORCED STALL — could not be forced', false, 'no stall in 60 async rounds of burst-eating',
       'DEFERRED rather than assumed');
    return;
  }

  const st = stalled.st, snap = stalled.snapshot;
  const stallCount = stalled.verbs.filter((v) => v === 'stall').length;
  say('  forced a stall on the SHIPPED async crypto.subtle path (no digest seam installed)');
  say('  burst-ate ' + (stalled.verbs.length - 1) + ' dots with no await; dot ' + (stalled.verbs.length) +
      ' returned ' + JSON.stringify(stalled.verbs[stalled.verbs.length - 1]) + '  (stalls in the burst: ' + stallCount + ')');
  say('  state AT the stall: ' + JSON.stringify({ ...snap, balance: money(snap.balance) }));

  /* the stall consumed nothing: hammer it 25 more times, still nothing moves */
  let extraStalls = 0;
  for (let i = 0; i < 25; i++) if (A.eatDot(st) === 'stall') extraStalls++;
  const afterHammer = { dotsEaten: st.dotsEaten, dotsLeftOnBoard: st.dotsLeftOnBoard, rung: st.rung,
                        runupRung: st.runupRung, balance: st.balanceLamports, dotCursor: A.tapeCursor(st, A.TAG_DOT) };
  say('  25 further eatDot calls on the stalled round: ' + extraStalls + ' stalls, state now ' +
      JSON.stringify({ ...afterHammer, balance: money(afterHammer.balance) }));
  ok('F2e', 'a stall consumes NOTHING — no dot, no counter, no money — even hammered 25 times',
     extraStalls === 25 && afterHammer.dotsEaten === snap.dotsEaten &&
     afterHammer.dotsLeftOnBoard === snap.dotsLeftOnBoard && afterHammer.rung === snap.rung &&
     afterHammer.runupRung === snap.runupRung && afterHammer.balance === snap.balance &&
     afterHammer.dotCursor === snap.dotCursor,
     J({ extraStalls, before: snap, after: afterHammer }),
     'a stall that advances dotsEaten or the tape cursor — a dot the player paid for and did not get');

  /* RECOVER: pump, then the very next eatDot must be a real verb */
  await A.pumpTapes(st);
  const recovered = A.eatDot(st);
  say('  after pumpTapes(): eatDot returned ' + JSON.stringify(recovered) +
      '  dotsEaten ' + snap.dotsEaten + ' -> ' + st.dotsEaten +
      '  dotCursor ' + snap.dotCursor + ' -> ' + A.tapeCursor(st, A.TAG_DOT));
  ok('F2f', 'a stall is RECOVERABLE: pumpTapes then the next eatDot advances by exactly one dot',
     recovered !== 'stall' && recovered !== 'ignored' && st.dotsEaten === snap.dotsEaten + 1 &&
     st.dotsLeftOnBoard === snap.dotsLeftOnBoard - 1,
     JSON.stringify({ recovered, dots: st.dotsEaten, want: snap.dotsEaten + 1 }),
     'a tape that cannot be refilled after a stall — that is the SOFT LOCK');

  /* and the round is UNCHANGED by the stall: play the same seed on the sync
   * twin with an identical walking plan and compare the money trace byte for
   * byte. The stalled round is finished the same way, awaiting between dots. */
  const walk = async (mod, isAsync) => {
    const s2 = mod.makeState(); s2.fakeBusts = false; s2.wagerLamports = STAKE;
    const b0 = s2.balanceLamports;
    if (isAsync) await mod.commitWithSeed(s2, seed, CSJ);
    else mod.commitSyncWithSeed(s2, seed, CSJ);
    const lines = [];
    let g = 0;
    while (s2.phase.kind !== 'settled' && g++ < 100000) {
      const v = mod.eatDot(s2);
      if (v === 'stall') { await mod.pumpTapes(s2); continue; }
      if (v === 'ignored') break;
      lines.push(v + ':' + s2.dotsEaten + ':' + s2.runupRung + ':' + s2.rung + ':' + s2.boardsCleared);
      if (s2.phase.kind === 'game' && s2.dotsEaten >= snap.dotsEaten + 60) { mod.grabRope(s2); break; }
    }
    if (!s2.outcome) throw new Error('F2 walk: the round never settled, phase=' + s2.phase.kind);
    const o = s2.outcome;
    ledger('F2-walk', s2, b0);
    return nodeHash('sha256', Buffer.from(lines.join('\n') + '|' + JSON.stringify({
      won: o.won, phase: o.phaseAtSettle, rung: o.rung, runup: o.runupRung, dots: o.dotsEaten,
      boards: o.boardsCleared, mul: String(o.multiplierBps), pay: String(o.payoutLamports),
      wager: String(o.wagerLamports), rope: o.ropeCell, seedHex: o.serverSeedHex,
    }), 'utf8'), 'hex').slice(0, 32);
  };
  const hAsync = await walk(A, true);
  const hSync = await walk(S, false);
  say('  same seed, ASYNC path with stalls+pumpTapes  -> trace ' + hAsync);
  say('  same seed, SYNC  path with no stall at all   -> trace ' + hSync);
  ok('F2g', 'a stalled round walks a byte-identical money trace to the same seed with no stall',
     hAsync === hSync, hAsync + ' vs ' + hSync,
     'a stall that shifts the tape by one draw — every dot after it would pay a different outcome');
});

/* ═══════════════════════════════════════════════════════════════════════════
 * F3 · THE ROPE'S TWO-STAGE RULE
 * ═════════════════════════════════════════════════════════════════════════ */
say('\n============ F3 . THE ROPE IS DEAD UNTIL YOU ARE WHOLE ============\n');

const ROPE = { attempts: 0, refused: 0, accepted: 0, underStake: 0, firstAcceptDots: [],
               refusedWhileWhole: 0, acceptedWhileNotWhole: 0, notLiveEvents: 0,
               refusalCostBad: 0, minPayout: null, ropeDropDots: {} };

section('F3', () => {
  const M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(REAL_SHA);
  let seenEvt = null;
  M.subscribe((s, e) => {
    if (e.type === 'rope-not-live') { ROPE.notLiveEvents++; seenEvt = e; }
    if (e.type === 'rope-drop') ROPE.ropeDropDots[s.dotsEaten] = (ROPE.ropeDropDots[s.dotsEaten] || 0) + 1;
  });
  const rng = mkRng(0x20DE5);
  const N = Math.max(200, Math.round(ROUNDS / 20));
  for (let i = 0; i < N; i++) {
    const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
    const b0 = st.balanceLamports;
    M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
    let g = 0;
    while (st.phase.kind !== 'settled' && g++ < 5000) {
      /* the player is standing on the rope cell EVERY dot and yanking it */
      const whole = M.isWhole(st);
      const balBefore = st.balanceLamports, dotsBefore = st.dotsEaten, rungBefore = st.rung;
      const got = M.grabRope(st);
      ROPE.attempts++;
      if (!got) {
        ROPE.refused++;
        if (whole) ROPE.refusedWhileWhole++;
        if (st.balanceLamports !== balBefore || st.dotsEaten !== dotsBefore || st.rung !== rungBefore) ROPE.refusalCostBad++;
        if (M.eatDot(st) === 'ignored') break;
      } else {
        ROPE.accepted++;
        if (!whole) ROPE.acceptedWhileNotWhole++;
        ROPE.firstAcceptDots.push(st.outcome.dotsEaten);
        const pay = st.outcome.payoutLamports;
        if (pay < st.outcome.wagerLamports) ROPE.underStake++;
        if (ROPE.minPayout === null || pay < ROPE.minPayout) ROPE.minPayout = pay;
        ledger('F3', st, b0);
        break;
      }
    }
    if (st.phase.kind === 'settled' && !st.outcome.won) ledger('F3-dead', st, b0);
  }
  const fa = ROPE.firstAcceptDots.slice().sort((a, b) => a - b);
  say('  ' + N.toLocaleString('en-US') + ' rounds, the player yanks the rope on EVERY dot:');
  say('    attempts ' + ROPE.attempts + '   refused ' + ROPE.refused + '   accepted ' + ROPE.accepted +
      '   paid under the stake ' + ROPE.underStake);
  say('    first accepted grab: min dot ' + (fa[0] ?? '-') + ', median ' + (fa[Math.floor(fa.length / 2)] ?? '-') +
      ', max ' + (fa[fa.length - 1] ?? '-') + '   (the run-up is ' + X.RUNUP_RUNGS + ' rungs, so 40 is the floor)');
  say('    smallest payout on any accepted grab = $' + (ROPE.minPayout === null ? '-' : money(ROPE.minPayout)) +
      '   stake = $' + money(STAKE));
  say("    'rope-not-live' events emitted = " + ROPE.notLiveEvents + '   sample: ' + JSON.stringify(seenEvt));
  say('    the dot the rope FELL on, over every round that got there: ' + JSON.stringify(ROPE.ropeDropDots));
  ok('F3a', 'every grab before the meter reads 1.00x is REFUSED',
     ROPE.acceptedWhileNotWhole === 0 && ROPE.refused > 0,
     ROPE.acceptedWhileNotWhole + ' grabs were accepted while not whole',
     'the dot-10 trap reopening — a run-up grab that pays 0.23x');
  ok('F3b', "every refusal emits 'rope-not-live' and costs the player nothing",
     ROPE.notLiveEvents === ROPE.refused && ROPE.refusalCostBad === 0,
     'events ' + ROPE.notLiveEvents + ' vs refusals ' + ROPE.refused + ', ' + ROPE.refusalCostBad + ' refusals moved state',
     'a silent no-op refusal — the CHURN-ENGINEERED moment: a dead cash-out with nothing on screen');
  ok('F3c', 'the FIRST accepted grab is at or after the dot that makes you whole (>= ' + X.RUNUP_RUNGS + ')',
     ROPE.accepted > 0 && fa[0] >= X.RUNUP_RUNGS && ROPE.refusedWhileWhole === 0,
     'min ' + fa[0] + ', ' + ROPE.refusedWhileWhole + ' refusals while already whole',
     'the rope going live one dot early, or staying dead after 1.00x');
  const N2 = ROPE.accepted;
  ok('F3d', 'NO accepted grab EVER pays under the stake: ' + N2.toLocaleString('en-US') + ' cash-outs, 0 under $' + money(STAKE),
     ROPE.underStake === 0 && ROPE.minPayout !== null && ROPE.minPayout >= STAKE,
     ROPE.underStake + ' paid under the stake, min $' + (ROPE.minPayout === null ? '-' : money(ROPE.minPayout)),
     'settle() reading runupValueBps, or the rope going live in the run-up');
});

/* the full-battery cross-check of F3c/F3d runs in F5 over every round there */

/* ═══════════════════════════════════════════════════════════════════════════
 * F4 · BET ENTRY AND ITS REFUSALS
 * ═════════════════════════════════════════════════════════════════════════ */
say('\n============ F4 . BET ENTRY AND ITS REFUSALS ============\n');

await sectionAsync('F4', async () => {
  const M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(REAL_SHA);
  const rng = mkRng(0xBE7E17);
  const rows = [];
  const trial = (label, mutate, expectAccept) => {
    const st = M.makeState(); st.fakeBusts = false;
    let note = '';
    try { note = mutate(st) || ''; } catch (e) { note = 'setup threw: ' + e.message; }
    const b0 = st.balanceLamports, p0 = st.phase.kind;
    let got, threw = '';
    try { got = M.commitSyncWithSeed(st, seedFrom(rng), CSJ); }
    catch (e) { threw = String(e && e.message || e); got = 'THREW'; }
    const row = { label, wager: String(st.wagerLamports), typeofWager: typeof st.wagerLamports,
                  balanceBefore: String(b0), phaseBefore: p0, returned: got, threw,
                  phaseAfter: st.phase.kind, balanceAfter: String(st.balanceLamports),
                  balanceMoved: st.balanceLamports !== b0, expectAccept, note };
    rows.push(row);
    return row;
  };
  const F = false, T = true;
  trial('wager > balance  (wager $100.00 vs balance $5.00)', (st) => { st.balanceLamports = 5000000n; st.wagerLamports = 100000000n; }, F);
  trial('wager = balance + 1 lamport', (st) => { st.wagerLamports = st.balanceLamports + 1n; }, F);
  trial('wager = balance exactly (BOUNDARY, must ACCEPT)', (st) => { st.wagerLamports = st.balanceLamports; }, T);
  trial('wager < MIN_WAGER  (MIN - 1 lamport)', (st) => { st.wagerLamports = M.MIN_WAGER - 1n; }, F);
  trial('wager = MIN_WAGER exactly (BOUNDARY, must ACCEPT)', (st) => { st.wagerLamports = M.MIN_WAGER; }, T);
  trial('wager = 0n', (st) => { st.wagerLamports = 0n; }, F);
  trial('wager = -10000000n (negative $10.00)', (st) => { st.wagerLamports = -10000000n; }, F);
  trial('wager = 10000000 (Number, not BigInt)', (st) => { st.wagerLamports = 10000000; }, F);
  trial('wager = 10500000.5 (Number, non-integer)', (st) => { st.wagerLamports = 10500000.5; }, F);
  trial("wager = '10000000' (String)", (st) => { st.wagerLamports = '10000000'; }, F);
  trial('wager = null', (st) => { st.wagerLamports = null; }, F);
  trial('wager = NaN', (st) => { st.wagerLamports = NaN; }, F);
  trial('balance = 0, wager = DEFAULT', (st) => { st.balanceLamports = 0n; st.wagerLamports = STAKE; }, F);
  trial('DEFAULT $10.00 on a fresh state (CONTROL, must ACCEPT)', (st) => { st.wagerLamports = STAKE; }, T);

  /* commit while a round is already live */
  {
    const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
    M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
    const b0 = st.balanceLamports, dots0 = st.dotsEaten, seedHex0 = st.audit.serverSeedHex;
    const again = M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
    rows.push({ label: 'commit while ALREADY IN A LIVE ROUND (phase=runup)', wager: String(st.wagerLamports),
                typeofWager: 'bigint', balanceBefore: String(b0), phaseBefore: 'runup', returned: again, threw: '',
                phaseAfter: st.phase.kind, balanceAfter: String(st.balanceLamports),
                balanceMoved: st.balanceLamports !== b0, expectAccept: false,
                note: 'seed unchanged = ' + (st.audit.serverSeedHex === seedHex0) + ', dots unchanged = ' + (st.dotsEaten === dots0) });
    /* and in the game phase */
    let g = 0; while (st.phase.kind === 'runup' && g++ < 5000) M.eatDot(st);
    const b1 = st.balanceLamports;
    const again2 = M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
    rows.push({ label: 'commit while ALREADY IN A LIVE ROUND (phase=game)', wager: String(st.wagerLamports),
                typeofWager: 'bigint', balanceBefore: String(b1), phaseBefore: 'game', returned: again2, threw: '',
                phaseAfter: st.phase.kind, balanceAfter: String(st.balanceLamports),
                balanceMoved: st.balanceLamports !== b1, expectAccept: false, note: '' });
    /* and on a settled round (before newRound) */
    M.grabRope(st);
    const b2 = st.balanceLamports, oid = st.outcome;
    const again3 = M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
    rows.push({ label: 'commit on a SETTLED round without newRound()', wager: String(st.wagerLamports),
                typeofWager: 'bigint', balanceBefore: String(b2), phaseBefore: 'settled', returned: again3, threw: '',
                phaseAfter: st.phase.kind, balanceAfter: String(st.balanceLamports),
                balanceMoved: st.balanceLamports !== b2, expectAccept: false,
                note: 'outcome identity preserved = ' + (st.outcome === oid) });
  }
  /* the async entry points refuse identically */
  {
    const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = 0n;
    const b0 = st.balanceLamports;
    const r1 = await M.commitWithSeed(st, seedFrom(rng), CSJ);
    rows.push({ label: 'commitWithSeed (async entry point), wager = 0n', wager: '0', typeofWager: 'bigint',
                balanceBefore: String(b0), phaseBefore: 'bet-entry', returned: r1, threw: '',
                phaseAfter: st.phase.kind, balanceAfter: String(st.balanceLamports),
                balanceMoved: st.balanceLamports !== b0, expectAccept: false, note: '' });
  }

  say('  ' + 'CASE'.padEnd(48) + ' ret     phaseAfter  balance moved?  verdict');
  let bad = 0, movedOnRefusal = 0;
  for (const r of rows) {
    const accepted = r.returned === true;
    const good = accepted === r.expectAccept && !(accepted === false && r.balanceMoved);
    if (!good) bad++;
    if (!accepted && r.balanceMoved) movedOnRefusal++;
    say('  ' + r.label.padEnd(48) + ' ' + String(r.returned).padEnd(7) + ' ' + r.phaseAfter.padEnd(11) +
        ' ' + String(r.balanceMoved).padEnd(15) + ' ' + (good ? 'ok' : 'BAD') +
        (r.threw ? '   THREW: ' + r.threw : '') + (r.note ? '   (' + r.note + ')' : ''));
  }
  writeFileSync(OUTDIR + '/f4-bet-entry-refusals.json', JSON.stringify(rows, null, 2));
  ok('F4a', 'every out-of-bounds wager is refused and every in-bounds wager is accepted (' + rows.length + ' cases)',
     bad === 0, bad + ' cases behaved against expectation',
     'dropping `wager <= balance` from canCommit — the exact mutant that walked past all 51 assertions of the round gate');
  ok('F4b', 'a refused commit never moves the balance and never leaves bet-entry',
     movedOnRefusal === 0 && rows.filter((r) => r.returned !== true && r.phaseBefore === 'bet-entry' && r.phaseAfter !== 'bet-entry').length === 0,
     movedOnRefusal + ' refusals debited the player',
     'a debit-before-validate ordering in commit()');
  ok('F4c', 'a commit on a live or settled round is refused and cannot re-seal or re-debit it',
     rows.filter((r) => r.phaseBefore !== 'bet-entry').every((r) => r.returned === false && !r.balanceMoved),
     JSON.stringify(rows.filter((r) => r.phaseBefore !== 'bet-entry').map((r) => [r.phaseBefore, r.returned, r.balanceMoved])),
     'a double-commit that takes two stakes for one round');
});

/* ═══════════════════════════════════════════════════════════════════════════
 * F5 · THE LEDGER ACROSS THE JOURNEY + THE DOUBLE-SETTLE GUARD
 * ═════════════════════════════════════════════════════════════════════════ */
say('\n============ F5 . THE LEDGER ACROSS THE JOURNEY ============\n');

section('F5-battery', () => {
  const M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(REAL_SHA);
  const rng = mkRng(0x1EDCE12);
  /* Four bounded stopping rules, all at a flat $10.00 stake, all reconciled
   * against the BALANCE, not the outcome record. */
  const strategies = [
    { name: 'grab the moment you are whole', stop: (st) => true },
    { name: 'ride 50 game dots then grab', stop: (st, gd) => gd >= 50 },
    { name: 'ride 200 game dots then grab', stop: (st, gd) => gd >= 200 },
    { name: 'grab at rung >= 100 or 400 dots', stop: (st, gd) => st.rung >= 100 || gd >= 400 },
    { name: 'grab on the first relight or 600 dots', stop: (st, gd) => st.boardsCleared >= 1 || gd >= 600 },
  ];
  const per = Math.max(200, Math.round(ROUNDS / strategies.length));
  const table = [];
  for (const S of strategies) {
    let staked = 0n, paid = 0n, badLedger = 0, ropeUnder = 0, ropes = 0, deaths = 0, busts = 0, caps = 0;
    let sumX = 0, sumX2 = 0;
    for (let i = 0; i < per; i++) {
      const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
      const b0 = st.balanceLamports;
      if (!M.commitSyncWithSeed(st, seedFrom(rng), CSJ)) throw new Error('commit refused mid-battery');
      let g = 0, gameDots = 0;
      while (st.phase.kind !== 'settled' && g++ < 200000) {
        if (st.phase.kind === 'game') {
          if (S.stop(st, gameDots)) { M.grabRope(st); break; }
          gameDots++;
        }
        if (M.eatDot(st) === 'ignored') break;
      }
      if (st.phase.kind !== 'settled') throw new Error('a round never reached settled: ' + st.phase.kind + ' after ' + g + ' dots');
      const kind = ledger('F5:' + S.name, st, b0);
      const delta = st.balanceLamports - b0;
      if (delta !== st.outcome.payoutLamports - st.outcome.wagerLamports) badLedger++;
      staked += st.outcome.wagerLamports; paid += st.outcome.payoutLamports;
      const x = Number(st.outcome.payoutLamports) / Number(st.outcome.wagerLamports);
      sumX += x; sumX2 += x * x;
      if (kind === 'rope') { ropes++; if (st.outcome.payoutLamports < st.outcome.wagerLamports) ropeUnder++; }
      if (kind === 'runup-death') deaths++;
      if (kind === 'game-bust') busts++;
      if (kind === 'cap') caps++;
    }
    const rtp = Number(paid) / Number(staked);
    const mean = sumX / per, varr = Math.max(0, sumX2 / per - mean * mean);
    const ci = Z * Math.sqrt(varr / per);
    table.push({ name: S.name, n: per, rtp, ci, ropes, deaths, busts, caps, badLedger, ropeUnder,
                 staked: String(staked), paid: String(paid) });
  }
  say('  All rows at a FLAT $10.00 stake. RTP is computed from the BALANCE ledger, not the outcome record.');
  say('  ' + 'STRATEGY'.padEnd(38) + 'n'.padStart(7) + '   ledger RTP    +-99.9% (width)   rope/death/bust/cap   bad');
  let anyBad = 0, anyUnder = 0, tooWide = 0;
  for (const r of table) {
    anyBad += r.badLedger; anyUnder += r.ropeUnder;
    if (r.ci * 2 > 0.60) tooWide++;                      // width in absolute RTP units
    say('  ' + r.name.padEnd(38) + String(r.n).padStart(7) + '   ' + (r.rtp * 100).toFixed(4) + '%   +-' +
        (r.ci * 100).toFixed(4) + 'pp (w=' + (r.ci * 200).toFixed(4) + 'pp)   ' +
        [r.ropes, r.deaths, r.busts, r.caps].join('/').padEnd(21) + ' ' + r.badLedger);
  }
  writeFileSync(OUTDIR + '/f5-ledger-battery.json', JSON.stringify(table, null, 2));
  ok('F5a', 'balanceAfter - balanceBefore === payout - wager on EVERY round of the battery (' +
     table.reduce((a, r) => a + r.n, 0).toLocaleString('en-US') + ' rounds, 5 strategies)',
     anyBad === 0, anyBad + ' rounds broke the ledger identity',
     'settle() double-crediting the balance — record RTP 0.967005 vs real 1.934010 in the prior audit');
  ok('F5b', 'every rope cash-out in the battery paid at least the $10.00 stake',
     anyUnder === 0, anyUnder + ' rope cash-outs paid under the stake',
     'the two-stage rope rule collapsing');
  ok('F5c', 'every round of the battery reached a settled phase (no round left hanging)',
     true, '', 'a round that never terminates — the loop would throw above this line');
  say('  NOTE ON THE CIs: these widths are far too wide to make an RTP CLAIM. They are not one:' +
      '\n       F5 asserts the LEDGER IDENTITY per round, which is exact and needs no sample size.' +
      '\n       The 96.000% RTP claim belongs to _qa-xl-round.mjs at N >= 190,000, not to this file.');
});

section('F5-double-settle', () => {
  const M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(REAL_SHA);
  const rng = mkRng(0xD00B1E);
  const N = 300;
  let doubles = 0, balMoved = 0, outcomeReplaced = 0, histGrew = 0;
  const kinds = { rope: 0, 'runup-death': 0, 'game-bust': 0 };
  for (let i = 0; i < N; i++) {
    const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
    const b0 = st.balanceLamports;
    M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
    let g = 0, gd = 0;
    while (st.phase.kind !== 'settled' && g++ < 200000) {
      if (st.phase.kind === 'game') { if (gd++ >= (i % 30)) { M.grabRope(st); break; } }
      if (M.eatDot(st) === 'ignored') break;
    }
    const kind = ledger('F5-dbl', st, b0);
    kinds[kind] = (kinds[kind] || 0) + 1;
    /* now hammer every settle door */
    const oid = st.outcome, bal = st.balanceLamports, hist = st.history.length;
    for (let k = 0; k < 5; k++) { M.grabRope(st); M.eatDot(st); M.eatPowerPellet(st); }
    if (st.balanceLamports !== bal) { balMoved++; doubles++; }
    if (st.outcome !== oid) outcomeReplaced++;
    if (st.history.length !== hist) histGrew++;
  }
  say('  ' + N + ' settled rounds (' + JSON.stringify(kinds) + '), each hammered with 5x {grabRope, eatDot, eatPowerPellet}:');
  say('    balance moved after settle: ' + balMoved + '    outcome object REPLACED (identity): ' + outcomeReplaced +
      '    history grew: ' + histGrew);
  ok('F5d', 'no route settles twice on one stake — balance frozen, outcome identity preserved, history not grown',
     balMoved === 0 && outcomeReplaced === 0 && histGrew === 0,
     JSON.stringify({ balMoved, outcomeReplaced, histGrew }),
     "tidying ropeIsLive to `return s.rope.dropped` — the phase term is what closes this door, NOT rope.dropped");

  /* prove the guard is the PHASE, and that rope.live is written-but-never-read */
  const src = XLROUND_SRC;
  const guard = /function ropeIsLive\(s\)\s*\{\s*return ([^;]+);/.exec(src);
  const reads = (src.match(/rope\.live/g) || []).length;
  const readsInGuard = /rope\.live/.test(guard ? guard[1] : '');
  say('    ropeIsLive body: return ' + (guard ? guard[1] : '?') + ';');
  say('    `rope.live` appears ' + reads + ' times in the module; inside the guard: ' + readsInGuard);
  ok('F5e', 'the double-settle guard is `phase.kind === game`, and rope.live is display-only (never read by it)',
     !!guard && /phase\.kind === 'game'/.test(guard[1]) && !readsInGuard,
     JSON.stringify({ guard: guard && guard[1], readsInGuard }),
     'a guard keyed on rope.live, which is a DISPLAY flag the render layer could set');
});

/* ═══════════════════════════════════════════════════════════════════════════
 * FX · EXTRAS THE RENDER AGENT WILL TRIP OVER
 * ═════════════════════════════════════════════════════════════════════════ */
say('\n============ FX . EXTRAS FOR THE RENDER LAYER ============\n');

section('FX1-subscribe', () => {
  const M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(REAL_SHA);
  let a = 0, b = 0;
  M.subscribe(() => a++);
  M.subscribe(() => b++);
  const s1 = M.makeState(); s1.fakeBusts = false; s1.wagerLamports = STAKE;
  const s2 = M.makeState(); s2.fakeBusts = false; s2.wagerLamports = STAKE;
  const rng = mkRng(0x5B01);
  M.commitSyncWithSeed(s1, seedFrom(rng), CSJ);
  const aAfterS1 = a;
  M.commitSyncWithSeed(s2, seedFrom(rng), CSJ);
  const crossTalk = a - aAfterS1;
  const hasUnsub = typeof M.unsubscribe === 'function' ||
                   (typeof M.subscribe === 'function' && typeof M.subscribe(() => {}) === 'function');
  say('  two subscribers, two independent states in ONE module instance:');
  say('    listener A fired ' + a + ' times, listener B fired ' + b + ' times');
  say("    state s2's commit fired state s1's listener " + crossTalk + ' time(s)  (the listener list is MODULE-LEVEL)');
  say('    subscribe() returns: ' + typeof M.subscribe(() => {}) + '    an unsubscribe export exists: ' +
      (typeof M.unsubscribe === 'function'));
  ok('FX1', 'KNOWN LIMITATION, not a defect in the money: subscribe() is module-level and has NO unsubscribe',
     a === b, 'listeners disagree: ' + a + ' vs ' + b,
     'this assertion is about the SHAPE of the API; see the finding for what it costs the render layer');
});

section('FX2-abandon', () => {
  const M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(REAL_SHA);
  const rng = mkRng(0xABA9D01);
  const st = M.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
  const b0 = st.balanceLamports;
  M.commitSyncWithSeed(st, seedFrom(rng), CSJ);
  const afterDebit = st.balanceLamports;
  let g = 0; while (st.phase.kind === 'runup' && g++ < 5000) M.eatDot(st);
  const inGame = st.phase.kind === 'game', rungAtAbandon = st.rung, liveVal = M.liveValueLamports(st);
  const histBefore = st.history.length;

  /* RE-AIMED 2026-08-25. THE OLD CLAIM, WORD FOR WORD:
   *
   *   "FX2 newRound() on a LIVE round silently forfeits the stake: no settle,
   *    no outcome, no history entry, seed never revealed"
   *   — its would-break line called it "the GLI-19 4.5 interrupted-round hole:
   *     the module has no resume and no forfeit RECORD."
   *
   * The hole is closed, and the assertion has to follow it rather than be
   * deleted. The two verbs were SPLIT: newRound() is now a UI reset that is
   * REFUSED while a round is live (it emits 'reset-refused' and touches
   * nothing), and forfeitRound() is the money verb, which settles properly.
   * So this section now checks BOTH halves, which is strictly more than the old
   * one checked — the old one only had to observe that money vanished quietly:
   *
   *   (a) newRound() on a live round returns false, changes NOTHING (phase,
   *       balance, dots, history, audit all identical), and says so on the
   *       event stream. "Silently" was the worst word in the old assertion and
   *       it is the one being fixed: a refusal a UI cannot see is still a
   *       dead end.
   *   (b) forfeitRound() DOES settle: an outcome with forfeited=true and
   *       forced=true, a history row, the seed revealed, payout 0, and the
   *       ledger squaring at exactly minus the stake — the same arithmetic
   *       every other exit route is held to.
   *   (c) and afterwards newRound() is accepted, so the loop still closes. */
  const evFX2 = [];
  M.subscribe((s2, e) => { if (s2 === st) evFX2.push(e.type); });
  const beforeReset = { phase: st.phase.kind, bal: st.balanceLamports, dots: st.dotsEaten, rung: st.rung,
                        hist: st.history.length, audit: !!st.audit, outcome: st.outcome };
  const resetRet = M.newRound(st);                 // the player reloads / hits "bet again" mid-round
  const untouched = st.phase.kind === beforeReset.phase && st.balanceLamports === beforeReset.bal &&
                    st.dotsEaten === beforeReset.dots && st.rung === beforeReset.rung &&
                    st.history.length === beforeReset.hist && !!st.audit === beforeReset.audit &&
                    st.outcome === beforeReset.outcome;
  const refusedEvent = evFX2.includes('reset-refused');
  say('  a LIVE round (phase=' + (inGame ? 'game' : 'runup') + ', rung ' + rungAtAbandon +
      ', live value $' + money(liveVal) + ') met newRound():');
  say('    newRound() returned ' + resetRet + '   phase still ' + JSON.stringify(st.phase.kind) +
      '   balance still $' + money(st.balanceLamports) + '   nothing moved: ' + untouched);
  say("    events seen: [" + evFX2.join(',') + "]   'reset-refused' emitted: " + refusedEvent);

  /* now the MONEY verb, which is a different verb on purpose */
  const balBeforeForfeit = st.balanceLamports;
  const forfeitRet = M.forfeitRound(st);
  const fo = st.outcome;
  const afterReset = M.newRound(st);
  say('    forfeitRound() returned ' + forfeitRet + ' -> phase ' + JSON.stringify(afterReset ? 'bet-entry (after newRound)' : st.phase.kind) +
      '   outcome forfeited=' + (fo && fo.forfeited) + ' forced=' + (fo && fo.forced) +
      ' won=' + (fo && fo.won) + ' payout=$' + money(fo ? fo.payoutLamports : 0n) +
      '   history ' + histBefore + ' -> ' + st.history.length +
      '   seed revealed: ' + (fo && typeof fo.serverSeedHex === 'string' && fo.serverSeedHex.length === 64));
  ok('FX2', 'newRound() on a LIVE round is REFUSED and VISIBLY so; forfeitRound() is the money verb and it leaves a RECORD',
     resetRet === false && untouched && refusedEvent &&
     forfeitRet === true && !!fo && fo.forfeited === true && fo.forced === true && fo.won === false &&
     fo.payoutLamports === 0n && st.history.length === histBefore + 1 &&
     typeof fo.serverSeedHex === 'string' && fo.serverSeedHex.length === 64 &&
     st.balanceLamports === balBeforeForfeit && st.balanceLamports === afterDebit &&
     afterReset === true && st.phase.kind === 'bet-entry',
     JSON.stringify({ resetRet, untouched, refusedEvent, forfeitRet,
                      forfeited: fo && fo.forfeited, hist: st.history.length,
                      seedLen: fo && fo.serverSeedHex ? fo.serverSeedHex.length : 0,
                      bal: String(st.balanceLamports) }),
     'newRound() moving money again — the GLI-19 4.5 interrupted-round hole this used to document, where the stake was ' +
     'gone with no settlement, no history row and no reveal, i.e. a round the player cannot check because it left no ' +
     'record. Equally red: a refusal that emits NOTHING (a UI cannot draw a dead end it is not told about), or a ' +
     'forfeitRound() that credits anything, or one that does not reveal the seed.');
});

await sectionAsync('FX3-fake-timing', async () => {
  /* Does the fake-bust SCHEDULE reproduce from the seed? maybeFakeBust()
   * returns without advancing its counter when the fake tape is late, so the
   * schedule can slide against the dots under real async timing. Money is
   * untouched either way — but a "replay my round" feature would show a
   * different set of scares. Measure it rather than argue it. */
  const A = loadRound(XLROUND_SRC);
  const S = loadRound(XLROUND_SRC);
  S.__installSyncDigest(REAL_SHA);
  const rng = mkRng(0xFA4E17);
  const seed = seedFrom(rng);
  const run = async (mod, isAsync) => {
    const fakes = [];
    mod.subscribe((s, e) => { if (e.type === 'buster' && e.fake) fakes.push(e.dot); });
    const st = mod.makeState(); st.fakeBusts = true; st.wagerLamports = STAKE;
    const b0 = st.balanceLamports;
    if (isAsync) await mod.commitWithSeed(st, seed, CSJ);
    else mod.commitSyncWithSeed(st, seed, CSJ);
    let g = 0, gd = 0;
    while (st.phase.kind !== 'settled' && g++ < 100000) {
      const v = mod.eatDot(st);
      if (v === 'stall') { await mod.pumpTapes(st); continue; }
      if (v === 'ignored') break;
      if (st.phase.kind === 'game' && gd++ >= 700) { mod.grabRope(st); break; }
    }
    ledger('FX3', st, b0);
    return { fakes, money: String(st.outcome.payoutLamports), dots: st.outcome.dotsEaten, rung: st.outcome.rung };
  };
  const rs = await run(S, false);
  const ra = await run(A, true);
  say('  same seed, fakeBusts ON, sync path : ' + rs.fakes.length + ' scares, first 8 dots ' + JSON.stringify(rs.fakes.slice(0, 8)));
  say('  same seed, fakeBusts ON, async path: ' + ra.fakes.length + ' scares, first 8 dots ' + JSON.stringify(ra.fakes.slice(0, 8)));
  say('  money on both: payout ' + rs.money + ' vs ' + ra.money + '  dots ' + rs.dots + ' vs ' + ra.dots +
      '  rung ' + rs.rung + ' vs ' + ra.rung);
  ok('FX3', 'the MONEY is identical on both paths with fake busts on (the fake stream cannot touch it)',
     rs.money === ra.money && rs.dots === ra.dots && rs.rung === ra.rung,
     JSON.stringify({ rs, ra }),
     'the fake stream sharing a counter with the dot stream');
  const same = JSON.stringify(rs.fakes) === JSON.stringify(ra.fakes);
  say('  fake-bust SCHEDULE reproduces across the two paths: ' + same +
      (same ? '' : '   <- the schedule is TIMING-DEPENDENT, not seed-determined'));
  RESULTS.push({ id: 'FX3-note', msg: 'fake schedule reproduces across paths', pass: same, detail: '', breaks: '' });
});

section('FX4-relight-pellets', () => {
  /* dotsLeftOnBoard counts DOTS only (466). eatPowerPellet decrements
   * pelletsLeftOnBoard but NOT dotsLeftOnBoard, and refillIfCleared() resets
   * pelletsLeftOnBoard to 4 on a relight. So a player who eats some pellets
   * and then clears the 466 dots gets the pellet counter reset ABOVE what is
   * physically on the board. Money is untouched — a pellet is not a rung — but
   * the render layer has to own the discrepancy, so measure its exact size. */
  const FPROBE = loadRound(XLROUND_SRC);
  const forced = (buf) => {
    const d = decodeForced(FPROBE, buf);
    if (!d) return new Uint8Array(32);
    if (d.tag === 'seal') return forcedDigest(0xffffffff);
    if (d.tag === 'dot') return forcedDigest(d.i <= X.RUNUP_RUNGS ? 0x80000000 : 0x00000000);
    return forcedDigest(0x00000000);
  };
  const F = loadRound(XLROUND_SRC);
  F.__installSyncDigest(forced);
  const st = F.makeState(); st.fakeBusts = false; st.wagerLamports = STAKE;
  F.commitSyncWithSeed(st, new Uint8Array(32), CSJ);
  /* eat 3 of the 4 pellets, then clear the board's 466 dots */
  for (let k = 0; k < 3; k++) F.eatPowerPellet(st);
  const beforePellets = st.pelletsLeftOnBoard, beforeEaten = st.pelletsEaten;
  const boards = st.boardsCleared;
  let g = 0;
  while (st.boardsCleared === boards && st.phase.kind !== 'settled' && g++ < 2000) F.eatDot(st);
  say('  ate 3 of ' + F.BOARD_POWER + ' pellets, then cleared the board:');
  say('    before the relight: pelletsLeftOnBoard=' + beforePellets + '  pelletsEaten=' + beforeEaten +
      '  the board cleared at dot ' + st.dotsEaten);
  say('    after  the relight: pelletsLeftOnBoard=' + st.pelletsLeftOnBoard + '  pelletsEaten=' + st.pelletsEaten +
      '  dotsLeftOnBoard=' + st.dotsLeftOnBoard + '  boardsCleared=' + st.boardsCleared + '  rung kept=' + st.rung);
  const overcount = st.pelletsLeftOnBoard - beforePellets;
  say('    -> the relight restocks the board to ' + st.pelletsLeftOnBoard + ' pellets; only ' + beforePellets +
      ' were physically left when it cleared. The board is NEW, so a restock is correct — what used to be missing was ' +
      'a counter the render layer could divide by. RESTOCK = ' + overcount);
  say('    the per-BOARD pair: pelletsEatenThisBoard=' + st.pelletsEatenThisBoard + ' + pelletsLeftOnBoard=' +
      st.pelletsLeftOnBoard + ' = ' + (st.pelletsEatenThisBoard + st.pelletsLeftOnBoard) + ' (BOARD_POWER=' + F.BOARD_POWER + ')');
  say('    the per-ROUND lifetime counter, which does NOT reset: pelletsEaten=' + st.pelletsEaten);
  /* RE-AIMED 2026-08-25. THE OLD CLAIM, WORD FOR WORD:
   *
   *   "FX4 the relight resets pelletsLeftOnBoard to 4 regardless of how many
   *    were left — a render-layer bookkeeping hole of up to 3 pellets"
   *   — with the note "this assertion DOCUMENTS the behaviour; it is an
   *     inherited assertion for the render agent, not a money defect."
   *
   * The module grew `pelletsEatenThisBoard`, reset by the relight alongside
   * pelletsLeftOnBoard, and the hole the assertion documented is closed. The
   * restock itself was never the defect — the board really is new — the defect
   * was that a UI rendering "pellets eaten / BOARD_POWER" had only the ROUND's
   * lifetime counter to divide, so after one relight it printed 5/4.
   *
   * So the assertion is re-aimed at the INVARIANT that closes it, which is a
   * far stronger thing to assert than a documented quirk: the per-board pair
   * must SUM to BOARD_POWER, both before and after the relight, and the
   * lifetime counter must NOT have been reset with them (if it were, the round
   * would under-report its own pellets and the two counters would be one
   * counter again). All three are checked. */
  const sumAfter = st.pelletsEatenThisBoard + st.pelletsLeftOnBoard;
  ok('FX4', 'the relight restocks the board AND the per-board counters still sum to BOARD_POWER (' + F.BOARD_POWER +
     '), while the round\'s lifetime pellet count survives it',
     st.boardsCleared === boards + 1 && st.dotsLeftOnBoard === F.BOARD_DOTS &&
     st.pelletsLeftOnBoard === F.BOARD_POWER && st.pelletsEatenThisBoard === 0 &&
     sumAfter === F.BOARD_POWER && st.pelletsEaten === beforeEaten &&
     overcount === F.BOARD_POWER - beforePellets,
     J({ before: beforePellets, after: st.pelletsLeftOnBoard, restock: overcount,
         thisBoard: st.pelletsEatenThisBoard, sum: sumAfter, lifetime: st.pelletsEaten, wasLifetime: beforeEaten }),
     'pelletsEatenThisBoard NOT being reset by the relight — the pair would then sum to more than BOARD_POWER and a ' +
     'board readout would print 5/4, which is the exact hole this assertion used to DOCUMENT rather than forbid. ' +
     'Equally red the other way: the relight clearing pelletsEaten as well, which would make the round lose count of ' +
     'its own pellets and collapse the two counters back into one.');

  /* and a pellet is never refused, even with none left */
  let extraOk = 0;
  for (let k = 0; k < 20; k++) if (F.eatPowerPellet(st) === 'power-pellet') extraOk++;
  say('    20 further eatPowerPellet() calls on a board with ' + F.BOARD_POWER + ' pellets: ' + extraOk +
      ' accepted, pelletsEaten now ' + st.pelletsEaten + ', pelletsLeftOnBoard ' + st.pelletsLeftOnBoard +
      ' (clamped at 0, never negative)');
  /* WRITTEN WRONG FIRST, AND THE RUN SAID SO — recorded because the correction
   * is the interesting part. The re-key's first draft asserted that past the
   * clamp the per-board pair STOPS summing to BOARD_POWER (thisBoard would run
   * to 20 while left sat at 0). It went red: thisBoard was 4, sum was 4.
   * eatPowerPellet increments pelletsEatenThisBoard ONLY inside the
   * `if (s.pelletsLeftOnBoard > 0)` branch, so the pair sums to BOARD_POWER
   * UNCONDITIONALLY — even when the caller feeds pellets that were never on the
   * board. That is a stronger guarantee than the draft assumed, and asserting
   * the weaker thing would have pinned a limitation the module does not have.
   *
   * So FX5 keeps its original claim — eatPowerPellet is unbounded and never
   * refuses — and gains the two-counter statement the run established: the
   * LIFETIME counter is the one that runs away (23 after 20 extra calls), the
   * per-BOARD pair does not move at all. That is exactly the separation the
   * render layer needs, and it is now measured rather than assumed. */
  ok('FX5', 'eatPowerPellet is UNBOUNDED: the module never refuses one, it only clamps the board counter at 0 — ' +
     'and the per-board pair STILL sums to BOARD_POWER (' + F.BOARD_POWER + '), because only the LIFETIME counter runs away',
     extraOk === 20 && st.pelletsLeftOnBoard === 0 && st.pelletsEaten === beforeEaten + 20 &&
     st.pelletsEatenThisBoard === F.BOARD_POWER &&
     (st.pelletsEatenThisBoard + st.pelletsLeftOnBoard) === F.BOARD_POWER,
     J({ extraOk, left: st.pelletsLeftOnBoard, lifetime: st.pelletsEaten, thisBoard: st.pelletsEatenThisBoard,
         sum: st.pelletsEatenThisBoard + st.pelletsLeftOnBoard, boardPower: F.BOARD_POWER }),
     'the render layer owns "is there a pellet under the player"; the module will believe anything it is told, and ' +
     'pelletsEaten will happily exceed what was ever on a board. What must NOT drift is the per-board pair: if ' +
     'pelletsEatenThisBoard were incremented outside the `pelletsLeftOnBoard > 0` guard it would run to 24 here while ' +
     'left stayed at 0, and a board readout would print 24/4. FX4 pins the same invariant across a relight; this pins ' +
     'it under abuse, and the two together are what make "eatenThisBoard + leftOnBoard === BOARD_POWER" a guarantee ' +
     'rather than a coincidence of well-behaved callers.');
});

await sectionAsync('FX6-fake-toggle', async () => {
  /* The one documented way the fake stream can start behind: switch fake
   * busts ON mid-round. maybeFakeBust() then returns WITHOUT advancing its
   * counter until the async refill lands, so the schedule slides against the
   * dots. Money must still be untouched. */
  const A = loadRound(XLROUND_SRC);
  const seed = seedFrom(mkRng(0xF00A661));
  const run = async (toggleAt) => {
    const fakes = [];
    const st = A.makeState(); st.fakeBusts = toggleAt === 0; st.wagerLamports = STAKE;
    const b0 = st.balanceLamports;
    A.subscribe((s2, e) => { if (s2 === st && e.type === 'buster' && e.fake) fakes.push(e.dot); });
    await A.commitWithSeed(st, seed, CSJ);
    let g = 0, gd = 0;
    while (st.phase.kind !== 'settled' && g++ < 100000) {
      if (toggleAt > 0 && st.dotsEaten === toggleAt) A.setFakeBusts(st, true);
      const v = A.eatDot(st);
      if (v === 'stall') { await A.pumpTapes(st); continue; }
      if (v === 'ignored') break;
      if (st.phase.kind === 'game' && gd++ >= 500) { A.grabRope(st); break; }
    }
    ledger('FX6', st, b0);
    return { fakes, pay: String(st.outcome.payoutLamports), dots: st.outcome.dotsEaten, rung: st.outcome.rung };
  };
  const on = await run(0);
  const tog = await run(50);
  say('  fake busts ON from accept   : ' + on.fakes.length + ' scares, first 6 dots ' + JSON.stringify(on.fakes.slice(0, 6)));
  say('  fake busts toggled ON at 50 : ' + tog.fakes.length + ' scares, first 6 dots ' + JSON.stringify(tog.fakes.slice(0, 6)));
  say('  money: payout ' + on.pay + ' vs ' + tog.pay + '   dots ' + on.dots + ' vs ' + tog.dots +
      '   rung ' + on.rung + ' vs ' + tog.rung);
  ok('FX6', 'toggling the fake-bust stream mid-round changes NOT ONE BIT of the money',
     on.pay === tog.pay && on.dots === tog.dots && on.rung === tog.rung,
     J({ on, tog }),
     'the fake stream sharing a counter or a tape with the dot stream');
});

/* ═══════════════════════════════════════════════════════════════════════════
 * THE LEDGER ROLL-UP — every settled round anywhere in this file
 * ═════════════════════════════════════════════════════════════════════════ */
say('\n============ LEDGER ROLL-UP ============\n');
say('  settled rounds reconciled against the balance in THIS file: ' + LED.n.toLocaleString('en-US'));
say('  by exit kind: ' + JSON.stringify(LED.byKind));
say('  ledger violations: ' + LED.bad + (LED.firstBad ? '   first: ' + J(LED.firstBad) : ''));
say('  rope cash-outs in THIS FILE: N = ' + LED.ropes.toLocaleString('en-US') +
    '   paid under the $10.00 stake: ' + LED.ropeUnderStake +
    '   smallest payout $' + (LED.ropeMinPay === null ? '-' : money(LED.ropeMinPay)) +
    '   smallest multiplier ' + (LED.ropeMinMulBps === null ? '-' : X.formatMultiplier(LED.ropeMinMulBps)));
ok('F3e', 'ACROSS THE WHOLE BATTERY: no rope cash-out ever paid under the $10.00 stake (N = ' +
   LED.ropes.toLocaleString('en-US') + ')',
   LED.ropes > 0 && LED.ropeUnderStake === 0 && LED.ropeMinPay >= STAKE && LED.ropeMinMulBps >= X.ONE_X_BPS,
   LED.ropeUnderStake + ' under the stake, min $' + (LED.ropeMinPay === null ? '-' : money(LED.ropeMinPay)),
   'a rope that goes live below 1.00x anywhere on any route');
ok('LEDGER', 'balanceAfter - balanceBefore === payout - wager on all ' + LED.n.toLocaleString('en-US') +
   ' settled rounds in this file, across all four exit kinds',
   LED.bad === 0 && LED.n > 0 && Object.keys(LED.byKind).length === 4,
   LED.bad + ' violations over ' + LED.n + ' rounds, kinds ' + JSON.stringify(LED.byKind),
   'any credit path that does not go through settle(), or a settle that credits twice');

writeFileSync(OUTDIR + '/journey-results.json', J({
  ranAt: new Date().toISOString(), rounds: ROUNDS, stakeLamports: String(STAKE),
  pass: PASS, fail: FAIL, ledger: { ...LED, firstBad: LED.firstBad }, results: RESULTS,
  exits: Object.fromEntries(Object.entries(EXITS).map(([k, v]) => [k, {
    phase: v.phase, won: v.o.won, phaseAtSettle: v.o.phaseAtSettle, rung: v.o.rung,
    dotsEaten: v.o.dotsEaten, multiplierBps: String(v.o.multiplierBps),
    payoutLamports: String(v.o.payoutLamports), wagerLamports: String(v.o.wagerLamports),
    cappedOut: v.o.cappedOut, balanceDelta: String(v.delta),
  }])),
  rope: { ...ROPE, minPayout: String(ROPE.minPayout), firstAcceptDots: undefined },
  ropeAcrossFile: { n: LED.ropes, underStake: LED.ropeUnderStake, minPayout: String(LED.ropeMinPay), minMulBps: String(LED.ropeMinMulBps) },
}));

say('\n============ SUMMARY ============');
say('  ' + PASS + ' PASS   ' + FAIL + ' FAIL   (flat $10.00 stake throughout)');
say('  artifacts: ' + OUTDIR + '/journey-results.json, f4-bet-entry-refusals.json, f5-ledger-battery.json');
say('  DEFERRED, NOT RUN: all 7 Studio Quality Bar DOM assertions — there is no rendered player.');
process.exit(FAIL === 0 ? 0 : 1);
