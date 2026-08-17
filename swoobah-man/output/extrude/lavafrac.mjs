/* HOW MUCH OF THE FRAME IS LAVA — and the threshold is CALIBRATED, not chosen.
 *
 * "25-30% of frame" is Tim's number and it came off `characterpacman/map new.jpg`.
 * So the definition of "a lava pixel" is fitted so that THAT IMAGE reads inside
 * the band, and every other image is then measured with the same ruler. A
 * threshold picked to make our own render look good would be an instrument
 * measuring its own model.
 *
 *   node output/extrude/lavafrac.mjs  [image ...]
 *
 * With no arguments it measures the reference plus whatever board renders exist.
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { existsSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const REF = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\characterpacman\\map new.jpg';

const args = process.argv.slice(2);
/* `path@x,y,w,h` measures a CROP. The reference is a photograph of a board in a
 * cavern and our render is the board alone, so comparing whole frames compares
 * two different questions; the crop is the board's own bounding box in
 * `map new.jpg`, read off the image. */
const FILES = args.length ? args : [
  REF,
  REF + '@62,68,1168,600',
  join(ROOT, 'output', 'lavatiles', 'WIRE-WIRED-open-DEVICE.png'),
  join(HERE, 'NORM-iphone14pro-open-DEVICE.png'),
  join(HERE, 'NORM-iphone14pro-mid-DEVICE.png'),
  join(HERE, 'NORM-iphone14pro-spawn-DEVICE.png'),
].filter((f) => existsSync(f.split('@')[0]));

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto('about:blank');

const payload = [];
for (const spec of FILES) {
  const [f, box] = spec.split('@');
  const b = await readFile(f);
  const ext = f.toLowerCase().endsWith('.jpg') || f.toLowerCase().endsWith('.jpeg')
    ? 'image/jpeg' : 'image/png';
  payload.push({ name: basename(f) + (box ? ` [board crop]` : ''), dir: basename(dirname(f)),
                 crop: box ? box.split(',').map(Number) : null,
                 url: `data:${ext};base64,${b.toString('base64')}` });
}

const res = await page.evaluate(async (imgs) => {
  const load = (u) => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u; });
  const out = [];
  for (const im of imgs) {
    const i = await load(im.url);
    const cw = im.crop ? im.crop[2] : i.width, chh = im.crop ? im.crop[3] : i.height;
    const c = document.createElement('canvas');
    c.width = cw; c.height = chh;
    const x = c.getContext('2d', { willReadFrequently: true });
    if (im.crop) x.drawImage(i, im.crop[0], im.crop[1], cw, chh, 0, 0, cw, chh);
    else x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, cw, chh).data;
    let n = 0, opaque = 0;
    const bins = {};
    /* THE RULER. A lava pixel is HOT: high value, high saturation, and in the
     * fire hue band. Three families are printed so the number is not hostage to
     * one arbitrary cut; L>0.78 (the REF-MOTION top-end measure) is printed too
     * because it is a different question — "how much of the frame is BRIGHT" —
     * and both matter. */
    const defs = {
      'S>=.55 V>=.45 hue<45': (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b);
        const s = M ? (M - m) / M : 0; const v = M / 255;
        let h = 0; if (M !== m) { h = M === r ? ((g - b) / (M - m)) * 60 : M === g ? (2 + (b - r) / (M - m)) * 60 : (4 + (r - g) / (M - m)) * 60; if (h < 0) h += 360; }
        return s >= 0.55 && v >= 0.45 && (h < 45 || h > 345); },
      'S>=.55 V>=.60 hue<45': (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b);
        const s = M ? (M - m) / M : 0; const v = M / 255;
        let h = 0; if (M !== m) { h = M === r ? ((g - b) / (M - m)) * 60 : M === g ? (2 + (b - r) / (M - m)) * 60 : (4 + (r - g) / (M - m)) * 60; if (h < 0) h += 360; }
        return s >= 0.55 && v >= 0.60 && (h < 45 || h > 345); },
      'S>=.65 V>=.70 hue<45': (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b);
        const s = M ? (M - m) / M : 0; const v = M / 255;
        let h = 0; if (M !== m) { h = M === r ? ((g - b) / (M - m)) * 60 : M === g ? (2 + (b - r) / (M - m)) * 60 : (4 + (r - g) / (M - m)) * 60; if (h < 0) h += 360; }
        return s >= 0.65 && v >= 0.70 && (h < 45 || h > 345); },
      'L>0.78 (bright)': (r, g, b) => {
        const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) > 0.78; },
    };
    for (const k of Object.keys(defs)) bins[k] = 0;
    for (let p = 0; p < cw * chh; p++) {
      if (d[p * 4 + 3] < 8) continue;
      opaque++;
      const r = d[p * 4], g = d[p * 4 + 1], b = d[p * 4 + 2];
      for (const k of Object.keys(defs)) if (defs[k](r, g, b)) bins[k]++;
      n++;
    }
    const pct = {};
    for (const k of Object.keys(bins)) pct[k] = +(100 * bins[k] / opaque).toFixed(2);
    out.push({ name: im.name, dir: im.dir, w: cw, h: chh, opaque, pct });
  }
  return out;
}, payload);

await browser.close();
writeFileSync(join(HERE, 'lavafrac.json'), JSON.stringify(res, null, 1));

const keys = Object.keys(res[0].pct);
console.log('\n  % OF FRAME THAT IS LAVA — one ruler, every image\n');
console.log('  ' + 'image'.padEnd(38) + keys.map((k) => k.padStart(22)).join(''));
for (const r of res) {
  console.log('  ' + `${r.dir}/${r.name}`.slice(-38).padEnd(38)
    + keys.map((k) => String(r.pct[k]).padStart(22)).join(''));
}
console.log('\n  the reference is the FIRST row; Tim\'s 25-30% band is a claim about it.\n');
