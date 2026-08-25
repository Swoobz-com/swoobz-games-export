/* REGENERATE THE 20-MUTANT CORPUS AGAINST THE CURRENT js/xlround.js.
 *
 *   node output/vero-xlround/regen.mjs
 *
 * ── WHY THIS FILE EXISTS ───────────────────────────────────────────────────
 *
 * The corpus at output/vero-xlround/mut-M*.js is twenty FROZEN COPIES of the
 * module, each carrying one deliberate defect, and the sweep's whole claim is
 * "_qa-xl-round.mjs catches 20 of 20". That claim is only about the module the
 * copies were taken from. On 2026-08-25 js/xlround.js changed in four
 * structural ways at once — the export was frozen, the seed and the seal moved
 * behind a WeakMap, the client seed entered the PRF, and the 'dot' event grew a
 * continuous meter field — so every frozen copy is now a copy of a module that
 * no longer exists. Running the new gate against them would go red for the
 * wrong reason: the old copies have no __privateSeam to hand it, so the gate
 * would fail to LOAD them rather than catch anything, and "20 of 20 red" would
 * be twenty load errors wearing a catch's clothes.
 *
 * So the twenty DEFECTS are re-applied to the current source. Each one is the
 * same semantic edit it always was, recovered by diffing the old mutants
 * against the source they were cut from, and re-anchored where the surrounding
 * code moved. The mutation table below is the record of that; `bytesDelta` is
 * printed so an edit that silently matched nothing cannot pass as applied.
 *
 * EVERY EDIT MUST MATCH EXACTLY ONCE. An anchor that matches twice is an edit
 * whose site is a coin toss, and an anchor that matches zero times is a mutant
 * that injects nothing — the session-20 dud, and the reason a sweep can score
 * 20/20 while proving nothing.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const SRC_PATH = 'js/xlround.js';
const OUT_DIR = 'output/vero-xlround/';
const SRC = readFileSync(SRC_PATH, 'utf8');

/* [id, name, from, to] — one edit each, and every `from` must be unique. */
const MUTANTS = [
  ['M01', 'the rope goes live one rung early (0.975x, not 1.00x)',
   "function ropeIsLive(s) { return s.rope.dropped && s.phase.kind === 'game'; }",
   "function ropeIsLive(s) { return s.rope.dropped && (s.phase.kind === 'game' || s.runupRung >= XL.RUNUP_RUNGS - 1); }"],

  ['M02', 'the rope drops on dot 9, not dot 10',
   'if (s.dotsEaten === XL.ROPE_DROP_DOT) {',
   'if (s.dotsEaten === XL.ROPE_DROP_DOT - 1) {'],

  ['M03', 'the rope cell is drawn with % 154 instead of the scaled bucket',
   'var idx = Number((uNum * ROPE_CELLS) / XL.U_DEN);',
   'var idx = Number(uNum % ROPE_CELLS);'],

  ['M04', 'the relight refills to 465, not 466',
   's.dotsLeftOnBoard = BOARD_DOTS;\n    s.pelletsLeftOnBoard = BOARD_POWER;\n    s.pelletsEatenThisBoard = 0;',
   's.dotsLeftOnBoard = BOARD_DOTS - 1;\n    s.pelletsLeftOnBoard = BOARD_POWER;\n    s.pelletsEatenThisBoard = 0;'],

  ['M05', 'the relight resets boardsCleared (the rung is untouched)',
   's.boardsCleared += 1;',
   's.boardsCleared = 1;'],

  ['M06', 'the sealed death fires on >= its dot, not ===',
   'if (!P.sealed.survivesRunup && s.dotsEaten === P.sealed.deathDot) {',
   'if (!P.sealed.survivesRunup && s.dotsEaten >= P.sealed.deathDot) {'],

  ['M07', 'the run-up coin is drawn from the DOT stream, not the seal stream',
   'var uCoin = tapeTake(P.tape.seal, seedBytes);',
   'var uCoin = tapeTake(P.tape.dot, seedBytes);'],

  ['M08', 'the fake stream turns on every dot, even with fakes off',
   's.dotsEaten += 1;\n    s.dotsLeftOnBoard -= 1;',
   's.dotsEaten += 1;\n    s.dotsLeftOnBoard -= 1;\n    if (s.fakeBusts) tapeTake(P.tape.fake, P.seed);'],

  ['M09', 'a power pellet eats a dot off the board',
   's.pelletsLeftOnBoard -= 1;\n      s.pelletsEatenThisBoard += 1;\n    }',
   's.pelletsLeftOnBoard -= 1;\n      s.pelletsEatenThisBoard += 1;\n    }\n    s.dotsLeftOnBoard -= 1;'],

  ['M10', 'the cap test is > instead of >=, so the ladder is asked for a rung past its end',
   'if (s.rung >= XL.capRung()) {',
   'if (s.rung > XL.capRung()) {'],

  ['M11', 'settle reads the RUN-UP meter instead of the ladder',
   'var mulBps = won ? XL.multiplierBps(s.rung) : 0n;',
   'var mulBps = won ? XL.runupValueBps(s.runupRung) : 0n;'],

  ['M12', 'a power pellet climbs the ladder one rung',
   's.pelletsEaten += 1;\n    if (s.pelletsLeftOnBoard > 0) {',
   's.pelletsEaten += 1;\n    if (kind === \'game\' && s.rung + 1 < XL.capRung()) s.rung = XL.rungAfter(s.rung, XL.CLIMB);\n    if (s.pelletsLeftOnBoard > 0) {'],

  ['M13', 'a SETTLED round keeps eating dots',
   "if (kind !== 'runup' && kind !== 'game') return 'ignored';\n    var P = priv(s);",
   "if (kind === 'bet-entry') return 'ignored';\n    var P = priv(s);"],

  ['M14', 'ropeIsLive drops the phase term (the dot-10 trap and the double settle)',
   "function ropeIsLive(s) { return s.rope.dropped && s.phase.kind === 'game'; }",
   'function ropeIsLive(s) { return s.rope.dropped; }'],

  ['M15', 'the stall consumes the dot before it fails closed',
   "if (!tapeReady(P.tape.dot)) { topUp(P.tape.dot, P.seed); emit(s, { type: 'stall' }); return 'stall'; }\n\n    s.dotsEaten += 1;\n    s.dotsLeftOnBoard -= 1;",
   "s.dotsEaten += 1;\n    s.dotsLeftOnBoard -= 1;\n    if (!tapeReady(P.tape.dot)) { topUp(P.tape.dot, P.seed); emit(s, { type: 'stall' }); return 'stall'; }\n"],

  ['M16', 'the tape mixes its own cursor into every draw',
   'tape.vals[(i - 1) & TAPE_MASK] = drawFromDigest(SYNC_DIGEST(SCRATCH));',
   'tape.vals[(i - 1) & TAPE_MASK] = (drawFromDigest(SYNC_DIGEST(SCRATCH)) ^ (tape.taken >>> 0)) >>> 0;'],

  ['M17', 'a bit is flipped on REFILLED blocks only',
   'tape.vals[(i - 1) & TAPE_MASK] = drawFromDigest(SYNC_DIGEST(SCRATCH));',
   'tape.vals[(i - 1) & TAPE_MASK] = i > TAPE_BLOCK ? ((drawFromDigest(SYNC_DIGEST(SCRATCH)) ^ 0x40000000) >>> 0) : drawFromDigest(SYNC_DIGEST(SCRATCH));'],

  ['M18', 'settle double-credits the balance on EVERY win',
   's.balanceLamports += payout;',
   's.balanceLamports += payout; s.balanceLamports += payout;'],

  ['M19', 'commit accepts a wager bigger than the balance',
   's.wagerLamports >= MIN_WAGER && s.wagerLamports <= s.balanceLamports;',
   's.wagerLamports >= MIN_WAGER;'],

  ['M20', 'settle double-credits ONLY on a rope grab, never on the cap',
   's.balanceLamports += payout;',
   's.balanceLamports += cappedOut ? payout : payout * 2n;'],
];

let bad = 0;
const rows = [];
for (const [id, name, from, to] of MUTANTS) {
  const hits = SRC.split(from).length - 1;
  if (hits !== 1) {
    bad++;
    console.log('  FAIL  ' + id + ' anchor matched ' + hits + ' times (must be exactly 1): ' + from.slice(0, 70));
    continue;
  }
  const out = SRC.replace(from, to);
  if (out === SRC) { bad++; console.log('  FAIL  ' + id + ' injected nothing'); continue; }
  const file = OUT_DIR + 'mut-' + id + '.js';
  writeFileSync(file, out, 'utf8');
  rows.push({ id, name, file, bytesDelta: out.length - SRC.length });
  console.log('  ok    ' + id + '  ' + String(out.length - SRC.length).padStart(5) + ' bytes   ' + name);
}
writeFileSync(OUT_DIR + 'manifest.json', JSON.stringify(rows, null, 1), 'utf8');
console.log('');
console.log('  ' + rows.length + ' of ' + MUTANTS.length + ' mutants written from ' + SRC_PATH +
            ' -> ' + OUT_DIR + 'manifest.json');
if (bad) { console.log('  ' + bad + ' FAILED TO INJECT'); process.exit(1); }
