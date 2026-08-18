/* HOW MUCH OF THE FRAME IS FLAT, UNTEXTURED SIDE FACE.
 *
 * The wall's thickness is painted with `PAL.wallMass` (#7a2d12) plus a contact
 * gradient of PAL.pit over its lower third — there is no side-face TILE (the
 * lip/rim rolls were deliberately not wired, 068984f). So restoring the wall
 * height puts a flat colour on screen where the top faces carry photographic
 * crust. This counts the device pixels whose chroma sits on the wallMass ramp,
 * in BOTH builds, on the same three frames.
 *
 * The test is a HUE + SATURATION box around #7a2d12 darkened by the contact
 * gradient, not an equality: the gradient multiplies it toward PAL.pit. It is
 * deliberately conservative — the count is a floor, not a ceiling.
 *
 *   node output/perspective/facearea.mjs <BEFORE|AFTER>-<spot>-DEVICE.png ...
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const files = process.argv.slice(2);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const p = await browser.newPage();
for (const f of files) {
  const b64 = (await readFile(join(HERE, f))).toString('base64');
  const r = await p.evaluate(async (b64) => {
    const img = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + b64; });
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, cv.width, cv.height).data;
    /* #7a2d12 -> hsl 17.0 deg, S 0.735, L 0.275. The contact gradient takes L
     * down toward PAL.pit but leaves the hue alone, so the box is hue-tight and
     * lightness-loose, and it EXCLUDES the lava (#f4671b is L 0.53 at S 0.91)
     * and the causeway (#2b2329 is S 0.10). */
    let n = 0, tot = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      tot++;
      const R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B), L = (mx + mn) / 2;
      if (mx === mn) continue;
      const S = L > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
      let h;
      if (mx === R) h = ((G - B) / (mx - mn)) % 6;
      else if (mx === G) h = (B - R) / (mx - mn) + 2;
      else h = (R - G) / (mx - mn) + 4;
      h = (h * 60 + 360) % 360;
      if (h >= 9 && h <= 24 && S >= 0.45 && S <= 0.88 && L >= 0.09 && L <= 0.33) n++;
    }
    return { n, tot };
  }, b64);
  console.log(`  ${f.padEnd(26)} flat side-face px ${String(r.n).padStart(8)}  of ${r.tot}  = ${(100 * r.n / r.tot).toFixed(1)}%`);
}
await browser.close();
