/* A MAGNIFIER, not a contact sheet: one region of one DEVICE render, 1:1 device
 * pixels, so a claim about a texture seam or an x-rayed dot is looked at rather
 * than inferred. node output/perspective/crop.mjs <png> <x> <y> <w> <h> <out> */
import puppeteer from 'puppeteer-core';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const [, , src, X, Y, W, H, out] = process.argv;
const b64 = (await readFile(join(HERE, src))).toString('base64');

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const p = await browser.newPage();
const url = await p.evaluate(async ({ b64, X, Y, W, H }) => {
  const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b64; });
  const cv = document.createElement('canvas');
  cv.width = +W; cv.height = +H;
  const x = cv.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.drawImage(img, +X, +Y, +W, +H, 0, 0, +W, +H);
  return cv.toDataURL('image/png');
}, { b64, X, Y, W, H });
await browser.close();
await writeFile(join(HERE, out), Buffer.from(url.split(',')[1], 'base64'));
console.log('wrote', out);
