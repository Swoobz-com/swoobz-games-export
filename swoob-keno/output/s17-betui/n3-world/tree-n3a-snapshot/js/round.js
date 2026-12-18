/* SWOOB KENO — round state machine. Owns the ledger. No DOM.
 *
 * phases: 'pick' → 'draw' → 'settled' → 'pick' …
 * The ONLY money mutations: commit() debits the wager; settle() credits the payout.
 * A round is settled exactly once, guarded by phase (never by a flag on the outcome).
 * Server seed: minted locally in this export. A real host mints + commits server-side. */

import * as M from './math.js';
import { sha256Hex, randomSeedHex, deriveDraw } from '../framework/fair.js';

/* The tag's 'classic' names the game-shape domain (it predates the risk selector). It is the SAME for every risk on purpose: the draw must not
 * depend on the risk (S16 O-risk), so the risk is never part of the round key; it is bound in the receipt's money fields, like the wager. */
export const TAG = `SWOOBKENO:${M.BOARD_SIZE}/${M.DRAW_COUNT}:classic`;
export const INITIAL_BALANCE = 1_000n * M.MICRO;            // 1000.000000 demo units
export const WAGER_LADDER = Object.freeze([100_000n, 250_000n, 500_000n, 1_000_000n, 2_000_000n, 5_000_000n, 10_000_000n, 25_000_000n, 50_000_000n, 100_000_000n]);
export const MAX_HISTORY = 10;

