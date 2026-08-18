/* PROBE 1 — what IS this kit, physically?
 *
 * Read-only. Loads every PNG in input/carrara-marble as a data URI into a real
 * Chrome canvas (house pattern: _qa-ruinshot.mjs) and reports, per file:
 *   - alpha histogram (is there already a matte, or is it opaque-on-green?)
 *   - the INK bounding box measured off the art, not off the filename
 *   - how much of the art is "screen green"
 *   - the four corner pixels (the screen colour, sampled not assumed)
 *
 * Usage: node output/marble/probe1-kit.mjs
 */
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const DIR = 'input/carrara-marble';
const files = readdirSync(DIR).filter(f => f.endsWith('.png')).sort();
const imgs = files.map(f => ({
  name: f,
  uri: 'data:image/png;base64,' + readFileSync(DIR + '/' + f).toString('base64'),
}));

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();

const rows = await p.evaluate(async (list) => {
  const out = [];
  for (const it of list) {
    const im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = it.uri; });
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let a0 = 0, a255 = 0, apart = 0;
    let green = 0, greenOpaque = 0;
    // ink bbox at two thresholds
    let ix0 = 1e9, iy0 = 1e9, ix1 = -1, iy1 = -1;   // a >= 8
    let ox0 = 1e9, oy0 = 1e9, ox1 = -1, oy1 = -1;   // a >= 250
    // "not green and opaque" bbox = the stone itself if the file is opaque-on-green
    let sx0 = 1e9, sy0 = 1e9, sx1 = -1, sy1 = -1;
    for (let y = 0; y < c.height; y++) {
      for (let xx = 0; xx < c.width; xx++) {
        const i = (y * c.width + xx) * 4;
        const r = d[i], g = d[i + 1], bl = d[i + 2], a = d[i + 3];
        if (a === 0) a0++; else if (a === 255) a255++; else apart++;
        const isGreen = g > r + 25 && g > bl + 25;
        if (a > 0 && isGreen) { green++; if (a === 255) greenOpaque++; }
        if (a >= 8) {
          if (xx < ix0) ix0 = xx; if (xx > ix1) ix1 = xx;
          if (y < iy0) iy0 = y; if (y > iy1) iy1 = y;
        }
        if (a >= 250) {
          if (xx < ox0) ox0 = xx; if (xx > ox1) ox1 = xx;
          if (y < oy0) oy0 = y; if (y > oy1) oy1 = y;
        }
        if (a >= 250 && !isGreen) {
          if (xx < sx0) sx0 = xx; if (xx > sx1) sx1 = xx;
          if (y < sy0) sy0 = y; if (y > sy1) sy1 = y;
        }
      }
    }
    const px = (xx, y) => { const i = (y * c.width + xx) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
    out.push({
      name: it.name, w: c.width, h: c.height,
      a0, a255, apart, green, greenOpaque,
      ink: [ix0, iy0, ix1, iy1],
      opq: [ox0, oy0, ox1, oy1],
      stone: [sx0, sy0, sx1, sy1],
      corners: [px(0, 0), px(c.width - 1, 0), px(0, c.height - 1), px(c.width - 1, c.height - 1)],
      mid: px(c.width >> 1, c.height >> 1),
    });
  }
  return out;
}, imgs);

await b.close();
mkdirSync('output/marble', { recursive: true });
writeFileSync('output/marble/probe1-kit.json', JSON.stringify(rows, null, 1));

const f = (n) => String(n).padStart(7);
console.log('file'.padEnd(34), 'WxH'.padEnd(10), 'a=0'.padStart(9), 'a=255'.padStart(9), '0<a<255'.padStart(9), 'green%'.padStart(7));
for (const r of rows) {
  const tot = r.w * r.h;
  console.log(r.name.padEnd(34), (r.w + 'x' + r.h).padEnd(10),
    f(r.a0), f(r.a255), f(r.apart), (100 * r.green / tot).toFixed(1).padStart(7));
}
console.log('');
console.log('file'.padEnd(34), 'INK bbox (a>=8)'.padEnd(26), 'w x h'.padEnd(12), 'STONE bbox (opaque, non-green)');
for (const r of rows) {
  const [x0, y0, x1, y1] = r.ink;
  const [sx0, sy0, sx1, sy1] = r.stone;
  console.log(r.name.padEnd(34),
    `[${x0},${y0} .. ${x1},${y1}]`.padEnd(26),
    `${x1 - x0 + 1} x ${y1 - y0 + 1}`.padEnd(12),
    sx1 < 0 ? '(none)' : `[${sx0},${sy0} .. ${sx1},${sy1}]  ${sx1 - sx0 + 1} x ${sy1 - sy0 + 1}`);
}
console.log('');
console.log('corner pixels (TL, TR, BL, BR) and centre — the SCREEN COLOUR, sampled:');
for (const r of rows) {
  console.log(r.name.padEnd(34), r.corners.map(c => c.join(',')).join('  |  '), '   mid', r.mid.join(','));
}
