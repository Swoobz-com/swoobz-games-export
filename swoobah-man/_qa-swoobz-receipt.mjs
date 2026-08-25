/* Q4 + Q5 — IS THE COMMITMENT REAL, AND IS THE RECEIPT VERIFIABLE?
 *
 *   node _qa-swoobz-receipt.mjs [rounds]
 *
 * Two questions that are usually answered by reading a comment. Both are
 * answered here by RUNNING.
 *
 * Q4 · THE COMMITMENT. The module publishes serverSeedHashHex at commit and
 *      holds serverSeedHex back until settle(). The sibling js/round.js:14-18
 *      says out loud what that is worth in a browser: "the seed is minted in
 *      the browser, so the commitment is one the client makes to itself." The
 *      probes below ask the HARDER version: is the unrevealed seed READABLE
 *      from the page while the round is still running? If it is, any script on
 *      the page can pre-compute the sealed round — including which Busters are
 *      fake — and the scare stops being a scare.
 *
 * Q5 · THE RECEIPT. Given ONLY the settled `outcome` object, can an outsider
 *      re-derive the payout? This file contains a SECOND, INDEPENDENT
 *      implementation of the round — it walks the tape itself from the revealed
 *      seed pair and uses only XL's published primitives — and checks it
 *      against the module's own answer on every round. Whatever it needs and
 *      the receipt does not carry is a MISSING FIELD, and it is named.
 *
 * ── RE-AIMED 2026-08-25 — THREE FINDINGS BECAME THREE FIXES ────────────────
 *
 * Three of this file's eight assertions were FINDINGS: they asserted a defect,
 * they passed BECAUSE the defect was there, and their own "would-break" text
 * said so. All three defects were fixed on 2026-08-25, so all three assertions
 * had to be re-aimed rather than deleted or softened. In each case the new
 * claim is the STRONGER one — a property that holds, not a landmark that sits
 * where it was left:
 *
 *   R2  was: "the client seed is published but does NOT enter the PRF"
 *       now: "the client seed DOES enter the PRF — one serverSeed under three
 *             client seeds gives three DIFFERENT rounds, and the clientSeedHex
 *             on the receipt is the one that was actually hashed"
 *
 *   R3  was: "window.SwoobahXL is frozen; window.SwoobahXLRound is NOT"
 *             (with an attacker swapping eatDot through the surface)
 *       now: "BOTH surfaces are frozen and the freeze BITES — the same attacker
 *             swap is refused, throws in strict mode, and the real eatDot is
 *             still the one that runs; LEGAL_ROPE is frozen to its ELEMENTS"
 *
 *   R4  was: "the UNREVEALED seed is readable mid-round and pre-computes the
 *             round INCLUDING the fake Busters" (passing WAS the finding)
 *       now: "a page cannot reach the seal at all — audit.serverSeedHex is null
 *             until settle, s.seed / s.sealed / s.tape do not exist, a
 *             byte-level walk of everything reachable from a mid-round state
 *             finds neither the seed nor the sealed decisions, and the harness
 *             seam that CAN see them refuses to exist where a document does"
 *
 *       R4 keeps its old machinery on purpose. The pre-computation is still
 *       run — from the seed taken through __privateSeam() — and still shown to
 *       predict the round exactly, fake Busters and all. That is the point: the
 *       cost of a leak is unchanged and total, so the assertion is that the
 *       leak is closed, not that it never mattered.
 *
 * ── MUST-FAIL CONTROLS ─────────────────────────────────────────────────────
 * QA_XLROUND points this whole file at another copy of the module, so a defect
 * goes into a COPY (js/xlround.js is only ever read) and the named assertion is
 * required to go red. Measured 2026-08-25 at N=300:
 *
 *   Ra  THE CLIENT SEED REACHES NO TAPE — the defect R2 used to assert:
 *         "cs: checkClientSeed(clientSeed),"  ->  "cs: new Uint8Array(CLIENT_SEED_BYTES),"
 *       R2 red (three client seeds, one round), R5 red (the outside verifier
 *       still hashes the field, so the two implementations part company on
 *       draw 1), R4 red (the pre-computation no longer predicts the round).
 *       exit 1.
 *
 *   Rb  THE ROUND EXPORT IS WRITABLE AGAIN — the defect R3 used to assert:
 *         "root.SwoobahXLRound = Object.freeze({"  ->  "root.SwoobahXLRound = ({"
 *       R3 red. exit 1.
 *
 *   Rc  THE SEAL IS PUT BACK ON THE STATE — the defect R4 used to assert:
 *         after "P.sealed = sealed; P.seed = seedBytes;" add
 *         "s.sealed = sealed; s.seed = seedBytes;"
 *       R4 red ALONE, every other assertion green. exit 1. This is the sharpest
 *       of the four: nothing about the money changes, the receipt still
 *       verifies, every statistic is untouched — and the round is solvable from
 *       the page before dot 1.
 *
 *   Rd  THE SEED IS PUBLISHED AT COMMIT:
 *         "serverSeedHex: null,   // revealed in settle(), not before"
 *         ->  "serverSeedHex: toHex(seedBytes),"
 *       R4 red, R8 red. exit 1.
 *
 *   node -e "const f=require('fs');f.writeFileSync('output/swoobzqa/mutant-Rc.js',
 *     f.readFileSync('js/xlround.js','utf8').replace('    P.sealed = sealed;',
 *     '    s.sealed = sealed; s.seed = seedBytes;\n    P.sealed = sealed;'))"
 *   QA_XLROUND=output/swoobzqa/mutant-Rc.js node _qa-swoobz-receipt.mjs 300
 */
import { readFileSync } from 'node:fs';
import { hash as nodeHash } from 'node:crypto';

new Function(readFileSync('js/xlmath.js', 'utf8')).call(globalThis);
const X = globalThis.SwoobahXL;
/* QA_XLROUND points the WHOLE gate at another copy of the module — see the
 * must-fail controls at the foot of this header. js/xlround.js is only READ. */
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const SRC = readFileSync(XLROUND_PATH, 'utf8');
function loadRound() { const r = { SwoobahXL: X }; new Function('window', SRC)(r); return r.SwoobahXLRound; }
const REAL_SHA = (buf) => nodeHash('sha256', buf, 'buffer');
const M = loadRound();
M.__installSyncDigest(REAL_SHA);
const ROUNDS = Number(process.argv[2] || 3000);

/* THE CLIENT SEEDS THIS FILE PLAYS ON.
 *
 * CS0 is all-zero and is used ONLY where a fixed stream is wanted. Everywhere a
 * derivation is checked, a NON-ZERO and preferably VARYING client seed is used,
 * because an all-zero client-seed field is byte-for-byte identical to no
 * client-seed field at all — a verifier that ignored the field entirely would
 * agree with the module on every round, and R5 would be green on a build with
 * the 2026-08-25 defect still in it. */
