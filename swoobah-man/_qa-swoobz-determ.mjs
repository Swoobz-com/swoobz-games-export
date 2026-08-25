/* Q3 — DETERMINISTIC SEED REPRODUCIBILITY, and the tag field that must not alias.
 *
 *   node _qa-swoobz-determ.mjs [replays]
 *
 * The claim under test is the one the whole provably-fair story rests on: the
 * ENTIRE round is a pure function of the SEED PAIR — the 32-byte serverSeed and
 * the 8-byte clientSeed — so a revealed seed replays it dot for dot.
 *
 * RE-AIMED 2026-08-25. It used to read "a pure function of the 32-byte
 * serverSeed", and that was true only because the client seed reached no
 * derivation at all. It is now an input: u(i) = SHA-256(serverSeed(32) ‖
 * clientSeed(8) ‖ tag(8) ‖ counter(4)), 52 bytes. Determinism is therefore a
 * claim about the PAIR, and the two halves of that claim are checked
 * separately — D1..D5 hold the client seed fixed and require bit-identity, and
 * D8 varies it alone and requires the round to MOVE. A gate that only did the
 * first half would have passed unchanged on the old broken build, which is
 * exactly how the defect survived: see D8.
 *
 * EQUAL OUTCOMES ARE NOT ENOUGH. Two paths can agree on the payout and have
 * consumed different numbers of draws — they agreed by luck, and the next round
 * off that seed would diverge. So every comparison below is on a TRIPLE:
 *     (the full verb sequence, every field of the settled outcome,
 *      the tape CURSOR of all four streams)
 * and the verb sequence is hashed so a one-dot divergence anywhere in a
 * 700-dot round is a different hash.
 *
 * Six things are compared, and each is a different way the seal could leak:
 *   D1  the same seed replayed N times on the sync path
 *   D2  the sync harness path vs the SHIPPED async crypto.subtle path
 *   D3  the same seed while a SECOND live round is driven alternately, with
 *       power pellets, refused rope grabs and readout calls interleaved
 *       (nothing but eatDot may move a counter)
 *   D4  the same seed at $1.00 / $10.00 / $100.00 — RG-C5: the stake may scale
 *       the payout and may not touch one draw
 *   D5  fake busts ON vs OFF — presentation may not touch the money stream
 *   D6  the four tags cannot alias, WITH a must-fail control showing that the
 *       variable-width scheme this design rejected really does collide
 *   D8  the CLIENT seed selects the stream: one serverSeed under three client
 *       seeds must give three DIFFERENT rounds
 *
 * ── MUST-FAIL CONTROL ──────────────────────────────────────────────────────
 * QA_XLROUND points this whole file at another copy of the module, so a defect
 * can be injected into a COPY (js/xlround.js is only ever read) and the named
 * assertion required to go red:
 *
 *   Da  THE CLIENT SEED REACHES NO TAPE — the 2026-08-25 defect, restored:
 *         "cs: checkClientSeed(clientSeed),"  ->  "cs: new Uint8Array(CLIENT_SEED_BYTES),"
 *       MEASURED: D8 red, D1-D7 green, exit 1. Precisely one assertion moves,
 *       which is what makes D8 a measurement of that defect and not of the edit.
 *
 *   Db  THE CLIENT SEED LEAVES THE PRF LAYOUT:
 *         "buf.set(clientSeed, CLIENT_SEED_OFF);"  ->  ""
 *       MEASURED: all EIGHT sections red, exit 1 — the module's own load-time
 *       selfCheck (js/xlround.js section 4b) refuses to load, so loadRound()
 *       throws before assertion D1. That is the module behaving correctly and
 *       it is still a legitimate red, but note WHAT IT COST: before the section
 *       guard below, this control printed three lines of header and exited 1
 *       with no FAIL line at all, which reads exactly like an ordinary red.
 *
 *   Dc  THE PUBLISHED DERIVATION IS NOT THE IMPLEMENTED ONE — the control that
 *       gets past selfCheck, because the module stays self-consistent:
 *         "var TAG_FIELD_BYTES = 8;"  ->  "var TAG_FIELD_BYTES = 12;"
 *       MEASURED: D7 red ALONE, D1-D6 and D8 green, exit 1. Every internal
 *       check still agrees with itself; only the outside party laying out 52
 *       bytes from the SPEC disagrees — which is the exact shape of an
 *       unverifiable receipt, and the exact reason D7 hard-codes its offsets.
 *
 *   node -e "const f=require('fs');f.writeFileSync('output/swoobzqa/mutant-Da.js',
 *     f.readFileSync('js/xlround.js','utf8').replace(
 *       'cs: checkClientSeed(clientSeed),','cs: new Uint8Array(CLIENT_SEED_BYTES),'))"
 *   QA_XLROUND=output/swoobzqa/mutant-Da.js node _qa-swoobz-determ.mjs
 */
