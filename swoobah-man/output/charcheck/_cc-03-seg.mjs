/* _cc-03-seg.mjs — colour census + disc fit on the two UNIQUE renders (main_B, chaser_B).
 * Writes a false-colour segmentation so the classification can be checked by EYE.
 * READ-ONLY on input/.  Usage: node _cc-03-seg.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { writeFile } from 'node:fs/promises';

const PORT = process.argv[2] || '5231';
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/charcheck/';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const out = await page.evaluate(async () => {
  const grab = async (n) => {
    const im = await createImageBitmap(await (await fetch(`/input/charcater/${n}.png`)).blob());
    const c = new OffscreenCanvas(im.width, im.height);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    return { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data };
  };
  const rgb2hsv = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn;
    let h = 0;
    if (df) {
      if (mx === r) h = 60 * (((g - b) / df) % 6);
      else if (mx === g) h = 60 * ((b - r) / df + 2);
      else h = 60 * ((r - g) / df + 4);
    }
    if (h < 0) h += 360;
    return [h, mx ? df / mx : 0, mx];
  };
  const R = {};
  for (const name of ['main_B', 'chaser_B']) {
    const im = await grab(name);
    // disc fit from alpha
    let sx = 0, sy = 0, n = 0, minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      if (im.d[(y * im.w + x) * 4 + 3] >= 128) {
        sx += x; sy += y; n++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    // hue histogram (18 buckets of 20deg) x 3 value bands
    const hist = {};
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const o = (y * im.w + x) * 4;
      if (im.d[o + 3] < 200) continue;
      const [h, s, v] = rgb2hsv(im.d[o], im.d[o + 1], im.d[o + 2]);
      const hb = s < 0.12 ? 'gray' : String(Math.floor(h / 20) * 20);
      const vb = v < 0.25 ? 'dark' : v < 0.6 ? 'mid' : 'lite';
      const k = `${hb}/${vb}`;
      if (!hist[k]) hist[k] = { n: 0, r: 0, g: 0, b: 0 };
      hist[k].n++; hist[k].r += im.d[o]; hist[k].g += im.d[o + 1]; hist[k].b += im.d[o + 2];
    }
    const top = Object.entries(hist).sort((a, b2) => b2[1].n - a[1].n).slice(0, 12).map(([k, v]) => ({
      bucket: k, pct: +(100 * v.n / n).toFixed(2),
      mean: `#${[v.r, v.g, v.b].map((c) => Math.round(c / v.n).toString(16).padStart(2, '0')).join('')}`,
    }));
    R[name] = { w: im.w, h: im.h, cx: +(sx / n).toFixed(1), cy: +(sy / n).toFixed(1),
      bbox: [minX, minY, maxX, maxY], rx: (maxX - minX) / 2, ry: (maxY - minY) / 2, top };
  }
  return R;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