const CS0 = new Uint8Array(8);
function csFrom(rng) { const b = new Uint8Array(8); for (let i = 0; i < 8; i += 4) { const w = rng(); b[i] = w >>> 24; b[i + 1] = (w >>> 16) & 255; b[i + 2] = (w >>> 8) & 255; b[i + 3] = w & 255; } return b; }

let FAILS = 0;
const REGISTERED = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'];
const RAN = new Set();
function ok(id, cond, evidence, breaks) {
  RAN.add(id.slice(0, 2));
  console.log((cond ? '  ok   ' : '  FAIL ') + id);
  console.log('         ' + String(evidence).split('\n').join('\n         '));
  if (!cond) { FAILS++; console.log('         would-break: ' + breaks); }
}
/* A SECTION THAT THREW IS A RED LINE, NOT A SILENT EXIT. Added with the re-key,
 * because the re-key's own starting point proved the hole: on 2026-08-25 this
 * file died at R3 on "Cannot assign to read only property 'eatDot'" and exited
 * 1 having run three of eight assertions, with no record that five never ran. */
function hardFail(id, e) {
  RAN.add(id); FAILS++;
  const where = e && e.stack ? String(e.stack).split('\n').slice(0, 3).map((l) => l.trim()).join(' | ') : String(e);
  console.log('  FAIL ' + id + ' THREW — the section did not run: ' + where);
}
function mkRng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; }; }
function seedFrom(rng) { const b = new Uint8Array(32); for (let i = 0; i < 32; i += 4) { const w = rng(); b[i] = w >>> 24; b[i + 1] = (w >>> 16) & 255; b[i + 2] = (w >>> 8) & 255; b[i + 3] = w & 255; } return b; }
const hexToBytes = (h) => Uint8Array.from(Buffer.from(h, 'hex'));

/* ══════════════════════════════════════════════════════════════════════════
 * THE INDEPENDENT VERIFIER — a second implementation, written from
 * docs/SPEC-XL-ROUND.md and the module's published constants ONLY. It shares
 * no code with js/xlround.js: it lays out its own PRF input bytes, runs its own
 * SHA-256, and keeps its own counters.
 * ══════════════════════════════════════════════════════════════════════════ */