import { readFileSync } from 'node:fs';
import { hash as nodeHash, createHash } from 'node:crypto';

new Function(readFileSync('js/xlmath.js', 'utf8')).call(globalThis);
const X = globalThis.SwoobahXL;
/* QA_XLROUND points the WHOLE gate at another copy of the module — see the
 * must-fail controls in the header. js/xlround.js is only ever READ. */
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const SRC = readFileSync(XLROUND_PATH, 'utf8');
function loadRound() { const r = { SwoobahXL: X }; new Function('window', SRC)(r); return r.SwoobahXLRound; }
const REAL_SHA = (buf) => nodeHash('sha256', buf, 'buffer');
const REPLAYS = Number(process.argv[2] || 10);

/* THE CLIENT SEED THIS FILE PLAYS ON.
 *
 * CS0 (all zero) is the fixed stream D1..D5 replay on: holding it constant is
 * what makes "same seed -> same round" a statement about the server seed.
 *
 * CS_NZ is NOT all zero, and that matters more than it looks. Every layout
 * assertion below (D6, D7) lays the 52 bytes out by hand and compares them to
 * the module's. On an all-zero client seed a module that had DROPPED the field
 * entirely would still match, byte for byte, because the bytes it omitted are
 * the bytes that are zero. So the layout checks run on CS_NZ. */
const CS0 = new Uint8Array(8);
const CS_NZ = Uint8Array.from([0xa7, 0x01, 0xff, 0x5c, 0x00, 0x93, 0x2e, 0x6d]);
const csOf = (n) => { const c = new Uint8Array(8); c[7] = n & 255; c[6] = (n >> 8) & 255; return c; };

let FAILS = 0;
const REGISTERED = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'];
const RAN = new Set();
function ok(id, cond, evidence, breaks) {
  RAN.add(id.slice(0, 2));
  console.log((cond ? '  ok   ' : '  FAIL ') + id);
  console.log('         ' + evidence);
  if (!cond) { FAILS++; console.log('         would-break: ' + breaks); }
}
/* A SECTION THAT THREW IS A RED LINE, NOT A SILENT EXIT.
 *
 * Added 2026-08-25 with the re-key, because the re-key's own control proved the
 * hole: mutant Db (the client seed dropped from the PRF layout) is caught by
 * the module's load-time selfCheck, so loadRound() threw, this file died at
 * section D1, and it exited 1 having printed THREE LINES OF HEADER AND NOTHING
 * ELSE — no FAIL, no assertion count. To anything reading $? that is
 * indistinguishable from an ordinary red, and to a human it looks like the gate
 * ran. _qa-xl-round.mjs closed exactly this hole after an independent verifier
 * found three mutants doing it; determ had it too and nobody had looked,
 * because until now nothing had made a section throw. */
function hardFail(id, e) {
  RAN.add(id); FAILS++;
  const where = e && e.stack ? String(e.stack).split('\n').slice(0, 3).map((l) => l.trim()).join(' | ') : String(e);
  console.log('  FAIL ' + id + ' THREW — the section did not run: ' + where);
}
const hex = (b) => Buffer.from(b).toString('hex');
const traceHash = (t) => createHash('sha256').update(t, 'utf8').digest('hex').slice(0, 24);

function seedFromHex(h) { return Uint8Array.from(Buffer.from(h, 'hex')); }
const SEEDS = [
  '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff',
  'a3f10c92b7e45d6081cf23aa4b9d77e5013c8f6a2d4e9b70c15a83f6d2b4e719',
  '7d1e4a55903cbb2f68d0a71e3f9c4b8206e5d3a1c9f7b0428e6d1a5c3b9f7e02',
  'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
  '0000000000000000000000000000000000000000000000000000000000000001',
  '5c2b8e14a7f3096d1e8b4c25a0f7d3b691e4c8a2f5d709b3c6e1a4f8d2b5c709',
  'deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
  '13579bdf2468ace013579bdf2468ace013579bdf2468ace013579bdf2468ace0',
  'c0ffee00c0ffee11c0ffee22c0ffee33c0ffee44c0ffee55c0ffee66c0ffee77',
  '9a8b7c6d5e4f30291a8b7c6d5e4f30291a8b7c6d5e4f30291a8b7c6d5e4f3029',
];

