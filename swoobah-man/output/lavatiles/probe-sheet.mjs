/* probe-sheet.mjs — WHERE ARE THE GUTTERS? Read off the sheet, never assumed.
 *
 * The generator was told "no gutters" and added them anyway, so the quadrant
 * boxes are NOT 1024-aligned and must be found. Two structures have to be found,
 * not one:
 *
 *   GUTTER   a pale band between quadrants   -> high mean, LOW std (uniform)
 *   FRAME    a near-black border the model drew INSIDE each quadrant
 *            -> low mean, LOW std
 *
 * Both are uniform bands; the photograph between them is not. So the signal that
 * separates art from packaging is the per-line STANDARD DEVIATION, and the mean
 * only says which of the two kinds of packaging a line is.
 *
 * Usage: node output/lavatiles/probe-sheet.mjs [port]   (needs `node serve.mjs <port>`)
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5191';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/output/lavatiles/probe-sheet.html`, { waitUntil: 'load' });

const out = await page.evaluate(async (PORT) => {
  const load = (u) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u;
  });
  const report = {};
  for (const name of ['SHEET-01.png', 'SHEET-02-styled.png']) {
    const img = await load(`http://127.0.0.1:${PORT}/output/lavatiles/${name}`);
    const W = img.width, H = img.height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, W, H).data;

    /* per-line mean + std of PERCEIVED value (simple 0.299/0.587/0.114 is
     * enough to find packaging; the colour work later uses real luminance). */
    const line = (n, get) => {
      const mean = new Float64Array(n), std = new Float64Array(n);
      for (let a = 0; a < n; a++) {
        let s = 0, s2 = 0, m = get(a);
        for (let b = 0; b < m.length; b++) { s += m[b]; s2 += m[b] * m[b]; }
        const mu = s / m.length;
        mean[a] = mu; std[a] = Math.sqrt(Math.max(0, s2 / m.length - mu * mu));
      }
      return { mean: [...mean], std: [...std] };
    };
    const colVals = (c) => { const v = new Float64Array(H);
      for (let r = 0; r < H; r++) { const i = (r * W + c) * 4; v[r] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
      return v; };
    const rowVals = (r) => { const v = new Float64Array(W);
      for (let c = 0; c < W; c++) { const i = (r * W + c) * 4; v[c] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
      return v; };

    report[name] = { W, H, cols: line(W, colVals), rows: line(H, rowVals) };
  }
  return report;
}, PORT);

await browser.close();

/* ── find the packaging, in node, where it can be printed ─────────────────── */
const runs = (mean, std, test) => {
  const r = []; let s = -1;
  for (let i = 0; i < mean.length; i++) {
    const ok = test(mean[i], std[i]);
    if (ok && s < 0) s = i;
    if (!ok && s >= 0) { r.push([s, i - 1]); s = -1; }
  }
  if (s >= 0) r.push([s, mean.length - 1]);
  return r.filter(([a, b]) => b - a >= 2);
};

const summary = {};
for (const [name, R] of Object.entries(out)) {
  const o = { W: R.W, H: R.H };
  for (const axis of ['cols', 'rows']) {
    const { mean, std } = R[axis];
    o[axis] = {
      pale: runs(mean, std, (m, s) => m > 170 && s < 26),   // the white gutter
      dark: runs(mean, std, (m, s) => m < 40 && s < 20),    // the black frame
      stdAt: [0, 1, 2, 5, 10, 20, 1000, 1010, 1020, 1024, 1030, 1040, 1050, 2040, 2045, 2047]
        .map((i) => [i, +mean[i].toFixed(1), +std[i].toFixed(1)]),
    };
  }
  summary[name] = o;
}
writeFileSync(join(HERE, 'probe-sheet.json'), JSON.stringify({ summary, raw: out }, null, 1));
console.log(JSON.stringify(summary, null, 1));
