/* slice.mjs — cut a wide sheet into readable chunks so I can LOOK at it.
 *   node slice.mjs <src.png> <outPrefix> <nCols>   */
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const [src, pre, nRaw] = process.argv.slice(2);
const n = parseInt(nRaw, 10);
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await br.newPage();
const uri = 'data:image/png;base64,' + readFileSync(src).toString('base64');
const outs = await p.evaluate(async (u, n) => {
  const im = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
  const w = Math.ceil(im.width / n), res = [];
  for (let k = 0; k < n; k++) {
    const c = document.createElement('canvas');
    c.width = Math.min(w, im.width - k * w); c.height = im.height;
    const x = c.getContext('2d');
    x.fillStyle = '#101318'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(im, k * w, 0, c.width, im.height, 0, 0, c.width, im.height);
    res.push(c.toDataURL('image/png'));
  }
  return res;
}, uri, n);
outs.forEach((u, k) => writeFileSync(`${pre}-${k}.png`, Buffer.from(u.split(',')[1], 'base64')));
await br.close();
console.log(outs.length + ' slices');