/* ── the trace ──────────────────────────────────────────────────────────── */

/** Drive one round and record EVERYTHING an observer could compare. */
function trace(mod, seedBytes, opts) {
  const o = opts || {};
  const st = mod.makeState();
  st.fakeBusts = !!o.fakeBusts;
  if (o.wager) st.wagerLamports = o.wager;
  const before = st.balanceLamports;
  const verbs = [];
  const events = [];
  mod.subscribeOnce && mod.subscribeOnce(() => {});
  if (!mod.commitSyncWithSeed(st, seedBytes, o.cs || CS0)) throw new Error('commit refused');
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 400000) {
    if (o.interleave) {
      /* NONE of these may move a counter: a pellet is not a rung, a refused
       * grab is not a draw, and a readout is not a draw. */
      mod.eatPowerPellet(st);
      /* a REFUSED grab: only while the meter is under 1.00x, because a grab in
       * the game phase is a legitimate cash-out and would end the round. */
      if (st.phase.kind === 'runup') mod.grabRope(st);
      mod.liveMultiplierBps(st); mod.liveValueLamports(st); mod.isWhole(st);
      mod.ropeIsLive(st); mod.tapeCursor(st, mod.TAG_DOT);
      if (o.interleave.other) driveOneDot(mod, o.interleave.other);
    }
    if (st.phase.kind === 'game' && o.stop && o.stop(st)) { verbs.push('GRAB'); mod.grabRope(st); break; }
    const v = mod.eatDot(st);
    if (v === 'ignored' || v === 'stall') { verbs.push('!' + v); break; }
    verbs.push(v);
  }
  const out = st.outcome;
  const fields = ['won', 'phaseAtSettle', 'rung', 'runupRung', 'dotsEaten', 'pelletsEaten', 'boardsCleared',
    'multiplierBps', 'payoutLamports', 'wagerLamports', 'cappedOut', 'forced', 'survivedRunup', 'deathDot',
    'serverSeedHex', 'serverSeedHashHex'];
  const rec = fields.map((f) => f + '=' + String(out[f])).join('|') + '|ropeCell=' + JSON.stringify(out.ropeCell);
  return {
    verbHash: traceHash(verbs.join(',')),
    verbs: verbs.length,
    record: rec,
    cursors: [mod.tapeCursor(st, mod.TAG_SEAL), mod.tapeCursor(st, mod.TAG_DOT),
              mod.tapeCursor(st, mod.TAG_ROPE), mod.tapeCursor(st, mod.TAG_FAKE)].join('/'),
    ledger: String(st.balanceLamports - before),
    payout: out.payoutLamports,
  };
}
function driveOneDot(mod, st) { if (st.phase.kind === 'runup' || st.phase.kind === 'game') mod.eatDot(st); }

const key = (t) => t.verbHash + ' ' + t.record + ' cursors=' + t.cursors + ' ledger=' + t.ledger;
const moneyKey = (t) => t.verbHash + ' ' + t.record.replace(/pelletsEaten=\d+\|/, '') + ' ledger=' + t.ledger;

console.log('=== Q3 · DETERMINISTIC SEED REPRODUCIBILITY ===');
console.log('seeds: ' + SEEDS.length + ' fixed hex seeds, ' + REPLAYS + ' replays each');
console.log('compared triple: (verb-sequence hash, every settled-outcome field, tape CURSOR of all 4 streams) + the ledger delta');
console.log('');

