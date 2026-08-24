/* CAST VALUE SPREAD — the axis the silhouette metric is blind to.
 *
 * _qa-cast-metric.mjs proves outlines differ. But at 14px the first thing the
 * eye resolves is not outline, it is VALUE: how light or dark the whole mark
 * is. A cast whose five hunters all sit in the same value band reads as "five
 * pale things" no matter how distinct their outlines measure.
 *
 * So: area-weighted mean relative luminance per character (its real ink mix,
 * not its nominal body colour), the spread across the five, and the minimum
 * pairwise gap — which is the pair most at risk of reading as the same thing
 * in peripheral vision.
 *
 * Also reports contrast against the two backgrounds a character stands on,
 * because a mark that matches its background has no value at all.
 */
import { pathToFileURL } from 'node:url';

const FLOOR = '#081a23', WALL = '#17727d';        // js/game.js PAL
const HUNTERS = ['chaser', 'ambusher', 'flanker', 'erratic', 'stalker'];
const ORDER = ['player', ...HUNTERS];

function lum(hex) {
  const h = hex.replace('#', '');
  const v = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const LF = lum(FLOOR), LW = lum(WALL);

for (const f of process.argv.slice(2)) {
  let CAST;
  try { ({ CAST } = await import(pathToFileURL(f).href)); }
  catch (e) { console.log(`  !! ${f}: ${e.message}`); continue; }

  console.log(`\n${'═'.repeat(72)}\n  ${CAST.meta?.author} — ${CAST.meta?.strategy}\n${'═'.repeat(72)}`);
  console.log('  char        mean L   lit px   ink mix (# + - o)        vs floor  vs wall');

  const means = {};
  for (const k of ORDER) {
    const rows = CAST.sprites[k], pal = CAST.palette[k];
    const map = { '#': pal.body, '+': pal.light, '-': pal.shade, 'o': pal.dark };
    const n = { '#': 0, '+': 0, '-': 0, 'o': 0 };
    for (const r of rows) for (const ch of r) if (ch !== '.') n[ch]++;
    const tot = n['#'] + n['+'] + n['-'] + n['o'];
    const mean = tot ? (n['#'] * lum(map['#']) + n['+'] * lum(map['+']) + n['-'] * lum(map['-']) + n['o'] * lum(map['o'])) / tot : 0;
    means[k] = mean;
    /* Contrast of the MEAN mark against each background — how much the whole
     * shape separates, not just its best pixel. */
    const cf = (Math.max(mean, LF) + 0.05) / (Math.min(mean, LF) + 0.05);
    const cw = (Math.max(mean, LW) + 0.05) / (Math.min(mean, LW) + 0.05);
    console.log(`  ${k.padEnd(10)}  ${mean.toFixed(3)}    ${String(tot).padStart(3)}     ` +
      `${String(n['#']).padStart(3)} ${String(n['+']).padStart(3)} ${String(n['-']).padStart(3)} ${String(n['o']).padStart(3)}` +
      `            ${cf.toFixed(1).padStart(4)}:1   ${cw.toFixed(1).padStart(4)}:1`);
  }

  const hv = HUNTERS.map((k) => [k, means[k]]).sort((a, b) => b[1] - a[1]);
  console.log('\n  hunter value ladder (light -> dark):');
  console.log('    ' + hv.map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  >  '));
  const spread = hv[0][1] - hv[hv.length - 1][1];

  let minGap = 1e9, minPair = '';
  for (let i = 0; i < HUNTERS.length; i++) for (let j = i + 1; j < HUNTERS.length; j++) {
    const g = Math.abs(means[HUNTERS[i]] - means[HUNTERS[j]]);
    if (g < minGap) { minGap = g; minPair = `${HUNTERS[i]} <-> ${HUNTERS[j]}`; }
  }
  /* The player must ALSO separate from every hunter — losing track of which
   * mark is you is the worst failure available on this board. */
  let pMin = 1e9, pPair = '';
  for (const k of HUNTERS) { const g = Math.abs(means.player - means[k]); if (g < pMin) { pMin = g; pPair = k; } }

  console.log(`\n  spread across the five      ${spread.toFixed(3)}`);
  console.log(`  closest hunter pair         ${minGap.toFixed(3)}   ${minPair}`);
  console.log(`  closest to the PLAYER       ${pMin.toFixed(3)}   player <-> ${pPair}`);
  console.log(`  ${spread < 0.25 ? '!! NARROW BAND — the five will read as one value family at 14px'
    : spread < 0.45 ? '~  moderate spread' : 'OK wide value ladder'}`);
}
console.log('');
