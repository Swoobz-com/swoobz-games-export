/* existing.mjs — the build's current tiles beside the reference, same
 * magnification, so "milk-chocolate brown" is a measurement and not an insult.
 *
 * Decides the technique question: is TILE-TL-floor-128.png re-valuable into the
 * reference's cool purple-grey basalt, or is its structure wrong as well as its
 * colour? A hue rotation can move a hue. It cannot add cobble plates that were
 * never photographed, and it cannot remove ones that were.
 *
 *   node output/tilemock/existing.mjs
 */
import { openPage, asDataURI, writeDataURL, lum, hsv, deciles, l2s, mean } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const LT = `${HERE}/../lavatiles`;
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';

const PANELS = [
  ['build TILE-TL-floor',  `${LT}/TILE-TL-floor-128.png`, null],
  ['build TILE-TR-lip',    `${LT}/TILE-TR-lip-128.png`,   null],
  ['build TILE-BL-lava',   `${LT}/TILE-BL-lava-128.png`,  null],
  ['build TILE-BR-rim',    `${LT}/TILE-BR-rim-128.png`,   null],
  ['REF stone_mid',        REF, [478, 478, 44, 44]],
  ['REF lava_body',        REF, [600, 300, 56, 34]],
];

const { browser, page } = await openPage();
const r = await page.evaluate(async (panels) => {
  const load = (uri) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = uri;
  });
  const CELL = 256, GAP = 8, LAB = 20;
  const cv = document.createElement('canvas');
  cv.width = panels.length * (CELL + GAP) + GAP;
  cv.height = CELL + LAB + GAP * 2;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#101014'; c.fillRect(0, 0, cv.width, cv.height);
  c.imageSmoothingEnabled = false;
  c.font = '13px monospace'; c.textBaseline = 'top';

  const px = {};
  for (let k = 0; k < panels.length; k++) {
    const [name, uri, rect] = panels[k];
    const img = await load(uri);
    const s = rect || [0, 0, img.width, img.height];
    const x = GAP + k * (CELL + GAP);
    c.drawImage(img, s[0], s[1], s[2], s[3], x, GAP, CELL, CELL);
    c.strokeStyle = '#555'; c.strokeRect(x - 0.5, GAP - 0.5, CELL + 1, CELL + 1);
    c.fillStyle = '#cfcfd6'; c.fillText(name, x + 1, GAP + CELL + 4);

    /* sample the SOURCE pixels, not the magnified ones */
    const t = document.createElement('canvas');
    t.width = s[2]; t.height = s[3];
    const tc = t.getContext('2d', { willReadFrequently: true });
    tc.drawImage(img, s[0], s[1], s[2], s[3], 0, 0, s[2], s[3]);
    const dd = tc.getImageData(0, 0, s[2], s[3]).data;
    const arr = [];
    for (let i = 0; i < dd.length; i += 4) arr.push([dd[i], dd[i + 1], dd[i + 2]]);
    px[name] = arr;
  }
  return { url: cv.toDataURL('image/png'), px };
}, PANELS.map(([n, p, r]) => [n, asDataURI(p), r]));

writeDataURL(`${HERE}/EXISTING-VS-REF.png`, r.url);
await browser.close();

console.log('rect'.padEnd(20) + ['D1','D2','D3','D4','D5','D6','D7','D8','D9','D10']
  .map(s => s.padStart(5)).join('') + '   meanY    hue    sat');
for (const [name] of PANELS) {
  const arr = r.px[name];
  const Y = arr.map(([a, b, c]) => lum(a, b, c));
  const d = deciles(Y);
  const hs = arr.map(([a, b, c]) => hsv(a, b, c));
  const hh = mean(hs.map(t => t.h > 300 ? t.h - 360 : t.h));
  console.log(name.padEnd(20) + d.bucket.map(y => String(l2s(y)).padStart(5)).join('')
    + '   ' + mean(Y).toFixed(4) + '  ' + hh.toFixed(1).padStart(6)
    + '  ' + mean(hs.map(t => t.s)).toFixed(3));
}
console.log('\nwrote EXISTING-VS-REF.png');
