/* WACKER MOLE — put every shipped asset on ONE logical grid. Zero credits.
 *
 *   node art/_conform-grid.mjs [targetBlockPx]
 *
 * WHY. `_qa-pixelgrid.mjs` measured the shipped art and found a 15.58x spread
 * in EFFECTIVE block size — the crew at 0.56px, the rooftop at 1.34, the cloud
 * at 1.50, the holes at 8.79. Every asset looked fine alone; together they read
 * as four different worlds, because the eye takes block size as "which game is
 * this from". A 16-bit look is a GRID, not a palette.
 *
 * Two distinct causes, both invisible asset-by-asset:
 *   - the GENERATED art (crew, cloud, rooftop) is not grid-true. Its median run
 *     of identical pixels is ~2px in a 2k file, and the game then downscales it
 *     3.5x, so those blocks land at well under one screen pixel. On screen it is
 *     smooth, not pixelated — the style was in the source and got thrown away by
 *     the scale it is drawn at.
 *   - the HAND-DRAWN hole is grid-true at 72px and gets scaled UP 2.2x, so it is
 *     the only genuinely chunky thing on the board.
 *
 * THE FIX. For each asset, work out the width the game actually draws it at,
 * divide by the target block size to get a LOGICAL width, resample the art down
 * to exactly that, and let CSS scale it back up with image-rendering:pixelated.
 * Then every asset's block is the target by construction, whatever its source.
 *
 * Resampling uses a BOX AVERAGE, not nearest-neighbour: nearest drops whole
 * features at these ratios (a one-pixel eye highlight simply vanishes), while a
 * box average keeps the shape and the hard edges come back on the way up.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, unlinkSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`;
const ROOT = resolve('.');
const ASSETS = join(ROOT, 'assets');
const BACKUP = join(ROOT, 'art', 'pre-grid');
const BLOCK = Number(process.argv[2] || 1.5);

/* the width the game draws each asset at, measured live by _qa-pixelgrid */
const DRAWN = {
  'crew-safe-rabbit.png': 145, 'crew-bust-fox.png': 145, 'crew-mad-monster.png': 145,
  'crew-wild-gecko.png': 145, 'crew-bold-blackfuzz.png': 145, 'crew-steady-panda.png': 145,
  'cloud-0-impact.png': 383, 'cloud-1-boilA.png': 383, 'cloud-2-boilB.png': 383,
  'cloud-3-boilC.png': 383, 'cloud-4-clear.png': 383,
  'rooftop.png': 1848,
};
const FILES = Object.keys(DRAWN).filter(f => existsSync(join(ASSETS, f)));

mkdirSync(BACKUP, { recursive: true });
for (const f of FILES) if (!existsSync(join(BACKUP, f))) copyFileSync(join(ASSETS, f), join(BACKUP, f));

const tmp = join(ASSETS, '._grid-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>grid</title>', 'utf8');
const payload = FILES.map(f => ({
  f, drawn: DRAWN[f], uri: 'data:image/png;base64,' + readFileSync(join(ASSETS, f)).toString('base64'),
}));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
let out;
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  out = await page.evaluate(async (payload, BLOCK) => {
    const res = [];
    for (const { f, drawn, uri } of payload) {
      const img = new Image(); img.src = uri; await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight;
      const lw = Math.max(8, Math.round(drawn / BLOCK));
      const lh = Math.max(8, Math.round(lw * H / W));

      /* box-average down to the logical grid */
      const small = document.createElement('canvas');
      small.width = lw; small.height = lh;
      const sg = small.getContext('2d');
      sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high';
      sg.drawImage(img, 0, 0, lw, lh);

      /* snap alpha so the resample cannot leave a soft feathered edge — a
       * pixel sprite has a hard silhouette or it is not a pixel sprite */
      const id = sg.getImageData(0, 0, lw, lh), d = id.data;
      for (let i = 0; i < d.length; i += 4) d[i + 3] = d[i + 3] >= 110 ? 255 : 0;
      sg.putImageData(id, 0, 0);

      res.push({ f, from: `${W}x${H}`, to: `${lw}x${lh}`, block: (drawn / lw).toFixed(2),
                 png: small.toDataURL('image/png') });
    }
    return res;
  }, payload, BLOCK);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}

console.log(`\n  conforming every asset to a ${BLOCK}px block\n`);
console.log('  asset                     source        logical    block');
for (const r of out) {
  writeFileSync(join(ASSETS, r.f), Buffer.from(r.png.split(',')[1], 'base64'));
  console.log('  ' + r.f.padEnd(25) + r.from.padStart(11) + r.to.padStart(12) + (r.block + 'px').padStart(9));
}
console.log(`\n  originals preserved in art/pre-grid/ — re-run with a different block to retune.\n`);
