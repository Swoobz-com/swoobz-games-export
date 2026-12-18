/* SWOOB KENO · S16 O-risk F1: the numbers the help footnote prints (return to player, biggest pay), DERIVED from the pay tables in
 * js/math.js, never typed. Pure (no DOM, no state): validate.mjs runs it against the shipped math AND against every mutated math.js,
 * so a table edit that moves a number moves the sentence, and a hard-coded sentence cannot survive the gate.
 *
 * The range covers EVERY pick count of the risk and always CONTAINS the real values (the low end is floored and the high end is
 * ceilinged to the 0.01 % grid, exact BigInt rationals from M.rtpRational, no float). The biggest pay is the largest cell of the
 * table; `where` lists, per pick count that reaches it, the FIRST hit count that pays it ("9 of 9", "10 of 10"). Display only. */

const pct = bps => `${bps / 100n}.${String(bps % 100n).padStart(2, '0')}`;
const fmtX = bps => `${bps / 10_000n}${bps % 10_000n ? '.' + String(bps % 10_000n).padStart(4, '0').replace(/0+$/, '') : ''}x`;
const list = parts => parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} or ${parts[parts.length - 1]}`;

/** @param M the math module (js/math.js)  @param risk one of M.RISKS  @returns {{rtpMinBps, rtpMaxBps, maxBps, where: string[]}} */
export function payDisclosure(M, risk) {
  let rtpMin = null, rtpMax = null, maxBps = 0n;
  for (let n = M.MIN_PICKS; n <= M.MAX_PICKS; n++) {
    const { num, den } = M.rtpRational(n, risk);
    const floor = num / den, ceil = (num + den - 1n) / den;
    if (rtpMin === null || floor < rtpMin) rtpMin = floor;
    if (rtpMax === null || ceil > rtpMax) rtpMax = ceil;
    for (const cell of M.payRow(n, risk)) if (cell > maxBps) maxBps = cell;
  }
  const where = [];
  for (let n = M.MIN_PICKS; n <= M.MAX_PICKS; n++) {
    const row = M.payRow(n, risk);
    const first = row.findIndex(cell => cell === maxBps);
    if (first >= 0) where.push(`${first} of ${n}`);
  }
  return { rtpMinBps: rtpMin, rtpMaxBps: rtpMax, maxBps, where };
}

/** The footnote's tail for one risk. `label` is the risk's display name (copy lives with the UI, not here). */
export function payDisclosureText(M, risk, label) {
  const d = payDisclosure(M, risk);
  return `${label} risk · return to player ${pct(d.rtpMinBps)}% to ${pct(d.rtpMaxBps)}% on every pick count · biggest pay ${fmtX(d.maxBps)} your bet (${list(d.where)}).`;
}
