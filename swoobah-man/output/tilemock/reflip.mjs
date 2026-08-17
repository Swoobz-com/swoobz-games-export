/* reflip.mjs — the causeway LIP, measured on four cuts around ONE pool.
 *
 * The vertical cut in refmeasure.mjs found the pool's FAR edge behaves nothing
 * like its NEAR edge (soft 12px shadow ramp vs a 3px cliff). If that asymmetry
 * is real it is the whole reason the reference reads as recessed rather than
 * flat, so it gets measured on all four sides of a single pool before the mock
 * is allowed to assume it.
 *
 *   node output/tilemock/reflip.mjs
 */
import { openPage, asDataURI, writeDataURL, lum, l2s } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';

/* The centre pool of the reference. Its bounds are found rather than typed:
 * scan out from a seed inside it until luminance collapses. */
const SEED = [660, 330];

const { browser, page } = await openPage();
const D = await page.evaluate(async (uri) => {
  const img = await new Promise((r, j) => {
    const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = uri;
  });
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  const data = c.getImageData(0, 0, img.width, img.height).data;

  /* a labelled cut-out of the pool with the four cut lines drawn on it */
  return { d: Array.from(data), w: img.width, h: img.height };
}, asDataURI(REF));
await browser.close();

const { d, w, h } = D;
const at = (x, y) => { const o = (y * w + x) * 4; return [d[o], d[o + 1], d[o + 2]]; };
const Yv = (x, y) => { const p = at(x, y); return lum(p[0], p[1], p[2]); };
/* smoothed sample: 3px perpendicular average kills JPEG mosquito noise */
const smp = (x, y, horiz) => {
  let r = 0, g = 0, b = 0;
  for (let k = -1; k <= 1; k++) {
    const p = horiz ? at(x, y + k) : at(x + k, y);
    r += p[0]; g += p[1]; b += p[2];
  }
  return [r / 3, g / 3, b / 3];
};

const out = [];
const say = (s) => { out.push(s); console.log(s); };

const HOT = 0.10;   // "this is lava" threshold, from the measured body Y ~0.17
let L = SEED[0], R = SEED[0], T = SEED[1], B = SEED[1];
while (L > 1 && Yv(L - 1, SEED[1]) > HOT) L--;
while (R < w - 2 && Yv(R + 1, SEED[1]) > HOT) R++;
while (T > 1 && Yv(SEED[0], T - 1) > HOT) T--;
while (B < h - 2 && Yv(SEED[0], B + 1) > HOT) B++;
say(`POOL bounds from seed (${SEED}): x ${L}..${R} (${R - L + 1}px)   y ${T}..${B} (${B - T + 1}px)`);
say('');

const cuts = [
  ['FAR  (top edge, cut downward)',  'v', SEED[0], T - 18, T + 22, +1],
  ['NEAR (bottom edge, cut upward)', 'v', SEED[0], B + 18, B - 22, -1],
  ['LEFT (cut rightward)',           'h', L - 18, SEED[1], L + 22, +1],
  ['RIGHT (cut leftward)',           'h', R + 18, SEED[1], R - 22, -1],
];

for (const [name, axis, a, b, end, step] of cuts) {
  say(`── ${name} ──  (t=0 is the pool boundary; negative t is STONE)`);
  say('   t    rgb        Ylin    bar');
  const isV = axis === 'v';
  const from = isV ? b : a, to = end;
  const n = Math.abs(to - from);
  for (let k = 0; k <= n; k++) {
    const c = from + step * k;
    const x = isV ? a : c, y = isV ? c : b;
    const [r, g, bb] = smp(x, y, isV);
    const yv = lum(r, g, bb);
    const t = isV ? (step > 0 ? y - T : B - y) : (step > 0 ? x - L : R - x);
    say(`  ${String(t).padStart(3)}   #${[r,g,bb].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')}`
      + `  ${yv.toFixed(4)}  ${'#'.repeat(Math.round(yv * 60))}`);
  }
  say('');
}

writeFileSync(`${HERE}/REF-LIP.txt`, out.join('\n') + '\n');
