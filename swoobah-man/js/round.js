/* Swoobah Man — ROUND STATE MACHINE (the provider analogue).
 *
 * Mirrors the Swoobz Originals `<game>Provider.ts` contract: a Phase union, an
 * Outcome, and a controller the UI talks to. It never computes a payout itself —
 * that is SwoobahMath's job.
 *
 * SERVER-AUTHORITATIVE SHAPE, MOCK IMPLEMENTATION.
 * The round is fully resolved the instant the bet is accepted: we draw u, derive
 * `survived`, and seal it BEFORE the player moves a pixel. The maze is a
 * renderer for a number that is already decided. Player input drives the
 * CASH-OUT decision and the pacing of the reveal — never the RNG, never the
 * outcome.
 *
 * What is mocked (and must move server-side before real money — see
 * docs/00-framework-audit.md §3): the seed is minted in the browser, so the
 * commitment is one the client makes to itself. Nothing is persisted, so there
 * is no round recovery. Balance is local. Every one of those is an RGS job.
 *
 * Exposes window.SwoobahRound.
 */
(function (root) {
  'use strict';

  var Math_ = root.SwoobahMath;

  /** Phase union — same discriminated-union shape as PulsePhase / VaultPhase. */
  //  { kind:'bet-entry' } | { kind:'active' } | { kind:'settled', outcome }

  var INITIAL_BALANCE = 1000000000n;      // 1000.00 — mock, same as the Originals
  var DEFAULT_WAGER = 10000000n;          // 10.00
  var MIN_WAGER = 1000000n;               // 1.00
  var WAGER_PRESETS = [1000000n, 5000000n, 10000000n, 25000000n, 100000000n];
  var MAX_HISTORY = 12;

  function toHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
    return s;
  }

  function makeState() {
    return {
      phase: { kind: 'bet-entry' },
      balanceLamports: INITIAL_BALANCE,
      wagerLamports: DEFAULT_WAGER,
      profile: Math_.DEFAULT_PROFILE,
      /** Dots eaten this round = the rung. */
      rung: 0,
      /** SEALED at bet acceptance. The dot at survived+1 carries the Warden. */
      survived: 0,
      /** Provably-fair commitment, published before the round runs. */
      audit: null,
      history: [],
      outcome: null,
    };
  }

  var listeners = [];
  function emit(s, evt) { for (var i = 0; i < listeners.length; i++) listeners[i](s, evt); }

  /**
   * Accept the bet and RESOLVE THE WHOLE ROUND, before any pixel moves.
   * Returns a promise because the seed hash is async (crypto.subtle).
   */
  function commit(s) {
    if (s.phase.kind !== 'bet-entry') return Promise.resolve(false);
    if (s.wagerLamports < MIN_WAGER || s.wagerLamports > s.balanceLamports) return Promise.resolve(false);

    var serverSeed = crypto.getRandomValues(new Uint8Array(32));
    var clientSeed = crypto.getRandomValues(new Uint8Array(8));

    return crypto.subtle.digest('SHA-256', serverSeed).then(function (hashBuf) {
      var hash = new Uint8Array(hashBuf);
      // u as an exact integer fraction over 2^32 — never a float (§4.3).
      var uNum = (BigInt(serverSeed[0]) << 24n) | (BigInt(serverSeed[1]) << 16n) |
                 (BigInt(serverSeed[2]) << 8n) | BigInt(serverSeed[3]);

      s.balanceLamports -= s.wagerLamports;              // stake goes down NOW
      s.survived = Math_.resolveSurvived(uNum, s.profile);
      s.rung = 0;
      s.outcome = null;
      s.audit = {
        serverSeedHashHex: toHex(hash).slice(0, 32),
        clientSeedHex: toHex(clientSeed),
        serverSeedHex: toHex(serverSeed),                // revealed at settle
        uNum: uNum.toString(),
      };
      s.phase = { kind: 'active' };
      emit(s, { type: 'commit' });
      return true;
    });
  }

  /**
   * One dot eaten. Returns 'climb' | 'bust' | 'cap'.
   * The bust is not rolled here — it was decided at commit. This only checks
   * whether the reveal has reached it.
   */
  function eatDot(s) {
    if (s.phase.kind !== 'active') return 'ignored';
    var next = s.rung + 1;
    if (next > s.survived) {                              // THE WARDEN'S DOT
      settle(s, false);
      return 'bust';
    }
    s.rung = next;
    emit(s, { type: 'dot', rung: s.rung });
    if (s.rung >= Math_.capRung(s.profile)) {             // non-bypassable auto-cash
      settle(s, true, true);
      return 'cap';
    }
    return 'climb';
  }

  /** Walk onto the gate (or hit the idle timer) to bank the run. */
  function cashOut(s, forced) {
    if (s.phase.kind !== 'active') return false;
    settle(s, true, false, forced);
    return true;
  }

  function settle(s, won, cappedOut, forced) {
    var mulBps = won ? Math_.multiplierBps(s.rung, s.profile) : 0n;
    var payout = won ? Math_.settleLamports(s.wagerLamports, mulBps) : 0n;
    s.balanceLamports += payout;
    s.outcome = {
      won: won,
      rung: s.rung,
      multiplierBps: mulBps,
      payoutLamports: payout,
      wagerLamports: s.wagerLamports,
      cappedOut: !!cappedOut,
      forced: !!forced,
      serverSeedHex: s.audit ? s.audit.serverSeedHex : '',
      serverSeedHashHex: s.audit ? s.audit.serverSeedHashHex : '',
    };
    s.history.unshift({ won: won, rung: s.rung, multiplierBps: mulBps });
    if (s.history.length > MAX_HISTORY) s.history.pop();
    s.phase = { kind: 'settled', outcome: s.outcome };
    emit(s, { type: won ? 'cashout' : 'bust' });
  }

  function newRound(s) {
    s.phase = { kind: 'bet-entry' };
    s.rung = 0; s.survived = 0; s.outcome = null; s.audit = null;
    emit(s, { type: 'reset' });
  }

  /** Live multiplier and the cash value it represents right now. */
  function liveMultiplierBps(s) { return Math_.multiplierBps(s.rung, s.profile); }
  function liveValueLamports(s) { return Math_.settleLamports(s.wagerLamports, liveMultiplierBps(s)); }
  /** What ONE more dot would be worth — the "next rung" readout. */
  function nextMultiplierBps(s) { return Math_.multiplierBps(s.rung + 1, s.profile); }

  root.SwoobahRound = {
    makeState: makeState, commit: commit, eatDot: eatDot, cashOut: cashOut, newRound: newRound,
    liveMultiplierBps: liveMultiplierBps, liveValueLamports: liveValueLamports,
    nextMultiplierBps: nextMultiplierBps,
    subscribe: function (fn) { listeners.push(fn); },
    MIN_WAGER: MIN_WAGER, WAGER_PRESETS: WAGER_PRESETS, INITIAL_BALANCE: INITIAL_BALANCE,
  };
})(typeof window !== 'undefined' ? window : globalThis);
