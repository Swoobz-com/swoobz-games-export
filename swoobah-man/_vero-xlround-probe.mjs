/* VEROTTY — independent adversarial probe of js/xlround.js vs docs/SPEC-XL-ROUND.md.
 * Written by the verifier. Shares NO code with _qa-xl-round.mjs: its own drivers,
 * its own settlement record, its own PRNG, its own expectations transcribed as
 * LITERALS from the spec text (const SPEC below) rather than read off the module.
 *
 *   node _vero-xlround-probe.mjs [part]        part = a|b|c|d|e|g|all
 * READ ONLY on the game. Mutants are built in memory from a string copy.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const XLMATH_SRC = readFileSync('js/xlmath.js', 'utf8');
/* QA_XLROUND points the WHOLE probe at another copy of the module, the same
 * seam every other gate in this repo carries. It is how A0b and A0c are shown
 * to be reachable reds — point the probe at a copy with the client seed removed
 * from the layout, or with a mutation anchor renamed, and watch them fire.
 * js/xlround.js is only ever READ; part E's mutants are built in memory. */
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const XLROUND_SRC = readFileSync(XLROUND_PATH, 'utf8');
new Function(XLMATH_SRC).call(globalThis);
const X = globalThis.SwoobahXL;

/* THE SPEC, TRANSCRIBED BY HAND from docs/SPEC-XL-ROUND.md. Never read from the
 * module — that is the whole point. If the module disagrees with one of these,
 * the module is wrong until the spec says otherwise. */
const SPEC = {
  ropeDropDot: 10,          // section 0 / section 4  "falls on dot 10"
  ropeCells: 154,           // section 0b "legal rope positions: 154"
  edges: { top: 55, bottom: 55, left: 22, right: 22 },
  tunnelMouths: [[0,13],[56,13],[0,14],[56,14],[0,15],[56,15]],
  boardDots: 466,           // section 0c
  boardPower: 4,
  runupRungs: 40,           // section 3 "runupRung 0..40"
  gridCols: 57, gridRows: 29,
  oneXBps: 10000n,          // rung 0 IS 1.00x
  maxWinBps: 50000000n,     // 5000.00x
  tags: ['seal', 'dot', 'rope', 'fake'],
  seedBytes: 32,
  tagFieldBytes: 8,
  counterBytes: 4,
  deathCoinNum: 4n, deathCoinDen: 100n,

  /* ── THE PRF INPUT, AND A SPEC THE MODULE HAS OUTGROWN ────────────────────
   *
   * docs/SPEC-XL-ROUND.md line 85, verbatim and unchanged as of this run:
   *
   *     "Implement the PRF with crypto.subtle.digest('SHA-256',
   *      seed || tag || counter) and take the first four bytes big-endian."
   *
   * That is 32 + 8 + 4 = 44 bytes, which is what this file transcribed and what
   * `prfInputBytes: 44` said. On 2026-08-25 the module was changed to mix the
   * CLIENT SEED into every draw —
   *
   *     u(i) = SHA-256(serverSeed(32) || clientSeed(8) || tag(8) || counter(4))
   *
   * — 52 bytes, the client-seed field fixed-width and always present so the tag
   * stays at a fixed offset and prf("do",11) cannot alias prf("do1",1). That
   * change is CORRECT and it closes a real hole: until it landed, three client
   * seeds on one server seed produced three byte-identical rounds, so the
   * published clientSeedHex was decoration and nothing stopped an operator
   * grinding serverSeed candidates before publishing the hash.
   *
   * THE SPEC DOCUMENT WAS NOT UPDATED WITH IT. This probe's whole contract is
   * that SPEC is transcribed from the document and never read off the module,
   * so it cannot quietly adopt 52 — that would be the verifier taking the
   * maker's word for the thing it exists to check. Instead:
   *
   *   - the layout constants below are the AMENDMENT, written out in full and
   *     attributed, so the byte-level checks stay meaningful;
   *   - and A0 asserts that the DOCUMENT and the module agree about the
   *     derivation. A0 is RED until docs/SPEC-XL-ROUND.md line 85 is updated.
   *     That red is the finding, not a nuisance: an outside verifier building
   *     from the published spec today builds a 44-byte PRF, reproduces nothing,
   *     and concludes the receipts are forged. A provably-fair scheme whose
   *     published derivation is not the implemented one is not provably fair,
   *     however correct the implementation is.
   *
   * The fix is one line of a document this run is not permitted to touch. */
  prfInputBytes: 52,          // AMENDED 2026-08-25 — the doc still implies 44
  clientSeedBytes: 8,         // AMENDED 2026-08-25 — the doc does not mention it
  clientSeedOff: 32,
  tagOff: 40,
  counterOff: 48,
  specLine85: "crypto.subtle.digest('SHA-256', seed || tag || counter)",
};

function loadRound(src, extra) {
  const rootObj = Object.assign({ SwoobahXL: X }, extra || {});
  new Function('window', src)(rootObj);
  return rootObj.SwoobahXLRound;
}
const SHA = (buf) => createHash('sha256').update(Buffer.from(buf)).digest();
/* THE CLIENT SEED THIS PROBE PLAYS ON — fixed for reproducibility, and NOT
 * all-zero. An all-zero client-seed field is byte-identical to no field at
 * all, so on CS0 every byte-level check below would pass against a module
 * that had dropped the field entirely. */
const CSV = Uint8Array.from([0xc4, 0x1a, 0x77, 0x0f, 0x93, 0xe6, 0x28, 0xbd]);
/* A MODULE THAT WILL NOT LOAD IS A RED LINE, NOT A BARE STACK.
 *
 * loadRound() runs the module body, which runs its load-time selfCheck, which
 * throws on a great many real defects — dropping the client seed from the PRF
 * layout is one, and it is a defect this probe is specifically here to catch.
 * Unguarded, that exits 1 with a stack and NO check line, which reads exactly
 * like an ordinary red to anything checking $? and tells a human nothing about
 * which of the 31 checks ran. Zero of them did. */
let M;
try {
  M = loadRound(XLROUND_SRC);
  M.__installSyncDigest(SHA);
} catch (e) {
  console.log('  FAIL LOAD  ' + XLROUND_PATH + ' would not load — ZERO of this probe\'s checks ran.');
  console.log('             ' + (e && e.message ? e.message : String(e)));
  console.log('             The module\'s own load-time selfCheck is the usual source, and it refusing to load IS a');
  console.log('             legitimate red: it means the defect was caught one layer earlier than this file.');
  console.log('\n  1 OF 1 CHECKS FAILED (the load)');
  process.exit(1);
}

let fails = 0, checks = 0;
const findings = [];
function ok(name, pass, evidence) {
  checks++;
  if (!pass) { fails++; findings.push(name + ' :: ' + evidence); }
  console.log((pass ? '  ok   ' : '  FAIL ') + name + (evidence ? '   ' + evidence : ''));
}
const say = (s) => console.log(s);

/* ── my own PRNG: PCG32. Deliberately not the gate's xoshiro. ────────────── */
function pcg32(seedHi, seedLo) {
  let state = (BigInt(seedHi) << 32n) | BigInt(seedLo >>> 0);
  const MUL = 6364136223846793005n, INC = 1442695040888963407n, MASK = (1n << 64n) - 1n;
  return function () {
    state = (state * MUL + INC) & MASK;
    const xorshifted = Number(((state >> 18n) ^ state) >> 27n & 0xffffffffn) >>> 0;
    const rot = Number(state >> 59n);
    return ((xorshifted >>> rot) | (xorshifted << ((-rot) & 31))) >>> 0;
  };
}
function seedFrom(rng) {
  const s = new Uint8Array(SPEC.seedBytes);
  for (let i = 0; i < SPEC.seedBytes; i += 4) {
    const w = rng();
    s[i] = w >>> 24 & 255; s[i+1] = w >>> 16 & 255; s[i+2] = w >>> 8 & 255; s[i+3] = w & 255;
  }
  return s;
}

/* ── MY settlement record. Two levels.
 *   MONEY  — everything a payout depends on, plus the whole per-dot path and
 *            the dot/seal/rope cursors. Excludes the fake cursor and pellets.
 *   FULL   — MONEY plus the fake cursor and the pellet count.
 * The per-dot path is included because a settlement that matches while the
 * PATH differs would still be a broken tape. ─────────────────────────────── */
function moneyRec(mod, st, path) {
  const o = st.outcome;
  const head = path.join(';');
  const tail = o === null ? 'UNSETTLED' : [
    'won=' + o.won, 'ph=' + o.phaseAtSettle, 'rung=' + o.rung, 'rr=' + o.runupRung,
    'dots=' + o.dotsEaten, 'boards=' + o.boardsCleared, 'mul=' + o.multiplierBps,
    'pay=' + o.payoutLamports, 'wag=' + o.wagerLamports, 'cap=' + o.cappedOut,
    'rope=' + JSON.stringify(o.ropeCell), 'surv=' + o.survivedRunup, 'dd=' + o.deathDot,
    'seed=' + o.serverSeedHex, 'hash=' + o.serverSeedHashHex,
    'bal=' + st.balanceLamports,
    'cDot=' + mod.tapeCursor(st, mod.TAG_DOT),
    'cSeal=' + mod.tapeCursor(st, mod.TAG_SEAL),
    'cRope=' + mod.tapeCursor(st, mod.TAG_ROPE),
  ].join('|');
  return head + '#' + tail;
}
function fullRec(mod, st, path) {
  return moneyRec(mod, st, path) + '|cFake=' + mod.tapeCursor(st, mod.TAG_FAKE) +
         '|pel=' + st.pelletsEaten;
}
/* one path entry per dot: every field the money could possibly ride on */
function step(mod, st, v) {
  return v + ',' + st.runupRung + ',' + st.rung + ',' + st.dotsEaten + ',' +
         st.dotsLeftOnBoard + ',' + st.boardsCleared + ',' +
         (st.rope.dropped ? st.rope.cell[0] + '/' + st.rope.cell[1] : '-') +
         (st.rope.live ? 'L' : 'd') + ',' + st.phase.kind;
}
const rh = (s) => createHash('sha256').update(s).digest('hex').slice(0, 24);

/* ════════════════════════════════════════════════════════════════════════════
 * PART A — THE SEALED TAPE. My own drivers.
 * Every driver eats the same dots and grabs at the same target. They differ in
 * EVERYTHING ELSE a caller could legally do. Any difference in the record is a
 * hole in the seal.
 * ══════════════════════════════════════════════════════════════════════════ */

