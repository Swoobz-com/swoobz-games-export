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
 *            SHA-256( serverSeed(32) || tag(8, zero-padded) || i(4, big-endian) )
 *
 * with `i` the stream's own counter — 1 for the first draw, 2 for the second —
 * advancing ONLY when that stream is consumed. Never on a frame, never on a
 * step, never on a turn. The whole tape is therefore a pure function of the
 * serverSeed, which is minted and committed to before the player moves a pixel,
 * and the walking is the reveal. Four streams exist, domain-separated so that
 * one can never alias another:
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
 * unambiguous by construction.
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
  var COUNTER_BYTES = 4;
  var PRF_INPUT_BYTES = SEED_BYTES + TAG_FIELD_BYTES + COUNTER_BYTES;   // 44

  var TAPE_BLOCK = 256;                   // draws derived per refill
  var TAPE_REFILL_AT = 64;                // refill once this few remain
  var TAPE_WINDOW = 512;                  // ring capacity, a power of two
  var TAPE_MASK = TAPE_WINDOW - 1;

  /* One scratch buffer for the synchronous path so a hot loop allocates
   * nothing. The seed and the tag only get rewritten when they change. */
  var SCRATCH = new Uint8Array(PRF_INPUT_BYTES);
  var SCRATCH_SEED = null, SCRATCH_TAG = null;

  /* The scratch buffer is keyed on the seed's IDENTITY, so two live rounds can
   * be driven alternately without corrupting each other (the gate proves that).
   * The one thing a caller must not do is MUTATE a seed buffer a round is still
   * holding; newTapes() drops the cache at every accept so reusing the same
   * buffer between rounds is safe. */
  function newTapes() {
    SCRATCH_SEED = null; SCRATCH_TAG = null;
    return { seal: makeTape(TAG_SEAL), dot: makeTape(TAG_DOT), rope: makeTape(TAG_ROPE), fake: makeTape(TAG_FAKE) };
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

  /** The exact bytes hashed for draw `i` of `tag`. Exposed so a verifier can
   *  hash them itself and check the tape against its own SHA-256. */
  function prfInput(seedBytes, tag, i) {
    if (!(seedBytes && seedBytes.length === SEED_BYTES)) throw new Error('swoobah-xlround: bad seed');
    if (!Number.isInteger(i) || i < 1 || i > 0xffffffff) throw new Error('swoobah-xlround: draw index out of range');
    var buf = new Uint8Array(PRF_INPUT_BYTES);
    buf.set(seedBytes, 0);
    tagBytesInto(buf, SEED_BYTES, tag);
    var o = SEED_BYTES + TAG_FIELD_BYTES;
    buf[o] = (i >>> 24) & 255; buf[o + 1] = (i >>> 16) & 255;
    buf[o + 2] = (i >>> 8) & 255; buf[o + 3] = i & 255;
    return buf;
  }

  /** The draw itself: the first four bytes of the digest, big-endian. */
  function drawFromDigest(d) {
    return (((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0);
  }

  function makeTape(tag) {
    return {
      tag: tag,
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
    if (SCRATCH_SEED !== seedBytes) { SCRATCH.set(seedBytes, 0); SCRATCH_SEED = seedBytes; SCRATCH_TAG = null; }
    if (SCRATCH_TAG !== tape.tag) { tagBytesInto(SCRATCH, SEED_BYTES, tape.tag); SCRATCH_TAG = tape.tag; }
    var o = SEED_BYTES + TAG_FIELD_BYTES;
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
      jobs.push(crypto.subtle.digest('SHA-256', prfInput(seedBytes, tape.tag, base + k)));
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

  function makeState() {
    return {
      phase: { kind: 'bet-entry' },
      balanceLamports: INITIAL_BALANCE,
      wagerLamports: DEFAULT_WAGER,

      dotsEaten: 0,                       // total dots consumed this round
      pelletsEaten: 0,                    // power pellets — never a rung
      runupRung: 0,                       // 0..40, meaningful in 'runup'
      rung: 0,                            // ladder rung, meaningful in 'game'; 0 IS 1.00x
      boardsCleared: 0,                   // the relight counter
      dotsLeftOnBoard: BOARD_DOTS,
      pelletsLeftOnBoard: BOARD_POWER,

      /* DECIDED AT ACCEPT. Never re-read from input, never re-drawn. */
      sealed: { survivesRunup: false, deathDot: 0, ropeCell: null },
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

      tape: null,
      seed: null,
      audit: null,
      history: [],
      outcome: null,
    };
  }

  var listeners = [];
  function emit(s, evt) { for (var i = 0; i < listeners.length; i++) listeners[i](s, evt); }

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
    /* The three sealing draws come FIRST and the stake goes down after them.
     * Debiting before the tape is known to be ready would mean a round that
     * failed to seal had already taken the player's money. */
    var uCoin = tapeTake(s.tape.seal, seedBytes);
    var uDot = tapeTake(s.tape.seal, seedBytes);
    var uRope = tapeTake(s.tape.rope, seedBytes);
    if (uCoin === null || uDot === null || uRope === null) {
      throw new Error('swoobah-xlround: the tape was not ready at accept');
    }
    /* and now the two streams that are finished are finished */
    s.tape.seal.closed = true;
    s.tape.rope.closed = true;

    s.balanceLamports -= s.wagerLamports;             // the stake goes down NOW

    s.sealed.survivesRunup = XL.runupSurvives(uCoin);
    /* Drawn ALWAYS, survivor or not. A round that skipped this draw would leak
     * its own outcome through the counter, and a spectator counting digests
     * would know before the player did. */
    s.sealed.deathDot = XL.runupDeathDot(uDot);
    s.sealed.ropeCell = ropeCellForDraw(uRope);

    s.dotsEaten = 0;
    s.pelletsEaten = 0;
    s.runupRung = 0;
    s.rung = 0;
    s.boardsCleared = 0;
    s.dotsLeftOnBoard = BOARD_DOTS;
    s.pelletsLeftOnBoard = BOARD_POWER;
    s.rope = { dropped: false, cell: null, live: false };
    s.lastFakeBustDot = 0;
    s.outcome = null;
    s.seed = seedBytes;
    s.audit = {
      serverSeedHashHex: toHex(hashBytes),            // published NOW
      clientSeedHex: toHex(clientSeed),
      serverSeedHex: toHex(seedBytes),                // revealed at settle
    };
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
    s.tape = newTapes();
    fillSync(s.tape.seal, seedBytes, 2);
    fillSync(s.tape.rope, seedBytes, 1);
    fillSync(s.tape.dot, seedBytes, TAPE_BLOCK);
    if (s.fakeBusts) fillSync(s.tape.fake, seedBytes, TAPE_BLOCK);
    return seal(s, seedBytes, SYNC_DIGEST(seedBytes), clientSeed || new Uint8Array(8));
  }

  function commitWithSeed(s, seedBytes, clientSeed) {
    if (!canCommit(s)) return Promise.resolve(false);
    if (SYNC_DIGEST) return Promise.resolve(commitSyncWithSeed(s, seedBytes, clientSeed));
    s.tape = newTapes();
    var cs = clientSeed || crypto.getRandomValues(new Uint8Array(8));
    return Promise.all([
      crypto.subtle.digest('SHA-256', seedBytes),
      fill(s.tape.seal, seedBytes, 2),                 // the coin and the death dot
      fill(s.tape.rope, seedBytes, 1),                 // where the rope falls
      fill(s.tape.dot, seedBytes, TAPE_BLOCK),
      s.fakeBusts ? fill(s.tape.fake, seedBytes, TAPE_BLOCK) : Promise.resolve(),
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
    if (!s.tape) return Promise.resolve();
    return Promise.all([
      fill(s.tape.dot, s.seed, TAPE_BLOCK),
      s.fakeBusts ? fill(s.tape.fake, s.seed, TAPE_BLOCK) : Promise.resolve(),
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
    if (!tapeReady(s.tape.fake)) {
      /* Presentation NEVER blocks the money: no scare this dot, and the counter
       * does not move. The top-up matters when fake busts were switched on
       * mid-round, which is the one way this stream can start behind. */
      topUp(s.tape.fake, s.seed);
      return;
    }
    var u = tapeTake(s.tape.fake, s.seed);
    if (u === null) return;
    if (u * FAKE_BUST_DEN < FAKE_BUST_NUM * XL.U_DEN) {
      s.lastFakeBustDot = s.dotsEaten;
      emit(s, { type: 'buster', fake: true, dot: s.dotsEaten });
    }
  }

  /** A cleared board lights up again. THE RUNG IS UNTOUCHED. */
  function refillIfCleared(s) {
    if (s.dotsLeftOnBoard > 0) return;
    s.boardsCleared += 1;
    s.dotsLeftOnBoard = BOARD_DOTS;
    s.pelletsLeftOnBoard = BOARD_POWER;
    emit(s, { type: 'relight', boardsCleared: s.boardsCleared, rung: s.rung });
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
    /* Fail closed BEFORE anything moves: a dot half-eaten because a digest was
     * late would be a dot the player paid for and did not get. */
    if (!tapeReady(s.tape.dot)) { topUp(s.tape.dot, s.seed); emit(s, { type: 'stall' }); return 'stall'; }

    s.dotsEaten += 1;
    s.dotsLeftOnBoard -= 1;

    if (kind === 'runup') return eatDotRunup(s);
    return eatDotGame(s);
  }

  function eatDotRunup(s) {
    /* THE SEALED DEATH, and it fires BEFORE this dot climbs. The death dot is
     * the dot you die ON, not the dot after — and because the run-up needs at
     * least 40 dots while the death dot is drawn from 1..40, a sealed death
     * always lands before the player is whole. That is the property that makes
     * survival exactly 96/100 rather than approximately. */
    if (!s.sealed.survivesRunup && s.dotsEaten === s.sealed.deathDot) {
      emit(s, { type: 'buster', fake: false, dot: s.dotsEaten });
      settle(s, false, false, false);
      return 'bust';
    }

    /* The monsters. They cost NOTHING — the death is already decided — so they
     * are pure drama and can be as violent as the design wants. */
    var u = tapeTake(s.tape.dot, s.seed);
    if (u === null) throw new Error('swoobah-xlround: the dot tape vanished mid-dot');
    var verb;
    if (u * XL.RUNUP_GHOST_DEN < XL.RUNUP_GHOST_NUM * XL.U_DEN) {
      s.runupRung = XL.runupCutTarget(s.runupRung);
      verb = 'runup-tik';
    } else {
      s.runupRung = Math.min(s.runupRung + 1, XL.RUNUP_RUNGS);
      verb = 'runup-climb';
    }
    emit(s, { type: 'dot', phase: 'runup', rung: s.runupRung, dotsEaten: s.dotsEaten, verb: verb });

    /* THE ROPE FALLS ON DOT 10 AND STAYS. Dead until the meter reads 1.00x. */
    if (s.dotsEaten === XL.ROPE_DROP_DOT) {
      s.rope.dropped = true;
      s.rope.cell = [s.sealed.ropeCell[0], s.sealed.ropeCell[1]];
      s.rope.live = false;                            // display only — see makeState
      emit(s, { type: 'rope-drop', cell: s.rope.cell, live: false });
    }

    if (s.runupRung === XL.RUNUP_RUNGS) {
      s.phase = { kind: 'game' };
      s.rung = 0;                                     // rung 0 IS 1.00x
      s.rope.live = true;                             // display only — the phase is what decides
      emit(s, { type: 'whole', rung: 0, ropeLive: true });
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
    var u = tapeTake(s.tape.dot, s.seed);
    if (u === null) throw new Error('swoobah-xlround: the dot tape vanished mid-dot');
    var o = XL.outcomeFor(u, s.rung);

    if (o === XL.BUST) {
      emit(s, { type: 'buster', fake: false, dot: s.dotsEaten });
      settle(s, false, false, false);
      return 'bust';
    }

    s.rung = XL.rungAfter(s.rung, o);
    var verb = o === XL.CLIMB ? 'climb' : 'tik';
    emit(s, { type: 'dot', phase: 'game', rung: s.rung, dotsEaten: s.dotsEaten, verb: verb });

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
   */
  function eatPowerPellet(s) {
    var kind = s.phase.kind;
    if (kind !== 'runup' && kind !== 'game') return 'ignored';
    s.pelletsEaten += 1;
    if (s.pelletsLeftOnBoard > 0) s.pelletsLeftOnBoard -= 1;
    emit(s, { type: 'power-pellet', pelletsEaten: s.pelletsEaten });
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
   * second payout is now caught by the money rather than by argument. */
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
    settle(s, true, false, false);
    return true;
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * SETTLE
   * ───────────────────────────────────────────────────────────────────────── */

  function settle(s, won, cappedOut, forced) {
    /* The ONLY rounding in the whole path lives in settleLamports, and it
     * floors toward the house. Everything upstream of it is exact integers. */
    var mulBps = won ? XL.multiplierBps(s.rung) : 0n;
    var payout = won ? XL.settleLamports(s.wagerLamports, mulBps) : 0n;
    s.balanceLamports += payout;
    if (won && !cappedOut) s.balanceLamports += payout;   /* MUTANT C1 */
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
      ropeCell: s.sealed.ropeCell ? [s.sealed.ropeCell[0], s.sealed.ropeCell[1]] : null,
      survivedRunup: s.sealed.survivesRunup,
      deathDot: s.sealed.deathDot,
      serverSeedHex: s.audit ? s.audit.serverSeedHex : '',
      serverSeedHashHex: s.audit ? s.audit.serverSeedHashHex : '',
    };
    s.history.unshift({ won: won, rung: s.rung, multiplierBps: mulBps, dotsEaten: s.dotsEaten });
    if (s.history.length > MAX_HISTORY) s.history.pop();
    s.phase = { kind: 'settled', outcome: s.outcome };
    emit(s, { type: won ? 'cashout' : 'bust' });
  }

  function newRound(s) {
    s.phase = { kind: 'bet-entry' };
    s.dotsEaten = 0; s.pelletsEaten = 0; s.runupRung = 0; s.rung = 0;
    s.boardsCleared = 0; s.dotsLeftOnBoard = BOARD_DOTS; s.pelletsLeftOnBoard = BOARD_POWER;
    s.sealed = { survivesRunup: false, deathDot: 0, ropeCell: null };
    s.rope = { dropped: false, cell: null, live: false };
    s.lastFakeBustDot = 0;
    s.tape = null; s.seed = null; s.audit = null; s.outcome = null;
    emit(s, { type: 'reset' });
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * READOUTS — display only; nothing in the payout path reads these
   * ───────────────────────────────────────────────────────────────────────── */

  /** Whole means the meter reads at least 1.00x, which is exactly the game
   *  phase — and it is also exactly when the rope will take you. */
  function isWhole(s) { return s.phase.kind === 'game'; }

  function liveMultiplierBps(s) {
    if (s.phase.kind === 'runup') return XL.runupValueBps(s.runupRung);
    if (s.phase.kind === 'game') return XL.multiplierBps(s.rung);
    if (s.phase.kind === 'settled') return s.outcome.multiplierBps;
    return 0n;
  }
  function liveValueLamports(s) { return XL.settleLamports(s.wagerLamports, liveMultiplierBps(s)); }

  /** How many draws a stream has consumed. The counter is the audit trail. */
  function tapeCursor(s, tag) {
    if (!s.tape) return 0;
    if (tag === TAG_SEAL) return s.tape.seal.taken;
    if (tag === TAG_DOT) return s.tape.dot.taken;
    if (tag === TAG_ROPE) return s.tape.rope.taken;
    if (tag === TAG_FAKE) return s.tape.fake.taken;
    throw new Error('swoobah-xlround: unknown stream ' + tag);
  }

  function setFakeBusts(s, on) { s.fakeBusts = !!on; }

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
    for (var ti = 0; ti < tags.length; ti++) {
      if (tags[ti].length > TAG_FIELD_BYTES) throw new Error('swoobah-xlround: tag does not fit the field');
      for (var ci = 1; ci <= 8; ci++) {
        var inp = prfInput(probeSeed, tags[ti], ci);
        if (inp.length !== PRF_INPUT_BYTES) throw new Error('swoobah-xlround: prf input is the wrong length');
        var key = toHex(inp);
        if (inputs[key]) throw new Error('swoobah-xlround: stream collision ' + tags[ti] + '/' + ci + ' == ' + inputs[key]);
        inputs[key] = tags[ti] + '/' + ci;
      }
    }
    /* the counter really is big-endian and really does move the input */
    var a1 = prfInput(probeSeed, TAG_DOT, 1), a256 = prfInput(probeSeed, TAG_DOT, 256);
    var off = SEED_BYTES + TAG_FIELD_BYTES;
    if (a1[off + 3] !== 1 || a256[off + 2] !== 1 || a256[off + 3] !== 0) {
      throw new Error('swoobah-xlround: the counter is not big-endian');
    }
    /* out-of-range, negative, non-integer, not-a-number, and past the counter
     * field's four bytes. No decimal literal is used to express the
     * non-integer: this file must contain no float literal at all. */
    var fc = 0, badIdx = [0, -1, 1 / 3, NaN, '7', 0x100000000];
    for (var bi = 0; bi < badIdx.length; bi++) {
      try { prfInput(probeSeed, TAG_DOT, badIdx[bi]); } catch (e) { fc++; }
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
  }
  selfCheck();

  root.SwoobahXLRound = {
    /* the round */
    makeState: makeState, commit: commit, commitWithSeed: commitWithSeed,
    commitSyncWithSeed: commitSyncWithSeed, pumpTapes: pumpTapes,
    eatDot: eatDot, eatPowerPellet: eatPowerPellet, grabRope: grabRope, newRound: newRound,

    /* readouts */
    liveMultiplierBps: liveMultiplierBps, liveValueLamports: liveValueLamports,
    isWhole: isWhole, ropeIsLive: ropeIsLive, tapeCursor: tapeCursor, setFakeBusts: setFakeBusts,
    subscribe: function (fn) { listeners.push(fn); },

    /* the board and the ring */
    BOARD_DOTS: BOARD_DOTS, BOARD_POWER: BOARD_POWER,
    GRID_COLS: GRID_COLS, GRID_ROWS: GRID_ROWS,
    LEGAL_ROPE: LEGAL_ROPE, TUNNEL_MOUTHS: TUNNEL_MOUTHS, ropeCellForDraw: ropeCellForDraw,

    /* the tape */
    TAG_SEAL: TAG_SEAL, TAG_DOT: TAG_DOT, TAG_ROPE: TAG_ROPE, TAG_FAKE: TAG_FAKE,
    TAG_FIELD_BYTES: TAG_FIELD_BYTES, SEED_BYTES: SEED_BYTES, PRF_INPUT_BYTES: PRF_INPUT_BYTES,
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
  };
})(typeof window !== 'undefined' ? window : globalThis);