function makeStream(seedBytes, clientSeed, tag) {
  /* 52 BYTES, LAID OUT FROM THE SPEC, WITH THE OFFSETS AS LITERALS.
   *   serverSeed(32) || clientSeed(8) || tag(8, zero-padded) || counter(4, BE)
   * The offsets are deliberately NOT read back off the module. This function is
   * the outsider; if it asked the module where the fields are, then a module
   * that moved them would move this verifier with it and R5 would agree with a
   * derivation nobody outside could reproduce. Widened from 44 bytes on
   * 2026-08-25 when the client seed became an input. */
  if (!(clientSeed && clientSeed.length === 8)) throw new Error('verifier: the client seed must be 8 bytes');
  let i = 0;
  return () => {
    i += 1;
    const b = new Uint8Array(52);
    b.set(seedBytes, 0);
    b.set(clientSeed, 32);
    for (let k = 0; k < 8; k++) b[40 + k] = k < tag.length ? tag.charCodeAt(k) : 0;
    b[48] = (i >>> 24) & 255; b[49] = (i >>> 16) & 255; b[50] = (i >>> 8) & 255; b[51] = i & 255;
    const d = nodeHash('sha256', b, 'buffer');
    return BigInt((((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0));
  };
}

/**
 * Replay a round from the REVEALED SEED alone.
 *   stopAtDots — the receipt's own dotsEaten, i.e. when the player stopped.
 * Returns the whole predicted round, including the fake-bust schedule.
 */
function verify(serverSeedHex, clientSeedHex, wagerLamports, stopAtDots, wantFakes) {
  const seed = hexToBytes(serverSeedHex);
  const cs = hexToBytes(clientSeedHex);
  const seal = makeStream(seed, cs, 'seal'), dot = makeStream(seed, cs, 'dot'), rope = makeStream(seed, cs, 'rope');
  const fake = wantFakes ? makeStream(seed, cs, 'fake') : null;

  const survives = X.runupSurvives(seal());
  const deathDot = X.runupDeathDot(seal());
  const uRope = rope();
  const ropeIdx = Number((uRope * BigInt(M.LEGAL_ROPE.length)) / X.U_DEN);
  const ropeCell = [M.LEGAL_ROPE[ropeIdx][0], M.LEGAL_ROPE[ropeIdx][1]];

  let phase = 'runup', runupRung = 0, rung = 0, dots = 0, boardsCleared = 0;
  let dotsLeft = M.BOARD_DOTS;
  const fakes = [];
  let ropeDroppedOn = 0;

  for (;;) {
    if (phase !== 'runup' && phase !== 'game') break;
    if (stopAtDots !== null && dots >= stopAtDots) break;
    dots += 1; dotsLeft -= 1;

    if (phase === 'runup') {
      if (!survives && dots === deathDot) {
        return { won: false, kind: 'bust-runup', rung, runupRung, dots, boardsCleared, mulBps: 0n, payout: 0n, ropeCell, survives, deathDot, fakes, ropeDroppedOn };
      }
      const u = dot();
      if (u * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * X.U_DEN) runupRung = X.runupCutTarget(runupRung);
      else runupRung = Math.min(runupRung + 1, X.RUNUP_RUNGS);
      if (dots === X.ROPE_DROP_DOT) ropeDroppedOn = dots;
      if (runupRung === X.RUNUP_RUNGS) { phase = 'game'; rung = 0; }
      if (fake) { const uf = fake(); if (uf * M.FAKE_BUST_DEN < M.FAKE_BUST_NUM * X.U_DEN) fakes.push(dots); }
      if (dotsLeft <= 0) { boardsCleared += 1; dotsLeft = M.BOARD_DOTS; }
      continue;
    }

    const u = dot();
    const o = X.outcomeFor(u, rung);
    if (o === X.BUST) {
      return { won: false, kind: 'bust-game', rung, runupRung, dots, boardsCleared, mulBps: 0n, payout: 0n, ropeCell, survives, deathDot, fakes, ropeDroppedOn };
    }
    rung = X.rungAfter(rung, o);
    if (rung >= X.capRung()) {
      const mul = X.multiplierBps(rung);
      return { won: true, kind: 'cap', rung, runupRung, dots, boardsCleared, mulBps: mul, payout: X.settleLamports(wagerLamports, mul), ropeCell, survives, deathDot, fakes, ropeDroppedOn };
    }
    if (fake) { const uf = fake(); if (uf * M.FAKE_BUST_DEN < M.FAKE_BUST_NUM * X.U_DEN) fakes.push(dots); }
    if (dotsLeft <= 0) { boardsCleared += 1; dotsLeft = M.BOARD_DOTS; }
  }
  /* the player stopped: the rope pays the ladder rung it was grabbed on */
  const mul = phase === 'game' ? X.multiplierBps(rung) : 0n;
  return { won: phase === 'game', kind: phase === 'game' ? 'rope' : 'unfinished', rung, runupRung, dots, boardsCleared, mulBps: mul, payout: X.settleLamports(wagerLamports, mul), ropeCell, survives, deathDot, fakes, ropeDroppedOn };
}

/* ══════════════════════════════════════════════════════════════════════════
 * DRIVE THE REAL MODULE
 * ══════════════════════════════════════════════════════════════════════════ */
function playAndRecord(seed, stop, opts) {
  const o = opts || {};
  const st = M.makeState(); st.fakeBusts = !!o.fakeBusts;
  const busters = [];
  const before = st.balanceLamports;
  if (o.watch) o.watch(st, 'pre-commit');
  M.commitSyncWithSeed(st, seed, new Uint8Array(8));
  if (o.watch) o.watch(st, 'post-commit');
  const sub = [];
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 400000) {
    if (st.phase.kind === 'game' && stop(st)) { M.grabRope(st); break; }
    const v = M.eatDot(st);
    if (v === 'ignored' || v === 'stall') break;
  }
  return { st, outcome: st.outcome, ledger: st.balanceLamports - before };
}

/* the event stream, for the fake-bust probe */
const BUSTER_LOG = [];
M.subscribe((s, e) => { if (e.type === 'buster') BUSTER_LOG.push({ fake: e.fake, dot: e.dot }); });

console.log('=== Q4 · IS THE COMMITMENT REAL?  +  Q5 · IS THE RECEIPT VERIFIABLE? ===');
console.log('stake: FLAT $10.00 = ' + M.DEFAULT_WAGER + ' lamports');
console.log('');

/* ── R1 · the commit publishes a hash, and the hash is of the seed ──────── */
try {
  const rng = mkRng(0x1234);
  let bad = 0, n = 0, sample = '';
  for (let i = 0; i < 200; i++) {
    const seed = seedFrom(rng);
    const st = M.makeState(); st.fakeBusts = false;
    M.commitSyncWithSeed(st, seed, new Uint8Array(8));
    const want = Buffer.from(nodeHash('sha256', seed, 'buffer')).toString('hex');
    if (st.audit.serverSeedHashHex !== want) bad++;
    if (!sample) sample = 'seed ' + Buffer.from(seed).toString('hex').slice(0, 16) + '..  hash ' + st.audit.serverSeedHashHex.slice(0, 16) + '..';
    n++;
  }
  ok('R1 serverSeedHashHex published at commit == SHA-256(serverSeed)', bad === 0,
     n + ' commits, ' + bad + ' hash mismatches. ' + sample,
     'a published hash that is not of the seed later revealed — the commitment would bind nothing');
} catch (e) { hardFail('R1', e); }

/* ── R2 · the CLIENT SEED. Is it mixed into the tape at all? ────────────── */
try {
  /* RE-AIMED 2026-08-25. THE OLD CLAIM, WORD FOR WORD:
   *
   *   "R2 the client seed is published but does NOT enter the PRF (finding,
   *    not a crash)"  — asserted allSame === true, i.e. that three different
   *    client seeds on one server seed produced three IDENTICAL rounds, and
   *    said in its own would-break line: "this assertion failing would mean the
   *    client seed DOES enter the tape, which would be better, not worse."
   *
   * It is better now, so the assertion is inverted, not deleted. What it tested
   * — whether the published client seed reaches the derivation — is the same
   * question; only the answer the module is allowed to give has changed. The
   * new claim is strictly stronger: the old one was satisfied by a module that
   * did nothing with the field, this one is not.
   *
   * THREE THINGS, and the third is the one that is easy to forget:
   *   (a) the rounds DIFFER — the field reaches the tape;
   *   (b) they differ in the SEALED decisions, not merely somewhere downstream,
   *       so the client seed is in the tape from draw 1 rather than sprinkled
   *       on afterwards;
   *   (c) the clientSeedHex PUBLISHED on the receipt is the one that was
   *       actually hashed — a published value that does not match the one used
   *       is the same defect wearing a different hat. */
  const seed = seedFrom(mkRng(0x2222));
  const CSS = [new Uint8Array(8), Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]), Uint8Array.from([255, 255, 255, 255, 255, 255, 255, 255])];
  const outs = [];
  for (const cs of CSS) {
    const st = M.makeState(); st.fakeBusts = false;
    M.commitSyncWithSeed(st, seed, cs);
    /* the seal is read the ONLY way a harness may read it */
    const sealed = M.__privateSeam(st).sealed;
    const sealSnapshot = sealed.survivesRunup + '/' + sealed.deathDot + '/' + JSON.stringify(sealed.ropeCell);
    let g = 0;
    while (st.phase.kind !== 'settled' && g++ < 400000) { if (st.phase.kind === 'game' && st.rung >= 80) { M.grabRope(st); break; } if (M.eatDot(st) === 'stall') break; }
    outs.push({ cs: Buffer.from(cs).toString('hex'), pay: st.outcome.payoutLamports, dots: st.outcome.dotsEaten,
                rung: st.outcome.rung, rope: JSON.stringify(st.outcome.ropeCell), seal: sealSnapshot,
                clientHex: st.audit.clientSeedHex, receiptHex: st.outcome.clientSeedHex });
  }
  const roundKey = (o) => o.pay + '|' + o.dots + '|' + o.rung + '|' + o.rope;
  const distinctRounds = new Set(outs.map(roundKey)).size;
  const distinctSeals = new Set(outs.map((o) => o.seal)).size;
  const publishedMatches = outs.every((o, i) => o.clientHex === Buffer.from(CSS[i]).toString('hex') && o.receiptHex === o.clientHex);

  ok('R2 the client seed ENTERS the PRF: three client seeds on one serverSeed give three different rounds',
     distinctRounds === 3 && distinctSeals === 3 && publishedMatches,
     'the same serverSeed under three different client seeds:\n' +
     outs.map((o) => '  clientSeed ' + o.cs + ' -> payout ' + o.pay + ', dots ' + o.dots + ', rung ' + o.rung + ', rope ' + o.rope + ', seal ' + o.seal).join('\n') +
     '\n  distinct rounds: ' + distinctRounds + '/3   distinct SEALS (survives/deathDot/ropeCell): ' + distinctSeals + '/3' +
     '\n  the published clientSeedHex is the one that was hashed, on s.audit AND on the receipt: ' + publishedMatches +
     '\n  u(i) = SHA-256(serverSeed(32) || clientSeed(8) || tag(8) || i(4)) — 52 bytes, the field always present and fixed-width.',
     'THE CLIENT SEED REACHING NO DERIVATION — the state this module was in until 2026-08-25, when prfInput() took ' +
     '(seedBytes, tag, i), the value was minted, published in audit.clientSeedHex, displayed, and reached nothing. ' +
     'A commit-reveal whose client seed is decoration is one the operator can grind: nothing stops a minter trying ' +
     'serverSeed candidates until it likes the round, then publishing that one\'s hash. Equally red the other way — ' +
     'if the seals were identical but the rounds differed, the client seed would be entering LATE, and the sealed ' +
     'decisions would still be grindable.');
} catch (e) { hardFail('R2', e); }