const ALL_READOUTS = (mod, st) => {
  mod.liveMultiplierBps(st); mod.liveValueLamports(st);
  mod.isWhole(st); mod.ropeIsLive(st);
  mod.tapeCursor(st, mod.TAG_DOT); mod.tapeCursor(st, mod.TAG_SEAL);
  mod.tapeCursor(st, mod.TAG_ROPE); mod.tapeCursor(st, mod.TAG_FAKE);
};

function drive(mod, seed, style, opts) {
  opts = opts || {};
  const st = mod.makeState();
  st.fakeBusts = !!opts.fakeBusts;
  if (opts.wager) st.wagerLamports = opts.wager;
  if (opts.balance) st.balanceLamports = opts.balance;
  mod.commitSyncWithSeed(st, seed, CSV);
  const target = opts.grabAtRung === undefined ? 240 : opts.grabAtRung;
  const path = [];
  let k = 0, guard = 0, refused = 0, decoy = null;
  /* burst schedule that deliberately straddles TAPE_BLOCK (256) and
   * TAPE_REFILL_AT (64): 255 | 1 | 1 | 300 | 2 | 256 | 63 | 1 ... */
  const BURSTS = [255, 1, 1, 300, 2, 256, 63, 1, 512, 7];
  let bi = 0, left = BURSTS[0];
  while (st.phase.kind !== 'settled' && guard++ < 300000) {
    if (style === 'queryall') ALL_READOUTS(mod, st);
    if (style === 'grabevery' && st.phase.kind !== 'game') {
      if (mod.grabRope(st) === false) refused++; else throw new Error('a grab was accepted in the run-up');
    }
    if (style === 'grabalways') { if (mod.grabRope(st)) break; refused++; }
    if (style === 'pellets') { for (let q = 0; q < (k % 5); q++) mod.eatPowerPellet(st); }
    if (style === 'burst' && left === 0) {
      /* between bursts: readouts, refused grabs, pellets, and a DECOY ROUND on
       * another state — which calls newTapes() and drops the module's shared
       * scratch-buffer cache mid-flight. */
      ALL_READOUTS(mod, st);
      if (st.phase.kind !== 'game') { if (!mod.grabRope(st)) refused++; }
      mod.eatPowerPellet(st);
      decoy = mod.makeState(); decoy.fakeBusts = true;
      mod.commitSyncWithSeed(decoy, seedFrom(pcg32(0xDEC0, k + 1)), CSV);
      for (let q = 0; q < 9; q++) mod.eatDot(decoy);
      bi = (bi + 1) % BURSTS.length; left = BURSTS[bi];
    }
    const v = mod.eatDot(st);
    if (v === 'ignored') break;
    if (v === 'stall') { if (!opts.allowStall) throw new Error('unexpected stall on the sync seam'); break; }
    path.push(step(mod, st, v));
    k++; if (style === 'burst') left--;
    if (st.phase.kind === 'game' && st.rung >= target) { mod.grabRope(st); break; }
  }
  return { rec: moneyRec(mod, st, path), full: fullRec(mod, st, path), st, refused, dots: k };
}


function partA(NSEEDS) {
  say('\n===== PART A . THE SEALED TAPE (verifier drivers) =====\n');
  const rng = pcg32(0x5EA1, 0xC0DE);
  const styles = ['plain', 'burst', 'queryall', 'grabevery', 'pellets'];
  let diverged = 0, n = 0, refusedTotal = 0, pelletSpread = 0, first = '';
  const perStyle = Object.create(null);
  for (const s of styles) perStyle[s] = 0;
  for (let i = 0; i < NSEEDS; i++) {
    const seed = seedFrom(rng);
    const base = drive(M, seed, 'plain', { fakeBusts: true });
    if (!first) first = rh(base.full);
    for (const s of styles) {
      const r = drive(M, seed, s, { fakeBusts: true });
      n++;
      /* FULL equality: money, path, every cursor including the fake one, and
       * the pellet count is allowed to differ so compare MONEY for that. */
      if (r.rec !== base.rec) { diverged++; perStyle[s]++; }
      if (s === 'pellets' && r.st.pelletsEaten !== base.st.pelletsEaten) pelletSpread++;
      refusedTotal += r.refused;
    }
  }
  ok('A1 ' + NSEEDS + ' seeds x ' + styles.length + ' walking styles give ONE money record each',
     diverged === 0, diverged + '/' + n + ' diverged ' + JSON.stringify(perStyle) + '   sample ' + first);
  ok('A2 ...and the styles really did differ (else A1 is vacuous)',
     pelletSpread > 0 && refusedTotal > 0,
     pelletSpread + '/' + NSEEDS + ' seeds ate a different pellet count; ' + refusedTotal +
     ' rope grabs were refused mid-round');

  /* A3 — THREE ROUNDS INTERLEAVED, round-robin, one dot each, on ONE module
   * instance. Each must equal its own solo play. This is the attack on the
   * module-global SCRATCH buffer and SCRATCH_SEED/SCRATCH_TAG cache. */
  {
    const rr = pcg32(0x1234, 0x5678);
    let bad = 0, trials = Math.max(20, Math.round(NSEEDS / 4));
    for (let t = 0; t < trials; t++) {
      const seeds = [seedFrom(rr), seedFrom(rr), seedFrom(rr)];
      const solo = seeds.map((sd) => drive(M, sd, 'plain', { fakeBusts: true, grabAtRung: 120 }));
      const sts = seeds.map((sd) => { const st = M.makeState(); st.fakeBusts = true; M.commitSyncWithSeed(st, sd, CSV); return st; });
      const paths = [[], [], []];
      let guard = 0;
      while (sts.some((st) => st.phase.kind !== 'settled') && guard++ < 300000) {
        for (let j = 0; j < 3; j++) {
          const st = sts[j];
          if (st.phase.kind === 'settled') continue;
          const v = M.eatDot(st);
          if (v === 'ignored' || v === 'stall') break;
          paths[j].push(step(M, st, v));
          if (st.phase.kind === 'game' && st.rung >= 120) M.grabRope(st);
        }
      }
      for (let j = 0; j < 3; j++) if (moneyRec(M, sts[j], paths[j]) !== solo[j].rec) bad++;
    }
    ok('A3 three rounds interleaved dot-for-dot equal the same three played alone',
       bad === 0, bad + ' of ' + (trials * 3) + ' interleaved rounds diverged');
  }
}

/* A4 — THE COUNTER-ADVANCE CENSUS. Call every exported entry point that is not
 * eatDot, mid-round, in each phase, and demand that not one of them moves the
 * dot cursor, the seal cursor, the rope cursor, dotsEaten or dotsLeftOnBoard. */
function partA4() {
  const NON_EATERS = [
    ['liveMultiplierBps', (m, st) => m.liveMultiplierBps(st)],
    ['liveValueLamports', (m, st) => m.liveValueLamports(st)],
    ['isWhole', (m, st) => m.isWhole(st)],
    ['ropeIsLive', (m, st) => m.ropeIsLive(st)],
    ['tapeCursor(dot)', (m, st) => m.tapeCursor(st, m.TAG_DOT)],
    ['tapeCursor(fake)', (m, st) => m.tapeCursor(st, m.TAG_FAKE)],
    ['eatPowerPellet', (m, st) => m.eatPowerPellet(st)],
    /* only where a refusal is what the spec promises: in the run-up. In the
     * game phase a grab is the legitimate cash-out and MUST move the balance. */
    ['grabRope(refused, run-up only)', (m, st) => { if (st.phase.kind !== 'game') m.grabRope(st); }],
    ['setFakeBusts(off)', (m, st) => m.setFakeBusts(st, false)],
    ['setFakeBusts(on)', (m, st) => m.setFakeBusts(st, true)],
    ['commitSyncWithSeed(refused)', (m, st) => m.commitSyncWithSeed(st, new Uint8Array(32), CSV)],
    ['ropeCellForDraw', (m) => m.ropeCellForDraw(12345678n)],
    ['prfInput', (m) => m.prfInput(new Uint8Array(32), CSV, m.TAG_DOT, 5)],
    ['selfCheck', (m) => m.selfCheck()],
  ];
  const rng = pcg32(0xC0, 0x17);
  const offenders = [];
  for (const [name, call] of NON_EATERS) {
    for (const atDot of [1, 5, 9, 10, 11, 39, 40, 41, 100, 300, 466, 467]) {
      const st = M.makeState(); st.fakeBusts = true;
      M.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let alive = true;
      for (let k = 0; k < atDot; k++) {
        const v = M.eatDot(st);
        if (v === 'bust' || v === 'cap' || v === 'ignored') { alive = false; break; }
      }
      if (!alive) continue;
      const before = [M.tapeCursor(st, M.TAG_DOT), M.tapeCursor(st, M.TAG_SEAL),
                      M.tapeCursor(st, M.TAG_ROPE), st.dotsEaten, st.dotsLeftOnBoard,
                      st.rung, st.runupRung, st.boardsCleared, st.balanceLamports.toString(),
                      st.phase.kind];
      /* 40 repeats — a leak of one draw per 40 calls would still show */
      for (let q = 0; q < 40; q++) { try { call(M, st); } catch (e) { /* fail-closed is fine */ } }
      const after = [M.tapeCursor(st, M.TAG_DOT), M.tapeCursor(st, M.TAG_SEAL),
                     M.tapeCursor(st, M.TAG_ROPE), st.dotsEaten, st.dotsLeftOnBoard,
                     st.rung, st.runupRung, st.boardsCleared, st.balanceLamports.toString(),
                     st.phase.kind];
      if (before.join('|') !== after.join('|')) {
        offenders.push(name + '@dot' + atDot + ' ' + before.join('|') + ' -> ' + after.join('|'));
      }
    }
  }
  ok('A4 no non-eatDot entry point moves a counter, a rung, the balance or the phase (40x each, 14 entry points, 12 dot depths)',
     offenders.length === 0, offenders.length + ' offenders' + (offenders.length ? '  ' + offenders.slice(0, 4).join(' ;; ') : ''));

  /* A5 — the dot cursor equals dotsEaten exactly, with ONE documented
   * exception (the sealed death settles before it draws). Measured, not assumed. */
  const r2 = pcg32(0xD07, 0xC0);
  let bad = 0, n = 0, exceptions = 0;
  for (let i = 0; i < 4000; i++) {
    const st = M.makeState(); st.fakeBusts = true;
    M.commitSyncWithSeed(st, seedFrom(r2), CSV);
    let guard = 0;
    while (st.phase.kind !== 'settled' && guard++ < 5000) {
      const v = M.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
      if (st.phase.kind === 'game' && st.rung >= 60) { M.grabRope(st); break; }
    }
    if (st.phase.kind !== 'settled') continue;
    n++;
    const sealedDeath = !st.outcome.survivedRunup && st.outcome.phaseAtSettle === 'runup';
    if (sealedDeath) exceptions++;
    const want = st.outcome.dotsEaten - (sealedDeath ? 1 : 0);
    if (M.tapeCursor(st, M.TAG_DOT) !== want) bad++;
    if (st.outcome.dotsEaten + st.dotsLeftOnBoard !== SPEC.boardDots * (st.outcome.boardsCleared + 1)) bad++;
  }
  ok('A6 dot cursor == dotsEaten (minus the sealed-death dot) AND dotsEaten+dotsLeft == 466*(boards+1)',
     bad === 0, bad + ' violations over ' + n + ' rounds, ' + exceptions + ' sealed-death exceptions');
}

