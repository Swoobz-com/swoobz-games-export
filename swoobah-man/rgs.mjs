/* rgs.mjs — THE SERVER HALF OF THE SEED SPLIT. docs/SPEC-XL-RGS.md is the contract.
 *
 *   node rgs.mjs [--port=N] [--no-static] [--quiet]
 *
 * ── WHAT THIS FILE IS ───────────────────────────────────────────────────────
 *
 * Security finding 2 (audit 2026-08-27): `js/xlround.js:679` mints the SERVER
 * SEED with `crypto.getRandomValues` IN THE PAGE. Measured against the real
 * build, an attacker who patches that one function predicted 120/120 run-up
 * survivals, 7/7 exact death dots and 119/119 rope cells, and rode a
 * one-dot-before-the-bust policy to an attacker RTP of 227.27% against a house
 * 96.00%. The secret lived where the adversary lives. Only moving it fixes it.
 *
 * So this file moves it, and moves NOTHING else. `js/xlround.js` and
 * `js/xlmath.js` are loaded UNMODIFIED and run here, on the server, exactly as
 * they ran in the page — same tape, same ladder, same rope, same tik, same
 * Buster rate, same floor, same cap. The money is untouched by construction:
 * this file contains no arithmetic on a wager, a rung or a payout. It owns the
 * seed, the session and the HTTP surface, and it delegates every single
 * decision about money to the module.
 *
 * The module already had the seam this needs. `commitSyncWithSeed(state, seed,
 * clientSeed)` accepts an INJECTED server seed — written so a verifier could
 * replay a revealed round — and it is exactly what an RGS wants: the server
 * mints, the module seals. Nothing here reaches past the public export.
 *
 * ── WHERE THE SECRET LIVES ──────────────────────────────────────────────────
 *
 * Not on the session object. `js/xlround.js` keeps its seed and its seal in a
 * module-private `WeakMap` keyed on the state, and gives the reason: a secret
 * stored next to the fields you serialise is a secret that escapes the first
 * time somebody adds a field to a response. This file mirrors that discipline
 * exactly — see `PRIVATE` below. The session object a request handler holds has
 * no seed on it, in any encoding, at any depth.
 *
 * And the serialiser is a WHITELIST. `roundView()` is the ONLY function in this
 * file that builds a response body for a round, it names every field it emits
 * one at a time from §5's list, and it never sees the state's private half at
 * all. A denylist — `JSON.stringify(state)` with fields deleted afterwards — is
 * how the seed gets out: it fails OPEN on every field anybody adds later.
 *
 * ── §6 · THE RULE THAT IS EASIEST TO BREAK BY BEING HELPFUL ─────────────────
 *
 * ONE STEP PER REQUEST. There is no batch resolve, no prefetch, no "you are
 * safe for N more dots", no endpoint that answers a question about a dot the
 * player has not eaten. The reason to break this is good — a player walks a dot
 * every ~140 ms and a round trip is slower than that — and it is still
 * forbidden, because a browser that learns dot N+1 is fatal while the player
 * stands on dot N can simply steer away. That is a strictly-better-than-house
 * policy and it is the whole class of defect this file exists to close. The
 * permitted latency treatment is optimistic RENDERING (animate the walk, then
 * reconcile), never optimistic RESOLUTION.
 *
 * ── OUT OF SCOPE, DELIBERATELY (§10) ────────────────────────────────────────
 *
 * Persistence, accounts, TLS, rate-limiting, multi-node sessions, settlement.
 * Sessions are an in-memory Map and die with the process. That is the spec's
 * boundary, not an oversight.
 *
 * ── TWO THINGS THIS FILE DOES THAT §4 DOES NOT NAME, AND WHY ────────────────
 *
 *   1 · IT ALSO SERVES THE STATIC GAME FILES from the project root, so
 *       `http://host:PORT/boardxl.html` and `/rgs/*` share ONE origin. Without
 *       that the page and the API are cross-origin and S5 — "the attack must be
 *       run in a real browser" — cannot be run at all without a second server.
 *       `--no-static` turns it off; it never serves outside this directory.
 *
 *   2 · IT SENDS PERMISSIVE CORS on /rgs/*, for the same reason: a page served
 *       from somewhere else has to be able to reach it. The session is carried
 *       in a HEADER, never a cookie, so `*` grants an attacker's page nothing
 *       it could not get by opening its own session.
 *
 * Both are transport, not protocol. Neither can move a lamport.
 */
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { dirname, join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/* ────────────────────────────────────────────────────────────────────────────
 * 0 · LOAD THE GAME — the same idiom every gate in this repo uses
 *
 * `js/xlmath.js` and `js/xlround.js` are CLASSIC SCRIPTS that assign onto a
 * root object. `new Function('window', src)(root)` is how `_qa-xl-round.mjs`
 * and `_qa-xl-bankroll.mjs` load them and it is reused verbatim: shadowing
 * `window` with a plain object makes the module's own
 * `typeof window !== 'undefined' ? window : globalThis` resolve to that object,
 * so nothing lands on `globalThis` and two loads never share state.
 *
 * The object has NO `document`, which is what lets `__installSyncDigest` and
 * `commitSyncWithSeed` work here: both refuse to exist where a document does
 * (that guard is finding 3 of the same audit, and it is pointed at the BROWSER,
 * never at the server or a gate).
 * ──────────────────────────────────────────────────────────────────────────── */

const ROOT = {};
new Function('window', readFileSync(join(HERE, 'js/xlmath.js'), 'utf8'))(ROOT);
const XL = ROOT.SwoobahXL;
new Function('window', readFileSync(join(HERE, 'js/xlround.js'), 'utf8'))(ROOT);
const M = ROOT.SwoobahXLRound;
if (!XL || !M) throw new Error('rgs: the game modules did not load');

/* Node has a synchronous SHA-256 and the round module has a seam for it. The
 * seam is a DIGEST, not a rate and not a rule — the module's own gate proves
 * rounds played through it are byte-identical to rounds played through
 * crypto.subtle. It is what lets a request resolve a dot without awaiting a
 * hundred promises. */
const sha256 = (buf) => createHash('sha256').update(buf).digest();
M.__installSyncDigest(sha256);

const SEED_BYTES = M.SEED_BYTES;                    // 32
const CLIENT_SEED_BYTES = M.CLIENT_SEED_BYTES;      // 8

/* ────────────────────────────────────────────────────────────────────────────
 * 1 · STATE — and the one place the secret is allowed to be
 * ──────────────────────────────────────────────────────────────────────────── */

/** sessionId (hex) -> the PUBLIC session record. No seed is ever on this. */
const SESSIONS = new Map();

/**
 * THE PRIVATE HALF OF A SESSION — the seed, the open commitments, the step log.
 *
 * Keyed on the session OBJECT, exactly as `js/xlround.js` keys its seed on the
 * state object, and for the identical reason given in its header: a Symbol or
 * an underscore field is enumerable-adjacent and reachable; this is not. There
 * is no path from a session record to its private record, so no serialiser —
 * present or future, careful or careless — can walk into one.
 */
const PRIVATE = new WeakMap();

/** Every roundNonce that has ever been handed to the seal path. Single-use is
 *  enforced globally and not per-session, so a nonce cannot be replayed against
 *  a second session even if one somehow learned it. */
const SPENT_NONCES = new Set();

/** roundId -> the SETTLED round's public record, seed and all. Written by
 *  `archive()` and by nothing else, so an entry existing IS the round being
 *  over. `/rgs/verify/:roundId` reads only this map, which is why a live round
 *  cannot be verified early: it is not in here yet. */
const ROUNDS = new Map();

const MAX_SESSIONS = 512;
const MAX_ROUNDS_KEPT = 4096;
const MAX_OPEN_NONCES = 32;      // outstanding commitments per session; see openRound()
const SESSION_IDLE_MS = 30 * 60 * 1000;
const MAX_BODY_BYTES = 4096;

function hex(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
  return s;
}
function bytesFromHex(s) {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
  return out;
}
function csprng(n) { return new Uint8Array(randomBytes(n)); }

function newSession() {
  sweep();
  const id = hex(csprng(32));
  const state = M.makeState();
  const session = { id, state, createdAt: Date.now(), touchedAt: Date.now() };
  const priv = {
    /* THE SEEDS. `openSeeds` holds the commitments this session has opened and
     * not yet spent; `roundSeed` is the one the live round was sealed on. Both
     * are Uint8Arrays and both live only here. */
    openSeeds: new Map(),          // roundNonce -> { seed, hashHex, at }
    roundSeed: null,
    roundNonce: null,
    /* The events the module emitted during the step in flight, and the log of
     * every step this round has resolved. The log is moved into ROUNDS at
     * settle, together with the reveal. */
    events: [],
    steps: [],
    unsubscribe: null,
  };
  /* Scoped to THIS state — `subscribe`'s second argument is what stops two
   * sessions cross-talking through the module's one listener list. */
  priv.unsubscribe = M.subscribe((s, evt) => { priv.events.push(evt); }, state);
  PRIVATE.set(session, priv);
  SESSIONS.set(id, session);
  return session;
}

function priv(session) {
  const p = PRIVATE.get(session);
  if (!p) throw new Error('rgs: session has no private record');
  return p;
}

function dropSession(session) {
  const p = PRIVATE.get(session);
  if (p) {
    if (p.unsubscribe) p.unsubscribe();
    p.openSeeds.clear();
    p.roundSeed = null;
  }
  SESSIONS.delete(session.id);
}

function sweep() {
  const now = Date.now();
  for (const s of SESSIONS.values()) {
    if (now - s.touchedAt > SESSION_IDLE_MS) dropSession(s);
  }
  while (SESSIONS.size >= MAX_SESSIONS) {
    let oldest = null;
    for (const s of SESSIONS.values()) if (!oldest || s.touchedAt < oldest.touchedAt) oldest = s;
    if (!oldest) break;
    dropSession(oldest);
  }
  while (ROUNDS.size > MAX_ROUNDS_KEPT) {
    const k = ROUNDS.keys().next();
    if (k.done) break;
    ROUNDS.delete(k.value);
  }
}

const isLive = (session) => {
  const k = session.state.phase.kind;
  return k === 'runup' || k === 'game';
};

/* ────────────────────────────────────────────────────────────────────────────
 * 2 · THE SERIALISER — §5, as a whitelist, and the only body builder there is
 *
 * READ THIS BEFORE ADDING A FIELD.
 *
 * §5 names, exhaustively, what a round response may contain. Every field below
 * is on that list and nothing else is. In particular there is no `verb`, no
 * `multiplierBps` and no `roundId` at the top level even though all three would
 * be convenient — the meter and the verb already ride inside the `dot` event
 * (which §5 permits as "the events emitted by the step just taken"), and the
 * roundId is the roundNonce the client already holds from `open`.
 *
 * The three rules this shape enforces, from §5's MUST NOT list:
 *
 *   · the server seed appears ONLY when `phase === 'settled'`, and the test is
 *     made here as well as in the module, so a module change cannot leak it;
 *   · the outcome record — which carries the sealed death dot, the rope cell
 *     and the survival coin — is emitted ONLY when settled;
 *   · nothing describes a dot the player has not eaten, because every number
 *     below is a count or a position of something already consumed.
 * ──────────────────────────────────────────────────────────────────────────── */

/** Per-type field whitelist for the module's events. An unknown event type
 *  serialises to its type and NOTHING else — the fail-closed direction. */
const EVENT_FIELDS = {
  'commit': [],
  'stall': [],
  'dot': ['phase', 'rung', 'multiplierBps', 'dotsEaten', 'dotsLeftOnBoard', 'verb'],
  'rope-drop': ['cell', 'live'],
  'whole': ['rung', 'multiplierBps', 'ropeLive'],
  /* `fake` is deliberately here. It is a statement about a dot the player has
   * ALREADY eaten and survived, so §5 permits it, and the browser cannot draw a
   * fake Buster without it. Keeping it indistinguishable at the PIXEL is the
   * renderer's job and is already gated (`_qa-xl-play.mjs` 13k); it was the
   * renderer's job when the module ran in the page too, so nothing about the
   * exposure changes here. */
  'buster': ['fake', 'dot'],
  'relight': ['boardsCleared', 'rung', 'multiplierBps', 'phase'],
  'power-pellet': ['pelletsEaten', 'eatenThisBoard', 'leftOnBoard', 'boardPower', 'boardsCleared'],
  'rope-not-live': ['dropped', 'phase'],
  'cashout': [],
  'bust': [],
  'reset': [],
  'reset-refused': ['phase'],
};

function plain(v) {
  if (typeof v === 'bigint') return v.toString();          // money and meters go out as decimal strings
  if (Array.isArray(v)) return v.map(plain);
  return v;
}

function eventView(evt) {
  const fields = EVENT_FIELDS[evt.type];
  const out = { type: evt.type };
  if (!fields) return out;                                  // unknown type: name only
  for (const f of fields) if (evt[f] !== undefined) out[f] = plain(evt[f]);
  return out;
}

function outcomeView(o) {
  return {
    won: !!o.won,
    phaseAtSettle: o.phaseAtSettle,
    rung: o.rung,
    runupRung: o.runupRung,
    dotsEaten: o.dotsEaten,
    pelletsEaten: o.pelletsEaten,
    boardsCleared: o.boardsCleared,
    multiplierBps: String(o.multiplierBps),
    payoutLamports: String(o.payoutLamports),
    wagerLamports: String(o.wagerLamports),
    cappedOut: !!o.cappedOut,
    forced: !!o.forced,
    forfeited: !!o.forfeited,
    /* the three sealed decisions — they exist only because the round is over */
    ropeCell: o.ropeCell ? [o.ropeCell[0], o.ropeCell[1]] : null,
    survivedRunup: !!o.survivedRunup,
    deathDot: o.deathDot,
    serverSeedHex: o.serverSeedHex || null,
    clientSeedHex: o.clientSeedHex || null,
    serverSeedHashHex: o.serverSeedHashHex || null,
  };
}

/**
 * THE ONE FUNCTION THAT BUILDS A ROUND BODY. Nothing else in this file
 * constructs a response for a round, and this one never touches `PRIVATE`.
 */
function roundView(session, events) {
  const s = session.state;
  const settled = s.phase.kind === 'settled';
  return {
    phase: s.phase.kind,
    balanceLamports: String(s.balanceLamports),
    wagerLamports: String(s.wagerLamports),
    dotsEaten: s.dotsEaten,
    pelletsEaten: s.pelletsEaten,
    pelletsEatenThisBoard: s.pelletsEatenThisBoard,
    runupRung: s.runupRung,
    rung: s.rung,
    boardsCleared: s.boardsCleared,
    dotsLeftOnBoard: s.dotsLeftOnBoard,
    pelletsLeftOnBoard: s.pelletsLeftOnBoard,
    /* `rope.live` on the state is display-only and the module says so; the
     * authority is `ropeIsLive()`, which recomputes it from the phase. Report
     * the authority. */
    rope: {
      dropped: !!s.rope.dropped,
      cell: s.rope.cell ? [s.rope.cell[0], s.rope.cell[1]] : null,
      live: M.ropeIsLive(s),
    },
    fakeBusts: !!s.fakeBusts,
    lastFakeBustDot: s.lastFakeBustDot,
    history: s.history.map((h) => ({
      won: !!h.won, rung: h.rung, multiplierBps: String(h.multiplierBps), dotsEaten: h.dotsEaten,
    })),
    outcome: settled && s.outcome ? outcomeView(s.outcome) : null,
    events: (events || []).map(eventView),
    audit: s.audit ? {
      serverSeedHashHex: s.audit.serverSeedHashHex,
      clientSeedHex: s.audit.clientSeedHex,
      /* §5: null for the whole of the round, written only by settle. The module
       * already holds to that; this is the second lock on the same door. */
      serverSeedHex: settled ? s.audit.serverSeedHex : null,
    } : null,
  };
}

/** One resolved step, for the settled round's verify record. */
function stepRecord(session, action, verb, events) {
  const s = session.state;
  const rec = {
    n: priv(session).steps.length + 1,
    action, verb,
    phase: s.phase.kind,
    dotsEaten: s.dotsEaten,
    pelletsEaten: s.pelletsEaten,
    runupRung: s.runupRung,
    rung: s.rung,
    boardsCleared: s.boardsCleared,
    dotsLeftOnBoard: s.dotsLeftOnBoard,
    wagerLamports: String(s.wagerLamports),
    multiplierBps: String(M.meterBps(s)),
    /* The fake-Buster stream has its own counter and consumes a draw on every
     * surviving dot. A verifier that did not know whether it was running would
     * be one draw out of step from the first scare onwards, so the flag is on
     * the record. It is verify-only: the live view carries it too, and §5
     * permits it there. */
    fakeBusts: !!s.fakeBusts,
    events: events.map(eventView),
  };
  if (s.phase.kind === 'settled' && s.outcome) rec.outcome = outcomeView(s.outcome);
  return rec;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 3 · THE STEP DRIVER — one step, resolved, and not a fraction more
 * ──────────────────────────────────────────────────────────────────────────── */

function beginStep(session) {
  const p = priv(session);
  p.events = [];
  session.touchedAt = Date.now();
  return p;
}

/** Called the instant a round becomes settled. Moves the reveal and the step
 *  log out of the live session and into the verify store, and drops the seed
 *  from the session's private record — it is public now and belongs to the
 *  round record, not to the player's live session. */
function archive(session) {
  const p = priv(session);
  const s = session.state;
  if (s.phase.kind !== 'settled' || !p.roundNonce) return;
  ROUNDS.set(p.roundNonce, {
    roundId: p.roundNonce,
    serverSeedHex: s.audit ? s.audit.serverSeedHex : null,
    clientSeedHex: s.audit ? s.audit.clientSeedHex : null,
    serverSeedHashHex: s.audit ? s.audit.serverSeedHashHex : null,
    steps: p.steps,
  });
  p.roundSeed = null;
  p.roundNonce = null;
  p.steps = [];
}

function runStep(session, action, fn) {
  const p = beginStep(session);
  const verb = fn(session.state);
  const events = p.events;
  p.events = [];
  p.steps.push(stepRecord(session, action, verb, events));
  const view = roundView(session, events);
  if (session.state.phase.kind === 'settled') archive(session);
  return view;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 4 · THE PROTOCOL (§4)
 * ──────────────────────────────────────────────────────────────────────────── */

const ERR = {
  noSession: 'unknown or missing session',
  liveRound: 'a round is already live on this session',
  noRound: 'no round is live on this session',
  badNonce: 'unknown, spent, or foreign roundNonce',
  badClientSeed: 'clientSeedHex must be exactly ' + CLIENT_SEED_BYTES + ' bytes of hex',
  badWager: 'wagerLamports must be a decimal integer string',
  refused: 'the bet was refused',
  badBody: 'bad request body',
  notFound: 'not found',
  notSettled: 'no settled round with that id',
};

/** POST /rgs/session -> { sessionId, balanceLamports } */
function openSession() {
  const session = newSession();
  return { sessionId: session.id, balanceLamports: String(session.state.balanceLamports) };
}

/**
 * POST /rgs/open -> { roundNonce, serverSeedHashHex }
 *
 * §3 — THE ORDER IS THE PROPERTY. The server mints and publishes SHA-256 of its
 * seed HERE, one whole request before the client's seed exists. That is what
 * stops the operator grinding serverSeed candidates against a known clientSeed
 * until it finds one whose death dot suits the house. A single-request commit
 * carrying both halves would behave identically today and would have removed
 * the property, so it is non-conforming even then.
 *
 * The commitment is the FULL 64 hex. `legacy-warden.html` truncated to 128
 * bits; a truncated commitment is a commitment to 2^128 seeds.
 */
function openRound(session) {
  if (isLive(session)) return { code: 409, body: { error: ERR.liveRound } };
  /* A settled round is reset HERE and only here. `newRound` is a UI verb that
   * refuses to run on a live round and moves no money; the money verb is
   * `forfeit` and the client has to ask for it by name. */
  if (session.state.phase.kind === 'settled') M.newRound(session.state);

  const p = beginStep(session);
  const seed = csprng(SEED_BYTES);
  const nonce = hex(csprng(32));
  const hashHex = hex(sha256(seed));
  /* Bounded, so an unbounded `open` loop cannot grow a session without limit.
   * Holding several commitments buys a client nothing — a hash reveals nothing
   * about its seed, so choosing among N of them is choosing at random. */
  while (p.openSeeds.size >= MAX_OPEN_NONCES) {
    const k = p.openSeeds.keys().next();
    if (k.done) break;
    p.openSeeds.delete(k.value);
  }
  p.openSeeds.set(nonce, { seed, hashHex, at: Date.now() });
  p.events = [];
  return { code: 200, body: { roundNonce: nonce, serverSeedHashHex: hashHex } };
}

/**
 * POST /rgs/commit { roundNonce, wagerLamports, clientSeedHex } -> round view
 *
 * The client's bytes are used VERBATIM. They are not substituted, not re-rolled
 * and not "improved"; the only thing validated is the length, because a
 * silently-resized client seed is a silently different stream. An all-zero
 * client seed is a legal client choice and is accepted as one.
 *
 * THE NONCE IS SPENT THE MOMENT ITS SEED IS TAKEN OUT — before the module is
 * asked whether the bet is legal, and whether or not it says yes. If a failed
 * commit left the nonce open, an operator could look at the tape implied by
 * (its own seed, the client seed it has now been shown), decide it dislikes the
 * outcome, refuse the bet on a pretext and wait for the client to retry the
 * same nonce with a different client seed. That is grinding by rejection, and
 * spending on lookup is what closes it.
 */
function commitRound(session, body) {
  const p = priv(session);
  const nonce = typeof body.roundNonce === 'string' ? body.roundNonce : '';
  if (!/^[0-9a-f]{64}$/.test(nonce) || SPENT_NONCES.has(nonce) || !p.openSeeds.has(nonce)) {
    return { code: 409, body: { error: ERR.badNonce } };
  }
  const held = p.openSeeds.get(nonce);
  p.openSeeds.delete(nonce);
  SPENT_NONCES.add(nonce);

  const csHex = typeof body.clientSeedHex === 'string' ? body.clientSeedHex.toLowerCase() : '';
  if (!new RegExp('^[0-9a-f]{' + CLIENT_SEED_BYTES * 2 + '}$').test(csHex)) {
    return { code: 400, body: { error: ERR.badClientSeed } };
  }
  const wagerStr = typeof body.wagerLamports === 'string' ? body.wagerLamports : '';
  if (!/^[0-9]{1,20}$/.test(wagerStr)) return { code: 400, body: { error: ERR.badWager } };

  if (isLive(session)) return { code: 409, body: { error: ERR.liveRound } };
  if (session.state.phase.kind === 'settled') M.newRound(session.state);

  beginStep(session);
  session.state.wagerLamports = BigInt(wagerStr);
  const ok = M.commitSyncWithSeed(session.state, held.seed, bytesFromHex(csHex));
  if (!ok) {
    p.events = [];
    return { code: 400, body: { error: ERR.refused } };
  }
  /* The module hashes the seed itself when it seals. If its commitment and the
   * one published at `open` ever disagreed, the reveal would not check out and
   * the player would be right to say so — fail closed rather than serve it. */
  if (!session.state.audit || session.state.audit.serverSeedHashHex !== held.hashHex) {
    throw new Error('rgs: the sealed commitment does not match the published one');
  }

  p.roundSeed = held.seed;
  p.roundNonce = nonce;
  p.steps = [];
  const events = p.events;
  p.events = [];
  p.steps.push(stepRecord(session, 'commit', 'commit', events));
  return { code: 200, body: roundView(session, events) };
}

/* The four step verbs. ONE step each, resolving only what the player has
 * already committed to — §6. There is no fifth verb that looks forward. */
function stepEat(session) { return runStep(session, 'eat', (st) => M.eatDot(st)); }
function stepPellet(session) { return runStep(session, 'pellet', (st) => M.eatPowerPellet(st)); }
function stepGrab(session) { return runStep(session, 'grab', (st) => (M.grabRope(st) ? 'cashout' : 'rope-not-live')); }
function stepForfeit(session) { return runStep(session, 'forfeit', (st) => (M.forfeitRound(st) ? 'forfeit' : 'refused')); }

/** GET /rgs/verify/:roundId — settled rounds only; 404 while live. */
function verifyRound(roundId) {
  const rec = ROUNDS.get(roundId);
  if (!rec) return { code: 404, body: { error: ERR.notSettled } };
  return { code: 200, body: rec };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 5 · HTTP
 * ──────────────────────────────────────────────────────────────────────────── */

const ARGS = process.argv.slice(2);
const argOf = (name) => {
  const a = ARGS.find((x) => x.startsWith('--' + name + '='));
  return a ? a.slice(name.length + 3) : null;
};
const QUIET = ARGS.includes('--quiet');
const SERVE_STATIC = !ARGS.includes('--no-static');
/* PID-derived by default so two agents, two gates or two sessions never collide
 * on one port. `_qa-xl-play.mjs` uses the same idiom on a different base. */
const PORT = Number(argOf('port') || process.env.RGS_PORT || (5540 + (process.pid % 180)));

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain',
};

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, x-swoobah-session',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-max-age': '600',
};

/** Every /rgs/* body goes out through here. `JSON.stringify` THROWS on a
 *  BigInt, which is the fail-closed direction: a money field that forgot its
 *  `String()` becomes a 500, never a silently-wrong number. */
function sendJson(res, code, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(code, Object.assign({
    'content-type': 'application/json; charset=utf-8',
    'content-length': body.length,
    'cache-control': 'no-store',
  }, CORS));
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const chunks = [];
    req.on('data', (c) => {
      n += c.length;
      if (n > MAX_BODY_BYTES) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sessionOf(req) {
  const id = req.headers['x-swoobah-session'];
  if (typeof id !== 'string') return null;
  const s = SESSIONS.get(id);
  if (!s) return null;
  s.touchedAt = Date.now();
  return s;
}

function serveStatic(req, res, rel) {
  if (!SERVE_STATIC) { sendJson(res, 404, { error: ERR.notFound }); return; }
  const p = normalize(join(HERE, rel));
  if (p !== HERE && !p.startsWith(HERE + sep)) { sendJson(res, 404, { error: ERR.notFound }); return; }
  let st;
  try { st = statSync(p); } catch { sendJson(res, 404, { error: ERR.notFound }); return; }
  if (st.isDirectory()) { sendJson(res, 404, { error: ERR.notFound }); return; }
  const body = readFileSync(p);
  res.writeHead(200, {
    'content-type': MIME[extname(p).toLowerCase()] || 'application/octet-stream',
    'content-length': body.length,
    'cache-control': 'no-store',
  });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];
  let path;
  try { path = decodeURIComponent(url); } catch { path = url; }

  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }

  try {
    if (path.startsWith('/rgs/')) {
      /* ── THE SEVEN ENDPOINTS, AND NOTHING THAT LOOKS AHEAD ─────────────── */
      if (req.method === 'POST' && path === '/rgs/session') {
        sendJson(res, 200, openSession());
        return;
      }
      if (req.method === 'GET' && path.startsWith('/rgs/verify/')) {
        const r = verifyRound(path.slice('/rgs/verify/'.length));
        sendJson(res, r.code, r.body);
        return;
      }
      if (req.method !== 'POST') { sendJson(res, 405, { error: ERR.notFound }); return; }

      const session = sessionOf(req);
      if (!session) { sendJson(res, 401, { error: ERR.noSession }); return; }

      if (path === '/rgs/open') {
        const r = openRound(session);
        sendJson(res, r.code, r.body);
        return;
      }
      if (path === '/rgs/commit') {
        let body;
        try { body = JSON.parse(await readBody(req) || '{}'); }
        catch { sendJson(res, 400, { error: ERR.badBody }); return; }
        if (!body || typeof body !== 'object') { sendJson(res, 400, { error: ERR.badBody }); return; }
        const r = commitRound(session, body);
        sendJson(res, r.code, r.body);
        return;
      }
      const STEPS = {
        '/rgs/eat': stepEat, '/rgs/pellet': stepPellet,
        '/rgs/grab': stepGrab, '/rgs/forfeit': stepForfeit,
      };
      const step = STEPS[path];
      if (step) {
        if (!isLive(session)) { sendJson(res, 409, { error: ERR.noRound }); return; }
        sendJson(res, 200, step(session));
        return;
      }
      sendJson(res, 404, { error: ERR.notFound });
      return;
    }

    const rel = normalize(path).replace(/^[/\\]+/, '') || 'boardxl.html';
    serveStatic(req, res, rel);
  } catch (e) {
    /* A FIXED STRING. Never `e.message`, never a stack: an error path that
     * echoes internals is the cheapest way a seed leaves a process, and §5's
     * MUST NOT list names "error text" explicitly. */
    if (!QUIET) console.error('rgs: 500 on ' + req.method + ' ' + path + ' — ' + (e && e.message));
    try { sendJson(res, 500, { error: 'internal error' }); } catch { res.end(); }
  }
});

server.listen(PORT, '127.0.0.1', () => {
  if (QUIET) { console.log(String(PORT)); return; }
  console.log('rgs  ·  the server seed lives here, and nowhere else');
  console.log('     http://127.0.0.1:' + PORT + '/rgs/session   (POST)');
  if (SERVE_STATIC) console.log('     http://127.0.0.1:' + PORT + '/boardxl.html');
  console.log('     pid ' + process.pid + '  ·  in-memory sessions  ·  one step per request');
});

setInterval(sweep, 60000).unref();

process.on('SIGINT', () => { server.close(() => process.exit(0)); });
process.on('SIGTERM', () => { server.close(() => process.exit(0)); });
