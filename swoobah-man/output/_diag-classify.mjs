/* _diag-classify.mjs — read the sweep _diag-coins.mjs wrote and attribute every
 * damaged coin to the pass that damaged it. Pure arithmetic, no browser.
 *
 *   noCast   keeps the BANNER, drops the cast  -> a coin still dark here is the banner's
 *   noBanner keeps the CAST,   drops the banner -> a coin still wrong here is the cast's
 */
import { readFile } from 'node:fs/promises';

const { res } = JSON.parse(await readFile(new URL('./_diag-coins.json', import.meta.url), 'utf8'));
const lum = (c) => {
  if (!c) return null;
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const de = (a, b) => a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : null;

const n = res.coins.length;
const rows = [];
for (let i = 0; i < n; i++) {
  const o = res.coins[i];
  const base = res.phases.base[i].ink, nb = res.phases.noBanner[i].ink,
        nc = res.phases.noCast[i].ink, cl = res.phases.clean[i].ink;
  rows.push({
    ...o, base, nb, nc, cl,
    cx: res.cells[i][0], cy: res.cells[i][1],
    dBanner: de(nc, cl),      // damage that survives dropping the cast  = banner's
    dCast: de(nb, cl),        // damage that survives dropping the banner = cast's
    dTotal: de(base, cl),
    rBanner: lum(nc) / lum(cl),
    rCast: lum(nb) / lum(cl),
    rTotal: lum(base) / lum(cl),
  });
}

/* THE NOISE FLOOR, from coins nothing touches: the biggest dE between the base
 * and clean renders among coins outside the plate box and off every cast tile.
 * A threshold picked off the population instead of chosen. */
const P = res.banner2;
const inPlate = (r) => r.cx >= P.x0 && r.cx <= P.x1 && r.cy >= P.y0 && r.cy <= P.y1;
const castTiles = res.hunterDens.map((h) => `${h[0]},${h[1]}`);
/* DISTANCE from the plate BOX, not "is the centre inside it". The first version
 * of this filter asked `!inPlate(r)`, which let the row-31 and row-37 coins —
 * whose sprites the plate clips but whose centres sit just outside it — into
 * the noise population. Their 75 dE then became the threshold, and the
 * threshold absorbed exactly the coins it was written to find: 31 reported
 * instead of 35, with rows 31 and 37 scored as noise. A coin is 2r ~ 2.6
 * logical px across, so 12 px of clearance is four coin-widths. */
const untouched = rows.filter((r) => {
  const dx = Math.max(P.x0 - r.cx, 0, r.cx - P.x1), dy = Math.max(P.y0 - r.cy, 0, r.cy - P.y1);
  const nearPlate = Math.hypot(dx, dy) < 12;
  const nearCast = castTiles.concat(['12,48']).some((t) =>
    Math.abs(+t.split(',')[0] - r.c) <= 2 && Math.abs(+t.split(',')[1] - r.r) <= 3);
  return !nearPlate && !nearCast;
});
const floor = untouched.map((r) => r.dTotal).sort((a, b) => b - a);
console.log(`noise floor from ${untouched.length} untouched coins: max dE ${floor[0].toFixed(1)}, p99 ${floor[Math.floor(floor.length * 0.01)].toFixed(1)}, median ${floor[Math.floor(floor.length / 2)].toFixed(1)}`);
const T = Math.max(3, Math.ceil(floor[0]) + 1);
console.log(`threshold: dE > ${T}\n`);

const hitB = rows.filter((r) => r.dBanner > T);
const hitC = rows.filter((r) => r.dCast > T);
console.log(`BANNER PLATE damages ${hitB.length} coins  (${(100 * hitB.length / n).toFixed(1)}% of ${n})`);
console.log(`CAST          damages ${hitC.length} coins  (${(100 * hitC.length / n).toFixed(1)}%)`);
console.log(`BOTH          ${rows.filter((r) => r.dBanner > T && r.dCast > T).length}`);
console.log(`UNEXPLAINED   ${rows.filter((r) => r.dTotal > T && r.dBanner <= T && r.dCast <= T).length}\n`);

const byRow = {};
hitB.forEach((r) => { (byRow[r.r] = byRow[r.r] || []).push(r); });
console.log('── BANNER-DAMAGED COINS, by row ────────────────────────────────────');
console.log(`plate box (2 lines): x ${P.x0}..${P.x1}  y ${P.y0.toFixed(2)}..${P.y1.toFixed(2)}`);
for (const r of Object.keys(byRow).sort((a, b) => a - b)) {
  const list = byRow[r];
  console.log(`  row ${String(r).padStart(2)}  ${String(list.length).padStart(2)} coins  cols ${list.map((x) => x.c).join(',')}`);
  list.forEach((x) => console.log(`        (${String(x.c).padStart(2)},${x.r}) ${x.xray ? 'xray' : 'open'} base [${x.base.map(Math.round)}] clean [${x.cl.map(Math.round)}] lum ratio ${x.rTotal.toFixed(3)} ${inPlate(x) ? 'centre INSIDE plate' : 'centre outside plate — edge clipped only'}`));
}

console.log('\n── CAST-DAMAGED COINS ──────────────────────────────────────────────');
hitC.sort((a, b) => a.r - b.r).forEach((x) => {
  const den = res.hunterDens.find((h) => Math.abs(h[0] - x.c) <= 1 && Math.abs(h[1] - x.r) <= 2);
  console.log(`  (${String(x.c).padStart(2)},${String(x.r).padStart(2)}) base [${x.base.map(Math.round)}] clean [${x.cl.map(Math.round)}] lum ratio ${x.rTotal.toFixed(2)}  ${den ? `<- ${den[2]} den (${den[0]},${den[1]})` : '<- player spawn?'}`);
});

/* the money, in coins and in % of the board, that is unreadable at idle */
const blind = rows.filter((r) => r.rTotal < 0.10);
console.log(`\nEssentially invisible at idle (< 10% of clean luminance): ${blind.length} coins = ${(100 * blind.length / n).toFixed(1)}% of the board`);
console.log('  ' + blind.map((r) => `(${r.c},${r.r})`).join(' '));
const dim = rows.filter((r) => r.rTotal < 0.5 && r.rTotal >= 0.10);
console.log(`Materially dimmed (10-50%): ${dim.length} coins`);
console.log('  ' + dim.map((r) => `(${r.c},${r.r})`).join(' '));
