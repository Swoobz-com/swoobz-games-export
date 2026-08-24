/* Downscale the Stage-1 frames to embeddable JPEGs for the preview page.
 * No image library exists in this project, so Chrome does the resampling:
 * load the PNG into a canvas, draw it down, toDataURL('image/jpeg').
 * Serves on its own port and closes it in a finally (hygiene law). */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, normalize, join } from 'node:path';

const PORT = 5319;
const OUT = 'output/boardxl/preview/';
mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.png': 'image/png', '.js': 'text/javascript' };
const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[^a-zA-Z0-9_]+/, '');
    const p = join(process.cwd(), rel);
    const b = readFileSync(p);
    r.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
    r.end(b);
  } catch { r.writeHead(404); r.end('nope'); }
});
await new Promise((res) => server.listen(PORT, res));

/* [source, out name, max width, jpeg quality] */
const JOBS = [
  ['output/boardxl/STAGE1-board-wide.png',        'board-wide',       1500, 0.86],
  ['output/boardxl/STAGE1-lattice-wide.png',      'lattice-wide',     1500, 0.86],
  ['output/boardxl/STAGE1-grid-wide.png',         'grid-wide',        1500, 0.86],
  ['output/boardxl/STAGE1-plate-vs-blueprint.png','plate-vs-blueprint',1200, 0.88],
  ['output/boardxl/STAGE1-board-phone.png',       'board-phone',       620, 0.86],
  ['output/boardxl/STAGE1-board-tall.png',        'board-tall',        760, 0.86],
  ['output/boardxl/DIAG-cell-agreement.png',      'cell-agreement',   1200, 0.86],
  ['output/boardxl/DIAG-truth-mask.png',          'truth-mask',       1100, 0.84],
  ['characterpacman/board-blueprint-XL.png',      'blueprint',        1200, 0.88],
  ['characterpacman/board-plate-XL.png',          'plate-raw',        1400, 0.88],
  ['output/boardxl/FLAT-plate.png',               'flat-plate',       1740, 0.90],
];

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'],
});
const manifest = {};
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/output/boardxl/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.setContent('<body style="margin:0">');
  for (const [src, name, maxW, q] of JOBS) {
    const dataUri = await page.evaluate(async (url, maxW, q) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const s = Math.min(1, maxW / img.naturalWidth);
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s);
      c.height = Math.round(img.naturalHeight * s);
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, c.width, c.height);
      return { uri: c.toDataURL('image/jpeg', q), w: c.width, h: c.height,
               ow: img.naturalWidth, oh: img.naturalHeight };
    }, `http://127.0.0.1:${PORT}/${src}`, maxW, q);
    manifest[name] = dataUri;
    console.log(`  ${name.padEnd(20)} ${dataUri.ow}x${dataUri.oh} -> ${dataUri.w}x${dataUri.h}   ${(dataUri.uri.length / 1024).toFixed(0)} KB b64`);
  }
} finally {
  await browser.close();
  server.close();
}
writeFileSync(OUT + 'frames.json', JSON.stringify(manifest));
const tot = Object.values(manifest).reduce((a, b) => a + b.uri.length, 0);
console.log(`\n  wrote ${OUT}frames.json   total ${(tot / 1024 / 1024).toFixed(2)} MB of base64\n`);