/* ════════════════════════════════════════════════════════════════════════════
 * PART B — THE FAKE-BUST STREAM CANNOT TOUCH THE MONEY
 * ══════════════════════════════════════════════════════════════════════════ */
function partB(NSEEDS) {
  say('\n===== PART B . THE FAKE STREAM =====\n');
  const rng = pcg32(0xFA4E, 0xB057);
  let diverged = 0, n = 0, fakesFired = 0, fakeDrawsSpent = 0;
  for (let i = 0; i < NSEEDS; i++) {
    const seed = seedFrom(rng);
    const off = drive(M, seed, 'plain', { fakeBusts: false, grabAtRung: 200 });
    const on = drive(M, seed, 'plain', { fakeBusts: true, grabAtRung: 200 });
    n++;
    if (off.rec !== on.rec) diverged++;
    fakeDrawsSpent += M.tapeCursor(on.st, M.TAG_FAKE);
  }
  ok('B1 ' + n + ' seeds: fakes ON is byte-identical to fakes OFF on the money record',
     diverged === 0, diverged + ' divergences; ' + fakeDrawsSpent + ' fake draws spent with fakes on');
  ok('B2 ...and fakes ON really did spend draws (else B1 is vacuous)',
     fakeDrawsSpent > 0, fakeDrawsSpent + ' draws on the "fake" stream');

  /* B3 — TOGGLE IT MID-ROUND, at every dot, both directions, many times.
   * This is the sequence the maker never tried: fakes switched on when the
   * fake tape has NEVER been filled (commit with fakeBusts=false skips its
   * fill), which drives maybeFakeBust down its topUp branch. */
  {
    const r = pcg32(0x7066, 0x1E);
    let bad = 0, trials = 0, everFired = 0;
    for (let i = 0; i < Math.max(80, NSEEDS / 4); i++) {
      const seed = seedFrom(r);
      const base = drive(M, seed, 'plain', { fakeBusts: false, grabAtRung: 150 });
      for (const period of [1, 2, 3, 7, 13, 61, 257]) {
        const st = M.makeState(); st.fakeBusts = false;
        M.commitSyncWithSeed(st, seed, CSV);
        const path = []; let k = 0, guard = 0;
        let fired = 0;
        const unsub = (s, e) => { if (e.type === 'buster' && e.fake) fired++; };
        while (st.phase.kind !== 'settled' && guard++ < 300000) {
          M.setFakeBusts(st, (Math.floor(k / period) % 2) === 0);
          const v = M.eatDot(st);
          if (v === 'ignored' || v === 'stall') break;
          path.push(step(M, st, v)); k++;
          if (st.phase.kind === 'game' && st.rung >= 150) { M.grabRope(st); break; }
        }
        trials++;
        if (moneyRec(M, st, path) !== base.rec) bad++;
        void unsub; everFired += fired;
      }
    }
    ok('B3 fakes toggled on/off mid-round at 7 different periods never move the money record',
       bad === 0, bad + ' of ' + trials + ' toggled replays diverged');
  }

  /* B4 — CAN A FAKE REACH settle() AT ALL? Enumerate every field the outcome
   * carries and every field settle() reads, and prove the ONLY state a fake
   * writes is lastFakeBustDot, which no outcome field and no readout reads. */
  {
    const src = XLROUND_SRC;
    const body = src.slice(src.indexOf('function maybeFakeBust'), src.indexOf('/** A cleared board'));
    const writes = (body.match(/s\.[A-Za-z]+\s*(\+\+|--|\s=[^=])/g) || []).map((t) => t.trim());
    const settleBody = src.slice(src.indexOf('function settle(s, won'), src.indexOf('function newRound'));
    const reads = settleBody.match(/s\.[A-Za-z.]+/g) || [];
    const leaked = writes.filter((w) => reads.some((r) => r.startsWith(w.split(/[\s+-]/)[0])));
    ok('B4 static: maybeFakeBust writes only ' + JSON.stringify(writes) + ' and settle() reads none of them',
       leaked.length === 0, leaked.length ? 'LEAK: ' + leaked.join(',') : 'no overlap between its writes and settle\'s reads');
  }
}

/* ════════════════════════════════════════════════════════════════════════════
 * PART C — THE ROPE, and the DOUBLE-SETTLE question
 * ══════════════════════════════════════════════════════════════════════════ */

/** Drive a round to one of the four settle kinds, or return null. */
function settledOfKind(mod, rng, kind, tries) {
  for (let t = 0; t < (tries || 4000); t++) {
    const st = mod.makeState(); st.fakeBusts = true;
    mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
    let guard = 0, v = '';
    while (st.phase.kind !== 'settled' && guard++ < 40000) {
      if (kind === 'grab' && st.phase.kind === 'game' && st.rung >= 5) { mod.grabRope(st); v = 'grab'; break; }
      v = mod.eatDot(st);
      if (v === 'ignored' || v === 'stall') break;
    }
    if (st.phase.kind !== 'settled') continue;
    const o = st.outcome;
    const got = o.cappedOut ? 'cap' : (v === 'grab' ? 'grab'
              : (o.phaseAtSettle === 'runup' ? 'runupdeath' : 'gamebust'));
    if (got === kind) return st;
  }
  return null;
}

function partC(NSEEDS) {
  say('\n===== PART C . THE ROPE =====\n');

  /* C1 — THE SWEEP, dots 1..80, harder than the gate's 1..60. */
  {
    const rng = pcg32(0x60DE, 0x11FE), MAXD = 80;
    let attempts = 0, accepted = 0, refused = 0;
    let acceptedNotGame = 0, acceptedBeforeDrop = 0, paidUnderStake = 0, refusedWhileGame = 0;
    let minMul = null, firstAccept = 0, maxRefusedMeter = -1n;
    const byDot = new Int32Array(MAXD + 2);
    for (let i = 0; i < NSEEDS; i++) {
      const seed = seedFrom(rng);
      for (let d = 1; d <= MAXD; d++) {
        const st = M.makeState(); st.fakeBusts = false;
        M.commitSyncWithSeed(st, seed, CSV);
        let alive = true;
        for (let k = 0; k < d; k++) {
          const v = M.eatDot(st);
          if (v === 'bust' || v === 'cap' || v === 'ignored') { alive = false; break; }
        }
        if (!alive) continue;
        const inGame = st.phase.kind === 'game', dropped = st.rope.dropped;
        const meter = M.liveMultiplierBps(st);
        attempts++;
        if (M.grabRope(st)) {
          accepted++; byDot[d]++;
          if (!inGame) acceptedNotGame++;
          if (!dropped) acceptedBeforeDrop++;
          if (st.outcome.payoutLamports < st.outcome.wagerLamports) paidUnderStake++;
          if (minMul === null || st.outcome.multiplierBps < minMul) minMul = st.outcome.multiplierBps;
        } else {
          refused++;
          if (inGame) refusedWhileGame++;
          if (meter > maxRefusedMeter) maxRefusedMeter = meter;
        }
      }
    }
    for (let d = 1; d <= MAXD; d++) if (byDot[d] > 0) { firstAccept = d; break; }
    ok('C1 not one of ' + accepted + ' accepted grabs happened outside the game phase or before the rope fell',
       acceptedNotGame === 0 && acceptedBeforeDrop === 0,
       acceptedNotGame + ' outside game, ' + acceptedBeforeDrop + ' before the drop');
    ok('C2 every accepted grab paid at least the stake; smallest multiplier ' + (minMul === null ? 'n/a' : X.formatMultiplier(minMul)),
       paidUnderStake === 0 && minMul === SPEC.oneXBps,
       paidUnderStake + ' paid under stake; min mul ' + minMul + ' bps (spec floor ' + SPEC.oneXBps + ')');
    ok('C3 the earliest dot a grab EVER succeeded is dot ' + firstAccept + ' = RUNUP_RUNGS (' + SPEC.runupRungs + ')',
       firstAccept === SPEC.runupRungs,
       accepted + ' accepted / ' + attempts + ' attempts over dots 1..' + MAXD +
       '; highest meter ever refused ' + X.formatMultiplier(maxRefusedMeter));
    ok('C4 no grab was refused once the meter read 1.00x',
       refusedWhileGame === 0, refusedWhileGame + ' wrongly refused of ' + refused);
  }
}

/* C5 — THE DOUBLE-SETTLE CENSUS. Every route I can find, on all four settle
 * kinds. The test: after the round has settled once, no sequence of legal API
 * calls may credit the balance a second time, replace the outcome object, or
 * grow the history. */
