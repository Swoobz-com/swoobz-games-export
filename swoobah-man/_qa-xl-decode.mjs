/* XL BOARD — PNG → raw RGBA on disk.
 *
 * This project has no image library. Every earlier probe decoded pixels the
 * same way (_qa-mapref.mjs): serve the file over http so the canvas is not
 * tainted, draw it, getImageData. This one does that ONCE per image and writes
 * the bytes to output/boardxl/*.raw so every later analysis step is plain node
 * with no browser in the loop — the mapping solve is going to read these
 * images dozens of times and a Chrome launch per read is how a five-second
 * check becomes a five-minute one.
 *
 * Usage: node _qa-xl-decode.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';

const SRC = 'characterpacman/';
const OUT = 'output/boardxl/';
const IMAGES = [
  ['plate', 'board-plate-XL.png'],
  ['traced', 'board-plate-XL-traced.png'],
  ['blueprint', 'board-blueprint-XL.png'],
];
const PORT = 5311;

mkdirSync(OUT, { recursive: true });

const server = createServer((q, r) => {
  const m = IMAGES.find((i) => q.url === '/' + i[0]);
  if (m) {
    r.writeHead(200, { 'Content-Type': 'image/png' });
    return r.end(readFileSync(SRC + m[1]));
  }
  r.writeHead(200, { 'Content-Type': 'text/html' });
  r.end('<canvas id=c></canvas>');
}).listen(PORT);

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });

for (const [name] of IMAGES) {
  const { w, h, b64 } = await p.evaluate(async (n) => {
    const img = new Image();
    img.src = '/' + n;
    await img.decode();
    const c = document.getElementById('c');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, img.width, img.height).data;
    /* Base64 in 64k chunks — String.fromCharCode.apply on 17M bytes blows the
     * argument limit and returns silently-truncated data. */
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < d.length; i += CH) {
      s += String.fromCharCode.apply(null, d.subarray(i, Math.min(i + CH, d.length)));
    }
    return { w: img.width, h: img.height, b64: btoa(s) };
  }, name);
  const buf = Buffer.from(b64, 'base64');
  if (buf.length !== w * h * 4) throw new Error(`${name}: got ${buf.length} bytes, expected ${w * h * 4}`);
  writeFileSync(OUT + name + '.raw', buf);
  writeFileSync(OUT + name + '.json', JSON.stringify({ w, h }));
  console.log(`  ${name.padEnd(10)} ${w}x${h}  ${(buf.length / 1e6).toFixed(1)} MB → ${OUT}${name}.raw`);
}

await b.close();
server.close();
console.log('\n  decoded.\n');
