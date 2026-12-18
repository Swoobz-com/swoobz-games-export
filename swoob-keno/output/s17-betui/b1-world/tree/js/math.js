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

/* ---------- risk tables (S16 O-risk, Tim 2026-10-19: "Risico-keuze erbij") ----------
 * classic = the table above, byte-identical, and the DEFAULT: nothing changes unless the player switches.
 * low / medium / high = Stake's row SHAPES (as recalled from public sources, output/stake-compare/stake-rtp.mjs), scaled into our band:
 * per row f = 9650 bps / Stake's row RTP; the headline (top) cell keeps Stake's own value when the other cells can absorb it within 1 % of the
 * pure scale, else the scaled top is rounded to the coarsest round grid that still lands in band; the other cells are re-scaled to 96.50 %
 * and rounded half-up to the 0.01x grid (100 bps, the classic grid: what fmtX shows is what settles). Zeros stay zero. Derivation, inputs and
 * per-row RTP: output/s16-ui/O-risk/verify-pack/derive-tables.mjs. Every row is checked in [RTP_MIN_BPS, RTP_MAX_BPS] at load (below).
 * The DRAW never depends on the risk (round.js keeps one tag for every risk); only settlement reads the round's risk table. */
const LOW_BPS = {
  1:  [     6_900n,    18_000n],
  2:  [         0n,    19_400n,    38_000n],
  3:  [         0n,    10_800n,    13_600n,   250_000n],
  4:  [         0n,         0n,    21_300n,    76_600n,   900_000n],
  5:  [         0n,         0n,    14_600n,    40_800n,   126_400n, 3_000_000n],
  6:  [         0n,         0n,    10_700n,    19_500n,    60_400n,   973_600n, 7_000_000n],
  7:  [         0n,         0n,    10_700n,    15_600n,    34_100n,   146_300n, 2_194_300n, 7_000_000n],
  8:  [         0n,         0n,    10_700n,    14_600n,    19_500n,    53_600n,   380_100n,   974_700n, 8_000_000n],
  9:  [         0n,         0n,    10_700n,    12_700n,    16_600n,    24_400n,    73_100n,   487_000n, 2_435_200n,10_000_000n],
  10: [         0n,         0n,    10_700n,    11_700n,    12_700n,    17_600n,    34_200n,   127_000n,   488_600n, 2_442_800n,10_000_000n],
};
const MEDIUM_BPS = {
  1:  [     3_900n,    26_900n],
  2:  [         0n,    17_400n,    51_000n],
  3:  [         0n,         0n,    27_100n,   490_000n],
  4:  [         0n,         0n,    16_500n,    97_000n, 1_000_000n],
  5:  [         0n,         0n,    13_600n,    38_800n,   135_900n, 3_900_000n],
  6:  [         0n,         0n,         0n,    29_300n,    87_800n, 1_755_700n, 7_100_000n],
  7:  [         0n,         0n,         0n,    19_500n,    68_200n,   292_500n, 3_900_000n, 8_000_000n],
  8:  [         0n,         0n,         0n,    19_500n,    39_000n,   107_300n,   653_600n, 3_901_900n, 9_000_000n],
  9:  [         0n,         0n,         0n,    19_500n,    24_400n,    48_800n,   146_300n,   975_300n, 4_876_600n,10_000_000n],
  10: [         0n,         0n,         0n,    15_600n,    19_500n,    39_000n,    68_300n,   253_500n,   975_000n, 4_875_000n,10_000_000n],
};
const HIGH_BPS = {
  1:  [         0n,    38_600n],
  2:  [         0n,         0n,   167_000n],
  3:  [         0n,         0n,         0n,   795_000n],
  4:  [         0n,         0n,         0n,    97_400n, 2_530_000n],
  5:  [         0n,         0n,         0n,    43_700n,   466_000n, 4_500_000n],
  6:  [         0n,         0n,         0n,         0n,   107_100n, 3_408_000n, 7_100_000n],
  7:  [         0n,         0n,         0n,         0n,    68_200n,   877_500n, 3_900_000n, 8_000_000n],
  8:  [         0n,         0n,         0n,         0n,    48_800n,   195_000n, 2_632_900n, 5_850_900n, 9_000_000n],
  9:  [         0n,         0n,         0n,         0n,    39_000n,   107_300n,   546_100n, 4_875_500n, 7_800_800n,10_000_000n],
  10: [         0n,         0n,         0n,         0n,    34_100n,    78_000n,   126_700n,   614_000n, 4_873_300n, 7_797_300n,10_000_000n],
};
export const RISKS = Object.freeze(['classic', 'low', 'medium', 'high']);
export const DEFAULT_RISK = 'classic';
const freezeTable = t => { for (const row of Object.values(t)) Object.freeze(row); return Object.freeze(t); };
/** Every risk's table, deep-frozen. PAYTABLES_BPS.classic IS PAYTABLE_BPS (the same frozen object).
 *  MAX WIN (Tim 2026-10-19, S16 O-risk F1): NO max-win cap. A cell pays exactly its table value: classic tops out at 100x, low / medium /
 *  high at 1000x, so at the top bet (100.00) the single-round exposure is 100 000.00. The host sets any liability limit; nothing in this
 *  module clamps a payout. The help footnote derives its biggest-pay number from these tables (js/pay-disclosure.js), it is never typed.
 *  13 paying cells are shared by two tables (a relabelled receipt cannot be told apart there); that is harmless (same cell, same pay) and left as is. */