function partC5() {
  const ROUTES = [
    ['grabRope x50', (m, st) => { for (let i = 0; i < 50; i++) m.grabRope(st); }],
    ['eatDot x50', (m, st) => { for (let i = 0; i < 50; i++) m.eatDot(st); }],
    ['eatPowerPellet x50', (m, st) => { for (let i = 0; i < 50; i++) m.eatPowerPellet(st); }],
    ['two grabs in one frame', (m, st) => { m.grabRope(st); m.grabRope(st); }],
    ['grab, eat, grab', (m, st) => { m.grabRope(st); m.eatDot(st); m.grabRope(st); }],
    ['commitSyncWithSeed without newRound', (m, st) => { m.commitSyncWithSeed(st, new Uint8Array(32), CSV); }],
    ['commit-then-grab without newRound', (m, st) => { m.commitSyncWithSeed(st, new Uint8Array(32), CSV); m.grabRope(st); }],
    ['setFakeBusts then grab', (m, st) => { m.setFakeBusts(st, true); m.grabRope(st); m.setFakeBusts(st, false); m.grabRope(st); }],
    ['pumpTapes then grab', (m, st) => { m.pumpTapes(st); m.grabRope(st); }],
    ['newRound then grab (bet-entry)', (m, st) => { m.newRound(st); m.grabRope(st); m.eatDot(st); }],
    ['readouts then grab', (m, st) => { ALL_READOUTS(m, st); m.grabRope(st); }],
  ];
  const rng = pcg32(0xD0B1, 0x5E77);
  const bad = [];
  let tested = 0;
  for (const kind of ['runupdeath', 'gamebust', 'grab', 'cap']) {
    for (const [rname, run] of ROUTES) {
      let st;
      if (kind === 'cap') { st = cappedState(); } else { st = settledOfKind(M, rng, kind, 6000); }
      if (!st) { bad.push(kind + ' could not be reached'); continue; }
      const balBefore = st.balanceLamports, outBefore = st.outcome, histBefore = st.history.length;
      const payBefore = st.outcome.payoutLamports;
      const MOD = st.__mod || M;
      try { run(MOD, st); } catch (e) { /* a throw is fail-closed, not a double payout */ }
      tested++;
      const changedBal = st.balanceLamports !== balBefore;
      const replacedOut = st.outcome !== outBefore && st.outcome !== null;
      const grewHist = st.history.length > histBefore;
      if (changedBal || replacedOut || grewHist) {
        bad.push(kind + '/' + rname + ': bal ' + balBefore + '->' + st.balanceLamports +
                 ' out ' + (replacedOut ? 'REPLACED pay ' + payBefore + '->' + st.outcome.payoutLamports : 'same') +
                 ' hist ' + histBefore + '->' + st.history.length);
      }
    }
  }
  ok('C5 DOUBLE SETTLE: ' + tested + ' route x settle-kind pairs, not one credited the balance twice',
     bad.length === 0, bad.length ? bad.slice(0, 6).join(' ;; ') : '4 settle kinds x 11 routes all inert');
}

/** A round forced all the way to the 5000x cap, using a forced digest. */
function cappedState() {
  const forced = (buf) => {
    const out = new Uint8Array(32);
    if (buf.length !== M.PRF_INPUT_BYTES) return out;
    const off = SPEC.seedBytes + SPEC.tagFieldBytes;
    const i = ((buf[off] << 24) | (buf[off+1] << 16) | (buf[off+2] << 8) | buf[off+3]) >>> 0;
    const tag = String.fromCharCode(buf[32], buf[33], buf[34], buf[35]).replace(/\0/g, '');
    let v = 0;
    if (tag === 'seal') v = 0xffffffff;
    else if (tag === 'dot') v = i <= SPEC.runupRungs ? 0x80000000 : 0x00000000;
    out[0] = v >>> 24 & 255; out[1] = v >>> 16 & 255; out[2] = v >>> 8 & 255; out[3] = v & 255;
    return out;
  };
  const mod = loadRound(XLROUND_SRC);
  mod.__installSyncDigest(forced);
  const st = mod.makeState(); st.fakeBusts = false;
  mod.commitSyncWithSeed(st, new Uint8Array(32), CSV);
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 40000) mod.eatDot(st);
  st.__mod = mod;
  return st;
}

/* C6 — CONFIRM OR REFUTE THE MAKER'S HAZARD CLAIM. It says loosening
 * ropeIsLive to `s.rope.dropped` alone yields (a) the dot-10 trap AND (b) a
 * SECOND settle on an already-settled round, and that `phase === 'game'`, not
 * `dropped`, is what prevents it. Build both one-term mutants and measure. */
const ROPE_LIVE_LINE = "function ropeIsLive(s) { return s.rope.dropped && s.phase.kind === 'game'; }";
function mutateSrc(src, edits) {
  let out = src;
  for (const [from, to] of edits) {
    if (out.indexOf(from) < 0) throw new Error('edit did not match: ' + from.slice(0, 70));
    out = out.replace(from, to);
  }
  if (out === src) throw new Error('edit injected nothing');
  return out;
}
function partC6() {
  const variants = [
    ['dropped-only', 'function ropeIsLive(s) { return s.rope.dropped; }'],
    ['phase-only', "function ropeIsLive(s) { return s.phase.kind === 'game'; }"],
  ];
  for (const [vname, repl] of variants) {
    const mod = loadRound(mutateSrc(XLROUND_SRC, [[ROPE_LIVE_LINE, repl]]));
    mod.__installSyncDigest(SHA);
    const rng = pcg32(0xBADC, 0x0DE);
    let belowStake = 0, accepted = 0, doubleSettle = 0, extraCredit = 0n, rounds = 0;
    for (let i = 0; i < 300; i++) {
      /* (a) the dot-10 trap */
      const seed = seedFrom(rng);
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seed, CSV);
      let alive = true;
      for (let k = 0; k < SPEC.ropeDropDot; k++) { const v = mod.eatDot(st); if (v === 'bust' || v === 'ignored') { alive = false; break; } }
      if (alive && mod.grabRope(st)) {
        accepted++;
        if (st.outcome.payoutLamports < st.outcome.wagerLamports) belowStake++;
        /* (b) the SECOND settle on the already-settled round */
        const balAfterFirst = st.balanceLamports, outFirst = st.outcome, histFirst = st.history.length;
        const second = mod.grabRope(st);
        if (second || st.balanceLamports !== balAfterFirst || st.outcome !== outFirst || st.history.length > histFirst) {
          doubleSettle++;
          extraCredit += st.balanceLamports - balAfterFirst;
        }
      }
      rounds++;
    }
    say('     [' + vname + '] ' + accepted + '/' + rounds + ' dot-10 grabs accepted, ' + belowStake +
        ' paid under the stake, ' + doubleSettle + ' rounds settled TWICE, extra credit ' + extraCredit + ' lamports');
    if (vname === 'dropped-only') {
      /* C6a WAS: "weaken ropeIsLive to `dropped` alone and a DOUBLE SETTLE follows" —
       * true of the contract as it stood until 2026-08-27, and confirmed here for a
       * year. SPEC-XL-ROUND section 4 now publishes a STRONGER guarantee, and this
       * line is re-transcribed from that text, not from the module: "settle IS
       * SINGLE-SHOT ... a call on a state whose phase.kind is neither 'runup' nor
       * 'game' returns false and changes NOTHING", and explicitly: "weakening
       * ropeIsLive to rope.dropped alone can no longer produce one, because the guard
       * refuses the second call." So the expectation INVERTS: the old defect must now
       * be unreachable through this edit. If this line ever goes red again, the guard
       * has been removed and the double settle is back. */
      ok('C6a the SINGLE-SHOT guarantee holds even with ropeIsLive weakened to `dropped` alone (spec section 4, 2026-08-27)',
         doubleSettle === 0 && extraCredit === 0n,   /* 0n: extraCredit is a BigInt; === 0 can never pass */
         doubleSettle + ' of ' + accepted + ' rounds settled twice; ' + extraCredit + ' lamports credited on one stake (contract requires 0 and 0)');
      ok('C6b the DOT-10-TRAP half is REFUTED for that single edit: settle() reads s.rung, which is 0 in the run-up = 1.00x',
         belowStake === 0,
         belowStake + ' sub-stake payouts of ' + accepted + ' accepted dot-10 grabs — the trap needs the SECOND edit (settle reading runupValueBps)');
    } else {
      ok('C7 the `dropped` term is NOT the guard: phase-only is still safe (no sub-stake, no double settle)',
         belowStake === 0 && doubleSettle === 0,
         belowStake + ' sub-stake, ' + doubleSettle + ' double settles');
    }
  }
  /* and the maker's ACTUAL control 1, both edits together — the only form that
   * really reopens the 0.23x dot-10 trap. */
  {
    const mod = loadRound(mutateSrc(XLROUND_SRC, [
      [ROPE_LIVE_LINE, 'function ropeIsLive(s) { return s.rope.dropped; }'],
      ['var mulBps = won ? XL.multiplierBps(s.rung) : 0n;',
       "var mulBps = won ? (s.phase.kind === 'runup' ? XL.runupValueBps(s.runupRung) : XL.multiplierBps(s.rung)) : 0n;"]]));
    mod.__installSyncDigest(SHA);
    const rng = pcg32(0x2ED6, 0x1);
    let accepted = 0, belowStake = 0, minMul = null;
    for (let i = 0; i < 300; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let alive = true;
      for (let q = 0; q < SPEC.ropeDropDot; q++) { const v = mod.eatDot(st); if (v === 'bust' || v === 'ignored') { alive = false; break; } }
      if (!alive || !mod.grabRope(st)) continue;
      accepted++;
      if (st.outcome.payoutLamports < st.outcome.wagerLamports) belowStake++;
      if (minMul === null || st.outcome.multiplierBps < minMul) minMul = st.outcome.multiplierBps;
    }
    ok('C8 control 1 by the maker needs BOTH edits: with them ' + belowStake + ' of ' + accepted +
       ' dot-10 grabs pay under the stake (smallest ' + (minMul === null ? 'n/a' : X.formatMultiplier(minMul)) + ')',
       belowStake > 0, belowStake + '/' + accepted + ' sub-stake');
  }
}

/* ════════════════════════════════════════════════════════════════════════════
 * PART D — THE 'stall' PATH (the maker's own design choice, not the spec's)
 * Driven on the REAL async crypto.subtle production path, where stalls are
 * genuine. Three callers: one that respects 'stall', one that IGNORES it and
 * just keeps calling, and one that abuses the pause with every other API call.
 * ══════════════════════════════════════════════════════════════════════════ */
