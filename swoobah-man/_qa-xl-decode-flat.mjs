/* Decode FLAT-plate.png into the .raw cache the bench lib reads.
 * Same Chrome-canvas route as _qa-xl-decode.mjs -- there is no image library
 * in this project and this is the established way round that. */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = 5327;
const OUT = 'output/boardxl/';
const png = readFileSync(OUT + 'FLAT-plate.png');
const server = createServer((q, r) => {
  if (q.url.indexOf('.png') >= 0) { r.writeHead(200, { 'Content-Type': 'image/png' }); return r.end(png); }
  r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<body style="margin:0">');
});
await new Promise((res) => server.listen(PORT, res));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  const meta = await page.evaluate(async () => {
    const im = new Image(); im.src = '/flat.png'; await im.decode();
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    c.getContext('2d').drawImage(im, 0, 0);
    window.__d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return { w: c.width, h: c.height };
  });
  /* base64 out in chunks -- one 8 MB string over CDP is a bad time */
  const CH = 65536;
  const parts = [];
  const n = meta.w * meta.h * 4;
  for (let off = 0; off < n; off += CH) {
    parts.push(await page.evaluate((o, len) => {
      let s = '';
      const d = window.__d;
      for (let i = o; i < Math.min(o + len, d.length); i++) s += String.fromCharCode(d[i]);
      return btoa(s);
    }, off, CH));
  }
  const buf = Buffer.concat(parts.map((p) => Buffer.from(p, 'base64')));
  writeFileSync(OUT + 'flat.raw', buf);
  writeFileSync(OUT + 'flat.json', JSON.stringify(meta));
  console.log(`  wrote ${OUT}flat.raw  ${meta.w}x${meta.h}  ${buf.length} bytes`);
} finally { await browser.close(); server.close(); }