/* ── R3 · is the module surface frozen? ────────────────────────────────── */
try {
  /* RE-AIMED 2026-08-25. THE OLD CLAIM, WORD FOR WORD:
   *
   *   "R3 window.SwoobahXL is frozen; window.SwoobahXLRound is NOT"
   *   — it asserted !frozenRound && roundSwapped, i.e. that an attacker COULD
   *     assign SwoobahXLRound.eatDot and that a caller going through the
   *     surface would then run the attacker's function. Its own would-break
   *     line said: "if SwoobahXLRound is later frozen, flip the expectation."
   *
   * SwoobahXLRound was frozen. So the expectation is flipped, and the attack is
   * KEPT rather than removed: the same swap is still attempted, and the
   * assertion is now that it is REFUSED and that the real function is still the
   * one that runs. Attempting the attack is what makes this a measurement — an
   * Object.isFrozen() check on its own says a flag is set, not that a write
   * fails, and the two came apart here in a way worth naming: the outer array
   * of LEGAL_ROPE was frozen while its ELEMENTS were not, so
   * `LEGAL_ROPE[0] = [999,999]` was refused and `LEGAL_ROPE[0][0] = 999` was
   * not — and ropeCellForDraw reads LEGAL_ROPE[idx][0]. A freeze that is one
   * level too shallow is not a freeze. Both levels are checked below.
   *
   * NOTE the four try/catch blocks: this file is an ES module and therefore
   * strict, so every refused write THROWS. A gate written in sloppy mode would
   * have seen the writes silently do nothing and could not tell "refused" from
   * "assigned and then ignored". */
  const frozenMath = Object.isFrozen(X);
  let mathWriteThrew = '';
  try { X.settleLamports = () => 0n; } catch (e) { mathWriteThrew = e.constructor.name; }
  const mathStillGood = X.settleLamports(10000000n, 20000n) === 20000000n;

  const frozenRound = Object.isFrozen(M);
  const realEat = M.eatDot;
  let roundSwapped = false, roundWriteThrew = '';
  try { M.eatDot = function () { return 'PWNED'; }; roundSwapped = M.eatDot !== realEat; } catch (e) { roundWriteThrew = e.constructor.name; }
  /* prove the refusal is load-bearing: a caller going through the surface still
   * reaches the REAL eatDot. On a fresh bet-entry state that is 'ignored'; the
   * attacker's function would have returned 'PWNED'. */
  const viaSurface = M.eatDot(M.makeState());
  const surfaceIntact = M.eatDot === realEat && viaSurface !== 'PWNED';
  /* PUT IT BACK IF IT TOOK. On the real module the write is refused and there
   * is nothing to undo; on a mutant with the freeze removed the swap sticks,
   * and M is shared with R4-R7 — so without this line R3's own probe poisons
   * four later sections and a control that should red ONE assertion reds five.
   * A control that reds everything measures the edit, not the defect. */
  if (roundSwapped) { try { M.eatDot = realEat; } catch (e) { /* frozen: nothing to undo */ } }

  /* the ring, at BOTH levels */
  let ropeOuterThrew = '', ropeInnerThrew = '';
  try { M.LEGAL_ROPE[0] = [999, 999]; } catch (e) { ropeOuterThrew = e.constructor.name; }
  try { M.LEGAL_ROPE[0][0] = 999; } catch (e) { ropeInnerThrew = e.constructor.name; }
  const ropeIntact = M.LEGAL_ROPE[0][0] !== 999 && M.LEGAL_ROPE[0][1] !== 999 && M.LEGAL_ROPE.length === 154;
  /* and the ring still decides the same cell it did before the attack */
  const cellAfter = JSON.stringify(M.ropeCellForDraw(0n));

  ok('R3 BOTH surfaces are frozen, and the freeze BITES — the money path cannot be swapped through the export',
     frozenMath && mathStillGood && frozenRound && !roundSwapped && surfaceIntact &&
     !!roundWriteThrew && !!ropeOuterThrew && !!ropeInnerThrew && ropeIntact,
     'Object.isFrozen(SwoobahXL) = ' + frozenMath + ' (write attempt threw ' + (mathWriteThrew || 'NOTHING') + ', settleLamports still correct: ' + mathStillGood + ')\n' +
     'Object.isFrozen(SwoobahXLRound) = ' + frozenRound + '\n' +
     'assignment SwoobahXLRound.eatDot = <attacker fn>: threw ' + (roundWriteThrew || 'NOTHING') + ', swap took effect: ' + roundSwapped +
     ', surface still returns the real answer ("' + viaSurface + '", not "PWNED"): ' + surfaceIntact + '\n' +
     'LEGAL_ROPE[0] = [999,999]      threw ' + (ropeOuterThrew || 'NOTHING') + '\n' +
     'LEGAL_ROPE[0][0] = 999         threw ' + (ropeInnerThrew || 'NOTHING') + '   <- the ELEMENT level; a freeze that stops only\n' +
     '                                    the first of these leaves ropeCellForDraw reading a poisoned cell\n' +
     'ring intact after both attacks: ' + ropeIntact + ', 154 cells, ropeCellForDraw(0n) = ' + cellAfter,
     'the export being writable again — every caller (boardxl.html, js/xlplay.js) reaches the round THROUGH this ' +
     'object, so a swapped eatDot/grabRope/commit is a swapped money path; or the freeze being one level too ' +
     'shallow, which is the same hole with a flag set over it');
} catch (e) { hardFail('R3', e); }

