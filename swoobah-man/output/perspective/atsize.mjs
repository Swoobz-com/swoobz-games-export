/* THE SAME REGION OF BOTH FRAMES, AT THE SIZE THE EYE GETS — device px divided
 * by DPR 2.625, high-quality downsample, the two laid side by side with no
 * magnification anywhere. This is the only picture entitled to answer "is the
 * stair-stepping visible at 377 CSS px".
 *   node output/perspective/atsize.mjs <a.png> <b.png> <x> <y> <w> <h> <out>
 */
import puppeteer from 'puppeteer-core';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const [, , A, B, X, Y, W, H, out] = process.argv;
const DPR = 2.625;
const a64 = (await readFile(join(HERE, A))).toString('base64');
const b64 = (await readFile(join(HERE, B))).toString('base64');

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const p = await browser.newPage();
const url = await p.evaluate(async ({ a64, b64, X, Y, W, H, DPR }) => {
  const load = (d) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + d; });
  const [ia, ib] = [await load(a64), await load(b64)];
  const cw = Math.round(+W / DPR), ch = Math.round(+H / DPR), GAP = 10, LAB = 18;
  const cv = document.createElement('canvas');
  cv.width = cw * 2 + GAP; cv.height = ch + LAB;
  const x = cv.getContext('2d');
  x.fillStyle = '#0d0b0a'; x.fillRect(0, 0, cv.width, cv.height);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(ia, +X, +Y, +W, +H, 0, LAB, cw, ch);
  x.drawImage(ib, +X, +Y, +W, +H, cw + GAP, LAB, cw, ch);
  x.fillStyle = '#e8ded6'; x.font = '600 11px system-ui, sans-serif';
  x.fillText('TRUE', 2, 12); x.fillText('STRIP', cw + GAP + 2, 12);
  return cv.toDataURL('image/png');
}, { a64, b64, X, Y, W, H, DPR });
await browser.close();
await writeFile(join(HERE, out), Buffer.from(url.split(',')[1], 'base64'));
console.log('wrote', out, `(each panel ${Math.round(+W / DPR)} x ${Math.round(+H / DPR)} CSS px)`);