export function createRound(opts = {}) {
  const risk0 = opts.risk === undefined ? M.DEFAULT_RISK : opts.risk;   // only an ABSENT risk defaults (null, "" etc. throw below)
  M.assertRisk(risk0);   // an unknown risk throws, also at creation
  const state = {
    phase: 'pick',
    balance: opts.balance ?? INITIAL_BALANCE,
    wager: opts.wager ?? WAGER_LADDER[3],
    risk: risk0,         // S16 O-risk: chosen before the round, locked from commit to next() (setRisk refuses outside 'pick')
    picks: [],
    nonce: opts.nonce ?? 0,
    clientSeed: opts.clientSeed ?? randomSeedHex(8),
    serverSeedHex: null, serverSeedHashHex: null,   // committed for the NEXT round
    outcome: null,
    history: [],
  };
  const listeners = new Set();
  const snapshot = () => ({ ...state, picks: state.picks.slice(), history: state.history.slice() });
  const emit = () => listeners.forEach(fn => fn(snapshot()));

  // Test-only injection: opts.serverSeeds = [hex, hex, ...] consumed in order, then random.
  // A live host mints server-side; nothing presentational may ever reach this function.
  const injected = Array.isArray(opts.serverSeeds) ? opts.serverSeeds.slice() : [];
  async function commitNextServerSeed() {
    state.serverSeedHex = injected.length ? injected.shift() : randomSeedHex(32);
    if (!/^[0-9a-f]{64}$/.test(state.serverSeedHex)) throw new Error('bad injected seed');
    state.serverSeedHashHex = await sha256Hex(state.serverSeedHex);
  }

  const api = {
    subscribe(fn) { listeners.add(fn); fn(snapshot()); return () => listeners.delete(fn); },
    get() { return snapshot(); },
    async ready() { if (!state.serverSeedHex) await commitNextServerSeed(); emit(); },

    togglePick(n) {
      if (state.phase !== 'pick') return false;
      if (!Number.isInteger(n) || n < 0 || n >= M.BOARD_SIZE) return false;
      const i = state.picks.indexOf(n);
      if (i >= 0) state.picks.splice(i, 1);
      else if (state.picks.length < M.MAX_PICKS) state.picks.push(n);
      else return false;
      emit(); return true;
    },
    setPicks(arr) {
      if (state.phase !== 'pick') return false;
      M.assertPickSet(arr); state.picks = arr.slice(); emit(); return true;
    },
    clearPicks() { if (state.phase !== 'pick') return false; state.picks = []; emit(); return true; },
    /** Presentation only: WHICH numbers are picked cannot move EV (the hypergeometric depends on the count). */
    quickPick(count, rng = Math.random) {
      if (state.phase !== 'pick') return false;
      M.assertPicks(count);
      const pool = Array.from({ length: M.BOARD_SIZE }, (_, i) => i);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      state.picks = pool.slice(0, count).sort((a, b) => a - b); emit(); return true;
    },
    setWager(micro) {
      if (state.phase !== 'pick') return false;
      if (typeof micro !== 'bigint' || !WAGER_LADDER.includes(micro)) return false;   // the ladder is the contract, also for a host
      state.wager = micro; emit(); return true;
    },
    /** The pay table of the NEXT round. Only while picking (false otherwise, like setWager); an unknown risk throws. */
    setRisk(risk) {
      M.assertRisk(risk);
      if (state.phase !== 'pick') return false;
      state.risk = risk; emit(); return true;
    },
    setClientSeed(s) { if (state.phase !== 'pick' || typeof s !== 'string' || !s) return false; state.clientSeed = s; emit(); return true; },

    canCommit() { return state.phase === 'pick' && state.picks.length >= M.MIN_PICKS && state.wager > 0n && state.wager <= state.balance && !!state.serverSeedHex; },

    /** Debit + derive the draw. Returns the outcome (draw order preserved for the reveal). */
    async commit() {
      if (!api.canCommit()) throw new Error('cannot commit');
      M.assertPickSet(state.picks);
      state.phase = 'draw';
      state.balance -= state.wager;
      const picks = state.picks.slice().sort((a, b) => a - b);
      const serverSeedHex = state.serverSeedHex, serverSeedHashHex = state.serverSeedHashHex;
      const nonce = state.nonce, clientSeed = state.clientSeed, risk = state.risk;   // the round's risk, frozen into the outcome here
      let { drawn, roundKeyHex } = await deriveDraw({ serverSeedHex, clientSeed, nonce, tag: TAG, picks, boardSize: M.BOARD_SIZE, count: M.DRAW_COUNT });
      if (opts.forceDraw) {   // DEV force hook (force-state-hooks): presentation QA of rare states. Never set by the game itself; the receipt will MISMATCH.
        if (!Array.isArray(opts.forceDraw) || opts.forceDraw.length !== M.DRAW_COUNT || new Set(opts.forceDraw).size !== M.DRAW_COUNT || opts.forceDraw.some(x => !Number.isInteger(x) || x < 0 || x >= M.BOARD_SIZE)) throw new Error('forceDraw must be 10 distinct board numbers');
        drawn = opts.forceDraw.slice();
      }
      const hits = M.countHits(picks, drawn);
      const multBps = M.multiplierBps(picks.length, hits, risk);
      const payout = M.settlePayout(state.wager, picks.length, hits, risk);
      state.outcome = Object.freeze({ nonce, clientSeed, serverSeedHex, serverSeedHashHex, roundKeyHex, tag: TAG, boardSize: M.BOARD_SIZE, count: M.DRAW_COUNT,
        picks, drawn, hits, risk, multBps, wager: state.wager, payout, settled: false });
      emit();
      return state.outcome;
    },

    /** Credit exactly once. Guarded by phase === 'draw', not by outcome.settled. */
    async settle() {
      if (state.phase !== 'draw' || !state.outcome) throw new Error('nothing to settle');
      state.phase = 'settled';
      state.balance += state.outcome.payout;
      state.outcome = Object.freeze({ ...state.outcome, settled: true });
      state.history.unshift(state.outcome); if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;
      state.nonce += 1;
      await commitNextServerSeed();
      emit();
      return state.outcome;
    },

    /** Back to picking; keeps picks (lucky numbers stay on the card). */
    next() { if (state.phase !== 'settled') return false; state.phase = 'pick'; state.outcome = null; emit(); return true; },
  };
  return api;
}
