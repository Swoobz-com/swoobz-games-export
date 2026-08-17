/* Derive the WHITE-HOT EMBER from Tim's own reference, and measure it.
 *
 * WHY IT IS NOT "the brightest pixels". The first version of this script took
 * the top 0.02% by luminance and got #ffd944 — a hot saturated YELLOW, which is
 * the LAVA's own glowing cracks, not the dots. Looking at the plate settles it:
 * `map new.jpg` is a DARK basalt causeway with a pale glowing pellet every tile,
 * and molten pools flush beside it. The dots live on the DARK stone.
 *
 * So a dot is isolated by its SURROUND, not by its brightness: a bright pixel
 * whose annulus is dark basalt is a dot; a bright pixel whose annulus is also
 * bright is a piece of lava. That is a property of the thing being measured
 * rather than a threshold picked to get the answer wanted.
 *
 *   node output/camera-on/_ember-derive.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const REF = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\characterpacman\\map new.jpg';
const buf = await readFile(REF);
const PORT = 5411;
const server = createServer((req, res) => {
  if (req.url === '/ref.jpg') {
    res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store' });
    res.end(buf);
    return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><meta charset=utf-8><title>ref</title>');
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
const R = await page.evaluate(async (url) => {
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img load failed')); i.src = url;
  });
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const W = c.width, H = c.height;
  const d = x.getImageData(0, 0, W, H).data;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const at = (px, py) => { const i = (py * W + px) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const lum = new Float32Array(W * H);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) lum[p] = L(d[i], d[i + 1], d[i + 2]);

  /* A DOT: bright, and surrounded by DARK STONE. The annulus radius is 9 px —
   * the pellets in this 1280-wide plate are ~10 px across, so 9 lands just
   * outside a dot and still inside the causeway it sits on. */
  const RAD = 9;
  const hits = [];
  let surroundDark = 0;
  for (let py = RAD; py < H - RAD; py += 1) {
    for (let px = RAD; px < W - RAD; px += 1) {
      if (lum[py * W + px] < 0.35) continue;              // bright enough to be a dot core
      let ring = 0, n = 0, ringMax = 0;
      for (let a = 0; a < 12; a++) {
        const th = a * Math.PI / 6;
        const qx = px + Math.round(RAD * Math.cos(th)), qy = py + Math.round(RAD * Math.sin(th));
        const v = lum[qy * W + qx];
        ring += v; n++; if (v > ringMax) ringMax = v;
      }
      if (ring / n > 0.045 || ringMax > 0.20) continue;   // the surround is not dark stone
      surroundDark++;
      hits.push(at(px, py));
    }
  }
  const mean = (arr) => {
    let r = 0, g = 0, b = 0;
    for (const p of arr) { r += p[0]; g += p[1]; b += p[2]; }
    return [Math.round(r / arr.length), Math.round(g / arr.length), Math.round(b / arr.length)];
  };
  /* the CORE of a dot: the brightest tenth of the isolated dot pixels */
  const byL = hits.slice().sort((a, b) => L(b[0], b[1], b[2]) - L(a[0], a[1], a[2]));
  const core = byL.slice(0, Math.max(1, Math.round(byL.length * 0.10)));
  const top1 = byL.slice(0, Math.max(1, Math.round(byL.length * 0.01)));

  /* the CAUSEWAY the dots sit on, for the record: the darkest 20% of the plate */
  const all = [];
  for (let i = 0; i < d.length; i += 4) all.push([d[i], d[i + 1], d[i + 2]]);
  all.sort((a, b) => L(a[0], a[1], a[2]) - L(b[0], b[1], b[2]));
  const floorBand = all.slice(0, Math.round(all.length * 0.20));

  return { W, H, dotPx: hits.length,
           dotMean: mean(hits), dotCore: mean(core), dotTop1: mean(top1),
           floor: mean(floorBand),
           coreSamples: core.slice(0, 20) };
}, `http://127.0.0.1:${PORT}/ref.jpg`);
await browser.close(); server.close();

const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
console.log();
console.log(`  reference ${R.W}x${R.H} — ${R.dotPx} pixels are BRIGHT WITH A DARK STONE SURROUND (i.e. dot, not lava)`);
console.log(`  dot, whole body     ${hex(R.dotMean)}  rgb(${R.dotMean.join(',')})`);
console.log(`  dot, brightest 10%  ${hex(R.dotCore)}  rgb(${R.dotCore.join(',')})   <- the WHITE-HOT core`);
console.log(`  dot, brightest 1%   ${hex(R.dotTop1)}  rgb(${R.dotTop1.join(',')})`);
console.log(`  the causeway under them (darkest 20% of the plate)  ${hex(R.floor)}`);
console.log(`  core samples: ${R.coreSamples.map(hex).join(' ')}`);
console.log();
