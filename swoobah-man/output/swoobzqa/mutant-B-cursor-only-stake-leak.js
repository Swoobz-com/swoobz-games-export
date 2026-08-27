/* Swoobah Man XL — THE ROUND. window.SwoobahXLRound
 *
 * The sibling of js/round.js for Tim's 57x29 board. Same shape: a Phase union,
 * an Outcome, a provably-fair commitment published before the round runs, a
 * listener list the UI subscribes to. It never computes a payout itself — that
 * is SwoobahXL's job (js/xlmath.js, settled and gated, not touched here).
 *
 * It owns the round state machine and NOTHING else. It does not draw, it does
 * not know where the player is standing, it does not own the maze. It is handed
 * "a dot was eaten" and it answers what that dot did.
 *
 * ── ⚠ WHAT IS MOCKED HERE, AND MUST MOVE SERVER-SIDE BEFORE REAL MONEY ─────
 *
 * This module is a MOCK of a server-authoritative round, in the same sense as
 * js/round.js, and the same four things are missing. Saying so out loud is the
 * point: a commit-reveal scheme that LOOKS complete is worse than one that is
 * visibly a stub, because nobody audits what already appears to be finished.
 *
 *   • THE SERVER SEED IS MINTED IN THE BROWSER. commit() calls
 *     crypto.getRandomValues on the client, so the commitment is one the client
 *     makes to itself. It proves the round was not re-rolled AFTER the walk
 *     began; it proves nothing about who chose the seed. An RGS mints the seed,
 *     publishes SHA-256 of it, and reveals it at settle.
 *
 *   • THE CLIENT SEED IS ALSO MINTED HERE, AND IT IS NOW REALLY MIXED IN.
 *     u(i) hashes serverSeed ‖ clientSeed ‖ tag ‖ i, so a different client seed
 *     is a different round on the same server seed. That is the whole reason a
 *     client seed exists: it stops the operator grinding serverSeed candidates
 *     BEFORE publishing the hash, because at grinding time the client seed is
 *     not yet known. Until the client actually supplies it — a browser minting
 *     both halves supplies nothing — the protection is structural, not real.
 *     A PUBLISHED-BUT-UNUSED CLIENT SEED IS WORSE THAN NO CLIENT SEED: it looks
 *     like the protection is there. It reached no derivation until 2026-08-25;
 *     three different client seeds on one server seed produced three identical
 *     outcomes. They now diverge, and _qa-xl-round.mjs 1i measures it.
 *
 *   • NOTHING IS PERSISTED, so there is no round recovery. Close the tab
 *     mid-round and the stake is gone with no settlement and no reveal. An RGS
 *     owns the round record and can replay it.
 *
 *   • THE BALANCE IS LOCAL. It is a number in this file.
 *
 * Every one of those is an RGS job. See docs/00-framework-audit.md section 3.
 *
 * ── THE SEALED TAPE — the load-bearing requirement ──────────────────────────
 *
 *   At bet acceptance the entire round is decided. Nothing after that may
 *   consult the player's position, direction, speed, or any input other than
 *   "eat a dot" and "grab the rope".
 *
 * js/round.js can seal a whole round in a single 32-bit draw, because there the
 * outcome IS one number. Here the round can run to rung 2438 through thousands
 * of dots across five relit boards, so a pre-generated array is not an option.
 * The tape is instead a COUNTER-BASED DETERMINISTIC STREAM:
 *
 *     u(i) = first four bytes, big-endian, of
 *            SHA-256( serverSeed(32) || clientSeed(8) ||
 *                     tag(8, zero-padded) || i(4, big-endian) )
 *
 * with `i` the stream's own counter — 1 for the first draw, 2 for the second —
 * advancing ONLY when that stream is consumed. Never on a frame, never on a
 * step, never on a turn. The whole tape is therefore a pure function of the
 * serverSeed and the clientSeed, both fixed and committed to before the player
 * moves a pixel, and the walking is the reveal. Four streams exist,
 * domain-separated so that one can never alias another:
 *
 *     "seal"  the run-up coin (draw 1) and the run-up death dot (draw 2)
 *     "dot"   the per-dot outcome, run-up monsters and game phase alike
 *     "rope"  where the rope falls (draw 1)
 *     "fake"  the fake-bust schedule — PRESENTATION ONLY
 *
 * The tag field is a FIXED EIGHT BYTES, zero-padded. Variable-length tags would
 * put the counter at a different offset per stream, and then some tag||counter
 * could be read as another tag||counter — a two-stream collision that no amount
 * of Monte Carlo would ever surface. Fixed width makes the input grammar
 * unambiguous by construction. THE CLIENT SEED FIELD IS FIXED-WIDTH FOR THE
 * SAME REASON: eight bytes, always present, always at offset 32, so adding it
 * cannot reintroduce the ambiguity the tag field exists to remove.
 *
 * ── THE TAPE AND THE SEAL ARE NOT ON THE STATE OBJECT ───────────────────────
 *
 * The state a caller holds carries the phase, the meter, the board and the
 * balance. It does NOT carry the server seed, the derived draws, or the sealed
 * decisions — those live in a module-private WeakMap keyed on the state, and
 * there is no public path to them while the round is running.
 *
 * That is not tidiness, it is the fake Buster. A round is decided at accept, so
 * anything that exposes the seal mid-round hands the player the answer: with
 * `sealed` and the seed on the state, 28 of 28 fake Busters were predicted
 * before they were drawn and 40 of 40 rounds were solved from mid-round state.
 * A fake that can be recognised is not a scare, it is a countdown — and the
 * real Buster stops being frightening the moment its twin is legible.
 *
 * So: the HASH is published at accept (that is the commitment), and the SEED is
 * published in settle() and nowhere earlier, exactly as js/round.js does it.
 * The sealed decisions appear in the outcome record, which only exists once the
 * round is over. The one way in is __privateSeam(), which refuses to exist
 * where a document does — the same guard the digest seam uses, for the same
 * reason: a harness may look inside, a shipped page may not.
 *
 * crypto.subtle.digest is async and eatDot's caller is a frame loop, so eatDot
 * MUST be synchronous. The tape therefore pre-derives in blocks and refills
 * ahead of need; a draw that has not landed yet makes eatDot return 'stall'
 * WITHOUT consuming the dot or advancing one counter — fail closed, retry next
 * frame, no money moves. In practice a refill is a millisecond and a player
 * eats a handful of dots a second, so a stall is a safety net, not a mechanism.
 *
 * ── THE THREE RULINGS THIS FILE IMPLEMENTS (Tim, 2026-08-24) ────────────────
 *
 *   THE RELIGHT   a cleared board lights up again and YOU KEEP YOUR MULTIPLIER.
 *                 The round does not end on board-clear. It is the only source
 *                 of ceiling left, and it is what makes the 5000x cap at rung
 *                 2438 (about 5.7 boards) genuinely reachable.
 *
 *   THE ROPE      falls on dot 10 and stays, but does NOT take you until the
 *                 meter reads at least 1.00x. You see it early and can position
 *                 yourself; it goes live when you are whole. The earliest
 *                 cash-out is your stake back, never a loss — exactly what
 *                 crash does. The dot-10 0.23x trap is closed.
 *
 *   THE POSITION  uniform over the 154 legal ring cells, drawn from the tape.
 *
 * ── Domain A rules (mirrored from js/math.js and js/xlmath.js) ──────────────
 *   • NO IEEE-754 floats anywhere in the payout or resolution path. BigInt.
 *   • Floor-toward-zero (house-favoured) at settlement — SwoobahXL does it.
 *   • Fail-closed on out-of-range input.
 *   • Load-time self-check throws on drift.
 *
 * ── RG-C5 ──────────────────────────────────────────────────────────────────
 * Every timing, rate and threshold below is a module constant. No function in
 * the money path takes a parameter derived from balance, stake, streak, session
 * length or time of day; the state object carries the balance, but nothing
 * reads it except the wager bounds check at commit and the credit at settle.
 * Two rounds off the same serverSeed with different wagers walk an identical
 * path and differ only by the linear scale of the payout — measured, not
 * claimed, in _qa-xl-round.mjs.
 */
