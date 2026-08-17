/* THE EMBER RAMP — body / light / shade, and every collision it has to survive.
 *   node output/camera-on/_pick-ramp.mjs
 */
import { contrast, ciede2000, lum, hsl2hex } from './_colour.mjs';

const HUE = 24.1;                                 // measured off `map new.jpg`
const BODY = '#FFE7D6';                           // HSL(24.1, 100%, 92%)

const AGAINST = {
  'basalt floor  #2b2329': '#2b2329',
  'lava pool     #f4671b': '#f4671b',
  'lava lit rim  #ffc46b': '#ffc46b',
  'lava crust    #7a2d12': '#7a2d12',
  'GOLD money    #f0b542': '#f0b542',
  'gold highlt   #ffdc91': '#ffdc91',
  'gold shade    #8a6320': '#8a6320',
  'blood Warden  #FF5D5D': '#FF5D5D',
  'chaser porcel #F2EEE4': '#F2EEE4',
  'banner text   #E8ECF1': '#E8ECF1',
  'coal rim      #0D0F15': '#0D0F15',
};
const f = (n, d = 2) => Number(n).toFixed(d);

console.log();
console.log(`  BODY = ${BODY}  L ${f(lum(BODY), 4)}`);
console.log('  against                    contrast    dE00');
for (const [n, h] of Object.entries(AGAINST)) {
  console.log(`  ${n.padEnd(24)} ${f(contrast(BODY, h)).padStart(7)}:1  ${f(ciede2000(BODY, h)).padStart(6)}`);
}

console.log();
console.log('  LIGHT candidates (the specular step above the body — must beat it, must not be #ffffff)');
for (const l of [0.94, 0.95, 0.96]) for (const s of [1.0, 0.85]) {
  const h = hsl2hex(HUE, s, l);
  console.log(`  ${h}  L ${f(lum(h), 4)}  vs body ${f(contrast(h, BODY))}:1  dE00 body ${f(ciede2000(h, BODY))}  ` +
    `vs basalt ${f(contrast(h, '#2b2329'))}:1  R-B spread ${parseInt(h.slice(1, 3), 16) - parseInt(h.slice(5, 7), 16)}`);
}

console.log();
console.log('  SHADE candidates (the ember in shadow — must clear 3:1 on basalt AND stay off the lava)');
for (const l of [0.34, 0.38, 0.42, 0.46, 0.50]) for (const s of [0.30, 0.45, 0.60]) {
  const h = hsl2hex(HUE, s, l);
  console.log(`  ${h}  L ${f(lum(h), 4)}  basalt ${f(contrast(h, '#2b2329')).padStart(5)}:1  ` +
    `dE00 lava ${f(ciede2000(h, '#f4671b')).padStart(5)}  dE00 lavaLit ${f(ciede2000(h, '#ffc46b')).padStart(5)}  ` +
    `dE00 crust ${f(ciede2000(h, '#7a2d12')).padStart(5)}  dE00 gold ${f(ciede2000(h, '#f0b542')).padStart(5)}  ` +
    `vs body ${f(contrast(h, BODY)).padStart(5)}:1`);
}
console.log();
