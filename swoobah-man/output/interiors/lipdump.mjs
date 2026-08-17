/* LIPDUMP — the SHARED lipProfile (output/recess/lip.mjs, the one _qa-recess
 * imports) run over any number of ROIs, printing BOTH sides of the crossing.
 *
 * It exists because the LIP check's flat control asserts `flat FAR peak < 0.75 x
 * treated FAR peak`, and t=0 is the FIRST STONE PIXEL — one pixel from the pool,
 * inside the projection's own resample kernel. That pixel carries lava light on
 * a FLAT board too, because `VIEW.RECESS.flat` switches off the spill and the
 * bevel and cannot switch off the raster. So the control was never isolating the
 * lip. The stone at t = -3 (four px out) is outside that kernel and carries the
 * SPILL and nothing else, which is exactly what `flat` removes.
 *
 *   node lipdump.mjs <a.png> <b.png> ...
 */
import { openPage, loadPixels } from '../tilemock2/lib2.mjs';
import { lipProfile } from '../recess/lip.mjs';

const { browser, page } = await openPage();
const rows = [];
for (const f of process.argv.slice(2)) {
  rows.push({ f: f.replace(/.*[\\/]/, ''), L: lipProfile(await loadPixels(page, f)) });
}
await browser.close();

const D = ['FAR', 'NEAR', 'LEFT', 'RIGHT'];
console.log('\n  file                             FARpk  NEARmin  contact FAR/NEAR/LEFT/RIGHT      in band');
for (const { f, L } of rows) {
  const c = D.map((d) => L.contact(d));
  console.log(`  ${f.padEnd(31)} ${L.at('FAR', 0).toFixed(2).padStart(5)}  ${L.nearMin().toFixed(2).padStart(6)}   `
    + c.map((v) => v.toFixed(3)).join(' / ') + `   ${c.filter((v) => v >= 0.67 && v <= 0.78).length} of 4`);
}
console.log('\n  THE STONE SIDE — t = 0 is the first stone px, t = -3 is four px out (outside the resample kernel)');
console.log('  file                            dir      t=0    t=-1   t=-2   t=-3   t=-4   t=-6   t=-9');
for (const { f, L } of rows) {
  for (const d of D) {
    console.log(`  ${f.padEnd(31)} ${d.padEnd(6)} ` + [0, -1, -2, -3, -4, -6, -9]
      .map((t) => L.at(d, t).toFixed(3).padStart(7)).join(''));
  }
}
console.log('\n  THE LAVA SIDE — t = +1 is the first lava px; the plateau is t = 4..14');
console.log('  file                            dir      t=1    t=2    t=3    t=4    t=6    t=8   t=10   t=12   t=14');
for (const { f, L } of rows) {
  for (const d of D) {
    console.log(`  ${f.padEnd(31)} ${d.padEnd(6)} ` + [1, 2, 3, 4, 6, 8, 10, 12, 14]
      .map((t) => L.at(d, t).toFixed(2).padStart(7)).join(''));
  }
}
console.log('');