async function partD(NSEEDS) {
  say('\n===== PART D . THE STALL =====\n');
  const A = loadRound(XLROUND_SRC);              // async: no digest seam
  const Sy = loadRound(XLROUND_SRC); Sy.__installSyncDigest(SHA);
  const rng = pcg32(0x57A11, 0xBEEF);
  let mismatch = 0, stalls = 0, n = 0, invBad = 0, ignoredCallerBad = 0, abuseBad = 0;
  let ropeDropDots = [], deathDots = 0;
  for (let i = 0; i < NSEEDS; i++) {
    const seed = seedFrom(rng);
    /* the sync reference — long rounds so the tape must refill many times */
    const ref = drive(Sy, seed, 'plain', { fakeBusts: true, grabAtRung: 1500 });

    /* (1) a caller that RESPECTS the stall */
    const mk = async (mode) => {
      const st = A.makeState(); st.fakeBusts = true;
      await A.commitWithSeed(st, seed, CSV);
      const path = []; let guard = 0, sawStall = 0, ropeDot = 0;
      while (st.phase.kind !== 'settled' && guard++ < 400000) {
        const cDot = A.tapeCursor(st, A.TAG_DOT), dEat = st.dotsEaten, dLeft = st.dotsLeftOnBoard;
        const bC = st.boardsCleared, rB = st.rung, rrB = st.runupRung, drop = st.rope.dropped;
        const v = A.eatDot(st);
        if (v === 'stall') {
          sawStall++;
          /* THE STALL MUST BE INERT: nothing moved. */
          if (A.tapeCursor(st, A.TAG_DOT) !== cDot || st.dotsEaten !== dEat ||
              st.dotsLeftOnBoard !== dLeft || st.boardsCleared !== bC ||
              st.rung !== rB || st.runupRung !== rrB || st.rope.dropped !== drop) invBad++;
          if (mode === 'respect') { await A.pumpTapes(st); continue; }
          if (mode === 'ignore') { await new Promise((r) => setImmediate(r)); continue; }   // never pumps
          if (mode === 'abuse') {
            ALL_READOUTS(A, st);
            if (st.phase.kind !== 'game') A.grabRope(st);
            A.eatPowerPellet(st);
            A.setFakeBusts(st, false); A.setFakeBusts(st, true);
            await A.pumpTapes(st);
            continue;
          }
        }
        if (v === 'ignored') break;
        if (!drop && st.rope.dropped) ropeDot = st.dotsEaten;
        path.push(step(A, st, v));
        if (st.phase.kind === 'game' && st.rung >= 1500) { A.grabRope(st); break; }
      }
      return { rec: moneyRec(A, st, path), st, sawStall, ropeDot };
    };
    const r1 = await mk('respect'), r2 = await mk('ignore'), r3 = await mk('abuse');
    n++; stalls += r1.sawStall + r2.sawStall + r3.sawStall;
    if (r1.rec !== ref.rec) mismatch++;
    if (r2.rec !== ref.rec) ignoredCallerBad++;
    if (r3.rec !== ref.rec) abuseBad++;
    if (r1.ropeDot) ropeDropDots.push(r1.ropeDot);
    if (!r1.st.outcome.survivedRunup && r1.st.outcome.phaseAtSettle === 'runup' &&
        r1.st.outcome.dotsEaten === r1.st.outcome.deathDot) deathDots++;
  }
  ok('D1 ' + n + ' seeds on the REAL async crypto.subtle path == the sync seam, byte for byte',
     mismatch === 0, mismatch + ' divergences over ' + stalls + ' observed stalls');
  ok('D2 a caller that IGNORES "stall" and just keeps calling gets the identical outcome',
     ignoredCallerBad === 0, ignoredCallerBad + ' divergences');
  ok('D3 a caller that abuses the pause (readouts, refused grabs, pellets, fake toggles) gets the identical outcome',
     abuseBad === 0, abuseBad + ' divergences');
  ok('D4 every stall was INERT: no counter, rung, board or rope state moved',
     invBad === 0, invBad + ' stalls moved something; ' + stalls + ' stalls seen');
  ok('D5 stalls really happened (else D1-D4 are vacuous)', stalls > 0, stalls + ' stalls');
  const wrongRope = ropeDropDots.filter((d) => d !== SPEC.ropeDropDot).length;
  ok('D6 the rope still fell on dot ' + SPEC.ropeDropDot + ' across the stalls',
     wrongRope === 0 && ropeDropDots.length > 0,
     ropeDropDots.length + ' drops observed, ' + wrongRope + ' off dot ' + SPEC.ropeDropDot);
}

/* ════════════════════════════════════════════════════════════════════════════
 * PART G — arithmetic on the maker's self-reported spec objections
 * ══════════════════════════════════════════════════════════════════════════ */