/* ── R4 · CAN A PAGE REACH THE SEAL? ───────────────────────────────────── */
try {
  /* RE-AIMED 2026-08-25. THE OLD CLAIM, WORD FOR WORD:
   *
   *   "R4 the UNREVEALED seed is readable mid-round and pre-computes the round
   *    INCLUDING the fake Busters"
   *   — and its own would-break line: "this assertion PASSING is the finding.
   *     It would fail — and that would be the fix — if the seed were held
   *     server-side, or if s.audit.serverSeedHex were withheld until
   *     phase === settled."
   *
   * It was fixed, in the second of those two ways and then some: the seed, the
   * client seed, the derived tape and the sealed decisions moved into a
   * module-private WeakMap keyed on the state, s.audit.serverSeedHex is null
   * until settle(), and s.sealed / s.seed / s.tape no longer exist as fields.
   *
   * So the claim inverts — "a page CANNOT reach the seal", which is a strictly
   * stronger statement than "the seal is where I left it", and a much harder
   * one to satisfy: the old assertion needed one readable field, this one needs
   * EVERY path closed. It is checked four ways:
   *
   *   (a) the named fields are GONE, not merely null — `'sealed' in st` is
   *       false. A null field is a field an attacker watches; an absent one is
   *       nothing to watch.
   *   (b) audit.serverSeedHex is null for the whole live round and non-null
   *       after settle, so the reveal happens at the reveal.
   *   (c) A BYTE-LEVEL WALK of everything reachable from the state to depth 6 —
   *       every own and inherited enumerable property, every array element,
   *       every typed array, every closure-free object it can see — searched
   *       for the 32 seed bytes in any encoding this file can think of, and for
   *       the sealed rope cell. Nothing found. This is the assertion that does
   *       not depend on knowing WHICH field to look at.
   *   (d) __privateSeam(), the one door in, REFUSES where a `document` exists.
   *       A harness may look inside; a shipped page may not.
   *
   * AND THE OLD MACHINERY IS KEPT. The pre-computation still runs — seed taken
   * through __privateSeam, whole round predicted before dot 1, fake Busters and
   * all — and is still shown to be exact. That is deliberate. It is the price
   * tag on the thing being locked up: if any of (a)-(d) ever fails, the leak is
   * not partial, it is the entire round including which Busters are fake. An
   * assertion that just said "the field is gone" would not show that. */
  const rng = mkRng(0x4444);
  let fieldsGone = 0, sealedHidden = 0, walkClean = 0, matched = 0, fakeMatched = 0, revealedAtSettle = 0, n = 0;
  let story = '', firstLeak = '';

  /** Everything reachable from `root`, flattened to (path, value). */
  function reachable(root, maxDepth) {
    const out = [];
    const seen = new Set();
    (function walk(v, path, d) {
      if (d > maxDepth || v === null || v === undefined) return;
      const t = typeof v;
      if (t === 'string' || t === 'number' || t === 'bigint' || t === 'boolean') { out.push([path, v]); return; }
      if (t === 'function') { out.push([path, '[fn ' + (v.name || 'anon') + ']']); return; }
      if (t !== 'object') return;
      if (seen.has(v)) return;
      seen.add(v);
      if (ArrayBuffer.isView(v)) { out.push([path, Array.from(v)]); return; }
      if (v instanceof ArrayBuffer) { out.push([path, Array.from(new Uint8Array(v))]); return; }
      if (Array.isArray(v)) { out.push([path, v]); for (let i = 0; i < v.length; i++) walk(v[i], path + '[' + i + ']', d + 1); return; }
      if (v instanceof Map) { for (const [k, mv] of v) walk(mv, path + '.get(' + String(k) + ')', d + 1); return; }
      if (v instanceof Set) { let i = 0; for (const sv of v) walk(sv, path + '.set#' + (i++), d + 1); return; }
      out.push([path, v]);
      /* own AND inherited, enumerable AND not — a devtools console sees both */
      const keys = new Set();
      for (const k in v) keys.add(k);
      for (const k of Object.getOwnPropertyNames(v)) keys.add(k);
      for (const k of keys) {
        let child;
        try { child = v[k]; } catch (e) { continue; }
        walk(child, path + '.' + k, d + 1);
      }
    })(root, 'st', 0);
    return out;
  }

  for (let i = 0; i < 40; i++) {
    const seed = seedFrom(rng);
    const cs = csFrom(rng);
    const seedHex = Buffer.from(seed).toString('hex');
    const seedB64 = Buffer.from(seed).toString('base64');
    const seedArr = Array.from(seed);
    const st = M.makeState(); st.fakeBusts = true;
    M.commitSyncWithSeed(st, seed, cs);

    /* ---- (a) the fields an attacker used to read are GONE ---- */
    const gone = !('sealed' in st) && !('seed' in st) && !('tape' in st) && !('clientSeed' in st);
    if (gone) fieldsGone++;

    /* ---- (b) the seed is not published while the round is live ---- */
    const auditSeedMid = st.audit ? st.audit.serverSeedHex : 'NO-AUDIT';
    if (st.phase.kind !== 'settled' && auditSeedMid === null) sealedHidden++;

    /* ---- the seal, read the ONLY legitimate way, for (c) and the price tag ---- */
    const P = M.__privateSeam(st);
    const trueSeedHex = Buffer.from(P.seed).toString('hex');
    const trueRope = JSON.stringify(P.sealed.ropeCell);

    /* ---- (c) the byte-level walk ---- */
    const nodes = reachable(st, 6);
    let leakPath = '';
    for (const [path, v] of nodes) {
      if (typeof v === 'string') {
        if (v.length >= 16 && (seedHex.includes(v.toLowerCase()) || v.toLowerCase().includes(seedHex.slice(0, 16)))) { leakPath = path + ' (hex string)'; break; }
        if (v.length >= 16 && seedB64.includes(v)) { leakPath = path + ' (base64 string)'; break; }
      } else if (Array.isArray(v) && v.length >= 4 && v.every((x) => typeof x === 'number')) {
        /* the seed bytes, anywhere in any numeric array */
        const j = v.join(',');
        if (j.includes(seedArr.slice(0, 8).join(','))) { leakPath = path + ' (seed bytes)'; break; }
        if (JSON.stringify(v) === trueRope) { leakPath = path + ' (sealed rope cell)'; break; }
      }
    }
    if (!leakPath) walkClean++;
    else if (!firstLeak) firstLeak = leakPath;

    /* ---- THE PRICE TAG: what a leak would be worth, priced exactly ---- */
    const pre = verify(trueSeedHex, Buffer.from(cs).toString('hex'), st.wagerLamports, null, true);
    BUSTER_LOG.length = 0;
    let g = 0;
    while (st.phase.kind !== 'settled' && g++ < 400000) { if (M.eatDot(st) === 'stall') break; }
    const o = st.outcome;
    if (o.serverSeedHex === trueSeedHex && o.serverSeedHex.length === 64) revealedAtSettle++;
    const sameMoney = pre.won === o.won && pre.rung === o.rung && pre.dots === o.dotsEaten && pre.payout === o.payoutLamports;
    if (sameMoney) matched++;
    const realFakes = BUSTER_LOG.filter((b) => b.fake).map((b) => b.dot);
    const predFakes = pre.fakes.filter((d) => d <= o.dotsEaten);
    const sameFakes = realFakes.length === predFakes.length && realFakes.every((d, k) => d === predFakes[k]);
    if (sameFakes) fakeMatched++;
    if (!story) {
      story = 'round 1, mid-round, with the round LIVE in phase "runup":\n' +
        '  st.audit.serverSeedHex          = ' + JSON.stringify(auditSeedMid) + '   <- withheld\n' +
        '  st.audit.serverSeedHashHex      = ' + String(st.outcome ? st.outcome.serverSeedHashHex : '').slice(0, 24) + '..   <- the commitment, published\n' +
        '  st.audit.clientSeedHex          = ' + Buffer.from(cs).toString('hex') + '   <- the player\'s own, published on purpose\n' +
        "  'seed' in st / 'sealed' in st / 'tape' in st = " + ('seed' in st) + ' / ' + ('sealed' in st) + ' / ' + ('tape' in st) + '\n' +
        '  byte-walk: ' + nodes.length + ' reachable values to depth 6, ' + (leakPath ? 'LEAK AT ' + leakPath : 'no seed bytes, no sealed cell') + '\n' +
        '  WHAT IT WOULD HAVE BEEN WORTH (seed taken through __privateSeam, not through the state):\n' +
        '    PREDICTED before dot 1: ' + pre.kind + ' at dot ' + pre.dots + ', rung ' + pre.rung + ', payout ' + pre.payout + ', ' + pre.fakes.length + ' fake Busters scheduled\n' +
        '    ACTUAL                : ' + (o.cappedOut ? 'cap' : o.won ? 'rope' : (o.phaseAtSettle === 'runup' ? 'bust-runup' : 'bust-game')) + ' at dot ' + o.dotsEaten + ', rung ' + o.rung + ', payout ' + o.payoutLamports + ', ' + realFakes.length + ' fake Busters seen\n' +
        '    fake-Buster dots predicted vs seen: [' + predFakes.slice(0, 8).join(',') + '...] vs [' + realFakes.slice(0, 8).join(',') + '...]\n' +
        '  and after settle, st.outcome.serverSeedHex = ' + String(o.serverSeedHex).slice(0, 24) + '..   <- revealed, on time';
    }
    n++;
  }

  /* ---- (d) the one door in refuses where a document exists ---- */
  let seamRefused = '';
  {
    const browserish = { SwoobahXL: X, document: { title: 'a shipped page' } };
    new Function('window', SRC)(browserish);
    const bm = browserish.SwoobahXLRound;
    try { bm.__privateSeam(bm.makeState()); seamRefused = 'NOT REFUSED'; } catch (e) { seamRefused = e.message; }
  }
  const seamOk = /no private seam in a browser/.test(seamRefused);

  ok('R4 a PAGE cannot reach the seal: no seed, no sealed decisions, and the one door in refuses where a document exists',
     fieldsGone === n && sealedHidden === n && walkClean === n && revealedAtSettle === n && seamOk &&
     matched === n && fakeMatched === n,
     'rounds ' + n + ':\n' +
     '  st.seed / st.sealed / st.tape / st.clientSeed absent as fields: ' + fieldsGone + '/' + n + '\n' +
     '  st.audit.serverSeedHex === null while the round is live:        ' + sealedHidden + '/' + n + '\n' +
     '  byte-walk to depth 6 found no seed and no sealed cell:          ' + walkClean + '/' + n + (firstLeak ? '   FIRST LEAK: ' + firstLeak : '') + '\n' +
     '  serverSeedHex revealed, and correct, at settle:                 ' + revealedAtSettle + '/' + n + '\n' +
     '  __privateSeam() in a root that has a document: ' + JSON.stringify(seamRefused) + '\n' +
     '  PRICE TAG (unchanged, and that is the point) — with the seed, the whole round pre-computes:\n' +
     '    money predicted exactly in ' + matched + '/' + n + ', fake-Buster schedule predicted exactly in ' + fakeMatched + '/' + n + '\n' +
     story,
     'the seed, the tape or the sealed decisions being reachable from the state again — at which point a script on ' +
     'the page knows the outcome and which Busters are fake before dot 1, as the last two lines above price exactly; ' +
     'or __privateSeam() ceasing to refuse in a browser, which puts the same door in the attacker\'s hands');
} catch (e) { hardFail('R4', e); }

