/* DERIVE the sandstone board palette instead of picking it by eye.
 *
 * Three of the board's laws constrain this simultaneously, and the third is the
 * one that is easy to miss:
 *
 *   1. MONEY MUST READ.  gold #f0b542 (L 0.518) on the corridor floor. Today
 *      9.64:1 on #081a23. Anything that drops it near the 3:1 UI floor makes the
 *      one object a player must never lose track of hard to see at 14px.
 *
 *   2. STRUCTURE MUST READ. the wall FACE against the floor >= 3:1. This is what
 *      pinned the current face colour and it is a hard floor, not a preference.
 *
 *   3. THE GATE MUST WIN AGAINST ITS OWN MAZE.  <- the one that bites here.
 *      PROTECT #2: the GATE and the player are volt (L 0.695); the maze lattice
 *      is a demoted duller value. The gate wins on that VALUE GAP alone, and it
 *      is documented as fragile. The reference is a SUNLIT exterior — its lit
 *      wall top measures L 0.507, which would leave volt only 1.37x above the
 *      walls instead of today's 2.15x. So "sandstone at night" is not a taste
 *      call, it is forced: the walls have to be darker than the reference or
 *      the exit stops being findable.
 *
 * Hue is taken from the reference (warm sandstone ~25-30deg); VALUE is solved
 * against the three laws above.
 */

const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const parse = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (c) => { const [r, g, b] = Array.isArray(c) ? c : parse(c); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((u, v) => v - u); return (x + 0.05) / (y + 0.05); };

/* Reference, MEASURED from characterpacman/map.jpg by _qa-mapref.mjs */
const REF = { wallTop: '#e0b58a', wallFace: '#dca06a', sand: '#e2ac74', sandShadow: '#91583e', gold: '#cba44f', water: '#4eaba2' };
const GOLD = '#f0b542';   // money — shared registry token, never changes
const VOLT = '#00F0FF';   // player + GATE

/* Walk the sandstone hue at a given luminance target. hsv-ish: keep the
 * reference's warm hue and saturation, scale value until luminance lands. */
function atLum(target, hueHex, satScale = 1) {
  const [r0, g0, b0] = parse(hueHex);
  const mx = Math.max(r0, g0, b0) || 1;
  let lo = 0, hi = 1, best = [0, 0, 0];
  for (let i = 0; i < 40; i++) {
    const k = (lo + hi) / 2;
    const r = r0 / mx * 255 * k;
    const g = (g0 / mx * 255 * k) * 1 + (255 * k - g0 / mx * 255 * k) * (1 - satScale);
    const b = (b0 / mx * 255 * k) * 1 + (255 * k - b0 / mx * 255 * k) * (1 - satScale);
    best = [r, g, b];
    if (lum(best) < target) lo = k; else hi = k;
  }
  return hex(...best);
}

console.log('\n  REFERENCE, measured (characterpacman/map.jpg)');
for (const k in REF) console.log('    ' + k.padEnd(12) + REF[k] + '   L ' + lum(REF[k]).toFixed(3));
console.log('    gold(game)  ' + GOLD + '   L ' + lum(GOLD).toFixed(3));
console.log('    volt        ' + VOLT + '   L ' + lum(VOLT).toFixed(3));

console.log('\n  ── WHY THE SUNLIT REFERENCE CANNOT BE COPIED ──');
console.log('    gold on the reference sand        ' + ratio(GOLD, REF.sand).toFixed(2) + ':1   (need >= 3, want ~9)');
console.log('    volt over a sunlit wall top       ' + (lum(VOLT) / lum(REF.wallTop)).toFixed(2) + 'x  (today 2.15x — the GATE would stop winning)');

/* Solve the floor: gold >= 8:1 */
const LfloorMax = (lum(GOLD) + 0.05) / 8 - 0.05;
const floor = atLum(LfloorMax * 0.85, REF.sandShadow, 0.85);

/* Solve the wall ramp: face >= 3:1 on the floor, lit top <= volt/2.0 */
const LfaceMin = 3.0 * (lum(floor) + 0.05) - 0.05;
const LlitMax = lum(VOLT) / 2.05;
const wall = atLum(Math.max(LfaceMin * 1.12, 0.115), REF.wallFace, 0.95);
const wallLit = atLum(Math.min(LlitMax, 0.320), REF.wallTop, 0.80);
const wallMass = atLum(lum(wall) * 0.52, REF.wallFace, 1.0);
const pit = atLum(lum(floor) * 0.30, REF.sandShadow, 1.0);

const PAL = { floor, wallMass, wall, wallLit, pit };
console.log('\n  ── DERIVED SANDSTONE PALETTE (hue from the reference, value solved) ──');
for (const k in PAL) console.log('    ' + k.padEnd(9) + PAL[k] + '   L ' + lum(PAL[k]).toFixed(3));

const CUR = { floor: '#081a23', wallMass: '#0f4a55', wall: '#17727d', wallLit: '#42a8b0', pit: '#01070b' };
console.log('\n  ── THE THREE LAWS, current teal vs derived sandstone ──');
const rows = [
  ['MONEY: gold on the corridor floor', ratio(GOLD, CUR.floor), ratio(GOLD, PAL.floor), '>= 3:1, want ~9'],
  ['STRUCTURE: wall face on floor', ratio(CUR.wall, CUR.floor), ratio(PAL.wall, PAL.floor), '>= 3:1 hard floor'],
  ['MOULDING: lit rim on wall face', ratio(CUR.wallLit, CUR.wall), ratio(PAL.wallLit, PAL.wall), 'the edge must read'],
];
console.log('    check                                 teal      sandstone   requirement');
for (const [n, a, b, req] of rows) {
  console.log('    ' + n.padEnd(36) + a.toFixed(2).padStart(6) + ':1' + b.toFixed(2).padStart(9) + ':1   ' + req);
}
const gapCur = lum(VOLT) / lum(CUR.wallLit), gapNew = lum(VOLT) / lum(PAL.wallLit);
console.log('    ' + 'GATE: volt above the lit rim'.padEnd(36) + gapCur.toFixed(2).padStart(6) + 'x ' + gapNew.toFixed(2).padStart(9) + 'x    PROTECT #2, keep >= 2.0x');

const pass = ratio(GOLD, PAL.floor) >= 8 && ratio(PAL.wall, PAL.floor) >= 3 && gapNew >= 2.0;
console.log('\n  ' + (pass ? 'ALL THREE LAWS HOLD on the derived palette.' : '!! a law is violated — do not ship this palette'));
console.log('\n  Paste-ready for js/game.js PAL:');
console.log(`    floor: '${PAL.floor}', pit: '${PAL.pit}',`);
console.log(`    wallMass: '${PAL.wallMass}', wall: '${PAL.wall}', wallLit: '${PAL.wallLit}',`);
console.log('');