function partG() {
  say('\n===== PART G . ARITHMETIC ON THE MAKER\'S OBJECTIONS =====\n');

  /* G1 — one SHA-256 per 32-bit draw: how much is wasted, and what does it cost? */
  {
    /* the counter now sits at SPEC.counterOff..+3, not 40..43 — the two
     * bytes this loop pokes must be the LOW two of the counter or the
     * benchmark hashes the same input 400,000 times and measures a cache. */
    const buf = M.prfInput(new Uint8Array(32), CSV, M.TAG_DOT, 1);
    if (buf.length !== SPEC.prfInputBytes) throw new Error('G1: prf input is ' + buf.length + ' bytes, SPEC says ' + SPEC.prfInputBytes);
    const CLO = SPEC.counterOff + 3, CLO2 = SPEC.counterOff + 2;
    const N = 400000, t0 = process.hrtime.bigint();
    for (let i = 1; i <= N; i++) { buf[CLO] = i & 255; buf[CLO2] = (i >>> 8) & 255; SHA(buf); }
    const t1 = process.hrtime.bigint();
    const us = Number(t1 - t0) / 1e3 / N;
    say('     G1  256 digest bits produced, 32 consumed  ->  waste factor ' + (256 / 32) +
        'x.  measured ' + us.toFixed(3) + ' us/draw, ' + (1 / us).toFixed(2) + ' M draws/s');
    say('         a 466-dot board therefore costs ' + (us * 466 / 1000).toFixed(3) +
        ' ms of digest per board, ' + (us * 2438 * 1.5 / 1000).toFixed(2) + ' ms for a cap run.');
  }

  /* G2 — is spec 7.1's "300k rounds" simultaneously satisfiable with a 0.8pp
   * width for a 2.85x stopping rule? Measure the per-round SD of that rule and
   * solve for n. */
  {
    const mod = loadRound(XLROUND_SRC); mod.__installSyncDigest(SHA);
    const rng = pcg32(0x2851, 0x0);
    const N = 40000; let sum = 0, sumsq = 0;
    for (let i = 0; i < N; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let guard = 0;
      while (st.phase.kind !== 'settled' && guard++ < 200000) {
        if (st.phase.kind === 'game' && st.rung >= 300) { mod.grabRope(st); break; }
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
      }
      const p = st.phase.kind === 'settled' ? Number(st.outcome.payoutLamports) / Number(st.outcome.wagerLamports) : 0;
      sum += p; sumsq += p * p;
    }
    const mean = sum / N, sd = Math.sqrt(Math.max(0, sumsq / N - mean * mean));
    const nFor = (w) => Math.ceil(Math.pow(3.29 * sd / w, 2));
    say('     G2  "ride to rung 300 (2.85x)" measured over ' + N.toLocaleString('en-US') +
        ' rounds: mean ' + mean.toFixed(5) + ', per-round SD ' + sd.toFixed(4));
    say('         n needed for a 99.9% half-width of 0.8pp = ' + nFor(0.008).toLocaleString('en-US') +
        ';  for 0.4pp = ' + nFor(0.004).toLocaleString('en-US'));
    ok('G2 spec 7.1 "at least 300k rounds" AND a 0.8pp width are ' +
       (nFor(0.008) <= 300000 ? 'simultaneously satisfiable' : 'NOT simultaneously satisfiable') +
       ' for the 2.85x rule', true, 'needs ' + nFor(0.008).toLocaleString('en-US') + ' rounds vs the spec\'s 300,000');
  }

  /* G3 — the exact rope bucket arithmetic, enumerated, not asserted. */
  {
    const U = 1n << 32n, C = 154n;
    const sizes = new Map();
    let wide = 0, narrow = 0, minS = null, maxS = null;
    for (let b = 0n; b < C; b++) {
      const lo = (b * U + C - 1n) / C, hi = ((b + 1n) * U + C - 1n) / C;
      const sz = hi - lo;
      sizes.set(sz, (sizes.get(sz) || 0) + 1);
      if (minS === null || sz < minS) minS = sz;
      if (maxS === null || sz > maxS) maxS = sz;
    }
    for (const [sz, cnt] of sizes) { if (sz === maxS) wide = cnt; if (sz === minS) narrow = cnt; }
    const q = U / C, r = U % C;
    say('     G3  2^32 = 154 x ' + q + ' + ' + r + '   (the maker\'s note says "154 x 27889296 + 64")');
    say('         bucket sizes: ' + wide + ' cells of ' + maxS + ' draws, ' + narrow + ' of ' + minS +
        '; relative excess 1/' + minS + ' = ' + (1 / Number(minS)).toExponential(2));
    ok('G3 the remainder is ' + r + ', not 64 — the maker\'s arithmetic is off; the 3.6e-8 magnitude is right',
       r === 4n && Number(maxS) - Number(minS) === 1,
       'exactly ' + wide + ' of the 154 cells are one draw wider');
  }

  /* G6 — how many of the 154 grab cells are power pellets? */
  {
    const ROUTE = JSON.parse(readFileSync('characterpacman/route-xl-tim-57x29.json', 'utf8'));
    const R = ROUTE.route_rows, D = ROUTE.dot_rows;
    const W = ROUTE.movement_grid.cols, H = ROUTE.movement_grid.rows;
    const lane = (x, y) => x >= 0 && y >= 0 && x < W && y < H && R[y][x] === '1';
    const cells = [], grabs = [], mouths = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!(x === 0 || y === 0 || x === W - 1 || y === H - 1)) continue;
      if (lane(x, y)) { mouths.push([x, y]); continue; }
      let n = 0, g = null;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) if (lane(x + dx, y + dy)) { n++; g = [x + dx, y + dy]; }
      if (n === 1) { cells.push([x, y]); grabs.push(g); }
    }
    const pellets = grabs.filter((g) => D[g[1]][g[0]] === 'O').length;
    const dots = grabs.filter((g) => D[g[1]][g[0]] === 'o').length;
    const bare = grabs.length - pellets - dots;
    const same = cells.length === M.LEGAL_ROPE.length &&
      cells.every((c, i) => c[0] === M.LEGAL_ROPE[i][0] && c[1] === M.LEGAL_ROPE[i][1]);
    ok('Gr the module\'s LEGAL_ROPE is exactly what I re-derive from Tim\'s map (' + cells.length + ' cells, ' +
       mouths.length + ' mouths)', same && cells.length === SPEC.ropeCells && mouths.length === 6,
       cells.length + ' derived vs ' + M.LEGAL_ROPE.length + ' in the module');
    say('     G6  of the 154 grab cells: ' + dots + ' carry a dot, ' + pellets +
        ' carry a POWER PELLET, ' + bare + ' bare.');
    ok('G6 the maker\'s "8 of 154 grab cells are power pellets" is ' + (pellets === 8 ? 'CORRECT' : 'WRONG (' + pellets + ')'),
       pellets === 8, pellets + ' pellet grab cells');
  }

  /* G7 — can the relight helper actually fire in the run-up? */
  {
    const mod = loadRound(XLROUND_SRC); mod.__installSyncDigest(SHA);
    const rng = pcg32(0x9E1, 0x17);
    const N = 200000; let maxRunupDots = 0, runupRelights = 0, hist = new Int32Array(64);
    for (let i = 0; i < N; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let guard = 0;
      while (st.phase.kind === 'runup' && guard++ < 3000) {
        if (mod.eatDot(st) === 'ignored') break;
        if (st.boardsCleared > 0 && st.phase.kind === 'runup') runupRelights++;
      }
      const d = st.phase.kind === 'runup' ? st.dotsEaten : st.dotsEaten;
      if (st.outcome === null || st.outcome.phaseAtSettle !== 'runup') {
        if (d > maxRunupDots) maxRunupDots = d;
        hist[Math.min(63, Math.floor(d / 10))]++;
      }
    }
    say('     G7  over ' + N.toLocaleString('en-US') + ' rounds the LONGEST run-up was ' + maxRunupDots +
        ' dots (a board is ' + SPEC.boardDots + '); relights inside the run-up: ' + runupRelights);
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * PART E — THE MUTANTS. Sixteen single-point defects written to scratch copies
 * under output/vero-xlround/. js/xlround.js itself is never touched.
 * ══════════════════════════════════════════════════════════════════════════ */
/* ANCHORS RE-KEYED 2026-08-25.
 *
 * Five of the twenty anchors below stopped matching js/xlround.js when the
 * seed, the client seed, the tape and the sealed decisions moved into a
 * module-private WeakMap: `s.sealed` became `P.sealed`, `s.tape` became
 * `P.tape`, `s.seed` became `P.seed`, and eatPowerPellet's pellet decrement
 * grew a block. M06, M07, M09 and M15 matched NOTHING, and M13's anchor
 * matched THREE places (String.replace takes the first, which is not
 * necessarily the one the mutant is named after).
 *
 * A mutation sweep whose mutants do not apply is the worst kind of green: it
 * reports twenty controls and runs fifteen. mutateSrc() throws on a missing
 * anchor and partE prints "EDIT DID NOT APPLY", but it printed that into a run
 * that still exited 0 — so the sweep announced its own blindness and nothing
 * was listening. anchorAudit() below now makes a stale or AMBIGUOUS anchor a
 * hard red, and it runs as part of 'all' rather than only inside the slow
 * sweep, so this cannot rot again unnoticed. */
const MUTANTS = [
  ['M01 rope goes live one rung early (0.975x, not 1.00x)',
   [[ROPE_LIVE_LINE,
     "function ropeIsLive(s) { return s.rope.dropped && (s.phase.kind === 'game' || s.runupRung >= XL.RUNUP_RUNGS - 1); }"]]],
  ['M02 the rope drops on dot 9, not dot 10',
   [['if (s.dotsEaten === XL.ROPE_DROP_DOT) {', 'if (s.dotsEaten === XL.ROPE_DROP_DOT - 1) {']]],
  ['M03 the rope cell is drawn with % 154 instead of the scaled bucket',
   [['var idx = Number((uNum * ROPE_CELLS) / XL.U_DEN);', 'var idx = Number(uNum % ROPE_CELLS);']]],
  ['M04 the relight refills to 465, not 466',
   [['s.boardsCleared += 1;\n    s.dotsLeftOnBoard = BOARD_DOTS;',
     's.boardsCleared += 1;\n    s.dotsLeftOnBoard = BOARD_DOTS - 1;']]],
  ['M05 the relight resets boardsCleared (rung untouched)',
   [['s.boardsCleared += 1;', 's.boardsCleared = 1;']]],
  ['M06 the sealed death fires on >= its dot, not ===',
   [['if (!P.sealed.survivesRunup && s.dotsEaten === P.sealed.deathDot) {',
     'if (!P.sealed.survivesRunup && s.dotsEaten >= P.sealed.deathDot) {']]],
  ['M07 the survival coin is drawn from the "dot" tag, not "seal"',
   [['var uCoin = tapeTake(P.tape.seal, seedBytes);', 'var uCoin = tapeTake(P.tape.dot, seedBytes);']]],
  ['M08 the fake counter is turned in eatDot instead of on its own path',
   [['s.dotsEaten += 1;\n    s.dotsLeftOnBoard -= 1;',
     's.dotsEaten += 1;\n    s.dotsLeftOnBoard -= 1;\n    if (s.fakeBusts) tapeTake(s.tape.fake, s.seed);']]],
  ['M09 a power pellet decrements dotsLeftOnBoard',
   [['    if (s.pelletsLeftOnBoard > 0) {\n      s.pelletsLeftOnBoard -= 1;',
     '    s.dotsLeftOnBoard -= 1;\n    if (s.pelletsLeftOnBoard > 0) {\n      s.pelletsLeftOnBoard -= 1;']]],
  ['M10 the cap check is > capRung instead of >=',
   [['if (s.rung >= XL.capRung()) {', 'if (s.rung > XL.capRung()) {']]],
  ['M11 settle pays the run-up meter instead of the ladder',
   [['var mulBps = won ? XL.multiplierBps(s.rung) : 0n;',
     'var mulBps = won ? XL.runupValueBps(s.runupRung) : 0n;']]],
  ['M12 a power pellet advances the rung',
   [["s.pelletsEaten += 1;\n    if (s.pelletsLeftOnBoard > 0)",
     "s.pelletsEaten += 1;\n    if (kind === 'game' && s.rung + 1 < XL.capRung()) s.rung = XL.rungAfter(s.rung, XL.CLIMB);\n    if (s.pelletsLeftOnBoard > 0)"]]],
  /* M13's anchor is DISAMBIGUATED: the same guard line appears three times in
   * js/xlround.js (eatDot, eatPowerPellet, and a `return false` variant), and
   * String.replace takes the first — so the mutant named "a settled round can
   * still eat dots" was only ever eatDot's by luck of ordering. It now carries
   * the comment line above it, which is unique to eatDot. */
  ['M13 a settled round can still eat dots',
   [["    var kind = s.phase.kind;\n    if (kind !== 'runup' && kind !== 'game') return 'ignored';\n    var P = priv(s);",
     "    var kind = s.phase.kind;\n    if (kind === 'bet-entry') return 'ignored';\n    var P = priv(s);"]]],
  ['M14 grabRope tests only rope.dropped (the phase guard removed)',
   [[ROPE_LIVE_LINE, 'function ropeIsLive(s) { return s.rope.dropped; }']]],
  ['M15 a stall consumes the dot (the guard moved after the counters)',
   [["if (!tapeReady(P.tape.dot)) { topUp(P.tape.dot, P.seed); emit(s, { type: 'stall' }); return 'stall'; }\n\n    s.dotsEaten += 1;\n    s.dotsLeftOnBoard -= 1;",
     "s.dotsEaten += 1;\n    s.dotsLeftOnBoard -= 1;\n    if (!tapeReady(P.tape.dot)) { topUp(P.tape.dot, P.seed); emit(s, { type: 'stall' }); return 'stall'; }\n"]]],
  ['M16 the tape chains off the pace of eating (block-dependent draws)',
   [['tape.vals[(i - 1) & TAPE_MASK] = drawFromDigest(SYNC_DIGEST(SCRATCH));',
     'tape.vals[(i - 1) & TAPE_MASK] = (drawFromDigest(SYNC_DIGEST(SCRATCH)) ^ (tape.taken >>> 0)) >>> 0;']]],
  ['M17 every draw PAST the first 256-block has a top bit flipped',
   [['tape.vals[(i - 1) & TAPE_MASK] = drawFromDigest(SYNC_DIGEST(SCRATCH));',
     'tape.vals[(i - 1) & TAPE_MASK] = i > TAPE_BLOCK ? ((drawFromDigest(SYNC_DIGEST(SCRATCH)) ^ 0x40000000) >>> 0) : drawFromDigest(SYNC_DIGEST(SCRATCH));']]],
  ['M18 settle credits the balance twice',
   [['s.balanceLamports += payout;', 's.balanceLamports += payout; s.balanceLamports += payout;']]],
  ['M19 commit accepts a wager larger than the balance',
   [['s.wagerLamports >= MIN_WAGER && s.wagerLamports <= s.balanceLamports;',
     's.wagerLamports >= MIN_WAGER;']]],
  ['M20 settle double-credits ONLY on a rope grab, never on the cap',
   [['s.balanceLamports += payout;', 's.balanceLamports += cappedOut ? payout : payout * 2n;']]],
];

/** MY OWN probe, boiled down, run against one mutant. Returns the ids of the
 *  checks that went red. Every expectation here is a SPEC literal or a
 *  re-derivation, never a value read back off the module under test. */
async function veroCatch(src) {
  const red = [];
  let mod;
  try { mod = loadRound(src); } catch (e) { return ['LOAD/selfCheck']; }
  try { mod.__installSyncDigest(SHA); } catch (e) { return ['SEAM']; }
  const T = (id, fn) => { try { if (!fn()) red.push(id); } catch (e) { red.push(id + '!'); } };

  /* V1 the sealed tape: one money record per seed across 5 walking styles */
  T('V1-seal', () => {
    const rng = pcg32(0x5EA1, 0xC0DE);
    for (let i = 0; i < 25; i++) {
      const seed = seedFrom(rng);
      const base = drive(mod, seed, 'plain', { fakeBusts: true });
      for (const s of ['burst', 'queryall', 'grabevery', 'pellets']) {
        if (drive(mod, seed, s, { fakeBusts: true }).rec !== base.rec) return false;
      }
    }
    return true;
  });
  /* V2 fakes on == fakes off */
  T('V2-fake', () => {
    const rng = pcg32(0xFA4E, 0xB057);
    for (let i = 0; i < 40; i++) {
      const seed = seedFrom(rng);
      if (drive(mod, seed, 'plain', { fakeBusts: false, grabAtRung: 200 }).rec !==
          drive(mod, seed, 'plain', { fakeBusts: true, grabAtRung: 200 }).rec) return false;
    }
    return true;
  });
  /* V3 counters: dot cursor == dotsEaten (minus the sealed-death dot) + board invariant */
  T('V3-count', () => {
    const rng = pcg32(0xD07, 0xC0);
    for (let i = 0; i < 400; i++) {
      const st = mod.makeState(); st.fakeBusts = true;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 5000) {
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
        if (st.phase.kind === 'game' && st.rung >= 60) { mod.grabRope(st); break; }
      }
      if (st.phase.kind !== 'settled') continue;
      const o = st.outcome, sd = !o.survivedRunup && o.phaseAtSettle === 'runup';
      if (mod.tapeCursor(st, mod.TAG_DOT) !== o.dotsEaten - (sd ? 1 : 0)) return false;
      if (mod.tapeCursor(st, mod.TAG_SEAL) !== 2 || mod.tapeCursor(st, mod.TAG_ROPE) !== 1) return false;
      if (o.dotsEaten + st.dotsLeftOnBoard !== SPEC.boardDots * (o.boardsCleared + 1)) return false;
    }
    return true;
  });
  /* V4 the rope: never accepted outside the game phase, never under the stake,
   * earliest success is dot 40 */
  T('V4-rope', () => {
    const rng = pcg32(0x60DE, 0x11FE);
    let firstAccept = 0, accepted = 0;
    for (let i = 0; i < 20; i++) {
      const seed = seedFrom(rng);
      for (let d = 1; d <= 60; d++) {
        const st = mod.makeState(); st.fakeBusts = false;
        mod.commitSyncWithSeed(st, seed, CSV);
        let alive = true;
        for (let q = 0; q < d; q++) { const v = mod.eatDot(st); if (v === 'bust' || v === 'cap' || v === 'ignored') { alive = false; break; } }
        if (!alive) continue;
        const inGame = st.phase.kind === 'game';
        if (mod.grabRope(st)) {
          accepted++;
          if (!inGame) return false;
          if (st.outcome.payoutLamports < st.outcome.wagerLamports) return false;
          if (st.outcome.multiplierBps < SPEC.oneXBps) return false;
          if (!firstAccept) firstAccept = d;
        }
      }
    }
    return accepted > 0 && firstAccept === SPEC.runupRungs;
  });
  /* V5 no double settle */
  T('V5-double', () => {
    const rng = pcg32(0xD0B1, 0x5E77);
    for (let i = 0; i < 400; i++) {
      const st = mod.makeState(); st.fakeBusts = true;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 5000) {
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
        if (st.phase.kind === 'game' && st.rung >= 20) { mod.grabRope(st); break; }
      }
      if (st.phase.kind !== 'settled') continue;
      const bal = st.balanceLamports, out = st.outcome, h = st.history.length;
      for (let q = 0; q < 20; q++) { mod.grabRope(st); mod.eatDot(st); mod.eatPowerPellet(st); }
      if (st.balanceLamports !== bal || st.outcome !== out || st.history.length > h) return false;
    }
    return true;
  });
  /* V6 the rope falls on dot 10, stays, on one of the 154, uniformly */
  T('V6-drop', () => {
    const rng = pcg32(0x120D, 0xE), obs = new Float64Array(SPEC.ropeCells);
    const idx = new Map(); M.LEGAL_ROPE.forEach((c, i) => idx.set(c[0] + ':' + c[1], i));
    let reached = 0;
    for (let i = 0; i < 12000; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let g = 0, dropDot = 0, cell = null;
      while (st.phase.kind !== 'settled' && g++ < 200) {
        const before = st.rope.dropped;
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall' || v === 'bust' || v === 'cap') break;
        if (!before && st.rope.dropped) { dropDot = st.dotsEaten; cell = st.rope.cell.slice(); }
        else if (before && (st.rope.cell[0] !== cell[0] || st.rope.cell[1] !== cell[1])) return false;
        if (st.dotsEaten > 60) break;
      }
      if (!dropDot) continue;
      if (dropDot !== SPEC.ropeDropDot) return false;
      const k2 = idx.get(cell[0] + ':' + cell[1]);
      if (k2 === undefined) return false;
      if (SPEC.tunnelMouths.some((t) => t[0] === cell[0] && t[1] === cell[1])) return false;
      obs[k2]++; reached++;
    }
    if (reached < 1000) return false;
    let chi = 0; const e = reached / SPEC.ropeCells;
    for (let k2 = 0; k2 < obs.length; k2++) chi += (obs[k2] - e) * (obs[k2] - e) / e;
    return chi2pv(chi, SPEC.ropeCells - 1) > 0.0001;
  });
  /* V7 the sealed death fires on its dot, never later, and never pays */
  T('V7-death', () => {
    const rng = pcg32(0xDEAD, 0x5EA1);
    let dead = 0;
    for (let i = 0; i < 6000; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      /* RE-KEYED 2026-08-25: was st.sealed. The seal moved into a private
       * WeakMap; __privateSeam() is the harness door and it refuses where a
       * document exists. */
      const SL = mod.__privateSeam(st);
      const alive = SL.sealed.survivesRunup, dd = SL.sealed.deathDot;
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 3000) {
        if (mod.eatDot(st) === 'ignored') break;
        if (st.phase.kind === 'game') { mod.grabRope(st); break; }
      }
      if (st.phase.kind !== 'settled') return false;
      if (!alive) {
        dead++;
        if (st.outcome.phaseAtSettle !== 'runup') return false;
        if (st.outcome.dotsEaten !== dd) return false;
        if (st.outcome.payoutLamports !== 0n) return false;
      } else if (st.outcome.phaseAtSettle === 'runup') return false;
    }
    return dead > 100;
  });
  /* V8 the relight keeps the rung and refills to exactly 466 */
  T('V8-relight', () => {
    const rng = pcg32(0x4E11, 0x6471);
    let relights = 0;
    for (let i = 0; i < 1200; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let g = 0, cleared = 0;
      while (st.phase.kind !== 'settled' && g++ < 20000) {
        const rB = st.rung, bB = st.boardsCleared, lB = st.dotsLeftOnBoard, inG = st.phase.kind === 'game';
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
        if (st.boardsCleared === bB) continue;
        relights++;
        if (lB !== 1 || st.dotsLeftOnBoard !== SPEC.boardDots) return false;
        if (st.boardsCleared !== bB + 1) return false;
        if (inG) {
          const want = v === 'climb' ? X.rungAfter(rB, X.CLIMB) : v === 'tik' ? X.rungAfter(rB, X.CUT) : rB;
          if (st.rung !== want) return false;
        }
        if (++cleared >= 2) { mod.grabRope(st); break; }
      }
    }
    return relights > 50;
  });
  /* V9 a forced climb reaches the cap, pays exactly 5000.00x, and is terminal */
  T('V9-cap', () => {
    const forced = (buf) => {
      const out = new Uint8Array(32);
      if (buf.length !== SPEC.prfInputBytes) return out;
      /* RE-KEYED 2026-08-25. `off` was seedBytes + tagFieldBytes = 40, which
       * is now the TAG offset, and the tag was read from 32..35, which is now
       * the CLIENT SEED. Both silently: the tag decoded to '', every branch
       * fell through to v = 0, and the forced climb forced nothing. The V9
       * assertion below requires cappedOut, so an inert forcing is a red
       * rather than a quiet pass — but only because somebody checked. */
      const off = SPEC.counterOff;
      const i = ((buf[off] << 24) | (buf[off+1] << 16) | (buf[off+2] << 8) | buf[off+3]) >>> 0;
      let tag = '';
      for (let k = 0; k < SPEC.tagFieldBytes; k++) { const c = buf[SPEC.tagOff + k]; if (c !== 0) tag += String.fromCharCode(c); }
      let v = 0;
      if (tag === 'seal') v = 0xffffffff;
      else if (tag === 'dot') v = i <= SPEC.runupRungs ? 0x80000000 : 0x00000000;
      out[0] = v >>> 24 & 255; out[1] = v >>> 16 & 255; out[2] = v >>> 8 & 255; out[3] = v & 255;
      return out;
    };
    const fm = loadRound(src); fm.__installSyncDigest(forced);
    const st = fm.makeState(); st.fakeBusts = false;
    const wager = st.wagerLamports, bal0 = st.balanceLamports;
    fm.commitSyncWithSeed(st, new Uint8Array(32), CSV);
    let g = 0, v = '';
    while (st.phase.kind !== 'settled' && g++ < 40000) v = fm.eatDot(st);
    if (!st.outcome) return false;
    const o = st.outcome;
    if (v !== 'cap' || o.multiplierBps !== SPEC.maxWinBps || !o.cappedOut) return false;
    if (o.payoutLamports !== (wager * SPEC.maxWinBps) / SPEC.oneXBps) return false;
    if (st.balanceLamports !== bal0 - wager + o.payoutLamports) return false;
    const bal = st.balanceLamports, out = st.outcome;
    for (let q = 0; q < 25; q++) if (fm.eatDot(st) !== 'ignored') return false;
    if (fm.grabRope(st) !== false) return false;
    return st.balanceLamports === bal && st.outcome === out;
  });
  /* V10 RTP on a 2.85x stopping rule, sized to its own variance */
  T('V10-rtp', () => {
    const rng = pcg32(0x2851, 0x0), N = 60000;
    let sum = 0, sq = 0;
    for (let i = 0; i < N; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let g = 0;
      while (st.phase.kind !== 'settled' && g++ < 200000) {
        if (st.phase.kind === 'game' && st.rung >= 300) { mod.grabRope(st); break; }
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
      }
      const p = st.phase.kind === 'settled' ? Number(st.outcome.payoutLamports) / Number(st.outcome.wagerLamports) : 0;
      sum += p; sq += p * p;
    }
    const m = sum / N, sd = Math.sqrt(Math.max(0, sq / N - m * m)), ci = 3.29 * sd / Math.sqrt(N);
    return Math.abs(m - 0.96) <= ci;
  });
  /* V12 the relight counted by the BOARD, not by the counter under test. The
   * usual detector ("boardsCleared changed?") is blinded by any mutation to
   * boardsCleared itself; this one watches dotsLeftOnBoard jump UP. */
  T('V12-boards', () => {
    const rng = pcg32(0x4E11, 0x6472);
    let seen = 0;
    for (let i = 0; i < 900; i++) {
      const st = mod.makeState(); st.fakeBusts = false;
      mod.commitSyncWithSeed(st, seedFrom(rng), CSV);
      let g = 0, clears = 0;
      while (st.phase.kind !== 'settled' && g++ < 20000) {
        const lB = st.dotsLeftOnBoard, bB = st.boardsCleared, rB = st.rung;
        const v = mod.eatDot(st); if (v === 'ignored' || v === 'stall') break;
        if (st.dotsLeftOnBoard > lB) {
          clears++; seen++;
          if (lB !== 1 || st.dotsLeftOnBoard !== SPEC.boardDots) return false;
          if (st.boardsCleared !== bB + 1) return false;
          if (st.boardsCleared !== clears) return false;
          if (v === 'climb' && st.rung !== X.rungAfter(rB, X.CLIMB)) return false;
          if (v === 'tik' && st.rung !== X.rungAfter(rB, X.CUT)) return false;
        } else if (st.boardsCleared !== bB) return false;
        if (clears >= 3) { mod.grabRope(st); break; }
      }
    }
    return seen > 100;
  });
  /* V11 the async production path equals the sync seam — the STALL test */
  {
    let bad = 0;
    try {
      const A = loadRound(src);
      const rng = pcg32(0x57A1, 0x1BEE);
      for (let i = 0; i < 14; i++) {
        const seed = seedFrom(rng);
        const ref = drive(mod, seed, 'plain', { fakeBusts: true, grabAtRung: 1500 });
        const st = A.makeState(); st.fakeBusts = true;
        await A.commitWithSeed(st, seed, CSV);
        const path = []; let g = 0;
        while (st.phase.kind !== 'settled' && g++ < 400000) {
          const v = A.eatDot(st);
          if (v === 'stall') { await A.pumpTapes(st); continue; }
          if (v === 'ignored') break;
          path.push(step(A, st, v));
          if (st.phase.kind === 'game' && st.rung >= 1500) { A.grabRope(st); break; }
        }
        if (moneyRec(A, st, path) !== ref.rec) bad++;
      }
    } catch (e) { bad = -1; }
    if (bad !== 0) red.push('V11-async');
  }
  return red;
}