/* ── R5 · the receipt re-derives the payout, on every round ─────────────── */
try {
  const rng = mkRng(0x5555);
  let bad = 0, n = 0, first = '';
  const kinds = {};
  const STOPS = [(s) => s.rung >= 0, (s) => s.rung >= 60, (s) => s.rung >= 250, () => false];
  /* EVERY ROUND ON ITS OWN CLIENT SEED, and not one of them all-zero.
   *
   * Until 2026-08-25 this loop played every round on new Uint8Array(8). That
   * was harmless when the client seed reached no derivation and is a hole now:
   * an all-zero client-seed field hashes identically to no client-seed field,
   * so a verifier that silently dropped the field would agree with the module
   * on every one of ROUNDS rounds and R5 would be green on a broken pair. The
   * client seed varies per round, so the field has to be carried correctly by
   * BOTH implementations or they diverge on the first draw. */
  let zeroCs = 0;
  for (let i = 0; i < ROUNDS; i++) {
    const seed = seedFrom(rng);
    const cs = csFrom(rng);
    if (cs.every((b) => b === 0)) zeroCs++;
    const stop = STOPS[i % STOPS.length];
    const st = M.makeState(); st.fakeBusts = (i % 2) === 0;
    M.commitSyncWithSeed(st, seed, cs);
    let g = 0;
    while (st.phase.kind !== 'settled' && g++ < 400000) { if (st.phase.kind === 'game' && stop(st)) { M.grabRope(st); break; } if (M.eatDot(st) === 'stall') break; }
    const o = st.outcome;
    const kind = o.cappedOut ? 'cap' : o.won ? 'rope' : (o.phaseAtSettle === 'runup' ? 'bust-runup' : 'bust-game');
    kinds[kind] = (kinds[kind] || 0) + 1;
    /* THE RECEIPT IS THE ONLY INPUT: the SEED PAIR + wagerLamports + dotsEaten.
     * clientSeedHex is read off the receipt, not off the local `cs` variable —
     * a verifier that used the value it happened to have in hand would not be
     * verifying the receipt. */
    const v = verify(o.serverSeedHex, o.clientSeedHex, o.wagerLamports, o.dotsEaten, false);
    const agree = v.won === o.won && v.rung === o.rung && v.runupRung === o.runupRung &&
      v.mulBps === o.multiplierBps && v.payout === o.payoutLamports && v.dots === o.dotsEaten &&
      v.boardsCleared === o.boardsCleared && v.survives === o.survivedRunup && v.deathDot === o.deathDot &&
      v.ropeCell[0] === o.ropeCell[0] && v.ropeCell[1] === o.ropeCell[1];
    if (!agree) {
      bad++;
      if (!first) first = 'seed ' + o.serverSeedHex.slice(0, 16) + '..\n  module   won=' + o.won + ' rung=' + o.rung + ' dots=' + o.dotsEaten + ' mul=' + o.multiplierBps + ' pay=' + o.payoutLamports + ' boards=' + o.boardsCleared + '\n  verifier won=' + v.won + ' rung=' + v.rung + ' dots=' + v.dots + ' mul=' + v.mulBps + ' pay=' + v.payout + ' boards=' + v.boardsCleared;
    }
    n++;
  }
  ok('R5 an INDEPENDENT verifier re-derives the payout from the receipt alone',
     bad === 0 && n === ROUNDS && zeroCs === 0,
     n + ' rounds across 4 stopping rules and fakes on/off, each on its OWN non-zero client seed (' + zeroCs + ' all-zero, must be 0): ' +
     bad + ' disagreements. settle kinds ' + JSON.stringify(kinds) +
     (first ? '\nfirst disagreement: ' + first : '') +
     '\ninputs used by the verifier: outcome.serverSeedHex, outcome.clientSeedHex, outcome.wagerLamports, outcome.dotsEaten — nothing else.' +
     '\nthe verifier lays out its own 52 bytes from the spec and runs its own SHA-256; it shares no code with js/xlround.js.',
     'the receipt not carrying enough to re-derive: a missing seed, a MISSING CLIENT SEED, a missing stop point, or an ' +
     'undocumented step in the derivation');
} catch (e) { hardFail('R5', e); }

