/* SWOOB KENO — money math. Pure. No DOM, no floats in any payout path.
 *
 * Shape (Tim + Jev 2026-09-17): 40 numbers, pick 1..10, 10 drawn.
 * P(k hits | n picks) = C(n,k) * C(40-n, 10-k) / C(40,10)   (hypergeometric, exact BigInt)
 *
 * Money discipline (Swoobz Domain A):
 *  - every monetary value is a bigint in micro-units (1.000000 = 1_000_000n)
 *  - multipliers are basis points (ONE_X_BPS = 10_000n); 3.96x = 39_600n
 *  - payout = floor(wager * mult_bps / ONE_X_BPS)  — floor ONCE, at settle, house-favoured
 *  - fail-closed: any out-of-range input throws
 *  - RTP per pick-count must sit in [RTP_MIN_BPS, RTP_MAX_BPS]; checked at module load
 *
 * The pay table is the ONLY tunable. The draw is fixed by the seed (framework/fair.js).
 */

export const BOARD_SIZE = 40;
export const DRAW_COUNT = 10;
export const MIN_PICKS = 1;
export const MAX_PICKS = 10;
export const ONE_X_BPS = 10_000n;
export const MICRO = 1_000_000n;            // 1.000000 units
export const RTP_MIN_BPS = 9_600n;
export const RTP_MAX_BPS = 9_700n;

/** Pay table "classic": index = picks, value = multiplier in bps per hit-count (0..picks).
 *  Tuned 2026-09-17 by tune-paytable.mjs so every row lands in [96.00%, 97.00%]. */
export const PAYTABLE_BPS = Object.freeze({
  1:  [0n, 38_600n],
  2:  [0n, 19_000n, 40_600n],
  3:  [0n,  9_800n, 30_200n, 100_000n],
  4:  [0n,  7_800n, 17_500n,  48_700n, 216_000n],
  5:  [0n,  2_400n, 13_600n,  39_900n, 160_700n,  360_000n],
  6:  [0n,      0n,  9_700n,  36_000n,  68_200n,  160_800n,  400_000n],
  7:  [0n,      0n,  4_600n,  29_200n,  43_800n,  136_400n,  302_200n,  600_000n],
  8:  [0n,      0n,      0n,  21_400n,  38_900n,  126_600n,  214_300n,  535_900n,  700_000n],
  9:  [0n,      0n,      0n,  15_100n,  29_200n,   77_900n,  146_200n,  428_900n,  584_900n,  850_000n],
  10: [0n,      0n,      0n,  13_600n,  21_900n,   43_800n,   77_900n,  165_600n,  487_100n,  779_500n, 1_000_000n],
});
for (const row of Object.values(PAYTABLE_BPS)) Object.freeze(row);   // deep-frozen: no row is writable

/* ---------- combinatorics (BigInt, exact) ---------- */
const _binom = new Map();
export function binom(n, k) {
  if (k < 0 || k > n) return 0n;
  const key = n * 64 + k;
  const hit = _binom.get(key);
  if (hit !== undefined) return hit;
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  _binom.set(key, r);
  return r;
}
export const TOTAL_DRAWS = binom(BOARD_SIZE, DRAW_COUNT); // 847,660,528

/** Number of draws (out of TOTAL_DRAWS) that hit exactly k of n picked numbers. */
export function hitWays(picks, k) {
  assertPicks(picks);
  if (k < 0 || k > picks) throw new RangeError('hits out of range');
  return binom(picks, k) * binom(BOARD_SIZE - picks, DRAW_COUNT - k);
}

/** Exact RTP in bps (floored) for a pick count. */
export function rtpBps(picks) {
  assertPicks(picks);
  const row = PAYTABLE_BPS[picks];
  let num = 0n;
  for (let k = 0; k <= picks; k++) num += hitWays(picks, k) * row[k];
  return num / TOTAL_DRAWS;
}

/** Exact RTP as a rational {num, den} in bps (for gates that want no flooring). */
export function rtpRational(picks) {
  assertPicks(picks);
  const row = PAYTABLE_BPS[picks];
  let num = 0n;
  for (let k = 0; k <= picks; k++) num += hitWays(picks, k) * row[k];
  return { num, den: TOTAL_DRAWS };
}

/** Probability of exactly k hits as a rational. */
export function hitProbability(picks, k) {
  return { num: hitWays(picks, k), den: TOTAL_DRAWS };
}

/* ---------- settlement ---------- */
export function multiplierBps(picks, hits) {
  assertPicks(picks);
  if (!Number.isInteger(hits) || hits < 0 || hits > picks) throw new RangeError('hits out of range');
  return PAYTABLE_BPS[picks][hits];
}

/** payout in micro-units. Floors toward zero once. */
export function settlePayout(wagerMicro, picks, hits) {
  if (typeof wagerMicro !== 'bigint' || wagerMicro < 0n) throw new TypeError('wager must be a non-negative bigint');
  return (wagerMicro * multiplierBps(picks, hits)) / ONE_X_BPS;
}

/** Count hits between a pick set and a draw set (both arrays of 0-based numbers). */
export function countHits(picks, drawn) {
  const d = new Set(drawn);
  let h = 0;
  for (const p of picks) if (d.has(p)) h++;
  return h;
}

export function assertPicks(picks) {
  if (!Number.isInteger(picks) || picks < MIN_PICKS || picks > MAX_PICKS) throw new RangeError('picks out of range');
}

export function assertPickSet(set) {
  if (!Array.isArray(set)) throw new TypeError('picks must be an array');
  assertPicks(set.length);
  const seen = new Set();
  for (const p of set) {
    if (!Number.isInteger(p) || p < 0 || p >= BOARD_SIZE) throw new RangeError('pick out of board');
    if (seen.has(p)) throw new RangeError('duplicate pick');
    seen.add(p);
  }
}

/* ---------- load-time drift gate ---------- */
export function mirrorRoundtripCheck() {
  if (TOTAL_DRAWS !== 847_660_528n) throw new Error('C(40,10) drift');
  for (let n = MIN_PICKS; n <= MAX_PICKS; n++) {
    const row = PAYTABLE_BPS[n];
    if (!row) throw new Error(`paytable row ${n} missing`);
    if (row.length !== n + 1) throw new Error(`paytable row ${n} length`);
    for (let k = 1; k <= n; k++) if (row[k] < row[k - 1]) throw new Error(`paytable row ${n} not monotonic`);
    const { num, den } = rtpRational(n);
    if (num < RTP_MIN_BPS * den || num > RTP_MAX_BPS * den) throw new Error(`RTP drift: picks=${n} rtp=${num / den} bps`);
  }
  // golden vector: 1 pick, 1 hit
  if (settlePayout(MICRO, 1, 1) !== 3_860_000n) throw new Error('golden vector 1/1 drift');
  return true;
}
mirrorRoundtripCheck();