/* a chi-square p-value of my own — Wilson-Hilferty, deliberately NOT the gate's
 * incomplete gamma, so a bug in one cannot excuse the other */
function chi2pv(chi, df) {
  const z = (Math.cbrt(chi / df) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  return 0.5 * erfc(z / Math.SQRT2);
}
function erfc(x) {
  const t = 1 / (1 + 0.5 * Math.abs(x));
  const y = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
    t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? y : 2 - y;
}


async function partE() {
  say('\n===== PART E . WRITING 16 MUTANTS + RUNNING MY OWN PROBE ON EACH =====\n');
  mkdirSync('output/vero-xlround', { recursive: true });
  const manifest = [];
  const lo = Number(process.argv[3] || 1), hi = Number(process.argv[4] || MUTANTS.length);
  for (let i = lo - 1; i < hi; i++) {
    const [name, edits] = MUTANTS[i];
    const id = 'M' + String(i + 1).padStart(2, '0');
    let src;
    try { src = mutateSrc(XLROUND_SRC, edits); }
    catch (e) { say('  ' + id + '  EDIT DID NOT APPLY: ' + e.message); manifest.push({ id, name, file: null }); continue; }
    const file = 'output/vero-xlround/mut-' + id + '.js';
    writeFileSync(file, src);
    manifest.push({ id, name, file, bytesDelta: src.length - XLROUND_SRC.length });
    /* MY OWN probe, boiled down, against this mutant */
    const caught = await veroCatch(src);
    manifest[manifest.length - 1].vero = caught;
    say('  ' + id + '  ' + name);
    say('        verifier probe: ' + (caught.length ? 'CAUGHT by ' + caught.join(',') : 'WALKED PAST'));
  }
  writeFileSync('output/vero-xlround/manifest-' + lo + '-' + hi + '.json', JSON.stringify(manifest, null, 1));
  say('\n  manifest -> output/vero-xlround/manifest.json');
}

/* ════════════════════════════════════════════════════════════════════════════
 * PART A0 — THE TWO THINGS THAT MAKE EVERY OTHER CHECK IN THIS FILE REAL
 * ══════════════════════════════════════════════════════════════════════════ */
function partA0() {
  say('\n===== PART A0 . THE SPEC, AND THE ANCHORS =====\n');

  /* A0a — DOES THE PUBLISHED SPEC STILL DESCRIBE THE IMPLEMENTED DERIVATION?
   *
   * This whole file's contract is that SPEC is transcribed from
   * docs/SPEC-XL-ROUND.md and never read off the module. So when the module
   * changed its PRF input on 2026-08-25 and the document did not, this probe
   * could not simply adopt the new number — that would be the verifier taking
   * the maker's word for the one thing it exists to check independently.
   *
   * The layout constants in SPEC are therefore an explicit, attributed
   * AMENDMENT, and this assertion is the flag on it: the document must name the
   * client seed. It is RED until docs/SPEC-XL-ROUND.md is updated.
   *
   * WHY THAT IS WORTH A RED RATHER THAN A NOTE. The spec is what an outside
   * verifier builds from. Built from the text as it stands, they lay out
   * seed || tag || counter, 44 bytes, hash it, reproduce NOTHING, and conclude
   * the receipts are forged. A provably-fair scheme whose published derivation
   * is not its implemented derivation is not provably fair, no matter how
   * correct the implementation is — and this one IS correct. The defect is one
   * line of documentation, and it is a real defect, so it gets a real red. */
  const specSrc = readFileSync('docs/SPEC-XL-ROUND.md', 'utf8');
  const namesClientSeed = /clientSeed|client seed/i.test(specSrc);
  const line85 = specSrc.includes(SPEC.specLine85);
  ok('A0a docs/SPEC-XL-ROUND.md describes the derivation the module implements (the client seed is IN the spec)',
     namesClientSeed && !line85,
     'the spec mentions a client seed: ' + namesClientSeed +
     ';  it still prescribes ' + JSON.stringify(SPEC.specLine85) + ': ' + line85 +
     '\n         THE MODULE IMPLEMENTS: SHA-256(serverSeed(32) || clientSeed(8) || tag(8) || counter(4)) = ' +
     M.PRF_INPUT_BYTES + ' bytes, offsets ' + M.CLIENT_SEED_OFF + '/' + M.TAG_OFF + '/' + M.COUNTER_OFF +
     '\n         THE SPEC PRESCRIBES:   SHA-256(seed || tag || counter) = ' +
     (SPEC.seedBytes + SPEC.tagFieldBytes + SPEC.counterBytes) + ' bytes' +
     '\n         The module is RIGHT and the document is STALE. The fix is one line of docs/SPEC-XL-ROUND.md:' +
     '\n           replace  crypto.subtle.digest(\'SHA-256\', seed || tag || counter)' +
     '\n           with     crypto.subtle.digest(\'SHA-256\', serverSeed || clientSeed || tag || counter)' +
     '\n         and state the widths: serverSeed 32, clientSeed 8 (fixed-width, ALWAYS present, refused at any other' +
     '\n         length), tag 8 zero-padded, counter 4 big-endian. The client-seed field must be documented as' +
     '\n         fixed-width, because that is what keeps the tag at a constant offset so prf("do",11) cannot alias' +
     '\n         prf("do1",1).');

  /* A0b — the module's layout matches the AMENDED spec, byte for byte, on a
   * NON-ZERO client seed. On an all-zero one this passes against a module that
   * has no client-seed field at all. */
  {
    const b = M.prfInput(new Uint8Array(SPEC.seedBytes), CSV, 'dot', 258);
    let csOk = true;
    for (let k = 0; k < SPEC.clientSeedBytes; k++) if (b[SPEC.clientSeedOff + k] !== CSV[k]) csOk = false;
    const tag = String.fromCharCode(b[SPEC.tagOff], b[SPEC.tagOff + 1], b[SPEC.tagOff + 2]);
    const o = SPEC.counterOff;
    const ctr = ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
    let refused = 0;
    for (const bad of [null, undefined, new Uint8Array(0), new Uint8Array(7), new Uint8Array(9)]) {
      try { M.prfInput(new Uint8Array(SPEC.seedBytes), bad, 'dot', 1); } catch (e) { refused++; }
    }
    ok('A0b the PRF input is the AMENDED layout: ' + SPEC.prfInputBytes + ' bytes, client seed at ' + SPEC.clientSeedOff +
       ', tag at ' + SPEC.tagOff + ', counter at ' + SPEC.counterOff + ', and a wrong-length client seed is REFUSED',
       b.length === SPEC.prfInputBytes && csOk && tag === 'dot' && ctr === 258 && refused === 5,
       'length ' + b.length + ', client seed lands at its own offset: ' + csOk + ', tag decodes to "' + tag +
       '", counter decodes to ' + ctr + ', ' + refused + '/5 wrong-length client seeds refused (not padded, not truncated)');
  }

  /* A0c — EVERY MUTATION ANCHOR STILL APPLIES, EXACTLY ONCE.
   *
   * The sweep in part E is this probe's only real teeth against a module that
   * looks right. It writes 20 mutants and re-runs a boiled-down probe on each.
   * On 2026-08-25 FIVE of those anchors had stopped matching js/xlround.js —
   * s.sealed -> P.sealed, s.tape -> P.tape, s.seed -> P.seed, and a reshaped
   * pellet branch — and a sixth matched THREE places, so String.replace was
   * silently mutating whichever came first rather than the function the mutant
   * is named after. partE printed "EDIT DID NOT APPLY" and exited 0.
   *
   * A sweep that reports twenty controls and runs fifteen is worse than no
   * sweep. This runs under 'all', not only inside the slow sweep, so the rot is
   * caught by the cheap run. EXACTLY ONCE matters as much as AT LEAST ONCE: an
   * ambiguous anchor is a mutant nobody can name. */
  {
    const stale = [], ambiguous = [];
    MUTANTS.forEach(([name, edits], i) => {
      const id = 'M' + String(i + 1).padStart(2, '0');
      for (const [from] of edits) {
        const n = XLROUND_SRC.split(from).length - 1;
        if (n === 0) stale.push(id + ' (' + name.slice(4, 44) + ')');
        else if (n > 1) ambiguous.push(id + ' x' + n);
      }
    });
    ok('A0c all ' + MUTANTS.length + ' mutation anchors still match js/xlround.js EXACTLY ONCE',
       stale.length === 0 && ambiguous.length === 0,
       stale.length + ' stale, ' + ambiguous.length + ' ambiguous' +
       (stale.length ? '\n         STALE (match nothing — the mutant cannot be built, so the control is dead): ' + stale.join(', ') : '') +
       (ambiguous.length ? '\n         AMBIGUOUS (match more than once — String.replace takes the first, which may not be the site the mutant is named after): ' + ambiguous.join(', ') : ''));
  }
}

/* ════════════════════════════════════════════════════════════════════════════
 * MAIN
 * ══════════════════════════════════════════════════════════════════════════ */
const PART = (process.argv[2] || 'all').toLowerCase();
const SC = Number(process.argv[3] || 1);
say('VEROTTY probe of js/xlround.js  ·  part=' + PART + '  scale=' + SC);

if (PART === 'all' || PART === 'a' || PART === '0') { partA0(); }
if (PART === 'all' || PART === 'a') { partA(Math.round(200 * SC)); partA4(); }
if (PART === 'all' || PART === 'b') { partB(Math.round(300 * SC)); }
if (PART === 'all' || PART === 'c') { partC(Math.round(120 * SC)); partC5(); partC6(); }
if (PART === 'all' || PART === 'd') { await partD(Math.round(12 * SC)); }
if (PART === 'all' || PART === 'g') { partG(); }
if (PART === 'e') { await partE(); }

say('');
if (fails) { say('  ' + fails + ' OF ' + checks + ' CHECKS FAILED:'); for (const f of findings) say('   - ' + f); }
else say('  all ' + checks + ' verifier checks green');
process.exit(fails ? 1 : 0);
