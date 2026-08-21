/* rvprofile.mjs — LOOK AT THE NUMBERS ALONG ONE TRANSECT before any rule is
 * chosen. The pool plate showed a DARK RED RIM on the reference that isLavaPx
 * does not classify as lava (it fails the luminance bar) while our board's pool
 * mask hugs the cobbles. If that rim is lava, the reference's band is inflated
 * at BOTH ends and every count on it is inflated with it. This file prints the
 * profile so the rule is chosen from data. Votes on nothing.
 */
import { load, lumB, hsv, isLavaPx, f } from './rvlib.mjs';

const { ref, oursOff } = load();

function colProfile(img, x, y0, y1, label) {
  console.log(`\n== ${label}  column x=${x}, y ${y0}..${y1} ==`);
  console.log('    y     R   G   B     Y      hue     sat   isLava');
  for (let y = y0; y <= y1; y++) {
    const o = (y * img.w + x) * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    const t = hsv(r, g, b), Y = lumB(r, g, b);
    console.log(`  ${String(y).padStart(4)}  ${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}  `
      + `${f(Y, 3)}  ${f(t.h, 1).padStart(6)}  ${f(t.s, 3)}   ${isLavaPx(r, g, b) ? 'LAVA' : '    '}`);
  }
}
function rowProfile(img, y, x0, x1, label) {
  console.log(`\n== ${label}  row y=${y}, x ${x0}..${x1} ==`);
  console.log('    x     R   G   B     Y      hue     sat   isLava');
  for (let x = x0; x <= x1; x++) {
    const o = (y * img.w + x) * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    const t = hsv(r, g, b), Y = lumB(r, g, b);
    console.log(`  ${String(x).padStart(4)}  ${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}  `
      + `${f(Y, 3)}  ${f(t.h, 1).padStart(6)}  ${f(t.s, 3)}   ${isLavaPx(r, g, b) ? 'LAVA' : '    '}`);
  }
}

/* the reference's horizontal causeway that carries the mid dot line: crossing it
 * vertically at an x between two dots */
colProfile(ref, 620, 470, 545, 'REF horizontal causeway (lava above and below)');
/* one of the reference's vertical wall blocks, crossed horizontally */
rowProfile(ref, 300, 700, 780, 'REF vertical wall block');
/* our board, a vertical causeway crossed horizontally */
rowProfile(oursOff, 1150, 300, 400, 'OURS vertical causeway');
