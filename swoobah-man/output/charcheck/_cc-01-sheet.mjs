/* cc-01-sheet.mjs — contact sheet + basic geometry of the 8 dropped character PNGs.
 * READ-ONLY on input/. Writes only into output/charcheck/.
 * Usage: node cc-01-sheet.mjs [port]   (expects serve.mjs already running)
 */
import puppeteer from 'puppeteer-core';
import { writeFile } from 'node:fs/promises';

const PORT = process.argv[2] || '5231';
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/charcheck/';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const NAMES = ['main_F', 'main_B', 'main_L', 'main_R', 'chaser_F', 'chaser_B', 'chaser_L', 'chaser_R'];

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const res = await page.evaluate(async (NAMES) => {
  const load = async (n) => {
    const r = await fetch(`/input/charcater/${n}.png`);
    const b = await r.blob();
    return await createImageBitmap(b);
  };
  const imgs = {};
  for (const n of NAMES) imgs[n] = await load(n);

  const stats = {};
  for (const n of NAMES) {
    const im = imgs[n];
    const c = new OffscreenCanvas(im.width, im.height);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, im.width, im.height).data;
    let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1, opaque = 0, semi = 0;
    // alpha histogram + bbox at alpha>=128
    for (let y = 0; y < im.height; y++) {
      for (let xx = 0; xx < im.width; xx++) {
        const a = d[(y * im.width + xx) * 4 + 3];
        if (a >= 128) {
          opaque++;
          if (xx < minX) minX = xx; if (xx > maxX) maxX = xx;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        } else if (a > 8) semi++;
      }
    }
    stats[n] = {
      w: im.width, h: im.height,
      bbox: [minX, minY, maxX, maxY],
      bw: maxX - minX + 1, bh: maxY - minY + 1,
      opaquePct: +(100 * opaque / (im.width * im.height)).toFixed(2),
      semiPx: semi,
      touches: { L: minX <= 1, R: maxX >= im.width - 2, T: minY <= 1, B: maxY >= im.height - 2 },
    };
  }

  // contact sheet: 4 cols x 2 rows, 300px cells, on the game's corridor floor
  const CELL = 300, COLS = 4, ROWS = 2, LBL = 22;
  const sheet = new OffscreenCanvas(CELL * COLS, (CELL + LBL) * ROWS);
  const sx = sheet.getContext('2d');
  sx.fillStyle = '#081a23'; sx.fillRect(0, 0, sheet.width, sheet.height);
  sx.font = '16px monospace'; sx.textBaseline = 'top';
  NAMES.forEach((n, i) => {
    const cx = (i % COLS) * CELL, cy = Math.floor(i / COLS) * (CELL + LBL);
    const im = imgs[n];
    const k = Math.min(CELL / im.width, CELL / im.height);
    sx.drawImage(im, cx + (CELL - im.width * k) / 2, cy + LBL + (CELL - im.height * k) / 2,
      im.width * k, im.height * k);
    sx.fillStyle = '#f0b542'; sx.fillText(`${n}  ${im.width}x${im.height}`, cx + 6, cy + 3);
    sx.strokeStyle = '#2a4a55'; sx.strokeRect(cx + 0.5, cy + 0.5, CELL - 1, CELL + LBL - 1);
  });
  const blob = await sheet.convertToBlob({ type: 'image/png' });
  const buf = new Uint8Array(await blob.arrayBuffer());
  return { stats, sheet: Array.from(buf) };
}, NAMES);

await writeFile(OUT + '01-contact-sheet.png', Buffer.from(res.sheet));
console.log(JSON.stringify(res.stats, null, 1));
console.log('wrote ' + OUT + '01-contact-sheet.png');
await browser.close();
