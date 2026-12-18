/* SWOOBZ ARCADE framework — the progression spine (Engagement Layer §1).
 * PROGRESSION ECONOMY ONLY. Nothing here may read or change a payout. Points are not money.
 *
 * - points are bigint micro-units; the lifetime total NEVER resets
 * - loss-amplified accrual: 1.5x on a losing round, 1.0x on a winning round (Ownership Engine)
 * - computeRank is pure, deterministic, monotonic, fail-closed (negative → 0)
 * - the ladder is a module-const ascending array starting at 0n
 * - rewards are cosmetic/identity only (titles now; skins later), soulbound by definition */

export const POINTS_PER_UNIT_WAGERED = 1_000_000n;      // 1 point per 1.000000 wagered
export const LOSS_AMP_NUM = 3n, LOSS_AMP_DEN = 2n;      // 1.5x on loss

/** rung i needs RANK_THRESHOLDS[i] lifetime points. Rank 2 is about 30 rounds at 1 unit. */
export const RANK_THRESHOLDS = Object.freeze([
  0n, 10n, 30n, 75n, 150n, 300n, 600n, 1_200n, 2_500n, 5_000n, 10_000n, 25_000n,
].map(p => p * POINTS_PER_UNIT_WAGERED));

export const RANK_TITLES = Object.freeze([
  'Newcomer', 'Ball Spotter', 'Card Marker', 'Lucky Dip', 'Board Reader', 'Number Runner',
  'Hot Hand', 'Regular', 'Marquee Name', 'Neon Legend', 'Pier Boss', 'Swoobz Icon',
]);

/** Points earned for one settled round. EV-neutral: points are not money. */
export function pointsForRound(wagerMicro, payoutMicro) {
  if (typeof wagerMicro !== 'bigint' || typeof payoutMicro !== 'bigint') throw new TypeError('bigint');
  if (wagerMicro < 0n || payoutMicro < 0n) throw new RangeError('negative');
  const base = wagerMicro; // 1 point-unit per 1.000000 wagered, already micro
  return payoutMicro < wagerMicro ? (base * LOSS_AMP_NUM) / LOSS_AMP_DEN : base;
}

export function computeRank(lifetimePoints) {
  if (typeof lifetimePoints !== 'bigint' || lifetimePoints < 0n) return 0;
  let r = 0;
  for (let i = 0; i < RANK_THRESHOLDS.length; i++) if (lifetimePoints >= RANK_THRESHOLDS[i]) r = i;
  return r;
}

/** Progress toward the next rung, floored to a permille (0..1000). 1000 at the apex. */
export function progressPermille(lifetimePoints) {
  const r = computeRank(lifetimePoints);
  if (r >= RANK_THRESHOLDS.length - 1) return 1000;
  const lo = RANK_THRESHOLDS[r], hi = RANK_THRESHOLDS[r + 1];
  const p = lifetimePoints < lo ? lo : lifetimePoints;
  return Number(((p - lo) * 1000n) / (hi - lo));
}

export function rankTitle(rank) { return RANK_TITLES[Math.max(0, Math.min(rank, RANK_TITLES.length - 1))]; }

(function selfCheck() {
  for (let i = 1; i < RANK_THRESHOLDS.length; i++) if (RANK_THRESHOLDS[i] <= RANK_THRESHOLDS[i - 1]) throw new Error('ladder not ascending');
  if (RANK_THRESHOLDS[0] !== 0n) throw new Error('rank 0 must be free');
  if (RANK_TITLES.length !== RANK_THRESHOLDS.length) throw new Error('titles/ladder length');
  if (computeRank(-1n) !== 0 || computeRank(0n) !== 0) throw new Error('fail-closed');
  if (pointsForRound(1_000_000n, 0n) !== 1_500_000n) throw new Error('loss amp');
  if (pointsForRound(1_000_000n, 2_000_000n) !== 1_000_000n) throw new Error('win amp');
})();