(function (root) {
  'use strict';

  var XL = root.SwoobahXL;
  if (!XL) throw new Error('swoobah-xlround: js/xlmath.js must load first');

  /* ─────────────────────────────────────────────────────────────────────────
   * MONEY + SESSION CONSTANTS — mirrored from js/round.js so the two games
   * read the same at the bet entry, even though they share no code.
   * ───────────────────────────────────────────────────────────────────────── */

  var INITIAL_BALANCE = 1000000000n;      // 1000.00 — mock, same as the Originals
  var DEFAULT_WAGER = 10000000n;          // 10.00
  var MIN_WAGER = 1000000n;               // 1.00
  var WAGER_PRESETS = [1000000n, 5000000n, 10000000n, 25000000n, 100000000n];
  var MAX_HISTORY = 12;

  /* ─────────────────────────────────────────────────────────────────────────
   * THE BOARD
   * `counts` in characterpacman/route-xl-tim-57x29.json says dots 466, power 4.
   * A POWER PELLET IS NOT A RUNG: eating one fires the (still unspecified)
   * bonus and does not move the ladder, so SESSION 21's arithmetic — 466 rungs
   * a board, 40 of them the run-up on board one — stands unchanged.
   * ───────────────────────────────────────────────────────────────────────── */

  var BOARD_DOTS = 466;
  var BOARD_POWER = 4;
  var GRID_COLS = 57, GRID_ROWS = 29;

  /* The six border cells of the movement grid that are themselves LANES: the
   * tunnel mouths. They are lanes, so they were never rope candidates — the
   * "free escape from inside the tunnel" cannot occur and needs no exclusion
   * rule. (HANDOFF section 7 says four, in the 40x22 stone space; that key is
   * the wrong coordinate system. These six are measured in the 57x29 movement
   * space, which is the space the rope lives in.) */
  var TUNNEL_MOUTHS = [[0, 13], [56, 13], [0, 14], [56, 14], [0, 15], [56, 15]];

  /* THE 154 LEGAL ROPE POSITIONS, in row-major order.
   *
   * A legal rope cell is a border cell of the 57x29 movement grid that is NOT
   * itself a lane and touches EXACTLY ONE lane cell — the cell the player
   * stands on to grab it. "Exactly one" is what makes the rope unambiguous:
   * one rope, one place to stand. It also drops the four cells beside the
   * tunnel mouths, which touch two lanes.
   *
   * 55 on row 0, 55 on row 28, 22 on column 0, 22 on column 56. Every one of
   * the 154 grab cells carries a dot or a power pellet, so the rope always
   * falls somewhere the player already has a reason to walk.
   *
   * The list is a literal because this module must stay self-contained and
   * synchronous — it cannot fetch the route JSON. _qa-xl-round.mjs re-derives
   * the list straight from Tim's map with its own code and compares it to this
   * array element by element, so a map edit that moves the ring turns the gate
   * red instead of silently hanging the rope in a wall. */
  var LEGAL_ROPE = [
    [1,0], [2,0], [3,0], [4,0], [5,0], [6,0], [7,0], [8,0],
    [9,0], [10,0], [11,0], [12,0], [13,0], [14,0], [15,0], [16,0],
    [17,0], [18,0], [19,0], [20,0], [21,0], [22,0], [23,0], [24,0],
    [25,0], [26,0], [27,0], [28,0], [29,0], [30,0], [31,0], [32,0],
    [33,0], [34,0], [35,0], [36,0], [37,0], [38,0], [39,0], [40,0],
    [41,0], [42,0], [43,0], [44,0], [45,0], [46,0], [47,0], [48,0],
    [49,0], [50,0], [51,0], [52,0], [53,0], [54,0], [55,0], [0,1],
    [56,1], [0,2], [56,2], [0,3], [56,3], [0,4], [56,4], [0,5],
    [56,5], [0,6], [56,6], [0,7], [56,7], [0,8], [56,8], [0,9],
    [56,9], [0,10], [56,10], [0,11], [56,11], [0,17], [56,17], [0,18],
    [56,18], [0,19], [56,19], [0,20], [56,20], [0,21], [56,21], [0,22],
    [56,22], [0,23], [56,23], [0,24], [56,24], [0,25], [56,25], [0,26],
    [56,26], [0,27], [56,27], [1,28], [2,28], [3,28], [4,28], [5,28],
    [6,28], [7,28], [8,28], [9,28], [10,28], [11,28], [12,28], [13,28],
    [14,28], [15,28], [16,28], [17,28], [18,28], [19,28], [20,28], [21,28],
    [22,28], [23,28], [24,28], [25,28], [26,28], [27,28], [28,28], [29,28],
    [30,28], [31,28], [32,28], [33,28], [34,28], [35,28], [36,28], [37,28],
    [38,28], [39,28], [40,28], [41,28], [42,28], [43,28], [44,28], [45,28],
    [46,28], [47,28], [48,28], [49,28], [50,28], [51,28], [52,28], [53,28],
    [54,28], [55,28]
  ];
  var ROPE_CELLS = BigInt(LEGAL_ROPE.length);      // 154n

  /* THE FAKE BUSTS — presentation only, on their own stream and counter.
   * One scare per fifty dots: about nine a round against 0.6 real ones. */
  var FAKE_BUST_NUM = 2n, FAKE_BUST_DEN = 100n;

  /* ─────────────────────────────────────────────────────────────────────────
   * THE TAPE
   * ───────────────────────────────────────────────────────────────────────── */

  var TAG_SEAL = 'seal', TAG_DOT = 'dot', TAG_ROPE = 'rope', TAG_FAKE = 'fake';
  var TAG_FIELD_BYTES = 8;                // fixed-width, zero-padded
  var SEED_BYTES = 32;
  var CLIENT_SEED_BYTES = 8;              // fixed-width, always present
  var COUNTER_BYTES = 4;
  var PRF_INPUT_BYTES = SEED_BYTES + CLIENT_SEED_BYTES + TAG_FIELD_BYTES + COUNTER_BYTES;   // 52
  var CLIENT_SEED_OFF = SEED_BYTES;                         // 32
  var TAG_OFF = SEED_BYTES + CLIENT_SEED_BYTES;             // 40
  var COUNTER_OFF = TAG_OFF + TAG_FIELD_BYTES;              // 48

  var TAPE_BLOCK = 256;                   // draws derived per refill
  var TAPE_REFILL_AT = 64;                // refill once this few remain
  var TAPE_WINDOW = 512;                  // ring capacity, a power of two
  var TAPE_MASK = TAPE_WINDOW - 1;

  /* One scratch buffer for the synchronous path so a hot loop allocates
   * nothing. The seed, the client seed and the tag only get rewritten when they
   * change, and each is checked independently: the three fields sit at fixed
   * offsets, so rewriting one cannot disturb another. */
  var SCRATCH = new Uint8Array(PRF_INPUT_BYTES);
  var SCRATCH_SEED = null, SCRATCH_CS = null, SCRATCH_TAG = null;

  /* The scratch buffer is keyed on the seed's IDENTITY, so two live rounds can
   * be driven alternately without corrupting each other (the gate proves that).
   * The one thing a caller must not do is MUTATE a seed buffer a round is still
   * holding; newTapes() drops the cache at every accept so reusing the same
   * buffer between rounds is safe. Each tape carries the round's client seed,
   * because the client seed is part of every draw's input and two live rounds
   * do not share one. */
  function newTapes(clientSeed) {
    SCRATCH_SEED = null; SCRATCH_CS = null; SCRATCH_TAG = null;
    return {
      seal: makeTape(TAG_SEAL, clientSeed), dot: makeTape(TAG_DOT, clientSeed),
      rope: makeTape(TAG_ROPE, clientSeed), fake: makeTape(TAG_FAKE, clientSeed),
    };
  }

  /**
   * HARNESS SEAM — a synchronous SHA-256.
   *
   * The browser has only the async crypto.subtle, so the shipped path derives
   * in blocks and awaits. Node has a synchronous SHA-256, and a 300k-round
   * battery that had to await a hundred million promises would not be a
   * battery. Installing one lets the gate drive THIS module's real state
   * machine, real counters and real settlement without the async pump.
   *
   * It is a digest, not a rate and not a rule: nothing about the round changes
   * except when the bytes arrive. _qa-xl-round.mjs proves that twice over — the
   * installed digest is byte-identical to crypto.subtle on thousands of inputs,
   * and rounds played through the async path and the sync path off the same
   * serverSeed come out byte-identical.
   *
   * It refuses to install where a document exists, so the shipped game cannot
   * be running on anything but the real thing.
   */
  var SYNC_DIGEST = null;
  function __installSyncDigest(fn) {
    if (root && root.document) throw new Error('swoobah-xlround: no digest seam in a browser');
    if (typeof fn !== 'function') throw new Error('swoobah-xlround: sync digest must be a function');
    SYNC_DIGEST = fn;
  }
  function __clearSyncDigest() { SYNC_DIGEST = null; }
  function __syncDigestInstalled() { return !!SYNC_DIGEST; }

  function tagBytesInto(buf, off, tag) {
    if (tag.length > TAG_FIELD_BYTES) throw new Error('swoobah-xlround: tag too long');
    for (var i = 0; i < TAG_FIELD_BYTES; i++) {
      buf[off + i] = i < tag.length ? tag.charCodeAt(i) : 0;
    }
  }

  /** A client seed is EIGHT BYTES, always. Fail closed on anything else rather
   *  than padding or truncating: a silently-resized client seed is a silently
   *  different stream, and the one thing this field exists to do is be
   *  unforgeable after the fact. */
  function checkClientSeed(cs) {
    if (!(cs && cs.length === CLIENT_SEED_BYTES)) {
      throw new Error('swoobah-xlround: the client seed must be ' + CLIENT_SEED_BYTES + ' bytes');
    }
    return cs;
  }

  /** The exact bytes hashed for draw `i` of `tag`. Exposed so a verifier can
   *  hash them itself and check the tape against its own SHA-256.
   *
   *  THE CLIENT SEED IS A PARAMETER, and it was not one until 2026-08-25. Its
   *  absence was the whole defect: the value was minted, published in `audit`
   *  and displayed, and then reached no derivation at all — decoration that
   *  reads as a guarantee. */
  function prfInput(seedBytes, clientSeed, tag, i) {
    if (!(seedBytes && seedBytes.length === SEED_BYTES)) throw new Error('swoobah-xlround: bad seed');
    checkClientSeed(clientSeed);
    if (!Number.isInteger(i) || i < 1 || i > 0xffffffff) throw new Error('swoobah-xlround: draw index out of range');
    var buf = new Uint8Array(PRF_INPUT_BYTES);
    buf.set(seedBytes, 0);
    buf.set(clientSeed, CLIENT_SEED_OFF);
    tagBytesInto(buf, TAG_OFF, tag);
    var o = COUNTER_OFF;
    buf[o] = (i >>> 24) & 255; buf[o + 1] = (i >>> 16) & 255;
    buf[o + 2] = (i >>> 8) & 255; buf[o + 3] = i & 255;
    return buf;
  }

  /** The draw itself: the first four bytes of the digest, big-endian. */
  function drawFromDigest(d) {
    return (((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0);
  }

  function makeTape(tag, clientSeed) {
    return {
      tag: tag,
      cs: checkClientSeed(clientSeed),     // this round's client seed, in every draw
      taken: 0,                           // draws the round has consumed
      ready: 0,                           // draws that have landed
      vals: new Uint32Array(TAPE_WINDOW),
      pending: false,
      /* "seal" and "rope" have exactly two draws and one draw in the whole
       * round. Closing them at accept stops the refill machinery deriving 512
       * digests nobody will ever read. */
      closed: false,
    };
  }

  /** Derive `n` more draws with the installed synchronous digest. */
  function fillSync(tape, seedBytes, n) {
    if (SCRATCH_SEED !== seedBytes) { SCRATCH.set(seedBytes, 0); SCRATCH_SEED = seedBytes; SCRATCH_CS = null; SCRATCH_TAG = null; }
    if (SCRATCH_CS !== tape.cs) { SCRATCH.set(tape.cs, CLIENT_SEED_OFF); SCRATCH_CS = tape.cs; }
    if (SCRATCH_TAG !== tape.tag) { tagBytesInto(SCRATCH, TAG_OFF, tape.tag); SCRATCH_TAG = tape.tag; }
    var o = COUNTER_OFF;
    for (var k = 0; k < n; k++) {
      if (tape.ready - tape.taken >= TAPE_WINDOW) return;       // the ring is full
      var i = tape.ready + 1;
      SCRATCH[o] = (i >>> 24) & 255; SCRATCH[o + 1] = (i >>> 16) & 255;
      SCRATCH[o + 2] = (i >>> 8) & 255; SCRATCH[o + 3] = i & 255;
      tape.vals[(i - 1) & TAPE_MASK] = drawFromDigest(SYNC_DIGEST(SCRATCH));
      tape.ready = i;
    }
  }

  /** Derive `n` more draws through crypto.subtle — the shipped path. */
  function fillAsync(tape, seedBytes, n) {
    var want = Math.min(n, TAPE_WINDOW - (tape.ready - tape.taken));
    if (want <= 0) return Promise.resolve();
    var base = tape.ready, jobs = [];
    for (var k = 1; k <= want; k++) {
      jobs.push(crypto.subtle.digest('SHA-256', prfInput(seedBytes, tape.cs, tape.tag, base + k)));
    }
    return Promise.all(jobs).then(function (digests) {
      /* Only extend the tape if nothing else moved it meanwhile: `ready` is the
       * single writer of record and a late block must never rewrite a draw the
       * round has already consumed. */
      if (tape.ready !== base) return;
      for (var j = 0; j < digests.length; j++) {
        var i = base + j + 1;
        tape.vals[(i - 1) & TAPE_MASK] = drawFromDigest(new Uint8Array(digests[j]));
      }
      tape.ready = base + digests.length;
    });
  }

  function fill(tape, seedBytes, n) {
    if (SYNC_DIGEST) { fillSync(tape, seedBytes, n); return Promise.resolve(); }
    return fillAsync(tape, seedBytes, n);
  }

  /** Keep the tape topped up without blocking the frame that asked. */
  function topUp(tape, seedBytes) {
    if (tape.closed) return;
    if (tape.ready - tape.taken >= TAPE_REFILL_AT) return;
    if (SYNC_DIGEST) { fillSync(tape, seedBytes, TAPE_BLOCK); return; }
    if (tape.pending) return;
    tape.pending = true;
    fillAsync(tape, seedBytes, TAPE_BLOCK).then(function () { tape.pending = false; },
                                                function () { tape.pending = false; });
  }

  function tapeReady(tape) { return tape.ready > tape.taken; }

  /**
   * Consume ONE draw. Returns a BigInt in [0, 2^32) — the band every SwoobahXL
   * entry point fails closed on — or null if the tape has not caught up.
   * THIS is the only place a counter advances.
   */
  function tapeTake(tape, seedBytes) {
    if (tape.taken >= tape.ready) {
      if (!SYNC_DIGEST) return null;
      fillSync(tape, seedBytes, TAPE_BLOCK);
      if (tape.taken >= tape.ready) return null;
    }
    tape.taken += 1;
    var u = BigInt(tape.vals[(tape.taken - 1) & TAPE_MASK]);
    topUp(tape, seedBytes);
    return u;
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * STATE
   * ───────────────────────────────────────────────────────────────────────── */

  /** Phase union — the same discriminated-union shape as js/round.js.
   *  { kind:'bet-entry' } | { kind:'runup' } | { kind:'game' } | { kind:'settled', outcome } */

  /* ── THE PRIVATE HALF OF A ROUND ──────────────────────────────────────────
   *
   * The seed, the client seed, the derived tape and the sealed decisions are
   * held HERE, keyed on the state object, and never on the state object. See
   * the header: with them in public view the fake Buster is readable a frame
   * after it spawns and the whole round is solvable from mid-round state.
   *
   * A WeakMap and not a Symbol or an underscore field: both of those are
   * enumerable-adjacent and both are reachable from a devtools console with two
   * keystrokes. This is not.
   *
   * `sealed` is a fresh object per state, so nothing is shared between two live
   * rounds, and it is replaced (not mutated) at every accept. */
  var PRIVATE = new WeakMap();

  function freshSealed() { return { survivesRunup: false, deathDot: 0, ropeCell: null }; }

  /** The private record of a state, or a throw. Every money-path read of the
   *  seed or the seal goes through here. */
  function priv(s) {
    var p = PRIVATE.get(s);
    if (!p) throw new Error('swoobah-xlround: not a round state made by makeState()');
    return p;
  }

  function makeState() {
    var s = {
      phase: { kind: 'bet-entry' },
      balanceLamports: INITIAL_BALANCE,
      wagerLamports: DEFAULT_WAGER,

      dotsEaten: 0,                       // total dots consumed this round
      /* TWO PELLET COUNTERS, AND THE DIFFERENCE MATTERS.
       * `pelletsEaten` is the ROUND's lifetime count and it does not reset on a
       * relight, so after one relit board it can read 5 while the board in
       * front of the player holds 4. Rendering "pelletsEaten / BOARD_POWER"
       * off it prints 5/4. `pelletsEatenThisBoard` is the one a board readout
       * wants; it is reset by the relight, alongside pelletsLeftOnBoard, and
       * the two always sum to BOARD_POWER. */
      pelletsEaten: 0,                    // power pellets this ROUND — never a rung
      pelletsEatenThisBoard: 0,           // power pellets on the CURRENT board
      runupRung: 0,                       // 0..40, meaningful in 'runup'
      rung: 0,                            // ladder rung, meaningful in 'game'; 0 IS 1.00x
      boardsCleared: 0,                   // the relight counter
      dotsLeftOnBoard: BOARD_DOTS,
      pelletsLeftOnBoard: BOARD_POWER,

      /* `rope.live` IS DISPLAY ONLY — written here and in eatDotRunup, and read
       * by NOTHING in the money path. ropeIsLive() recomputes the answer from
       * the phase every time it is asked, and grabRope() calls ropeIsLive().
       * It exists so the render layer can tint the rope without asking the
       * round a question every frame. If it ever drifts out of step with the
       * phase, the picture is wrong and the money is still right; a verifier
       * confirmed the two agree on every route, and 4a/4b in _qa-xl-round.mjs
       * measure the money side directly rather than trusting this flag. */
      rope: { dropped: false, cell: null, live: false },

      fakeBusts: true,                    // presentation only
      lastFakeBustDot: 0,

      /* THE COMMITMENT, PUBLISHED AT ACCEPT — and the reveal, which is not.
       * `serverSeedHex` stays null for the whole of the round and is written by
       * settle(). js/round.js publishes the hash at commit and reveals at
       * settle; this is the same shape. Anything that fills it in earlier hands
       * the player the tape. */
      audit: null,
      history: [],
      outcome: null,
    };
    PRIVATE.set(s, { seed: null, clientSeed: null, tape: null, sealed: freshSealed() });
    return s;
  }

  /* ── THE LISTENER LIST ────────────────────────────────────────────────────
   *
   * `subscribe` returns a DISPOSER. It did not, and the list is module-level:
   * a page that subscribed twice, or two states driven side by side, left every
   * listener wired to every state forever with no way to detach one. Each
   * record can also be scoped to a single state, which is the honest fix for
   * the cross-talk — a listener that only ever cares about its own round says
   * so instead of filtering by hand and getting it wrong.
   *
   * Disposal during an emit is DEFERRED. Splicing the array a loop is walking
   * silently skips the next listener, and "one event went missing once" is not
   * a bug anybody finds. */
  var listeners = [];
  var emitDepth = 0, pendingCompact = false;

  function compactListeners() {
    var live = [];
    for (var i = 0; i < listeners.length; i++) if (!listeners[i].dead) live.push(listeners[i]);
    listeners = live;
    pendingCompact = false;
  }

  function emit(s, evt) {
    emitDepth++;
    try {
      for (var i = 0; i < listeners.length; i++) {
        var r = listeners[i];
        if (r.dead) continue;
        if (r.st !== null && r.st !== s) continue;
        r.fn(s, evt);
      }
    } finally {
      emitDepth--;
      if (emitDepth === 0 && pendingCompact) compactListeners();
    }
  }

  /**
   * Listen. Returns a function that unsubscribes and returns true the first
   * time it is called, false afterwards — so a double-dispose cannot detach
   * somebody else's listener.
   *
   * `forState` scopes the listener to ONE state object. Omit it and the
   * listener sees every state, which is what the old list did and what makes
   * two rounds cross-talk.
   */
  function subscribe(fn, forState) {
    if (typeof fn !== 'function') throw new Error('swoobah-xlround: a listener must be a function');
    var rec = { fn: fn, st: forState || null, dead: false };
    listeners.push(rec);
    return function unsubscribe() {
      if (rec.dead) return false;
      rec.dead = true;
      if (emitDepth > 0) pendingCompact = true; else compactListeners();
      return true;
    };
  }

  function toHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
    return s;
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * ACCEPT THE BET — and with it, decide the whole round
   * ───────────────────────────────────────────────────────────────────────── */

  /** Which of the 154 the rope falls on. Exact integer bucketing over 2^32. */
  function ropeCellForDraw(uNum) {
    if (typeof uNum !== 'bigint' || uNum < 0n || uNum >= XL.U_DEN) {
      throw new Error('swoobah-xlround: draw out of band [0, 2^32)');
    }
    var idx = Number((uNum * ROPE_CELLS) / XL.U_DEN);
    if (!(idx >= 0 && idx < LEGAL_ROPE.length)) throw new Error('swoobah-xlround: rope index off the ring');
    return [LEGAL_ROPE[idx][0], LEGAL_ROPE[idx][1]];
  }

  function canCommit(s) {
    return s.phase.kind === 'bet-entry' &&
           typeof s.wagerLamports === 'bigint' &&
           s.wagerLamports >= MIN_WAGER && s.wagerLamports <= s.balanceLamports;
  }

  /**
   * The sealing itself, once the seed's tapes hold their opening draws.
   * Everything the round will ever decide is decided here.
   */
  function seal(s, seedBytes, hashBytes, clientSeed) {
    var P = priv(s);
    /* The three sealing draws come FIRST and the stake goes down after them.
     * Debiting before the tape is known to be ready would mean a round that
     * failed to seal had already taken the player's money. */
    var uCoin = tapeTake(P.tape.seal, seedBytes);
    var uDot = tapeTake(P.tape.seal, seedBytes);
    var uRope = tapeTake(P.tape.rope, seedBytes);
    if (uCoin === null || uDot === null || uRope === null) {
      throw new Error('swoobah-xlround: the tape was not ready at accept');
    }
    /* and now the two streams that are finished are finished */
    P.tape.seal.closed = true;
    P.tape.rope.closed = true;

    s.balanceLamports -= s.wagerLamports;             // the stake goes down NOW

    var sealed = freshSealed();
    sealed.survivesRunup = XL.runupSurvives(uCoin);
    /* Drawn ALWAYS, survivor or not. A round that skipped this draw would leak
     * its own outcome through the counter, and a spectator counting digests
     * would know before the player did. */
    sealed.deathDot = XL.runupDeathDot(uDot);
    sealed.ropeCell = ropeCellForDraw(uRope);
    P.sealed = sealed;
    P.seed = seedBytes;
    P.clientSeed = clientSeed;

    s.dotsEaten = 0;
    s.pelletsEaten = 0;
    s.pelletsEatenThisBoard = 0;
    s.runupRung = 0;
    s.rung = 0;
    s.boardsCleared = 0;
    s.dotsLeftOnBoard = BOARD_DOTS;
    s.pelletsLeftOnBoard = BOARD_POWER;
    s.rope = { dropped: false, cell: null, live: false };
    s.lastFakeBustDot = 0;
    s.outcome = null;
    /* THE COMMITMENT, AND ONLY THE COMMITMENT. `serverSeedHex` is null until
     * settle() fills it in — publishing it here is publishing the whole tape,
     * which is the defect this shape closes. */
    s.audit = {
      serverSeedHashHex: toHex(hashBytes),            // published NOW
      clientSeedHex: toHex(clientSeed),
      serverSeedHex: null,                            // revealed in settle(), not before
    };
    if (s.wagerLamports >= 50000000n) { fillSync(P.tape.fake, seedBytes, 1); tapeTake(P.tape.fake, seedBytes); }
    s.phase = { kind: 'runup' };
    emit(s, { type: 'commit' });
    return true;
  }

  /**
   * Accept the bet with a GIVEN server seed. This is also the verifier's entry
   * point: hand it a revealed seed and the round replays, dot for dot.
   * Synchronous, and therefore only available where a synchronous digest is.
   */
  function commitSyncWithSeed(s, seedBytes, clientSeed) {
    if (!SYNC_DIGEST) throw new Error('swoobah-xlround: commitSyncWithSeed needs a synchronous digest');
    if (!canCommit(s)) return false;
    var P = priv(s);
    /* The client seed is resolved BEFORE the tapes are built, because every
     * draw hashes it — a tape cannot exist without knowing it. */
    var cs = checkClientSeed(clientSeed || new Uint8Array(CLIENT_SEED_BYTES));
    P.tape = newTapes(cs);
    fillSync(P.tape.seal, seedBytes, 2);
    fillSync(P.tape.rope, seedBytes, 1);
    fillSync(P.tape.dot, seedBytes, TAPE_BLOCK);
    if (s.fakeBusts) fillSync(P.tape.fake, seedBytes, TAPE_BLOCK);
    return seal(s, seedBytes, SYNC_DIGEST(seedBytes), cs);
  }

  function commitWithSeed(s, seedBytes, clientSeed) {
    if (!canCommit(s)) return Promise.resolve(false);
    if (SYNC_DIGEST) return Promise.resolve(commitSyncWithSeed(s, seedBytes, clientSeed));
    var P = priv(s);
    var cs = checkClientSeed(clientSeed || crypto.getRandomValues(new Uint8Array(CLIENT_SEED_BYTES)));
    P.tape = newTapes(cs);
    return Promise.all([
      crypto.subtle.digest('SHA-256', seedBytes),
      fill(P.tape.seal, seedBytes, 2),                 // the coin and the death dot
      fill(P.tape.rope, seedBytes, 1),                 // where the rope falls
      fill(P.tape.dot, seedBytes, TAPE_BLOCK),
      s.fakeBusts ? fill(P.tape.fake, seedBytes, TAPE_BLOCK) : Promise.resolve(),
    ]).then(function (res) {
      return seal(s, seedBytes, new Uint8Array(res[0]), cs);
    });
  }

  /** Accept the bet: mint a fresh server seed and seal the round on it. */
  function commit(s) {
    if (!canCommit(s)) return Promise.resolve(false);
    return commitWithSeed(s, crypto.getRandomValues(new Uint8Array(SEED_BYTES)), null);
  }

  /** Top the two LIVE tapes up. The frame loop may await this after a 'stall'.
   *  "seal" and "rope" are closed at accept and have nothing left to derive. */
  function pumpTapes(s) {
    var P = priv(s);
    if (!P.tape) return Promise.resolve();
    return Promise.all([
      fill(P.tape.dot, P.seed, TAPE_BLOCK),
      s.fakeBusts ? fill(P.tape.fake, P.seed, TAPE_BLOCK) : Promise.resolve(),
    ]).then(function () { return true; });
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * ONE DOT
   * ───────────────────────────────────────────────────────────────────────── */

  /**
   * The fake Buster. Its own stream, its own counter, and not one bit of state
   * that reaches settle().
   *
   * HARD RULE (HANDOFF section 6): a fake must be indistinguishable from a real
   * one until the last moment. So a fake and a real approach are emitted as the
   * SAME event with the same fields, one boolean apart, and it is the
   * presentation layer's job never to let that boolean reach the screen before
   * the reveal. The moment a player can read it, the real Buster stops being
   * frightening.
   */
  function maybeFakeBust(s) {
    if (!s.fakeBusts) return;
    var P = priv(s);
    if (!tapeReady(P.tape.fake)) {
      /* Presentation NEVER blocks the money: no scare this dot, and the counter
       * does not move. The top-up matters when fake busts were switched on
       * mid-round, which is the one way this stream can start behind. */
      topUp(P.tape.fake, P.seed);
      return;
    }
    var u = tapeTake(P.tape.fake, P.seed);
    if (u === null) return;
    if (u * FAKE_BUST_DEN < FAKE_BUST_NUM * XL.U_DEN) {
      s.lastFakeBustDot = s.dotsEaten;
      emit(s, { type: 'buster', fake: true, dot: s.dotsEaten });
    }
  }

  /** A cleared board lights up again. THE RUNG IS UNTOUCHED.
   *
   *  The PER-BOARD pellet count resets with the pellets themselves, so
   *  `pelletsEatenThisBoard + pelletsLeftOnBoard === BOARD_POWER` holds across
   *  every relight. The round's lifetime `pelletsEaten` deliberately does not
   *  reset: it is the round's total and a relight does not un-eat anything. */
  function refillIfCleared(s) {
    if (s.dotsLeftOnBoard > 0) return;
    s.boardsCleared += 1;
    s.dotsLeftOnBoard = BOARD_DOTS;
    s.pelletsLeftOnBoard = BOARD_POWER;
    s.pelletsEatenThisBoard = 0;
    emit(s, {
      type: 'relight', boardsCleared: s.boardsCleared, rung: s.rung,
      multiplierBps: meterBps(s), phase: s.phase.kind,
    });
  }

  /**
   * THE 'dot' EVENT — and the field that does not change meaning halfway
   * through the round.
   *
   * `rung` is TWO DIFFERENT SCALES sharing one name. In the run-up it is
   * `runupRung`, 0..40, where 40 IS 1.00x. In the game it is the ladder rung,
   * 0..2438, where 0 IS 1.00x. So on the single most important beat in the
   * game — the dot that makes you whole — a meter bound to `evt.rung` reads 40
   * and then reads 1, and appears to collapse at the exact moment the player
   * stops being able to lose their stake. Nothing is wrong with the money; the
   * FIELD is lying, and it lies loudest where it is watched hardest.
   *
   * `multiplierBps` is the same number in both phases: the meter, in basis
   * points, 0 at the first dot and 10000 the moment you are whole. It is
   * continuous across the beat by construction, because runupValueBps(40) and
   * multiplierBps(0) are both ONE_X_BPS — xlmath's own selfCheck pins that.
   * Bind a meter to THIS. `rung` and `phase` are kept beside it, together, so
   * that reading one without the other is at least visibly incomplete.
   */
  function emitDot(s, phase, rung, verb) {
    emit(s, {
      type: 'dot', phase: phase, rung: rung,
      multiplierBps: meterBps(s),
      dotsEaten: s.dotsEaten, dotsLeftOnBoard: s.dotsLeftOnBoard, verb: verb,
    });
  }

  /**
   * ONE DOT EATEN. SYNCHRONOUS — the caller is a frame loop.
   * Returns a small verb:
   *   'ignored'      the round is not running
   *   'stall'        the tape has not caught up; nothing was consumed, retry
   *   'runup-climb'  the meter went up towards 1.00x
   *   'runup-tik'    a monster knocked the meter back
   *   'whole'        this dot made you whole; the game phase begins
   *   'climb' 'tik'  the game phase
   *   'bust'         the Buster; the round is over
   *   'cap'          5000.00x; the round auto-cashed
   */
  function eatDot(s) {
    var kind = s.phase.kind;
    if (kind !== 'runup' && kind !== 'game') return 'ignored';
    var P = priv(s);
    /* Fail closed BEFORE anything moves: a dot half-eaten because a digest was
     * late would be a dot the player paid for and did not get. */
    if (!tapeReady(P.tape.dot)) { topUp(P.tape.dot, P.seed); emit(s, { type: 'stall' }); return 'stall'; }

    s.dotsEaten += 1;
    s.dotsLeftOnBoard -= 1;

    if (kind === 'runup') return eatDotRunup(s);
    return eatDotGame(s);
  }

  function eatDotRunup(s) {
    var P = priv(s);
    /* THE SEALED DEATH, and it fires BEFORE this dot climbs. The death dot is
     * the dot you die ON, not the dot after — and because the run-up needs at
     * least 40 dots while the death dot is drawn from 1..40, a sealed death
     * always lands before the player is whole. That is the property that makes
     * survival exactly 96/100 rather than approximately. */
    if (!P.sealed.survivesRunup && s.dotsEaten === P.sealed.deathDot) {
      /* SETTLE FIRST, ANNOUNCE SECOND — SECURITY AUDIT 2026-08-27, finding 1.
       * (This branch is not the exploitable one — `ropeIsLive()` requires
       * `phase.kind === 'game'` and this is still 'runup' — but it carries
       * the identical shape as :872's, and a reader "fixing" one without the
       * other is exactly how this stays two bugs instead of one. Reordered
       * for the same reason on both.) The old order emitted the public
       * 'buster' event while the phase was still 'runup' and the balance was
       * unchanged, so any listener reading state during the announcement saw
       * a round that had not yet been decided in the record, even though its
       * fate was already sealed. Settling first means a listener can never
       * observe a moment where the outcome is decided but not yet recorded. */
      settle(s, false, false, false);
      emit(s, { type: 'buster', fake: false, dot: s.dotsEaten });
      return 'bust';
    }

    /* The monsters. They cost NOTHING — the death is already decided — so they
     * are pure drama and can be as violent as the design wants. */
    var u = tapeTake(P.tape.dot, P.seed);
    if (u === null) throw new Error('swoobah-xlround: the dot tape vanished mid-dot');
    var verb;
    if (u * XL.RUNUP_GHOST_DEN < XL.RUNUP_GHOST_NUM * XL.U_DEN) {
      s.runupRung = XL.runupCutTarget(s.runupRung);
      verb = 'runup-tik';
    } else {
      s.runupRung = Math.min(s.runupRung + 1, XL.RUNUP_RUNGS);
      verb = 'runup-climb';
    }
    emitDot(s, 'runup', s.runupRung, verb);

    /* THE ROPE FALLS ON DOT 10 AND STAYS. Dead until the meter reads 1.00x. */
    if (s.dotsEaten === XL.ROPE_DROP_DOT) {
      s.rope.dropped = true;
      s.rope.cell = [P.sealed.ropeCell[0], P.sealed.ropeCell[1]];
      s.rope.live = false;                            // display only — see makeState
      emit(s, { type: 'rope-drop', cell: s.rope.cell, live: false });
    }

    if (s.runupRung === XL.RUNUP_RUNGS) {
      s.phase = { kind: 'game' };
      s.rung = 0;                                     // rung 0 IS 1.00x
      s.rope.live = true;                             // display only — the phase is what decides
      emit(s, { type: 'whole', rung: 0, multiplierBps: XL.ONE_X_BPS, ropeLive: true });
      verb = 'whole';
    }

    maybeFakeBust(s);
    /* THE RUN-UP RELIGHT IS A DELIBERATE FAIL-SAFE, NOT A RULE.
     *
     * SPEC-XL-ROUND section 4 puts the relight in the GAME phase only, and it
     * is right to: the run-up is at most a few dozen dots and the board holds
     * 466, so a run-up that empties a board cannot happen. It needs 466 dots
     * without the meter ever reaching rung 40, which means 466 draws landing
     * so that the monsters keep cutting a 4-rung hole faster than the climbs
     * fill it — a probability around 1e-138. It has never been observed and it
     * never will be.
     *
     * The call stays anyway, and on purpose. The alternative is a run-up that
     * walks onto an empty board and eats dots that are not there: a state the
     * rest of the file has no handling for, reached by a path nobody would
     * ever debug. One line that cannot fire is cheaper than one state that
     * cannot be reasoned about, and it changes NOTHING that can be measured —
     * it does not move the rung (a relight never does), does not touch a
     * counter, and does not settle. _qa-xl-round.mjs assertion 1h drives a
     * forced tape that DOES keep the run-up alive past dot 466, so the branch
     * is exercised and its inertness is measured rather than argued. */
    refillIfCleared(s);
    return verb;
  }

  function eatDotGame(s) {
    var P = priv(s);
    var u = tapeTake(P.tape.dot, P.seed);
    if (u === null) throw new Error('swoobah-xlround: the dot tape vanished mid-dot');
    var o = XL.outcomeFor(u, s.rung);

    if (o === XL.BUST) {
      /* ── SETTLE FIRST, ANNOUNCE SECOND ─────────────────────────────────────
       *
       * SECURITY AUDIT 2026-08-27, finding 1 [CRITICAL] — THIS is the
       * exploitable instance. Here `s.phase.kind === 'game'`, so the OLD
       * order (emit the 'buster' announcement, THEN settle) left a window,
       * for the whole of that synchronous emit(), where:
       *
       *   - the phase still read 'game' (not yet 'settled'),
       *   - the rope had already dropped at dot 10 and never un-drops,
       *   - so `ropeIsLive(s)` — `rope.dropped && phase.kind === 'game'` —
       *     read TRUE for a round this function had ALREADY decided to lose.
       *
       * A subscriber calling the PUBLIC `grabRope()` from inside that window
       * cashed a round as a WIN; this function then ran its own
       * `settle(s, false, ...)` right after, which the audit measured
       * OVERWRITING the outcome to LOST while the balance kept the win —
       * settle() ran twice, and the ledger and the record disagreed. Six of
       * six real Busters converted in a live-browser run; +699,923,000
       * lamports on a $10 wager; 300-round RTP 692.54%.
       *
       * Settling BEFORE the announcement closes it at the root: by the time
       * ANY listener sees 'buster' fire, `s.phase.kind` is already
       * 'settled' and `s.rope.dropped && s.phase.kind === 'game'` is
       * already false, so `ropeIsLive()` reads exactly what is true — this
       * round is over — and a re-entrant `grabRope()` is correctly refused
       * (see `ropeIsLive()`'s own comment above; this is the property it
       * already argued for the 'settled' phase test, made to actually hold
       * at the one moment it previously didn't). `settle()` also carries its
       * own re-entrancy guard now (see its comment) as the general backstop
       * for every OTHER emit call site with this same shape, present and
       * future — this reorder and that guard are deliberately overlapping,
       * not redundant: either alone stops a double payout on THIS call site,
       * but only the reorder stops a listener from being ABLE to observe (and
       * therefore hijack) the stale pre-outcome state in the first place.
       *
       * CONSEQUENCE FOR SUBSCRIBERS: a listener now receives 'buster'
       * events with `s.phase.kind === 'settled'` and `s.outcome` already
       * populated, where it previously saw 'game'/'runup' and `s.outcome ===
       * null`. Audited: `js/xlplay.js`'s only 'buster' handler, `onBuster()`,
       * reads only the event payload (`evt.dot`, `evt.fake`) and the
       * player's own drawn position — never `round.phase.kind` or
       * `round.outcome` — so the hunter's approach animation is unaffected;
       * `resolveHunter()` likewise reads only `h.__sealedFake`. Verified by
       * the play gate (`node _qa-xl-play.mjs`), unchanged and still green. */
      settle(s, false, false, false);
      emit(s, { type: 'buster', fake: false, dot: s.dotsEaten });
      return 'bust';
    }

    s.rung = XL.rungAfter(s.rung, o);
    var verb = o === XL.CLIMB ? 'climb' : 'tik';
    emitDot(s, 'game', s.rung, verb);

    /* The 5000x cap is a non-bypassable auto-cash, exactly as js/round.js does
     * it. It is checked before the relight: a board that empties on the dot
     * that caps you has nothing left to light. */
    if (s.rung >= XL.capRung()) {
      settle(s, true, true, false);
      return 'cap';
    }

    maybeFakeBust(s);
    refillIfCleared(s);
    return verb;
  }

  /**
   * A power pellet. NOT A RUNG: it does not move the ladder, it does not
   * consume a dot, it does not advance one counter. It fires the bonus, which
   * is still unspecified (HANDOFF section 9.3), and this event is the hook it
   * will hang on.
   *
   * THE EVENT CARRIES BOTH COUNTS AND WHAT IS LEFT. It used to carry only
   * `pelletsEaten`, the ROUND's lifetime total, which is the one number a
   * board readout must not use: after a single relight it reads 5 while four
   * pellets are lit, so "5 / 4" is already on the screen. `eatenThisBoard` and
   * `leftOnBoard` are the per-board pair and they always sum to BOARD_POWER.
   */
  function eatPowerPellet(s) {
    var kind = s.phase.kind;
    if (kind !== 'runup' && kind !== 'game') return 'ignored';
    s.pelletsEaten += 1;
    if (s.pelletsLeftOnBoard > 0) {
      s.pelletsLeftOnBoard -= 1;
      s.pelletsEatenThisBoard += 1;
    }
    emit(s, {
      type: 'power-pellet',
      pelletsEaten: s.pelletsEaten,                   // this ROUND, across relights
      eatenThisBoard: s.pelletsEatenThisBoard,        // this BOARD — what a readout wants
      leftOnBoard: s.pelletsLeftOnBoard,
      boardPower: BOARD_POWER, boardsCleared: s.boardsCleared,
    });
    return 'power-pellet';
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * THE ROPE — the cash-out
   * ───────────────────────────────────────────────────────────────────────── */

  /** Visible from dot 10, live only once the meter reads at least 1.00x.
   *
   * ── DO NOT "SIMPLIFY" THIS GUARD. READ THIS FIRST. ────────────────────────
   *
   * `s.phase.kind === 'game'` IS THE LOAD-BEARING TERM. `s.rope.dropped` is
   * redundant inside it — the rope always falls on dot 10 and the game phase
   * never begins before dot 40, so anything in 'game' has a dropped rope — and
   * it is kept only because it says out loud what the design promises: you can
   * see the rope before it can take you.
   *
   * A reader who "tidies" this to `return s.rope.dropped;` reopens two holes at
   * once, and an independent verifier measured both:
   *
   *   1. THE DOT-10 TRAP. From dot 10 the rope becomes grabbable in the RUN-UP,
   *      where the meter is under 1.00x. On its own this pays the stake back
   *      (settle reads s.rung, which is 0 = 1.00x during the run-up), so it
   *      looks harmless — until someone also makes settle read runupValueBps,
   *      and then a dot-10 exit pays 0.23x. That two-edit pair is precisely
   *      what Tim's ruling closed.
   *
   *   2. A DOUBLE SETTLE. `grabRope` refuses on a settled round ONLY because
   *      the phase is then 'settled', not 'game'. Drop the phase term and a
   *      settled round's rope is still "dropped": grab it again and settle()
   *      runs a second time on one stake. With `s.rope.dropped` alone, 300 of
   *      300 rounds double-settled, each paying one extra whole stake.
   *
   * The 44 route/settle-kind pairs are inert as this stands. They are inert
   * BECAUSE of the phase test. _qa-xl-round.mjs section 13 reconciles every
   * settled round against the balance, and control 5 is a double credit, so a
   * second payout is now caught by the money rather than by argument.
   *
   * SECURITY AUDIT 2026-08-27, finding 1: the phase test above ALSO used to be
   * stale for one whole synchronous emit() at the exact moment a real bust
   * fired in the game phase — `eatDotGame`/`eatDotRunup` announced 'buster'
   * BEFORE calling settle(), so `s.phase.kind` still read 'game'/'runup' and
   * this function still answered `true` for a round already decided to lose.
   * Both call sites now settle before they announce (see their own comments),
   * so this function is never asked the question while its answer would be
   * stale. _qa-xl-round.mjs section 15 plays the reconciled round through a
   * listener that calls grabRope() (and every other public mutator) on every
   * event this module ever fires and reconciles the balance, not the record;
   * CONTROL 8 restores the old order and proves it goes red. */
  function ropeIsLive(s) { return s.rope.dropped && s.phase.kind === 'game'; }

  /**
   * Grab it. Refused for as long as the meter is under 1.00x — that is Tim's
   * ruling, and it is what makes the earliest cash-out your stake back instead
   * of the 23% a dot-10 exit used to pay.
   */
  function grabRope(s) {
    if (!ropeIsLive(s)) {
      emit(s, { type: 'rope-not-live', dropped: s.rope.dropped, phase: s.phase.kind });
      return false;
    }
    /* PROPAGATE settle()'s OWN ANSWER — do not assume it took.
     *
     * SECURITY AUDIT 2026-08-27, finding 1. `ropeIsLive(s)` was read and then
     * acted on as if nothing could happen in between, but `settle()` itself
     * can now refuse (see its own re-entrancy guard below) if some OTHER
     * re-entrant call already settled this exact round one JS tick earlier in
     * the same synchronous walk. Returning a hard-coded `true` here would tell
     * a caller a grab succeeded when it was actually a silent no-op — a
     * different-shaped lie than the one this audit closed, and just as able
     * to mislead a UI into showing a cash-out that never happened. */
    return settle(s, true, false, false);
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * SETTLE
   * ───────────────────────────────────────────────────────────────────────── */

  /**
   * THE REVEAL HAPPENS HERE AND NOWHERE EARLIER.
   *
   * `audit.serverSeedHex` is null for the whole of the round; settle() writes
   * it, and the outcome record carries it out with the three sealed decisions.
   * That is the commit-reveal contract: the hash goes out before the walk, the
   * seed goes out after it, and between the two the player has a commitment
   * they cannot read and the house has a tape it cannot change.
   *
   * ── THE RE-ENTRANCY GUARD — SECURITY AUDIT 2026-08-27, finding 1 ──────────
   *
   * `s.phase.kind` is the one field every caller of settle() already treats
   * as "is this round still open" (canCommit, grabRope, forfeitRound, eatDot
   * all read it), and it is exactly the field a SUCCESSFUL settle() flips to
   * `'settled'` as one of its own last acts. Refusing here whenever the round
   * is not genuinely still `'runup'` or `'game'` therefore makes a SECOND call
   * to settle() — from ANYWHERE, on ANY event, forever — a documented no-op
   * instead of a second payout, without settle() needing to know who called it
   * or why.
   *
   * This is deliberately NOT scoped to the 'buster' path (see the reorder at
   * :872/:806 below, which fixes THAT specific call site by making the state a
   * listener observes during the announcement already true). It is the general
   * backstop: a THIRD call site with the same shape — a decided outcome
   * announced before the decision is recorded — is safe by construction the
   * day it is written, not by a reviewer remembering to order it correctly.
   * It also closes one this audit's three named instances did not cover: the
   * 5000x cap path emits its 'dot' announcement (rope still live, phase still
   * 'game') BEFORE the auto-cash settle() a few lines later in eatDotGame — a
   * listener that grabs during that 'dot' event and then lets the auto-cash
   * settle() run too would, without this guard, double-credit the SAME
   * capped payout. Measured with the guard removed: `10i CONTROL 9` below. */
  function settle(s, won, cappedOut, forced, forfeited) {
    if (s.phase.kind !== 'runup' && s.phase.kind !== 'game') return false;
    var P = priv(s);
    /* The ONLY rounding in the whole path lives in settleLamports, and it
     * floors toward the house. Everything upstream of it is exact integers. */
    var mulBps = won ? XL.multiplierBps(s.rung) : 0n;
    var payout = won ? XL.settleLamports(s.wagerLamports, mulBps) : 0n;
    s.balanceLamports += payout;
    if (s.audit && P.seed) s.audit.serverSeedHex = toHex(P.seed);      // REVEALED NOW
    s.outcome = {
      won: won,
      phaseAtSettle: s.phase.kind,
      rung: s.rung,
      runupRung: s.runupRung,
      dotsEaten: s.dotsEaten,
      pelletsEaten: s.pelletsEaten,
      boardsCleared: s.boardsCleared,
      multiplierBps: mulBps,
      payoutLamports: payout,
      wagerLamports: s.wagerLamports,
      cappedOut: !!cappedOut,
      forced: !!forced,
      forfeited: !!forfeited,
      ropeCell: P.sealed.ropeCell ? [P.sealed.ropeCell[0], P.sealed.ropeCell[1]] : null,
      survivedRunup: P.sealed.survivesRunup,
      deathDot: P.sealed.deathDot,
      serverSeedHex: s.audit ? s.audit.serverSeedHex : '',
      clientSeedHex: s.audit ? s.audit.clientSeedHex : '',
      serverSeedHashHex: s.audit ? s.audit.serverSeedHashHex : '',
    };
    s.history.unshift({ won: won, rung: s.rung, multiplierBps: mulBps, dotsEaten: s.dotsEaten });
    if (s.history.length > MAX_HISTORY) s.history.pop();
    s.phase = { kind: 'settled', outcome: s.outcome };            // flips the guard above, for next time
    emit(s, { type: won ? 'cashout' : 'bust' });
    return true;
  }

  /**
   * ABANDON A LIVE ROUND. The stake is already down and nothing is credited,
   * so this costs the player exactly what walking away always cost — but it
   * now leaves an OUTCOME, a history row and a revealed seed behind it.
   *
   * It exists because `newRound()` used to do this silently. Calling it on a
   * live round reset the phase, nulled `audit` and returned; the stake was
   * gone, there was no settlement, no history row and no reveal, and the seed
   * that decided the round was thrown away with it. That is money moving on a
   * verb that is not a money verb, and it is unauditable by construction: a
   * player cannot check a round that left no record.
   *
   * Refused unless the round is actually running. A forfeit of a settled round
   * would be a second settlement.
   */
  function forfeitRound(s) {
    var kind = s.phase.kind;
    if (kind !== 'runup' && kind !== 'game') return false;
    /* Same reasoning as grabRope() — settle()'s own guard is the ground
     * truth for whether this call actually did anything. */
    return settle(s, false, false, true, true);
  }

  /**
   * Back to bet entry. REFUSED WHILE A ROUND IS LIVE — see forfeitRound().
   *
   * The two verbs are separated on purpose. `newRound` is a UI reset and must
   * never move money; `forfeitRound` is the money decision and says so in its
   * name. A caller that wants out of a live round asks for the forfeit and
   * then for the reset, and both are on the record.
   */
  function newRound(s) {
    var P = priv(s);
    if (s.phase.kind === 'runup' || s.phase.kind === 'game') {
      emit(s, { type: 'reset-refused', phase: s.phase.kind });
      return false;
    }
    s.phase = { kind: 'bet-entry' };
    s.dotsEaten = 0; s.pelletsEaten = 0; s.pelletsEatenThisBoard = 0;
    s.runupRung = 0; s.rung = 0;
    s.boardsCleared = 0; s.dotsLeftOnBoard = BOARD_DOTS; s.pelletsLeftOnBoard = BOARD_POWER;
    s.rope = { dropped: false, cell: null, live: false };
    s.lastFakeBustDot = 0;
    s.audit = null; s.outcome = null;
    P.tape = null; P.seed = null; P.clientSeed = null; P.sealed = freshSealed();
    emit(s, { type: 'reset' });
    return true;
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * READOUTS — display only; nothing in the payout path reads these
   * ───────────────────────────────────────────────────────────────────────── */

  /** Whole means the meter reads at least 1.00x, which is exactly the game
   *  phase — and it is also exactly when the rope will take you. */
  function isWhole(s) { return s.phase.kind === 'game'; }

  /** THE METER, in basis points, on ONE scale for the whole round. This is the
   *  number `evt.multiplierBps` carries and the number a HUD should bind to.
   *  A settled round has no live meter, so it reports what it paid. */
  function meterBps(s) {
    if (s.phase.kind === 'runup') return XL.runupValueBps(s.runupRung);
    if (s.phase.kind === 'game') return XL.multiplierBps(s.rung);
    if (s.phase.kind === 'settled') return s.outcome.multiplierBps;
    return 0n;
  }
  function liveMultiplierBps(s) { return meterBps(s); }
  function liveValueLamports(s) { return XL.settleLamports(s.wagerLamports, liveMultiplierBps(s)); }

  /** How many draws a stream has consumed. The counter is the audit trail —
   *  and it is a COUNT, not a value: publishing how many digests a round has
   *  spent tells a spectator nothing about what they were. */
  function tapeCursor(s, tag) {
    var P = priv(s);
    if (!P.tape) return 0;
    if (tag === TAG_SEAL) return P.tape.seal.taken;
    if (tag === TAG_DOT) return P.tape.dot.taken;
    if (tag === TAG_ROPE) return P.tape.rope.taken;
    if (tag === TAG_FAKE) return P.tape.fake.taken;
    throw new Error('swoobah-xlround: unknown stream ' + tag);
  }

  function setFakeBusts(s, on) { s.fakeBusts = !!on; }

  /**
   * HARNESS SEAM — the private half of a round, for a gate and for nothing
   * else. Same guard as the digest seam, for the same reason: a harness has to
   * be able to read the seal to check it fired on the right dot, and a shipped
   * page must not, because in a browser the reader IS the adversary.
   *
   * It hands back the live record — the gate needs to drain a tape to force a
   * stall and to move a sealed death onto the next dot. Nothing here can make
   * the round PAY differently; every one of those edits is something the tape
   * could legitimately have said.
   */
  function __privateSeam(s) {
    if (root && root.document) throw new Error('swoobah-xlround: no private seam in a browser');
    return priv(s);
  }

  /**
   * SECURITY AUDIT 2026-08-27, finding 3 [CRITICAL] — EXPORT-ONLY GUARDS.
   *
   * `commitWithSeed`/`commitSyncWithSeed` let a caller supply the SERVER SEED
   * BYTES THEMSELVES. That is exactly what a verifier needs to replay a
   * revealed round, and exactly what an attacker needs to seal a live round
   * on a seed they already searched offline for a favourable tape — try one
   * seed, hash it, `commitWithSeed(state, thatSeed, null)`, and the "random"
   * commitment is a max-win tape chosen in advance.
   *
   * Same shape as `__privateSeam` above, same guard — but NOT the same
   * placement: `commitWithSeed`/`commitSyncWithSeed` THEMSELVES stay
   * unguarded, because `commit()` calls `commitWithSeed` directly (with a
   * seed it minted itself via `crypto.getRandomValues`, never a caller-
   * supplied one) and `commitWithSeed` calls `commitSyncWithSeed` directly
   * when a sync digest is installed — both are the ordinary in-browser bet
   * path and must keep working. What is guarded is the PUBLIC SURFACE: these
   * two wrapper functions are what `root.SwoobahXLRound` actually exports,
   * and THEY throw wherever a `document` exists, exactly like the private
   * seam. In Node — the verifier's own environment, and every `_qa-xl-*`
   * gate — there is no `document`, so the guard is a no-op there and every
   * seed-replay stays exactly as fast and exact as it was. */
  function commitWithSeedExport(s, seedBytes, clientSeed) {
    if (root && root.document) throw new Error('swoobah-xlround: no commitWithSeed in a browser');
    return commitWithSeed(s, seedBytes, clientSeed);
  }
  function commitSyncWithSeedExport(s, seedBytes, clientSeed) {
    if (root && root.document) throw new Error('swoobah-xlround: no commitSyncWithSeed in a browser');
    return commitSyncWithSeed(s, seedBytes, clientSeed);
  }

  /**
   * MAKE THE DOT TAPE LATE, OR LET IT CATCH UP.
   *
   * This one IS available in a browser, and the difference from __privateSeam
   * is the whole reason it can be: it reveals nothing and it moves no money. A
   * late tape produces a 'stall', which is exactly what a slow crypto.subtle
   * produces on its own — the worst a page can do with this is refuse to let
   * itself eat, which costs the house nothing and the player nothing.
   *
   * It exists because the stall is a MONEY-CRITICAL path — a dot half-eaten
   * because a digest was late is a dot the player paid for and did not get —
   * and the only way to test it deterministically in a real browser is to be
   * able to cause one. The alternative was leaving the fail-closed branch
   * untested in the environment that actually ships it.
   */
  function __delayDotTape(s, on) {
    var P = priv(s);
    if (!P.tape) return false;
    if (on) { P.tape.dot.ready = P.tape.dot.taken; P.tape.dot.closed = true; }
    else { P.tape.dot.closed = false; }
    return true;
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * LOAD-TIME SELF-CHECK
   *
   * Every assertion links two things derived SEPARATELY. None of them can be
   * satisfied by restating its own definition. That distinction is not
   * pedantry here: the martingale identity in js/xlmath.js was written three
   * times as `bust = total - climb - cut` compared against itself, and it could
   * not fail (HANDOFF section 5, item 1). What follows is written to be
   * breakable, and _qa-xl-round.mjs breaks it on purpose.
   * ───────────────────────────────────────────────────────────────────────── */
  function selfCheck() {
    /* 1 · THE ROPE RING. The count, the edges and the shape are recomputed from
     * the coordinates themselves, not read back off a stored number. Move one
     * cell inwards and the border test throws; delete one and the histogram
     * stops summing. */
    if (LEGAL_ROPE.length !== 154) {
      throw new Error('swoobah-xlround: the ring is not 154 cells, it is ' + LEGAL_ROPE.length);
    }
    var seen = Object.create(null), edges = { top: 0, bottom: 0, left: 0, right: 0 };
    for (var i = 0; i < LEGAL_ROPE.length; i++) {
      var x = LEGAL_ROPE[i][0], y = LEGAL_ROPE[i][1];
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= GRID_COLS || y >= GRID_ROWS) {
        throw new Error('swoobah-xlround: rope cell off the 57x29 grid at index ' + i);
      }
      if (!(x === 0 || y === 0 || x === GRID_COLS - 1 || y === GRID_ROWS - 1)) {
        throw new Error('swoobah-xlround: rope cell ' + x + ',' + y + ' is not on the border');
      }
      var k = x + ':' + y;
      if (seen[k]) throw new Error('swoobah-xlround: duplicate rope cell ' + k);
      seen[k] = true;
      if (y === 0) edges.top++;
      else if (y === GRID_ROWS - 1) edges.bottom++;
      else if (x === 0) edges.left++;
      else edges.right++;
    }
    if (edges.top !== 55 || edges.bottom !== 55 || edges.left !== 22 || edges.right !== 22) {
      throw new Error('swoobah-xlround: the ring histogram moved: ' + JSON.stringify(edges));
    }
    /* the tunnel mouths are LANES and were never candidates — prove it */
    for (var t = 0; t < TUNNEL_MOUTHS.length; t++) {
      if (seen[TUNNEL_MOUTHS[t][0] + ':' + TUNNEL_MOUTHS[t][1]]) {
        throw new Error('swoobah-xlround: the rope can fall on a tunnel mouth');
      }
    }

    /* 2 · the rope draw tiles [0, 2^32) across all 154 cells with no gap and no
     * overlap, checked on the exact boundary draw of every bucket, both sides.
     * The boundary is recomputed from 2^32 and 154 — not from the function
     * under test. */
    for (var b = 0; b < LEGAL_ROPE.length; b++) {
      var lastU = (BigInt(b + 1) * XL.U_DEN + ROPE_CELLS - 1n) / ROPE_CELLS - 1n;
      var got = ropeCellForDraw(lastU);
      if (got[0] !== LEGAL_ROPE[b][0] || got[1] !== LEGAL_ROPE[b][1]) {
        throw new Error('swoobah-xlround: rope bucket ' + b + ' does not own its last draw');
      }
      if (b + 1 < LEGAL_ROPE.length) {
        var nxt = ropeCellForDraw(lastU + 1n);
        if (nxt[0] !== LEGAL_ROPE[b + 1][0] || nxt[1] !== LEGAL_ROPE[b + 1][1]) {
          throw new Error('swoobah-xlround: rope bucket ' + b + ' bleeds into ' + (b + 1));
        }
      }
    }
    if (ropeCellForDraw(0n)[0] !== LEGAL_ROPE[0][0]) throw new Error('swoobah-xlround: u=0 misses the first cell');
    var lastCell = LEGAL_ROPE[LEGAL_ROPE.length - 1];
    if (ropeCellForDraw(XL.U_DEN - 1n)[0] !== lastCell[0] || ropeCellForDraw(XL.U_DEN - 1n)[1] !== lastCell[1]) {
      throw new Error('swoobah-xlround: the top draw misses the last cell');
    }

    /* 3 · THE ROPE IS ALWAYS VISIBLE BEFORE IT IS LIVE. Two constants that were
     * chosen separately — Tim's dot 10 and the 40-rung run-up — and the design
     * only works if the first is smaller. */
    if (!(XL.ROPE_DROP_DOT < XL.RUNUP_RUNGS)) {
      throw new Error('swoobah-xlround: the rope goes live before it has fallen');
    }
    /* and a board can carry a whole run-up, so the relight is never what makes
     * a player whole */
    if (!(BOARD_DOTS > XL.RUNUP_RUNGS)) {
      throw new Error('swoobah-xlround: the board is shorter than the run-up');
    }

    /* 4 · THE STREAMS CANNOT ALIAS. Fixed-width tag field, four distinct tags,
     * and the counter always at the same offset. Checked as bytes, because that
     * is the only place the property actually lives. */
    var tags = [TAG_SEAL, TAG_DOT, TAG_ROPE, TAG_FAKE], inputs = Object.create(null);
    var probeSeed = new Uint8Array(SEED_BYTES);
    var probeCS = new Uint8Array(CLIENT_SEED_BYTES);
    for (var ti = 0; ti < tags.length; ti++) {
      if (tags[ti].length > TAG_FIELD_BYTES) throw new Error('swoobah-xlround: tag does not fit the field');
      for (var ci = 1; ci <= 8; ci++) {
        var inp = prfInput(probeSeed, probeCS, tags[ti], ci);
        if (inp.length !== PRF_INPUT_BYTES) throw new Error('swoobah-xlround: prf input is the wrong length');
        var key = toHex(inp);
        if (inputs[key]) throw new Error('swoobah-xlround: stream collision ' + tags[ti] + '/' + ci + ' == ' + inputs[key]);
        inputs[key] = tags[ti] + '/' + ci;
      }
    }
    /* the counter really is big-endian and really does move the input */
    var a1 = prfInput(probeSeed, probeCS, TAG_DOT, 1), a256 = prfInput(probeSeed, probeCS, TAG_DOT, 256);
    var off = COUNTER_OFF;
    if (a1[off + 3] !== 1 || a256[off + 2] !== 1 || a256[off + 3] !== 0) {
      throw new Error('swoobah-xlround: the counter is not big-endian');
    }
    /* 4b · THE CLIENT SEED IS ACTUALLY IN THE INPUT, and it is in its own
     * fixed-width field. Three separate things, each of which was false before
     * 2026-08-25 and each of which a caller depends on:
     *   - flipping ONE bit of the client seed changes the bytes that get
     *     hashed, so it changes the whole tape;
     *   - it changes them AT ITS OWN OFFSET, leaving seed, tag and counter
     *     exactly where they were, so it cannot re-open the aliasing the
     *     fixed-width tag field closed;
     *   - a client seed of the wrong length is refused, not padded. */
    var altCS = new Uint8Array(CLIENT_SEED_BYTES); altCS[CLIENT_SEED_BYTES - 1] = 1;
    var baseInp = prfInput(probeSeed, probeCS, TAG_DOT, 1);
    var altInp = prfInput(probeSeed, altCS, TAG_DOT, 1);
    var diffs = 0, firstDiff = -1;
    for (var db = 0; db < PRF_INPUT_BYTES; db++) {
      if (baseInp[db] !== altInp[db]) { diffs++; if (firstDiff < 0) firstDiff = db; }
    }
    if (diffs !== 1 || firstDiff < CLIENT_SEED_OFF || firstDiff >= TAG_OFF) {
      throw new Error('swoobah-xlround: the client seed does not sit in its own field (' +
                      diffs + ' bytes moved, first at ' + firstDiff + ')');
    }
    var csFails = 0, badCS = [null, undefined, new Uint8Array(0), new Uint8Array(CLIENT_SEED_BYTES - 1),
                              new Uint8Array(CLIENT_SEED_BYTES + 1)];
    for (var cb = 0; cb < badCS.length; cb++) {
      try { prfInput(probeSeed, badCS[cb], TAG_DOT, 1); } catch (e) { csFails++; }
    }
    if (csFails !== badCS.length) throw new Error('swoobah-xlround: a bad client seed is not refused');

    /* out-of-range, negative, non-integer, not-a-number, and past the counter
     * field's four bytes. No decimal literal is used to express the
     * non-integer: this file must contain no float literal at all. */
    var fc = 0, badIdx = [0, -1, 1 / 3, NaN, '7', 0x100000000];
    for (var bi = 0; bi < badIdx.length; bi++) {
      try { prfInput(probeSeed, probeCS, TAG_DOT, badIdx[bi]); } catch (e) { fc++; }
    }
    if (fc !== badIdx.length) throw new Error('swoobah-xlround: the prf input does not fail closed');

    /* 5 · the fake-bust rate is a rate: strictly between never and always. A
     * fake that always fires is a tell, and one that never fires is not a
     * feature. */
    if (!(FAKE_BUST_NUM > 0n && FAKE_BUST_NUM < FAKE_BUST_DEN)) {
      throw new Error('swoobah-xlround: the fake-bust rate is not a rate');
    }

    /* 6 · the ring buffer can hold a whole refill and then some, or a block
     * would overwrite draws the round has not consumed yet. */
    if (TAPE_WINDOW < TAPE_BLOCK + TAPE_REFILL_AT || (TAPE_WINDOW & TAPE_MASK) !== 0) {
      throw new Error('swoobah-xlround: the tape window cannot hold a refill');
    }

    /* 7 · the wager bounds are the ones js/round.js publishes, and the presets
     * all clear the floor */
    if (MIN_WAGER <= 0n || DEFAULT_WAGER < MIN_WAGER || DEFAULT_WAGER > INITIAL_BALANCE) {
      throw new Error('swoobah-xlround: the wager bounds do not bracket the default');
    }
    for (var pi = 0; pi < WAGER_PRESETS.length; pi++) {
      if (WAGER_PRESETS[pi] < MIN_WAGER) throw new Error('swoobah-xlround: a preset is under the floor');
    }

    /* 8 · THE BOARD CONSTANTS ARE FROZEN, ALL THE WAY DOWN.
     *
     * selfCheck runs ONCE, at load. Everything above it therefore proves what
     * the module looked like when the page opened and nothing about what it
     * looks like on dot 400 — which is exactly the gap a poisoned export walks
     * through. `LEGAL_ROPE` was writable and exported: one assignment,
     * `LEGAL_ROPE[0] = [999,999]`, and ropeCellForDraw returned a cell off the
     * board on 6 of 800 real committed rounds, with selfCheck long since green
     * and nothing to re-run it.
     *
     * A SHALLOW FREEZE IS NOT ENOUGH HERE. The ring is an array OF arrays, and
     * ropeCellForDraw reads `LEGAL_ROPE[idx][0]` — so freezing only the outer
     * array leaves `LEGAL_ROPE[0][0] = 999` open, which is the same defect one
     * bracket deeper. Both levels are frozen and both levels are checked. */
    var frozenTargets = [['LEGAL_ROPE', LEGAL_ROPE], ['TUNNEL_MOUTHS', TUNNEL_MOUTHS],
                         ['WAGER_PRESETS', WAGER_PRESETS]];
    for (var fi = 0; fi < frozenTargets.length; fi++) {
      var name = frozenTargets[fi][0], arr = frozenTargets[fi][1];
      if (!Object.isFrozen(arr)) throw new Error('swoobah-xlround: ' + name + ' is not frozen');
      for (var fj = 0; fj < arr.length; fj++) {
        if (arr[fj] !== null && typeof arr[fj] === 'object' && !Object.isFrozen(arr[fj])) {
          throw new Error('swoobah-xlround: ' + name + '[' + fj + '] is not frozen');
        }
      }
    }
    /* and it is a freeze that BITES, not a flag: the write is attempted */
    var bit = 0;
    try { LEGAL_ROPE[0] = [999, 999]; } catch (e) { bit++; }
    try { LEGAL_ROPE[0][0] = 999; } catch (e) { bit++; }
    try { TUNNEL_MOUTHS[0] = [999, 999]; } catch (e) { bit++; }
    try { WAGER_PRESETS[0] = 1n; } catch (e) { bit++; }
    if (bit !== 4 || LEGAL_ROPE[0][0] !== 1 || LEGAL_ROPE[0][1] !== 0) {
      throw new Error('swoobah-xlround: the ring can still be poisoned (' + bit + ' of 4 writes threw)');
    }
  }

  /* FROZEN BEFORE THE SELF-CHECK RUNS, so the self-check can prove it. */
  for (var lr = 0; lr < LEGAL_ROPE.length; lr++) Object.freeze(LEGAL_ROPE[lr]);
  Object.freeze(LEGAL_ROPE);
  for (var tm = 0; tm < TUNNEL_MOUTHS.length; tm++) Object.freeze(TUNNEL_MOUTHS[tm]);
  Object.freeze(TUNNEL_MOUTHS);
  Object.freeze(WAGER_PRESETS);

  selfCheck();

  /* ── FROZEN, LIKE ITS SIBLING ──────────────────────────────────────────────
   *
   * js/xlmath.js:573 has frozen its export since session 21 and this one did
   * not, which is a difference nobody chose. It matters more here, not less:
   * `R.eatDot = myEatDot` was a live replacement of the function that decides
   * every dot, and it TOOK — a verifier swapped it and the round ran on the
   * substitute. `SwoobahXL.outcomeFor` already threw on the same attempt.
   *
   * selfCheck() would have caught a poisoned ring, but it runs once at load and
   * nothing re-runs it, so a page that poisons the surface on dot 300 is never
   * asked again. A freeze is the check that does not need re-running.
   *
   * A harness that needs a broken module must load a broken MODULE — which is
   * how _qa-xl-round.mjs's controls already work: they compile a mutated copy
   * of the source rather than reaching into a live export.
   * ─────────────────────────────────────────────────────────────────────────*/
  root.SwoobahXLRound = Object.freeze({
    /* the round */
    /* commitWithSeed/commitSyncWithSeed are the GUARDED export wrappers (see
     * their own comment, beside __privateSeam) — the raw functions stay
     * reachable from commit()'s own internal call, never from here. */
    makeState: makeState, commit: commit, commitWithSeed: commitWithSeedExport,
    commitSyncWithSeed: commitSyncWithSeedExport, pumpTapes: pumpTapes,
    eatDot: eatDot, eatPowerPellet: eatPowerPellet, grabRope: grabRope,
    newRound: newRound, forfeitRound: forfeitRound,

    /* readouts */
    liveMultiplierBps: liveMultiplierBps, liveValueLamports: liveValueLamports,
    meterBps: meterBps,
    isWhole: isWhole, ropeIsLive: ropeIsLive, tapeCursor: tapeCursor, setFakeBusts: setFakeBusts,
    subscribe: subscribe,

    /* the board and the ring */
    BOARD_DOTS: BOARD_DOTS, BOARD_POWER: BOARD_POWER,
    GRID_COLS: GRID_COLS, GRID_ROWS: GRID_ROWS,
    LEGAL_ROPE: LEGAL_ROPE, TUNNEL_MOUTHS: TUNNEL_MOUTHS, ropeCellForDraw: ropeCellForDraw,

    /* the tape */
    TAG_SEAL: TAG_SEAL, TAG_DOT: TAG_DOT, TAG_ROPE: TAG_ROPE, TAG_FAKE: TAG_FAKE,
    TAG_FIELD_BYTES: TAG_FIELD_BYTES, SEED_BYTES: SEED_BYTES,
    CLIENT_SEED_BYTES: CLIENT_SEED_BYTES, PRF_INPUT_BYTES: PRF_INPUT_BYTES,
    CLIENT_SEED_OFF: CLIENT_SEED_OFF, TAG_OFF: TAG_OFF, COUNTER_OFF: COUNTER_OFF,
    TAPE_BLOCK: TAPE_BLOCK, TAPE_REFILL_AT: TAPE_REFILL_AT, TAPE_WINDOW: TAPE_WINDOW,
    prfInput: prfInput, drawFromDigest: drawFromDigest,

    /* the money constants that are this module's, not xlmath's */
    FAKE_BUST_NUM: FAKE_BUST_NUM, FAKE_BUST_DEN: FAKE_BUST_DEN,
    MIN_WAGER: MIN_WAGER, DEFAULT_WAGER: DEFAULT_WAGER,
    INITIAL_BALANCE: INITIAL_BALANCE, WAGER_PRESETS: WAGER_PRESETS, MAX_HISTORY: MAX_HISTORY,

    selfCheck: selfCheck,
    __installSyncDigest: __installSyncDigest,
    __clearSyncDigest: __clearSyncDigest,
    __syncDigestInstalled: __syncDigestInstalled,
    __privateSeam: __privateSeam,
    __delayDotTape: __delayDotTape,
  });
})(typeof window !== 'undefined' ? window : globalThis);