/* ── R6 · what the receipt carries, and what it does not ────────────────── */
try {
  const seed = seedFrom(mkRng(0x6666));
  const st = M.makeState(); st.fakeBusts = false;
  const CS6 = Uint8Array.from([0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88]);
  M.commitSyncWithSeed(st, seed, CS6);
  let g = 0;
  while (st.phase.kind !== 'settled' && g++ < 400000) { if (st.phase.kind === 'game' && st.rung >= 40) { M.grabRope(st); break; } if (M.eatDot(st) === 'stall') break; }
  const o = st.outcome;
  const fields = Object.keys(o).sort();
  const auditOnly = Object.keys(st.audit).filter((k) => !(k in o));
  /* RE-AIMED 2026-08-25: clientSeedHex LEFT this list. It used to be the first
   * entry — "present on s.audit, NOT copied to the outcome — and it enters no
   * derivation anyway (R2)". Both halves of that stopped being true on the same
   * day: it is copied to the outcome, and it is load-bearing. So it is asserted
   * PRESENT below instead of listed as missing, and R5 proves it is needed by
   * re-deriving from it. The field count moved 17 -> 19 with it (clientSeedHex
   * and forfeited); a census that did not move would have meant the re-key
   * missed something. */
  const csCarried = o.clientSeedHex === Buffer.from(CS6).toString('hex');
  const MISSING = [
    ['nonce / roundIndex', 'no round counter anywhere: each round mints a fresh seed, so a receipt cannot be placed in a session sequence and a replayed seed cannot be detected'],
    ['prf / derivation identifier', 'the algorithm string ("SHA-256(seed||tag(8)||i(4)) -> first 4 bytes BE") lives only in the source and the spec; the receipt does not name it or version it'],
    ['ropeGrabbedAtDot / stopReason', 'recoverable from dotsEaten + won, but not stated: a verifier must infer that a won round stopped voluntarily'],
    ['boardDots / ladder version', 'BOARD_DOTS, the LADDER and the weights are re-read from the verifier\'s own copy of the module; a receipt from a different build is indistinguishable'],
    ['balanceBefore / balanceAfter', 'the ledger the payout was applied to is not in the receipt, so the receipt cannot be reconciled by its holder'],
  ];
  ok('R6 the settled outcome carries ' + fields.length + ' fields including BOTH seeds; five things a verifier needs are not among them',
     fields.length === 19 && csCarried && o.serverSeedHex.length === 64 && o.serverSeedHashHex.length === 64,
     'outcome fields: ' + fields.join(', ') +
     '\nthe receipt carries the SEED PAIR: serverSeedHex ' + o.serverSeedHex.slice(0, 16) + '.. + clientSeedHex ' + o.clientSeedHex +
     ' (the one that was committed: ' + csCarried + ')' +
     '\non s.audit but not on the outcome: ' + (auditOnly.length ? auditOnly.join(', ') : '(none)') +
     '\nMISSING FOR A THIRD PARTY:\n' + MISSING.map((m) => '  - ' + m[0] + ': ' + m[1]).join('\n'),
     'a change to the outcome shape — re-read this list if it fires. It fires RED if clientSeedHex ever stops being ' +
     'carried out on the receipt, because from 2026-08-25 the receipt is unverifiable without it (R5).');
} catch (e) { hardFail('R6', e); }

