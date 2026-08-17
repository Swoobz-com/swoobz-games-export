/* purity.mjs — the constraints, checked rather than asserted:
 * no #000000, no #FFFFFF, and no cyan. Run on every plate that ships. */
import { openPage, asDataURI, hsv } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const FILES = ['MOCK-6X.png', 'MOCK-TRUESIZE.png', 'MOCK-REFSCALE.png'];
const { browser, page } = await openPage();
for (const f of FILES) {
  const r = await page.evaluate(async (uri) => {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = uri;
    });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let black = 0, white = 0, cyan = 0, minC = 255, maxC = 0;
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i], G = d[i + 1], B = d[i + 2];
      if (R === 0 && G === 0 && B === 0) black++;
      if (R === 255 && G === 255 && B === 255) white++;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      let h = 0; const dd = mx - mn;
      if (dd > 8) {
        if (mx === R) h = 60 * (((G - B) / dd) % 6);
        else if (mx === G) h = 60 * ((B - R) / dd + 2);
        else h = 60 * ((R - G) / dd + 4);
        if (h < 0) h += 360;
        if (h > 160 && h < 230) cyan++;       // cyan / teal arc
      }
      minC = Math.min(minC, R, G, B); maxC = Math.max(maxC, R, G, B);
    }
    return { black, white, cyan, minC, maxC, n: d.length / 4, w: img.width, h: img.height };
  }, asDataURI(`${HERE}/${f}`));
  console.log(`${f.padEnd(22)} ${String(r.w).padStart(4)}x${String(r.h).padStart(3)}`
    + `  #000000: ${r.black}   #FFFFFF: ${r.white}   cyan px: ${r.cyan}`
    + `   channel min ${r.minC}, max ${r.maxC}`);
}
await browser.close();
