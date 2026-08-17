/* PICK THE WHITE-HOT EMBER, and price it. Nothing here is chosen by eye:
 * the HUE comes off Tim's reference (`_ember-derive.mjs` measured the dot core
 * at #fdab74, hue 24.1 deg) and the VALUE is pushed until the ink is the
 * BRIGHTEST thing on the board — above the lava's lit rim and above the gold.
 *
 *   node output/camera-on/_pick-ember.mjs
 */
import { contrast, ciede2000, lum, hsl2hex, rgb2hue } from './_colour.mjs';

const BOARD = {
  basalt:  '#2b2329',   // PAL.floor — the walkable causeway
  lava:    '#f4671b',   // PAL.wall  — the impassable pool
  lavaLit: '#ffc46b',   // PAL.wallLit — the pool's glowing edge
  crust:   '#7a2d12',   // PAL.wallMass
  gold:    '#f0b542',   // PAL.orb — MONEY, registry token, does not move
  goldHi:  '#ffdc91',
  goldLo:  '#8a6320',
  pit:     '#160f14',
  coal:    '#0D0F15',   // CAST_PAL dark — every sprite's rim
  volt:    '#00F0FF',   // what is being retired
};
const REF_DOT = '#fdab74';                       // measured off `map new.jpg`
const HUE = rgb2hue(REF_DOT);

const f = (n, d = 2) => Number(n).toFixed(d);
console.log();
console.log(`  the reference's dot core ${REF_DOT} is hue ${f(HUE, 1)} deg, L ${f(lum(REF_DOT), 4)}`);
console.log(`  the board's brightest incumbent is the lava's lit rim ${BOARD.lavaLit}, L ${f(lum(BOARD.lavaLit), 4)}`);
console.log(`  money is ${BOARD.gold}, L ${f(lum(BOARD.gold), 4)} — it stays gold`);
console.log();
console.log('  CANDIDATES — the reference hue at rising value. The ceiling on LAVA is what');
console.log(`  #ffffff itself scores there: ${f(contrast('#ffffff', BOARD.lava))}:1 — BAN 5 forbids it and nothing legal beats it.`);
console.log();
console.log('  hex        L       vs basalt  vs lava   vs lavaLit  vs gold   dE00 gold  dE00 lavaLit  x gold  x lavaLit');
const rows = [];
for (const l of [0.86, 0.88, 0.90, 0.92, 0.94, 0.96]) {
  for (const s of [1.0, 0.9]) {
    const h = hsl2hex(HUE, s, l);
    rows.push({ h, s, l });
  }
}
rows.push({ h: '#ffffff', s: 0, l: 1 });
for (const r of rows) {
  const L = lum(r.h);
  console.log(`  ${r.h}  ${f(L, 4)}  ${f(contrast(r.h, BOARD.basalt)).padStart(7)}:1  ` +
    `${f(contrast(r.h, BOARD.lava)).padStart(5)}:1  ${f(contrast(r.h, BOARD.lavaLit)).padStart(7)}:1  ` +
    `${f(contrast(r.h, BOARD.gold)).padStart(5)}:1  ${f(ciede2000(r.h, BOARD.gold)).padStart(7)}  ` +
    `${f(ciede2000(r.h, BOARD.lavaLit)).padStart(10)}  ${f(L / lum(BOARD.gold)).padStart(5)}x  ${f(L / lum(BOARD.lavaLit)).padStart(6)}x`);
}

console.log();
console.log('  ── THE GOLD COIN AGAINST THE LAVA — Tim asked for this by name ' + '-'.repeat(14));
for (const [n, a, b] of [
  ['coin gold  vs lava pool', BOARD.gold, BOARD.lava],
  ['coin gold  vs lava LIT RIM', BOARD.gold, BOARD.lavaLit],
  ['coin gold  vs basalt (where coins actually sit)', BOARD.gold, BOARD.basalt],
  ['coin HIGHLIGHT vs lava', BOARD.goldHi, BOARD.lava],
  ['coin SHADE (its rim) vs lava', BOARD.goldLo, BOARD.lava],
  ['coin SHADE (its rim) vs lava LIT RIM', BOARD.goldLo, BOARD.lavaLit],
  ['lava vs its own lit rim', BOARD.lava, BOARD.lavaLit],
  ['volt (retiring) vs lava — the BAN 1 pair', BOARD.volt, BOARD.lava],
  ['volt (retiring) vs basalt', BOARD.volt, BOARD.basalt],
]) {
  console.log(`  ${n.padEnd(48)} ${f(contrast(a, b)).padStart(6)}:1   dE00 ${f(ciede2000(a, b)).padStart(6)}`);
}
console.log();
