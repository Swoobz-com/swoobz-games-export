/* Judge a candidate art style at the size it will ACTUALLY render.
 *
 *   node art/_sizetest.mjs
 *
 * A 2048px template flatters every style. The crew renders in a 124x143 box on
 * a 560px board, so that is where the decision has to be made — the same rule
 * that says judge sharpness at the on-screen display size, not in the master.
 *
 * For the pixel-art candidate this also asks a harder question. A 2048px image
 * "in a pixel style" is NOT a sprite: it has two thousand pixels across, not a
 * grid. Real 16-bit art is authored on a small fixed grid and scaled by an
 * INTEGER factor with nearest-neighbour, or it shimmers and softens. So the
 * pixel candidate is first quantised to a true 62x72 grid, then drawn at
 * exactly 2x = 124x144 — which is our crew box almost to the pixel. If the
 * character does not survive 62x72, 16-bit is not viable here at any budget.
 */
import puppeteer from 'puppeteer-core';
import { existsSync, writeFileSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const dir = resolve('art/styles');
const OUT = resolve('art/_sizetest.png');
const CREW_W = 124, CREW_H = 143;            // measured from the live board
const GRID_W = 62, GRID_H = 72;              // true sprite grid, 2x -> 124x144

const items = [
  { f: 'B-true-comic.png', label: 'B true comic', pixel: false },
  { f: 'C-16bit-pixel.png', label: 'C 16-bit (real 62x72 grid, 2x)', pixel: true },
  { f: 'A-comic-filter-0cr.png', label: 'A comic filter (0 cr)', pixel: false },
  { f: 'Z-current-plush.png', label: 'Z current plush', pixel: false },
].filter(i => existsSync(join(dir, i.f)));

const tmp = join(dir, '._size-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>size</title>', 'utf8');
const payload = items.map(i => ({ ...i, uri: 'data:image/png;base64,' + readFileSync(join(dir, i.f)).toString('base64') }));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1180, height: 520, deviceScaleFactor: 2 });
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(async (payload, CREW_W, CREW_H, GRID_W, GRID_H) => {
    document.body.style.cssText = 'margin:0;background:#1A1426;font:600 12px ui-monospace,monospace;color:#FFF6E8';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:26px;padding:26px;align-items:flex-end';
    document.body.appendChild(row);
    for (const it of payload) {
      const img = new Image(); img.src = it.uri; await img.decode();
      const cell = document.createElement('div');
      cell.style.cssText = 'text-align:center';

      const make = (w, h, pixel) => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d');
        if (pixel) {
          // quantise to a true sprite grid FIRST, then nearest-neighbour up
          const q = document.createElement('canvas'); q.width = GRID_W; q.height = GRID_H;
          const qg = q.getContext('2d');
          qg.imageSmoothingEnabled = true; qg.drawImage(img, 0, 0, GRID_W, GRID_H);
          g.imageSmoothingEnabled = false;
          g.drawImage(q, 0, 0, w, h);
        } else {
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(img, 0, 0, w, h);
        }
        c.style.cssText = `width:${w}px;height:${h}px;image-rendering:${pixel ? 'pixelated' : 'auto'};display:block;margin:0 auto`;
        return c;
      };

      const big = document.createElement('div');
      big.style.cssText = 'margin-bottom:10px';
      big.appendChild(make(CREW_W * 2, CREW_H * 2, it.pixel));      // 2x, to inspect
      cell.appendChild(big);
      cell.appendChild(make(CREW_W, CREW_H, it.pixel));             // ACTUAL game size
      const lab = document.createElement('div');
      lab.textContent = it.label; lab.style.cssText = 'margin-top:8px;opacity:.85';
      cell.appendChild(lab);
      row.appendChild(cell);
    }
    const note = document.createElement('div');
    note.textContent = 'top row = 2x (inspection)   ·   bottom row = ACTUAL 124x143 in-game size';
    note.style.cssText = 'padding:0 26px 20px;opacity:.6';
    document.body.appendChild(note);
  }, payload, CREW_W, CREW_H, GRID_W, GRID_H);
  await new Promise(r => setTimeout(r, 250));
  await page.screenshot({ path: OUT, fullPage: true });
  console.log('  size test -> ' + OUT);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}
