/* WACKER MOLE — measure the crew plates' SUBJECT BOX.
 *
 *   node art/_measure-plates.mjs <dir> [mode]
 *      mode 'alpha'  (default) subject = alpha >= 128        — for keyed plates
 *      mode 'bg'               subject = differs from the corner colour — for raw plates
 *
 * WHY THIS EXISTS. The fox is a SWAP TARGET: under the fight cloud a crew
 * member is replaced by the fox, and the cloud only hides the swap if both
 * sprites occupy the same box. Six independently generated plates do NOT share
 * a camera just because the prompt asked them to — that has to be measured and
 * then normalised, never assumed. This prints the numbers the normaliser needs
 * and the spread that says how bad the mismatch is.
 *
 * It reads pixels through a canvas in a real browser, the same way the cloud
 * coverage gate does, because that is the only reading that matches what the
 * game will actually composite.
 */
import puppeteer from 'puppeteer-core';
import { readdirSync, existsSync, writeFileSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const dir = resolve(process.argv[2] || '.');
const mode = process.argv[3] || 'alpha';

if (!existsSync(dir)) { console.error('no such dir: ' + dir); process.exit(2); }
const files = readdirSync(dir).filter(f => /\.png$/i.test(f) && !f.startsWith('_') && !f.startsWith('.')).sort();
if (!files.length) { console.error('no plates in ' + dir); process.exit(2); }

const tmp = join(dir, '._measure-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>measure</title>', 'utf8');

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
let rows;
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  /* The bitmaps go in as data: URIs, NOT as file:// srcs. A file:// image taints
   * the canvas even on a file:// page, and every getImageData call then dies
   * with a SecurityError — which is how a pixel instrument in this repo gets
   * silently disarmed. A data: URI is same-origin by definition. */
  const payload = files.map(f => ({
    f, uri: 'data:image/png;base64,' + readFileSync(join(dir, f)).toString('base64'),
  }));
  rows = await page.evaluate(async (payload, mode) => {
    const out = [];
    for (const { f, uri } of payload) {
      const img = new Image();
      img.src = uri;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;

      /* In 'bg' mode the backdrop is a flat studio sweep, so the corner is a
       * fair sample of it. Tolerance is generous because a sweep is graded. */
      const cr = d[0], cg = d[1], cb = d[2];
      const isSubject = (i) => mode === 'alpha'
        ? d[i + 3] >= 128
        : (Math.abs(d[i] - cr) + Math.abs(d[i + 1] - cg) + Math.abs(d[i + 2] - cb)) > 60;

      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1, n = 0;
      for (let y = 0; y < c.height; y++) {
        for (let x = 0; x < c.width; x++) {
          if (!isSubject((y * c.width + x) * 4)) continue;
          n++;
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      out.push(n ? {
        f, w: c.width, h: c.height,
        x0, y0, x1, y1,
        bw: x1 - x0 + 1, bh: y1 - y0 + 1,
        fill: n / (c.width * c.height),
        cx: (x0 + x1) / 2 / c.width, cy: (y0 + y1) / 2 / c.height,
      } : { f, w: c.width, h: c.height, empty: true });
    }
    return out;
  }, payload, mode);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}

console.log(`\n  plate framing — ${dir}  (mode=${mode})\n`);
console.log('  ' + 'file'.padEnd(20) + 'subject box'.padEnd(20) + 'w%'.padEnd(8) + 'h%'.padEnd(8) + 'cx'.padEnd(8) + 'cy'.padEnd(8) + 'ink%');
for (const r of rows) {
  if (r.empty) { console.log('  ' + r.f.padEnd(20) + 'EMPTY — nothing detected'); continue; }
  console.log('  ' + r.f.padEnd(20) +
    `${r.bw}x${r.bh}`.padEnd(20) +
    (100 * r.bw / r.w).toFixed(1).padEnd(8) +
    (100 * r.bh / r.h).toFixed(1).padEnd(8) +
    r.cx.toFixed(3).padEnd(8) +
    r.cy.toFixed(3).padEnd(8) +
    (100 * r.fill).toFixed(1));
}

const ok = rows.filter(r => !r.empty);
const span = (get) => {
  const v = ok.map(get); const lo = Math.min(...v), hi = Math.max(...v);
  return { lo, hi, spread: hi - lo, ratio: lo > 0 ? hi / lo : Infinity };
};
const W = span(r => r.bw / r.w), H = span(r => r.bh / r.h), CY = span(r => r.cy);

console.log('\n  spread across the set — this is the number that matters:');
console.log(`    subject WIDTH   ${(100 * W.lo).toFixed(1)}% .. ${(100 * W.hi).toFixed(1)}%   ratio ${W.ratio.toFixed(2)}x`);
console.log(`    subject HEIGHT  ${(100 * H.lo).toFixed(1)}% .. ${(100 * H.hi).toFixed(1)}%   ratio ${H.ratio.toFixed(2)}x`);
console.log(`    centre Y        ${CY.lo.toFixed(3)} .. ${CY.hi.toFixed(3)}   spread ${CY.spread.toFixed(3)}`);
console.log(`\n  A swap target and the sprite it replaces must land in the same box.`);
console.log(`  Anything above ~1.10x here has to be normalised before wiring, not after.\n`);
