/* SWOOBZ ARCADE framework — provably-fair draw (Glass Box).
 * Works in the browser (crypto.subtle) and in Node (globalThis.crypto).
 *
 * roundKey = SHA-256( serverSeed || ':' || clientSeed || ':' || nonce || ':' || tag || ':P' || sortedPicks )
 * The player's PICKS are part of the key (verotty round 2, 2026-09-17): without them a self-consistent
 * forged receipt (picks := drawn) verifies. With them, a receipt only verifies for the card actually played,
 * and the server still cannot steer the draw because its seed is committed before the picks are known.
 * The draw is a partial Fisher-Yates over [0, boardSize) driven by a SHA-256 counter stream
 * keyed on roundKey, rejection-sampled so every index is uniform. Same inputs → same draw,
 * in every runtime; the receipt re-derives it with this exact function.
 *
 * The SERVER seed is committed BEFORE the round as its SHA-256 hash (serverSeedHashHex) and
 * revealed at settle. In this client-only export the "server" is a local mint (see round.js);
 * a real host must mint + commit server-side. Say so in every report. */

const enc = new TextEncoder();
const subtle = globalThis.crypto.subtle;

export function bytesToHex(b) { return [...b].map(x => x.toString(16).padStart(2, '0')).join(''); }
export function hexToBytes(h) {
  if (typeof h !== 'string' || h.length % 2 || /[^0-9a-f]/i.test(h)) throw new TypeError('bad hex');
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}
export async function sha256Hex(input) {
  const data = typeof input === 'string' ? enc.encode(input) : input;
  return bytesToHex(new Uint8Array(await subtle.digest('SHA-256', data)));
}
export function randomSeedHex(bytes = 32) {
  const b = new Uint8Array(bytes); globalThis.crypto.getRandomValues(b); return bytesToHex(b);
}

/** Counter-mode byte stream keyed on roundKeyHex. */
async function* byteStream(roundKeyHex) {
  let ctr = 0;
  for (;;) {
    const block = hexToBytes(await sha256Hex(`${roundKeyHex}:${ctr++}`));
    for (const b of block) yield b;
  }
}

/** The largest multiple of n that fits in a 16-bit word: words >= limit are rejected, so every
 *  residue class is equally likely (no modulo bias). Exported so the gate can check the arithmetic. */
export function rejectionLimit(n) { return 65536 - (65536 % n); }

/** Uniform int in [0, n) by rejection on 16-bit words (n <= 65536). */
async function uniform(stream, n) {
  const limit = rejectionLimit(n);
  for (;;) {
    const hi = (await stream.next()).value, lo = (await stream.next()).value;
    const w = hi * 256 + lo;
    if (w < limit) return w % n;
  }
}

/** Derive the round key from the committed material. tag = domain separation per game/shape. */
export function picksCommit(picks) {
  if (!Array.isArray(picks) || picks.length === 0) throw new TypeError('picks required for the commitment');
  if (!picks.every(p => Number.isInteger(p) && p >= 0)) throw new TypeError('picks must be non-negative integers');
  const sorted = picks.slice().sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) if (sorted[i] === sorted[i - 1]) throw new TypeError('duplicate pick');
  return sorted.length + ':' + sorted.join(',');   // length-prefixed: no delimiter collision
}
export async function deriveRoundKeyHex({ serverSeedHex, clientSeed, nonce, tag, picks }) {
  if (!/^[0-9a-f]{64}$/.test(serverSeedHex)) throw new TypeError('serverSeedHex must be 32 bytes hex');
  if (typeof clientSeed !== 'string' || !clientSeed) throw new TypeError('clientSeed required');
  if (!Number.isInteger(nonce) || nonce < 0) throw new TypeError('nonce must be a non-negative int');
  if (typeof tag !== 'string' || !tag) throw new TypeError('tag required');
  return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:${tag}:P${picksCommit(picks)}`);
}

/** Draw `count` distinct numbers out of [0, boardSize), in draw order. */
export async function deriveDraw({ serverSeedHex, clientSeed, nonce, tag, picks, boardSize, count }) {
  if (!Number.isInteger(boardSize) || boardSize < 2 || boardSize > 65536) throw new RangeError('boardSize');
  if (!Number.isInteger(count) || count < 1 || count > boardSize) throw new RangeError('count');
  const key = await deriveRoundKeyHex({ serverSeedHex, clientSeed, nonce, tag, picks });
  const stream = byteStream(key);
  const pool = Array.from({ length: boardSize }, (_, i) => i);
  const out = [];
  for (let i = 0; i < count; i++) {
    const j = i + await uniform(stream, boardSize - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
    out.push(pool[i]);
  }
  return { roundKeyHex: key, drawn: out };
}

/** Receipt verification: re-derive the draw AND, when a money binder is supplied, the money.
 *  money = { countHits, multiplierBps, settlePayout } from the game's math module, so a receipt
 *  that lies about hits / multiplier / payout / risk reads MISMATCH. Returns {ok, hashOk, drawOk, moneyOk, expected}. */
export async function verifyReceipt(r, money = null) {
  const hashOk = (await sha256Hex(r.serverSeedHex)) === r.serverSeedHashHex;
  const { drawn } = await deriveDraw(r);
  const drawOk = drawn.length === r.drawn.length && drawn.every((v, i) => v === r.drawn[i]);
  let moneyOk = (r.wager === undefined) === (r.payout === undefined);   // both or neither, never one
  if (money && moneyOk) {
    const hits = money.countHits(r.picks, drawn);
    // r.risk (S16 O-risk): the round's pay table; absent on a pre-risk receipt = classic (the money binder's default). An unknown risk throws RangeError('unknown risk') -> MISMATCH (only that one is caught).
    try {
      moneyOk = hits === r.hits && money.multiplierBps(r.picks.length, hits, r.risk) === r.multBps
        && (r.wager === undefined || money.settlePayout(r.wager, r.picks.length, hits, r.risk) === r.payout);
    } catch (e) {   // S16 O-risk F1: ONLY the unknown-risk RangeError reads MISMATCH; any other throw (malformed receipt, a math.js bug) surfaces as before
      if (!(e instanceof RangeError) || e.message !== 'unknown risk') throw e;
      moneyOk = false;
    }
  }
  return { ok: hashOk && drawOk && moneyOk, hashOk, drawOk, moneyOk, expected: drawn };
}
