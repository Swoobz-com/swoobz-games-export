/* S45 round 7 · item 3 — WHAT IS LEFT IN THE TAIL. Reads a gaps-*.json produced by gaps-r7.mjs and,
 * for every per-sheet revisit gap over the 64 ms bound, asks which of the two causes it is:
 *   STALL      the paints inside the gap were too slow: windows x paintInterval alone exceeds 64 ms,
 *              i.e. no schedule with this window count could have closed it. (A gap with a single
 *              paint interval over 64 ms cannot be closed by ANY schedule: nothing paints.)
 *   SCHEDULE   the paints were fast enough and the sheet still waited — the schedule skipped it.
 * The paint clock used is the TOUCHED-PAINT series (the distinct wall stamps in the same run), which
 * is the only cadence the residency can act on.   node gap-attribution.mjs <gaps json> [windows]
 */
import { readFileSync, writeFileSync } from 'node:fs';
const F = process.argv[2], WINDOWS = Number(process.argv[3] || 3), BOUND = 64;
const j = JSON.parse(readFileSync(F, 'utf8'));
const paints = [...new Set(j.rows.map((r) => r[1]))].sort((a, b) => a - b);
const by = {};
for (const [lab, w] of j.rows) (by[lab] = by[lab] || []).push(w);
const r1 = (x) => Math.round(x * 10) / 10;
const out = { file: F, windows: WINDOWS, bound: BOUND, touchedPaints: paints.length, perLabel: {}, totals: { over: 0, stall: 0, schedule: 0, noPaintAtAll: 0 }, worstSchedule: null };
for (const lab of Object.keys(by).sort()) {
  const t = by[lab].slice().sort((a, b) => a - b);
  const rows = [];
  for (let i = 1; i < t.length; i++) {
    const gap = t[i] - t[i - 1];
    if (gap <= BOUND) continue;
    const inside = paints.filter((p) => p >= t[i - 1] && p <= t[i]);
    let maxInt = 0;
    for (let k = 1; k < inside.length; k++) maxInt = Math.max(maxInt, inside[k] - inside[k - 1]);
    const paintsInGap = Math.max(0, inside.length - 1);
    /* the schedule could only have closed this gap if WINDOWS paints of at most BOUND/WINDOWS ms
     * each fitted inside it */
    const stall = maxInt > BOUND / WINDOWS || paintsInGap < WINDOWS;
    rows.push({ gap: r1(gap), paintsInGap, maxPaintInterval: r1(maxInt), cause: stall ? 'STALL' : 'SCHEDULE' });
    out.totals.over += 1;
    out.totals[stall ? 'stall' : 'schedule'] += 1;
    if (paintsInGap === 0) out.totals.noPaintAtAll += 1;
    if (!stall && (!out.worstSchedule || gap > out.worstSchedule.gap)) out.worstSchedule = { label: lab, gap: r1(gap), paintsInGap, maxPaintInterval: r1(maxInt) };
  }
  out.perLabel[lab] = { draws: t.length, over: rows.length, stall: rows.filter((r) => r.cause === 'STALL').length, schedule: rows.filter((r) => r.cause === 'SCHEDULE').length, worst: rows.sort((a, b) => b.gap - a.gap).slice(0, 3) };
}
const ints = paints.slice(1).map((p, i) => p - paints[i]).sort((a, b) => a - b);
out.paintInterval = { n: ints.length, p50: r1(ints[Math.floor(0.5 * ints.length)]), p95: r1(ints[Math.floor(0.95 * ints.length)]), p99: r1(ints[Math.floor(0.99 * ints.length)]), max: r1(ints[ints.length - 1]),
  overBoundOverWindows: ints.filter((x) => x > BOUND / WINDOWS).length, share: r1(100 * ints.filter((x) => x > BOUND / WINDOWS).length / ints.length) + '%' };
writeFileSync(F.replace(/\.json$/, '-attribution.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, perLabel: undefined }, null, 1));
for (const lab of Object.keys(out.perLabel)) console.log(lab.padEnd(18), JSON.stringify(out.perLabel[lab]));
