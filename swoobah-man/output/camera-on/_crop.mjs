/* Crop a region of a DEVICE-resolution shot and write it 1:1, so a detail can be
 * looked at without re-shooting the board.
 *   node output/camera-on/_crop.mjs <file.png> <x> <y> <w> <h> [out.png]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const [file, X, Y, W, H, outName] = process.argv.slice(2);
const buf = await readFile(file);
const PORT = 5415;
const server = createServer((req, res) => {
  if (req.url === '/img.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(buf); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end('<!doctype html><meta charset=utf-8>');
}).listen(PORT);
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
const uri = await page.evaluate(async (url, x, y, w, h) => {
  const img = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = url; });
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, x, y, w, h, 0, 0, w, h);
  return c.toDataURL('image/png');
}, `http://127.0.0.1:${PORT}/img.png`, +X, +Y, +W, +H);
await browser.close(); server.close();
const out = join(HERE, outName || ('_crop-' + basename(file)));
writeFileSync(out, Buffer.from(uri.split(',')[1], 'base64'));
console.log(out);