/* ── D1 · the same seed, N replays, sync path ───────────────────────────── */
try {
  const M = loadRound(); M.__installSyncDigest(REAL_SHA);
  let mism = 0, first = '';
  const sample = [];
  for (const h of SEEDS) {
    const base = trace(M, seedFromHex(h), { stop: (s) => s.rung >= 120 });
    sample.push(h.slice(0, 8) + '.. verbs=' + base.verbs + ' cursors=' + base.cursors + ' payout=' + base.payout + ' trace=' + base.verbHash);
    for (let r = 1; r < REPLAYS; r++) {
      const t = trace(M, seedFromHex(h), { stop: (s) => s.rung >= 120 });
      if (key(t) !== key(base)) { mism++; if (!first) first = h + ' replay ' + r + ':\n           A ' + key(base) + '\n           B ' + key(t); }
    }
  }
  ok('D1 ' + SEEDS.length + ' seeds x ' + REPLAYS + ' replays are bit-identical (verbs + record + cursors + ledger)',
     mism === 0, mism + ' mismatches over ' + (SEEDS.length * (REPLAYS - 1)) + ' comparisons' + (first ? '; first: ' + first : '') +
     '\n         ' + sample.slice(0, 3).join('\n         '),
     'Date.now() / Math.random() / a Map iteration order / a module-level cache that survives a round — any of which breaks GLI-19 section 3 dispute replay');
} catch (e) { hardFail('D1', e); }

/* ── D2 · the sync harness path vs the SHIPPED async crypto.subtle path ─── */
try {
  const SYNCM = loadRound(); SYNCM.__installSyncDigest(REAL_SHA);
  const ASYNCM = loadRound();                       // no seam: uses crypto.subtle
  const hasSubtle = typeof globalThis.crypto === 'object' && !!globalThis.crypto.subtle;
  let mism = 0, first = '', n = 0;
  if (hasSubtle) {
    for (const h of SEEDS.slice(0, 6)) {
      /* ON CS_NZ, NOT CS0. The sync path writes the client seed into the shared
       * SCRATCH buffer and the async path hashes prfInput(); on an all-zero
       * client seed those two agree even if one of them omits the field
       * entirely, and this is the only place the two derivations are ever put
       * side by side. */
      const a = trace(SYNCM, seedFromHex(h), { stop: (s) => s.rung >= 40, cs: CS_NZ });
      /* the async path: commitWithSeed returns a promise, then eatDot is sync */
      const st = ASYNCM.makeState(); st.fakeBusts = false;
      const before = st.balanceLamports;
      const verbs = [];
      await ASYNCM.commitWithSeed(st, seedFromHex(h), CS_NZ);
      let guard = 0;
      while (st.phase.kind !== 'settled' && guard++ < 400000) {
        if (st.phase.kind === 'game' && st.rung >= 40) { verbs.push('GRAB'); ASYNCM.grabRope(st); break; }
        const v = ASYNCM.eatDot(st);
        if (v === 'stall') { await ASYNCM.pumpTapes(st); continue; }   // the frame loop's job
        if (v === 'ignored') { verbs.push('!ignored'); break; }
        verbs.push(v);
      }
      const b = {
        verbHash: traceHash(verbs.join(',')), verbs: verbs.length,
        record: ['won', 'phaseAtSettle', 'rung', 'runupRung', 'dotsEaten', 'pelletsEaten', 'boardsCleared',
          'multiplierBps', 'payoutLamports', 'wagerLamports', 'cappedOut', 'forced', 'survivedRunup', 'deathDot',
          'serverSeedHex', 'serverSeedHashHex'].map((f) => f + '=' + String(st.outcome[f])).join('|') +
          '|ropeCell=' + JSON.stringify(st.outcome.ropeCell),
        cursors: [ASYNCM.tapeCursor(st, ASYNCM.TAG_SEAL), ASYNCM.tapeCursor(st, ASYNCM.TAG_DOT),
          ASYNCM.tapeCursor(st, ASYNCM.TAG_ROPE), ASYNCM.tapeCursor(st, ASYNCM.TAG_FAKE)].join('/'),
        ledger: String(st.balanceLamports - before), payout: st.outcome.payoutLamports,
      };
      n++;
      if (key(a) !== key(b)) { mism++; if (!first) first = h + '\n           SYNC  ' + key(a) + '\n           ASYNC ' + key(b); }
    }
  }
  ok('D2 the shipped async crypto.subtle path == the sync harness path',
     hasSubtle && n > 0 && mism === 0,
     hasSubtle ? (n + ' seeds compared, ' + mism + ' mismatches' + (first ? '; first: ' + first : '')) : 'NO crypto.subtle in this node — the comparison could not run',
     'the harness seam being a different PRF from the shipped one, which would make every other number in this report a measurement of the harness');
} catch (e) { hardFail('D2', e); }

