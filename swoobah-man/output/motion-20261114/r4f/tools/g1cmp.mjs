/* G1 summary: per cell min gap new vs old, hit size on the phones, and how many OTHER elements changed rect (new vs old, idle). */
import fs from 'node:fs';
const rd = (t) => JSON.parse(fs.readFileSync(new URL(`../data/${t}/g1.json`, import.meta.url), 'utf8'));
const N = rd('new'), O = rd('old');
let worst = { phone: Infinity, moved: 0 };
for (const k of Object.keys(N)) {
  const n = N[k], o = O[k], keys = Object.keys(n.rects);
  const moved = keys.filter((x) => n.rects[x] !== o.rects[x]);
  const sameSet = keys.length === Object.keys(o.rects).length;
  const ph = /p3|p39/.test(k);
  if (ph) worst.phone = Math.min(worst.phone, n.idle.min, n.inRound.min);
  worst.moved += moved.length;
  console.log(k.padEnd(10), 'gap new idle/round', n.idle.min, n.inRound.min, '| old', o.idle.min, o.inRound.min, '| notSmaller', n.idle.min >= o.idle.min && n.inRound.min >= o.inRound.min,
    '| switch w x h', n.idle.sw[2] + ' x ' + n.idle.sw[3], '| others', keys.length, 'sameSet', sameSet, 'moved', moved.length, moved.slice(0, 2).join(' '));
}
/* must-fail control for the "moved" comparator: same comparator, two different layouts (new p360 vs new p390) */
const a = N.def_p360.rects, c = N.def_p390.rects;
console.log('control: comparator on def_p360 vs def_p390 reports moved', Object.keys(a).filter((x) => a[x] !== c[x]).length, 'of', Object.keys(a).length);
console.log('smallest phone gap (new)', worst.phone, '| other elements moved, all cells', worst.moved);
