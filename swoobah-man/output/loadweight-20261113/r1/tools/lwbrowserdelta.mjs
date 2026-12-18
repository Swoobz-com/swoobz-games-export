// lwbrowserdelta.mjs - cross-check of the Pillow metrics in Chrome itself: per tier, key assets loaded through the
// game's own SwoobahImgTier.setSrc (so sd goes through the real BMP re-expansion), compared with the PNG as Chrome
// decodes it. Delta = max over RGB of |premultiplied difference| (as getImageData sees it), on pixels with alpha > 0.
// usage: node lwbrowserdelta.mjs --base=http://localhost:5491 --out=<json>
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const base = arg('base', 'http://localhost:5491');
const ASSETS = ['assets/player/walk_D.png', 'assets/player-clips/idle_break/walk_D.png', 'assets/hunter/walk_D.png', 'assets/ghosts-small/cyan_D.png',
  'assets/ghost-clips/cyan/sprint/small_U.png', 'assets/rope/hang.png', 'assets/pellets/dot.png', 'characterpacman/board-plate-XL.png',
  'assets/env-world/zone1/layers/S15.png', 'assets/env-world/zone2/layers/S01.png', 'assets/env-world/zone1/clean/S15-under.png', 'output/rope-preview/sign-plate.png'];
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const res = {};
for (const tier of ['webp90', 'webp80', 'webp70', 'sd90', 'sd80']) {
  const page = await browser.newPage();
  await page.goto(base + '/boardxl.html?img=' + tier, { waitUntil: 'load' });
  res[tier] = await page.evaluate(async (assets) => {
    const T = window.SwoobahImgTier;
    const viaPng = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
    const viaTier = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; T.setSrc(i, u); });
    const px = (im) => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const out = [];
    for (const a of assets) {
      const p = await viaPng(a), t = await viaTier(a);
      const A = px(p), B = px(t);
      const d = []; let amax = 0;
      for (let i = 0; i < A.length; i += 4) {
        if (A[i + 3] === 0 && B[i + 3] === 0) continue;
        const pa = A[i + 3] / 255, pb = B[i + 3] / 255;
        let m = 0; for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(A[i + k] * pa - B[i + k] * pb));
        d.push(m); amax = Math.max(amax, Math.abs(A[i + 3] - B[i + 3]));
      }
      d.sort((x, y) => x - y);
      const mean = d.reduce((s, v) => s + v, 0) / Math.max(1, d.length);
      out.push({ asset: a, size: [t.naturalWidth, t.naturalHeight], sameSize: t.naturalWidth === p.naturalWidth && t.naturalHeight === p.naturalHeight,
        max: Math.round(d[d.length - 1] || 0), p99: Math.round(d[Math.floor(d.length * 0.99)] || 0), mean: +mean.toFixed(2), alphaMax: amax });
    }
    return { stats: T.stats(), out };
  }, ASSETS);
  await page.close();
  console.log(tier, 'fallbacks', res[tier].stats.fallback.length);
  for (const r of res[tier].out) console.log('   ', r.asset.padEnd(46), 'size same', r.sameSize, 'max', r.max, 'p99', r.p99, 'mean', r.mean, 'alphaMax', r.alphaMax);
}
await browser.close();
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(res, null, 1));