/* ── D3 · a second live round interleaved, plus pellets / refused grabs ─── */
try {
  const M = loadRound(); M.__installSyncDigest(REAL_SHA);
  let mism = 0, first = '';
  for (const h of SEEDS) {
    const base = trace(M, seedFromHex(h), { stop: (s) => s.rung >= 120 });
    const other = M.makeState(); other.fakeBusts = true;
    /* the interleaved round runs on a DIFFERENT CLIENT SEED on purpose. The
     * sync filler caches (seed, clientSeed, tag) against one shared SCRATCH
     * buffer, so two live rounds differing ONLY in their client seed are the
     * sharpest available probe of that cache: if SCRATCH_CS is not re-set when
     * the tapes alternate, this round's draws bleed into the one under test. */
    M.commitSyncWithSeed(other, seedFromHex(SEEDS[0]), CS_NZ);
    const t = trace(M, seedFromHex(h), { stop: (s) => s.rung >= 120, interleave: { other } });
    /* pelletsEaten legitimately differs (the interleaved run eats pellets); the
     * MONEY and the counters may not. */
    const a = moneyKey(base), b = moneyKey(t);
    const ca = base.cursors.split('/'), cb = t.cursors.split('/');
    const sameMoneyCursors = ca[0] === cb[0] && ca[1] === cb[1] && ca[2] === cb[2];
    if (a !== b || !sameMoneyCursors) { mism++; if (!first) first = h + '\n           A ' + a + ' cursors ' + base.cursors + '\n           B ' + b + ' cursors ' + t.cursors; }
  }
  ok('D3 a second live round + pellets + refused grabs + readouts move NO counter',
     mism === 0, mism + ' mismatches over ' + SEEDS.length + ' seeds' + (first ? '; first: ' + first : ''),
     'the shared SCRATCH buffer leaking between two live rounds, a power pellet consuming a dot draw, or a refused grabRope consuming one');
} catch (e) { hardFail('D3', e); }

/* ── D4 · the stake may scale the payout and may not touch a draw ───────── */
try {
  const M = loadRound(); M.__installSyncDigest(REAL_SHA);
  let mism = 0, scaleBad = 0, first = '';
  const W = [1000000n, 10000000n, 100000000n];
  for (const h of SEEDS) {
    const ts = W.map((w) => trace(M, seedFromHex(h), { stop: (s) => s.rung >= 120, wager: w }));
    for (let i = 1; i < ts.length; i++) {
      if (ts[i].verbHash !== ts[0].verbHash || ts[i].cursors !== ts[0].cursors) {
        mism++; if (!first) first = h + ' wager ' + W[i] + ': trace ' + ts[i].verbHash + '/' + ts[i].cursors + ' vs ' + ts[0].verbHash + '/' + ts[0].cursors;
      }
      /* the payout must be settleLamports(w, mul) exactly — floor, no drift */
      const mul = BigInt(ts[i].record.match(/multiplierBps=(\d+)/)[1]);
      if (ts[i].payout !== X.settleLamports(W[i], mul)) scaleBad++;
    }
  }
  ok('D4 $1.00 / $10.00 / $100.00 walk an IDENTICAL path; the payout is settleLamports(wager, mul) exactly',
     mism === 0 && scaleBad === 0,
     mism + ' path mismatches, ' + scaleBad + ' payouts that were not settleLamports(wager, multiplierBps)' + (first ? '; first: ' + first : ''),
     'RG-C5 violation: a draw, a rate or a threshold that reads the stake');
} catch (e) { hardFail('D4', e); }

/* ── D5 · presentation may not touch the money stream ───────────────────── */
try {
  const M = loadRound(); M.__installSyncDigest(REAL_SHA);
  let mism = 0, fakeSame = 0, first = '';
  for (const h of SEEDS) {
    const off = trace(M, seedFromHex(h), { stop: (s) => s.rung >= 120, fakeBusts: false });
    const on = trace(M, seedFromHex(h), { stop: (s) => s.rung >= 120, fakeBusts: true });
    const co = off.cursors.split('/'), cn = on.cursors.split('/');
    if (off.verbHash !== on.verbHash || off.record !== on.record || co[0] !== cn[0] || co[1] !== cn[1] || co[2] !== cn[2]) {
      mism++; if (!first) first = h + '\n           OFF ' + key(off) + '\n           ON  ' + key(on);
    }
    if (co[3] === cn[3]) fakeSame++;      // the fake stream MUST have moved when on
  }
  ok('D5 fake busts ON == OFF on the money, and the fake stream is its own counter',
     mism === 0 && fakeSame === 0,
     mism + ' money mismatches, ' + fakeSame + ' seeds where the fake counter did not move with fakes ON' +
     (first ? '; first: ' + first : ''),
     'the fake-bust scare drawing from the dot stream — which would let the presentation layer move the money');
} catch (e) { hardFail('D5', e); }

