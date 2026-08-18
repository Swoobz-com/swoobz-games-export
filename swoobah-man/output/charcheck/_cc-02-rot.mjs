/* _cc-02-rot.mjs — are the four facings genuine re-renders, or ONE render rotated
 * on the canvas? Exact pixel differential under every 90-degree rotation and mirror.
 * READ-ONLY on input/.  Usage: node _cc-02-rot.mjs [port]
 */
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5231';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const out = await page.evaluate(async () => {
  const px = async (n) => {
    const im = await createImageBitmap(await (await fetch(`/input/charcater/${n}.png`)).blob());
    const c = new OffscreenCanvas(im.width, im.height);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    return { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data };
  };
  /* transform src by op, return {w,h,d} */
  const T = {
    id:  (s) => s,
    cw:  (s) => { const w = s.h, h = s.w, d = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const nx = s.h - 1 - y, ny = x; const a = (y * s.w + x) * 4, b = (ny * w + nx) * 4;
        d[b] = s.d[a]; d[b+1] = s.d[a+1]; d[b+2] = s.d[a+2]; d[b+3] = s.d[a+3];
      } return { w, h, d }; },
    ccw: (s) => { const w = s.h, h = s.w, d = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const nx = y, ny = s.w - 1 - x; const a = (y * s.w + x) * 4, b = (ny * w + nx) * 4;
        d[b] = s.d[a]; d[b+1] = s.d[a+1]; d[b+2] = s.d[a+2]; d[b+3] = s.d[a+3];
      } return { w, h, d }; },
    r180:(s) => { const w = s.w, h = s.h, d = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const nx = w - 1 - x, ny = h - 1 - y; const a = (y * w + x) * 4, b = (ny * w + nx) * 4;
        d[b] = s.d[a]; d[b+1] = s.d[a+1]; d[b+2] = s.d[a+2]; d[b+3] = s.d[a+3];
      } return { w, h, d }; },
    mirX:(s) => { const w = s.w, h = s.h, d = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const nx = w - 1 - x; const a = (y * w + x) * 4, b = (y * w + nx) * 4;
        d[b] = s.d[a]; d[b+1] = s.d[a+1]; d[b+2] = s.d[a+2]; d[b+3] = s.d[a+3];
      } return { w, h, d }; },
    mirY:(s) => { const w = s.w, h = s.h, d = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const ny = h - 1 - y; const a = (y * w + x) * 4, b = (ny * w + x) * 4;
        d[b] = s.d[a]; d[b+1] = s.d[a+1]; d[b+2] = s.d[a+2]; d[b+3] = s.d[a+3];
      } return { w, h, d }; },
  };
  const cmp = (A, B) => {
    if (A.w !== B.w || A.h !== B.h) return null;
    let sumRGB = 0, nRGB = 0, sumA = 0, exact = 0, tot = A.w * A.h, maxRGB = 0;
    for (let i = 0; i < tot; i++) {
      const o = i * 4;
      const dA = Math.abs(A.d[o+3] - B.d[o+3]); sumA += dA;
      if (A.d[o+3] > 200 && B.d[o+3] > 200) {
        const dr = Math.abs(A.d[o]-B.d[o]) + Math.abs(A.d[o+1]-B.d[o+1]) + Math.abs(A.d[o+2]-B.d[o+2]);
        sumRGB += dr / 3; nRGB++; if (dr / 3 > maxRGB) maxRGB = dr / 3;
        if (dr === 0) exact++;
      }
    }
    return { meanRGBdiff: +(sumRGB / Math.max(1, nRGB)).toFixed(4), maxRGBdiff: maxRGB,
             meanAlphaDiff: +(sumA / tot).toFixed(4), pctExactRGB: +(100 * exact / Math.max(1, nRGB)).toFixed(3),
             nCompared: nRGB };
  };

  const R = {};
  for (const base of ['main', 'chaser']) {
    const I = {};
    for (const f of ['F', 'B', 'L', 'R']) I[f] = await px(`${base}_${f}`);
    R[base] = {};
    // every ordered pair, every transform
    for (const [a, b] of [['F','B'],['F','L'],['F','R'],['B','L'],['B','R'],['L','R']]) {
      for (const op of Object.keys(T)) {
        const t = T[op](I[a]);
        const c = cmp(t, I[b]);
        if (c) R[base][`${op}(${a}) vs ${b}`] = c;
      }
    }
  }
  return R;
});

for (const base of Object.keys(out)) {
  console.log(`\n===== ${base} =====`);
  const rows = Object.entries(out[base]).sort((x, y) => x[1].meanRGBdiff - y[1].meanRGBdiff);
  for (const [k, v] of rows) {
    console.log(`${k.padEnd(20)} meanRGBdiff=${String(v.meanRGBdiff).padStart(9)}  max=${String(v.maxRGBdiff).padStart(7)}  meanAlphaDiff=${String(v.meanAlphaDiff).padStart(8)}  exactRGB=${v.pctExactRGB}%  n=${v.nCompared}`);
  }
}
await browser.close();