export const PAYTABLES_BPS = Object.freeze({ classic: PAYTABLE_BPS, low: freezeTable(LOW_BPS), medium: freezeTable(MEDIUM_BPS), high: freezeTable(HIGH_BPS) });

/** Fail-closed: only the four names above (an own-list check, so 'toString' / '__proto__' never resolve to a prototype member). */
export function assertRisk(risk) {
  if (typeof risk !== 'string' || !RISKS.includes(risk)) throw new RangeError('unknown risk');
}
/** The pay row of a risk. risk omitted (undefined) = classic, the pre-risk behaviour; any other non-name throws. */
export function payRow(picks, risk = DEFAULT_RISK) {
  assertPicks(picks); assertRisk(risk);
  return PAYTABLES_BPS[risk][picks];
}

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

/** Exact RTP in bps (floored) for a pick count (and risk; omitted = classic). */
export function rtpBps(picks, risk = DEFAULT_RISK) {
  const row = payRow(picks, risk);
  let num = 0n;
  for (let k = 0; k <= picks; k++) num += hitWays(picks, k) * row[k];
  return num / TOTAL_DRAWS;
}

/** Exact RTP as a rational {num, den} in bps (for gates that want no flooring). */
export function rtpRational(picks, risk = DEFAULT_RISK) {
  const row = payRow(picks, risk);
  let num = 0n;
  for (let k = 0; k <= picks; k++) num += hitWays(picks, k) * row[k];
  return { num, den: TOTAL_DRAWS };
}

/** Probability of exactly k hits as a rational. */
export function hitProbability(picks, k) {
  return { num: hitWays(picks, k), den: TOTAL_DRAWS };
}

/* ---------- settlement ----------
 * risk = the ROUND's risk (round.js always passes it). Omitted (undefined) = classic, which is exactly what every pre-risk caller and every
 * pre-risk receipt meant; any other value that is not one of RISKS throws. */
export function multiplierBps(picks, hits, risk = DEFAULT_RISK) {
  const row = payRow(picks, risk);
  if (!Number.isInteger(hits) || hits < 0 || hits > picks) throw new RangeError('hits out of range');
  return row[hits];
}

/** payout in micro-units. Floors toward zero once. */
export function settlePayout(wagerMicro, picks, hits, risk = DEFAULT_RISK) {
  if (typeof wagerMicro !== 'bigint' || wagerMicro < 0n) throw new TypeError('wager must be a non-negative bigint');
  return (wagerMicro * multiplierBps(picks, hits, risk)) / ONE_X_BPS;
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
  if (PAYTABLES_BPS.classic !== PAYTABLE_BPS || !Object.isFrozen(PAYTABLES_BPS) || Object.keys(PAYTABLES_BPS).join() !== RISKS.join()) throw new Error('risk tables drift');
  for (const risk of RISKS) {
    const table = PAYTABLES_BPS[risk];
    if (!table || !Object.isFrozen(table) || Object.keys(table).length !== MAX_PICKS) throw new Error(`paytable ${risk} shape`);
    for (let n = MIN_PICKS; n <= MAX_PICKS; n++) {
      const row = table[n];
      if (!row) throw new Error(`paytable ${risk} row ${n} missing`);
      if (!Object.isFrozen(row)) throw new Error(`paytable ${risk} row ${n} writable`);
      if (row.length !== n + 1) throw new Error(`paytable ${risk} row ${n} length`);
      for (let k = 0; k <= n; k++) if (typeof row[k] !== 'bigint' || row[k] < 0n) throw new Error(`paytable ${risk} row ${n} cell`);
      for (let k = 1; k <= n; k++) if (row[k] < row[k - 1]) throw new Error(`paytable ${risk} row ${n} not monotonic`);
      if (row[n] <= 0n) throw new Error(`paytable ${risk} row ${n} top`);
      const { num, den } = rtpRational(n, risk);
      if (num < RTP_MIN_BPS * den || num > RTP_MAX_BPS * den) throw new Error(`RTP drift: risk=${risk} picks=${n} rtp=${num / den} bps`);
    }
  }
  // golden vector: 1 pick, 1 hit
  if (settlePayout(MICRO, 1, 1) !== 3_860_000n) throw new Error('golden vector 1/1 drift');
  return true;
}
mirrorRoundtripCheck();