/* ── R7 · a TAMPERED receipt must not verify ───────────────────────────── */
try {
  const rng = mkRng(0x7777);
  let caught = 0, csCaught = 0, n = 0;
  for (let i = 0; i < 300; i++) {
    const seed = seedFrom(rng);
    const cs = csFrom(rng);
    const st = M.makeState(); st.fakeBusts = false;
    M.commitSyncWithSeed(st, seed, cs);
    let g = 0;
    while (st.phase.kind !== 'settled' && g++ < 400000) { if (st.phase.kind === 'game' && st.rung >= 100) { M.grabRope(st); break; } if (M.eatDot(st) === 'stall') break; }
    const o = st.outcome;
    if (!o.won) continue;                       // tamper only where there is a payout to inflate
    /* the operator inflates the payout by claiming a higher rung */
    const tampered = { ...o, rung: o.rung + 50, multiplierBps: X.multiplierBps(o.rung + 50), payoutLamports: X.settleLamports(o.wagerLamports, X.multiplierBps(o.rung + 50)) };
    const v = verify(tampered.serverSeedHex, tampered.clientSeedHex, tampered.wagerLamports, tampered.dotsEaten, false);
    const rejected = !(v.rung === tampered.rung && v.payout === tampered.payoutLamports);
    /* and the hash must still bind the seed */
    const hashBinds = Buffer.from(nodeHash('sha256', hexToBytes(o.serverSeedHex), 'buffer')).toString('hex') === o.serverSeedHashHex;
    /* NEW WITH THE RE-KEY: THE CLIENT SEED IS NOW TAMPERABLE SURFACE.
     * A field that enters the derivation is a field an operator can lie about,
     * and the day it started mattering is the day it needed this test. One bit
     * flipped in the published clientSeedHex must make the receipt stop
     * re-deriving — otherwise the operator picks whichever client seed produces
     * the round they want to claim, which is grinding by another route. */
    const flipped = Buffer.from(cs); flipped[7] ^= 1;
    const vCs = verify(o.serverSeedHex, flipped.toString('hex'), o.wagerLamports, o.dotsEaten, false);
    const csRejected = !(vCs.rung === o.rung && vCs.payout === o.payoutLamports &&
                         JSON.stringify(vCs.ropeCell) === JSON.stringify(o.ropeCell));
    if (csRejected) csCaught++;
    if (rejected && hashBinds) caught++;
    n++;
  }
  ok('R7 a receipt whose rung/payout was inflated fails re-derivation — and so does one whose CLIENT SEED was swapped',
     caught === n && csCaught === n && n > 0,
     n + ' won rounds tampered (+50 rungs), ' + caught + ' rejected by the verifier AND still hash-bound to the revealed seed\n' +
     'the same ' + n + ' rounds re-verified against a clientSeedHex with ONE BIT flipped: ' + csCaught + ' rejected',
     'a receipt that verifies against anything — which is what "Glass Box theatre" means. The client-seed half would go ' +
     'red if the client seed stopped entering the derivation, i.e. the 2026-08-25 defect returning by the back door: ' +
     'a receipt that verifies under ANY client seed is one whose client seed is decoration.');
} catch (e) { hardFail('R7', e); }

/* ── R8 · the seed is minted in the browser: prove the mint is client-side ─ */
try {
  /* commit() with no seed argument calls crypto.getRandomValues. The module
   * resolves `crypto` from its LEXICAL scope, not from the `root` it is handed,
   * so the spy is injected as a shadowing parameter — which is exactly what a
   * page's ambient `window.crypto` is to the shipped IIFE. If the spy is used,
   * the mint is happening in the same process as the player. */
  const SPY = { calls: 0, bytes: 0 };
  const spyCrypto = {
    getRandomValues: (a) => { a.fill(0xAB); SPY.calls++; SPY.bytes += a.length; return a; },
    subtle: globalThis.crypto.subtle,
  };
  const rootObj = { SwoobahXL: X };
  new Function('window', 'crypto', SRC)(rootObj, spyCrypto);
  const mod = rootObj.SwoobahXLRound;
  /* NO SYNC DIGEST INSTALLED — this is the SHIPPED path on purpose.
   *
   * An asymmetry found during the 2026-08-25 re-key and worth naming, because
   * it silently weakened this assertion: commit() delegates to
   * commitWithSeed(s, seed, null), and the two branches resolve a null client
   * seed differently —
   *
   *   commitWithSeed      (async, SHIPPED):  crypto.getRandomValues(8)
   *   commitSyncWithSeed  (sync,  HARNESS):  new Uint8Array(8)   // all zero
   *
   * Both are defensible: the sync path only exists where a synchronous digest
   * has been installed, __installSyncDigest() refuses where a document exists,
   * and a deterministic default is what a replay wants. But it means that with
   * the seam installed, commit() mints ONE random value and quietly supplies an
   * all-zero client seed — which is exactly the value that is indistinguishable
   * from no client seed at all. A gate that tested the mint through the seam
   * would report "client seed 0000000000000000" and could not tell a working
   * mint from an absent one. So this section deliberately runs without it. */
  const st = mod.makeState();
  await mod.commit(st);
  /* THE SEED IS NO LONGER PUBLISHED AT COMMIT, so the mint cannot be read off
   * s.audit any more — that is R4's fix doing its job, and it means this
   * assertion has to look at the seam instead. Both the server seed AND the
   * client seed are minted here now (commit() draws 32 + 8 bytes), which is the
   * newer half of the finding: the "player entropy" the commit-reveal rests on
   * is also produced by the page. */
  const P8 = mod.__privateSeam(st);
  const seedSeen = P8.seed ? Buffer.from(P8.seed).toString('hex') : '';
  const csSeen = P8.clientSeed ? Buffer.from(P8.clientSeed).toString('hex') : '';
  const auditAtCommit = st.audit ? st.audit.serverSeedHex : 'NO-AUDIT';
  ok('R8 the server seed AND the client seed are minted CLIENT-SIDE, from the page\'s own crypto.getRandomValues',
     SPY.calls === 2 && SPY.bytes === 40 && seedSeen === 'ab'.repeat(32) && csSeen === 'ab'.repeat(8) && auditAtCommit === null,
     ['a page-supplied crypto.getRandomValues was called ' + SPY.calls + ' time(s) (' + SPY.bytes + ' bytes) by commit()',
      '  — TWICE, for 32 + 8 bytes: the server seed and the client seed;',
      'the seed it produced (0xAB x32) became the round: serverSeed = ' + seedSeen.slice(0, 24) + '..',
      'and the CLIENT seed (0xAB x8) came from the same call site: clientSeed = ' + csSeen + ' — the entropy the player is',
      'notionally contributing is minted by the page too, which is the part the commit-reveal story cannot paper over;',
      's.audit.serverSeedHex at commit = ' + JSON.stringify(auditAtCommit) + ' (withheld — read here through __privateSeam, not off the state),',
      'There is no server round trip: the commitment is one the client makes to itself.',
      'js/round.js:14-18 states this caveat for the 25x50 game. js/xlround.js states it NOWHERE, and',
      'docs/SPEC-XL-ROUND.md contains no occurrence of "RGS", "mock", "browser", "persist" or "recover".'].join('\n'),
     'the seed coming from anywhere but the page — which is the fix, and is an RGS job');
} catch (e) { hardFail('R8', e); }

console.log('');
console.log('assertions: ' + RAN.size + ' of ' + REGISTERED.length + ' ran');
const missing = REGISTERED.filter((r) => !RAN.has(r));
if (missing.length) { console.log('DID NOT RUN: ' + missing.join(', ')); FAILS++; }
console.log(FAILS === 0 ? 'PASS (note: R8 passing IS still a finding — the mint is client-side. R2/R3/R4 were findings too until 2026-08-25; all three defects were fixed and all three assertions were inverted, see the header)' : 'FAIL (' + FAILS + ')');
process.exit(FAILS === 0 ? 0 : 1);