/* ── D6 · the tag field cannot alias, with a must-fail control ──────────── */
try {
  const M = loadRound();
  const TAGS = [M.TAG_SEAL, M.TAG_DOT, M.TAG_ROPE, M.TAG_FAKE];
  const seed = new Uint8Array(32);
  let bad = 0, decodeBad = 0;
  const N = 100000;
  /* (a) the grammar is DECODABLE: read the client-seed field, the tag field and
   * the counter straight back out of the 52 bytes and they must be the ones
   * asked for. An unambiguous grammar cannot alias, and this proves it for
   * 400,000 inputs without holding 400,000 keys in memory.
   *
   * RE-AIMED 2026-08-25 and WIDENED. It used to decode two fields out of 44
   * bytes; it now decodes three out of 52, and the CLIENT-SEED field is the new
   * one. The offsets are read from the module's own exported constants rather
   * than written as 32/40/44 here, because a gate that hard-codes an offset
   * fails for the wrong reason the next time the layout moves — and a gate that
   * fails for the wrong reason gets "fixed" by editing the number. D7 is the
   * one that pins the offsets to the SPEC, by hand, on purpose.
   *
   * The client seed used is CS_NZ, not CS0: every byte of the field must be
   * shown to ARRIVE, and an all-zero field is indistinguishable from no field. */
  for (const tag of TAGS) {
    for (let i = 1; i <= N; i++) {
      const b = M.prfInput(seed, CS_NZ, tag, i);
      if (b.length !== M.PRF_INPUT_BYTES) { decodeBad++; break; }
      let csOk = true;
      for (let k = 0; k < M.CLIENT_SEED_BYTES; k++) if (b[M.CLIENT_SEED_OFF + k] !== CS_NZ[k]) csOk = false;
      let t = ''; for (let k = 0; k < M.TAG_FIELD_BYTES; k++) { const c = b[M.TAG_OFF + k]; if (c !== 0) t += String.fromCharCode(c); }
      const o = M.COUNTER_OFF;
      const c0 = (b[o] << 24 >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
      if (!csOk || t !== tag || c0 !== i) { decodeBad++; break; }
    }
  }
  /* (b) a direct collision search over a smaller window, as bytes. TWO client
   * seeds now, because the field that has to be covered is the one that was
   * added: (tag, counter) pairs under DIFFERENT client seeds must not collide
   * either, or one player's tape is another player's. */
  const seen = new Map();
  for (const cs of [CS0, CS_NZ]) for (const tag of TAGS) for (let i = 1; i <= 20000; i++) {
    const k = hex(M.prfInput(seed, cs, tag, i));
    if (seen.has(k)) { bad++; console.log('         COLLISION ' + hex(cs) + '/' + tag + '/' + i + ' == ' + seen.get(k)); }
    seen.set(k, hex(cs) + '/' + tag + '/' + i);
  }
  /* (c) MUST-FAIL CONTROL — the hazard the header names, made to fire.
   *
   * "Variable-length tags would put the counter at a different offset per
   *  stream, and then some tag||counter could be read as another tag||counter."
   *
   * The commonest way that ships is `seed || utf8(tag + counter)`: the tag and
   * the counter are both variable-width and there is no separator, so ("do", 11)
   * and ("do1", 1) hash the SAME 34 bytes. Two streams, one tape. No amount of
   * Monte Carlo would ever surface it.
   *
   * The shipped scheme is then handed the SAME pair. Its tag field is a fixed
   * eight bytes and its counter a fixed four, so the two inputs differ in the
   * tag field and the collision cannot be expressed. */
  function prfInputStringy(seedBytes, clientSeed, tag, i) {
    const t = Buffer.from(String(tag) + String(i), 'utf8');
    const b = new Uint8Array(32 + 8 + t.length);
    b.set(seedBytes, 0); b.set(clientSeed, 32); b.set(t, 40);
    return b;
  }
  /* the control carries the client seed too, so the ONLY difference between the
   * two schemes is the one under test: fixed-width tag+counter vs concatenated
   * text. A control that also dropped a field would be proving two things and
   * measuring neither. */
  const v1 = hex(prfInputStringy(seed, CS_NZ, 'do', 11));
  const v2 = hex(prfInputStringy(seed, CS_NZ, 'do1', 1));
  const f1 = hex(M.prfInput(seed, CS_NZ, 'do', 11));
  const f2 = hex(M.prfInput(seed, CS_NZ, 'do1', 1));
  const controlCollides = v1 === v2;
  const shippedDoesNot = f1 !== f2;
  ok('D6 the fixed 8-byte zero-padded tag field cannot alias (PRF_INPUT_BYTES=' + M.PRF_INPUT_BYTES + ')',
     bad === 0 && decodeBad === 0 && controlCollides && shippedDoesNot,
     '400,000 inputs decoded back to their own (clientSeed, tag, counter): ' + decodeBad + ' failures; 160,000-input byte collision search over 2 client seeds: ' + bad + ' collisions.\n' +
     '         MUST-FAIL CONTROL: the no-separator variable-width scheme seed||utf8(tag+counter).\n' +
     '           prf("do", 11) == prf("do1", 1) ? ' + controlCollides + '   (it MUST collide, or the control proves nothing)\n' +
     '           variable "do"/11 = ...' + v1.slice(56) + '\n' +
     '           variable "do1"/1 = ...' + v2.slice(56) + '\n' +
     '         the SHIPPED fixed-width field, handed the SAME pair, collides? ' + (!shippedDoesNot) + '\n' +
     '           fixed    "do"/11 = ...' + f1.slice(56) + '\n' +
     '           fixed    "do1"/1 = ...' + f2.slice(56),
     'a variable-length tag putting the counter at a different offset per stream, so one stream could be read as another');
} catch (e) { hardFail('D6', e); }

/* ── D7 · the tape really is SHA-256, re-derived by an outsider ─────────── */
try {
  const M = loadRound(); M.__installSyncDigest(REAL_SHA);
  let bad = 0, checked = 0, first = '';
  for (const h of SEEDS) {
    const seed = seedFromHex(h);
    /* the module's own claim: u(i) = first 4 bytes BE of SHA-256(seed||tag||i).
     * Recompute it here with node's crypto, from the module's OWN prfInput
     * bytes, and separately from bytes this file lays out itself. */
    for (const tag of [M.TAG_SEAL, M.TAG_DOT, M.TAG_ROPE, M.TAG_FAKE]) {
      for (const i of [1, 2, 255, 256, 257, 512, 513]) {
        /* 52 BYTES, LAID OUT BY HAND, WITH THE OFFSETS WRITTEN AS LITERALS.
         * This is the one place in the file that must NOT read the module's
         * constants back: it is an outside party re-deriving the published
         * u(i) = SHA-256(serverSeed(32) || clientSeed(8) || tag(8) || i(4))
         * from the SPEC. If it read CLIENT_SEED_OFF and TAG_OFF off the module,
         * a module that moved its own fields would move this check with it and
         * the disagreement would be unobservable. */
        const mine = new Uint8Array(52);
        mine.set(seed, 0);
        mine.set(CS_NZ, 32);
        for (let k = 0; k < 8; k++) mine[40 + k] = k < tag.length ? tag.charCodeAt(k) : 0;
        mine[48] = (i >>> 24) & 255; mine[49] = (i >>> 16) & 255; mine[50] = (i >>> 8) & 255; mine[51] = i & 255;
        const theirs = M.prfInput(seed, CS_NZ, tag, i);
        if (hex(mine) !== hex(theirs)) { bad++; if (!first) first = 'prfInput bytes differ for ' + tag + '/' + i; continue; }
        const d = nodeHash('sha256', mine, 'buffer');
        const u = ((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0;
        if (M.drawFromDigest(d) !== u) { bad++; if (!first) first = 'drawFromDigest disagrees at ' + tag + '/' + i; }
        checked++;
      }
    }
  }
  ok('D7 u(i) = SHA-256(serverSeed(32) || clientSeed(8) || tag(8, zero-padded) || i(4, big-endian))[0..4] re-derived independently',
     bad === 0 && M.PRF_INPUT_BYTES === 52,
     checked + ' (clientSeed, tag, counter) triples re-laid-out over 52 hand-written bytes and re-hashed outside the module: ' + bad +
     ' disagreements' + (first ? '; ' + first : '') + '. PRF_INPUT_BYTES=' + M.PRF_INPUT_BYTES +
     ' (32 seed + 8 client + 8 tag + 4 counter); client seed under test ' + hex(CS_NZ) + ' — NOT all-zero, so the field has to ARRIVE to match.',
     'the documented derivation not being the implemented one — which makes the published receipt unverifiable even with the seed');
} catch (e) { hardFail('D7', e); }

/* ── D8 · the CLIENT seed selects the stream ────────────────────────────── */
try {
  /* THE OTHER HALF OF DETERMINISM, AND THE HALF THAT WAS MISSING.
   *
   * D1..D5 all say "same inputs -> same round". Every one of them would have
   * passed, unchanged and green, on the build that shipped until 2026-08-25 —
   * the one where prfInput() took (seedBytes, tag, i) and the client seed was
   * minted, published in audit.clientSeedHex, displayed, and then reached no
   * derivation whatsoever. Bit-identity is necessary and it is not sufficient:
   * a round that is identical NO MATTER WHAT THE PLAYER CONTRIBUTES is
   * perfectly deterministic and not a commit-reveal at all, because nothing
   * stops the minter grinding serverSeed candidates before publishing the hash.
   *
   * So this asserts the round MOVES. Same serverSeed, three client seeds, and
   * the verb hash, the settled record and the cursors must all differ. */
  const M = loadRound(); M.__installSyncDigest(REAL_SHA);
  const CSS = [CS0, CS_NZ, csOf(0xffff)];
  let identical = 0, checked = 0, sameCell = 0, first = '', shown = '';
  for (const h of SEEDS) {
    const ts = CSS.map((cs) => trace(M, seedFromHex(h), { stop: (s) => s.rung >= 120, cs }));
    for (let i = 1; i < ts.length; i++) {
      checked++;
      if (key(ts[i]) === key(ts[0])) {
        identical++;
        if (!first) first = h + ' under clientSeed ' + hex(CSS[i]) + ' is byte-identical to clientSeed ' + hex(CSS[0]);
      }
    }
    /* the rope cell is ONE draw off its own stream, so it is the narrowest
     * observable: if even that is pinned to the server seed alone, the client
     * seed is not in the derivation. */
    const cells = ts.map((t) => (t.record.match(/ropeCell=(\[[^\]]*\])/) || [])[1]);
    if (cells[0] === cells[1] && cells[1] === cells[2]) sameCell++;
    if (!shown) {
      shown = ts.map((t, i) => 'cs ' + hex(CSS[i]) + ' -> rung=' + (t.record.match(/\brung=(\d+)/) || [])[1] +
        ' dots=' + (t.record.match(/dotsEaten=(\d+)/) || [])[1] + ' pay=' + t.payout + ' rope=' + cells[i]).join('\n           ');
    }
  }
  ok('D8 the CLIENT seed selects the stream: one serverSeed under three client seeds gives three DIFFERENT rounds',
     identical === 0 && sameCell === 0,
     identical + ' of ' + checked + ' client-seed pairs replayed byte-identically (must be 0)' +
     '; ' + sameCell + ' of ' + SEEDS.length + ' seeds put the rope on the same cell under all three (must be 0)' +
     (first ? '; first: ' + first : '') + '\n         seed ' + SEEDS[0].slice(0, 8) + '..\n           ' + shown,
     'THE CLIENT SEED REACHING NO DERIVATION — the state this module was in until 2026-08-25, where every client seed on one ' +
     'serverSeed gave the identical round and the published clientSeedHex was decoration. That is a commit-reveal that only ' +
     'LOOKS like one: the client seed exists for exactly one reason, to stop the operator grinding serverSeed candidates ' +
     'before publishing the hash, and it cannot do that from outside the hash.');
} catch (e) { hardFail('D8', e); }

console.log('');
console.log('assertions: ' + RAN.size + ' of ' + REGISTERED.length + ' ran');
const missing = REGISTERED.filter((r) => !RAN.has(r));
if (missing.length) { console.log('DID NOT RUN: ' + missing.join(', ')); FAILS++; }
console.log(FAILS === 0 ? 'PASS' : 'FAIL (' + FAILS + ')');
process.exit(FAILS === 0 ? 0 : 1);
