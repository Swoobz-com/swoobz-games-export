/* probe-frame.mjs — HOW FAR INSIDE THE GUTTER DOES THE PHOTOGRAPH START?
 *
 * probe-sheet found the pale gutter (cols 1012-1036, rows 1012-1035) but the
 * model ALSO drew a dark border inside several panels, and a whole-line mean
 * cannot see it: the panels have wildly different brightness (basalt 34, lava
 * 80), so one global threshold either eats lava or misses basalt.
 *
 * So the profile is taken PER QUADRANT, and only over the CENTRAL 60% of the
 * perpendicular axis — a corner belongs to two edges at once and would smear
 * both readings. A frame shows up as a run of lines whose mean is far below
 * that quadrant's own interior median.
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5191';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/* THE GUTTER, as measured by probe-sheet.mjs — not as guessed. The pale core
 * runs 1014-1034 in x and 1015-1033 in y with a 1-2px antialiased shoulder each
 * side, so the OUTER bound of the contamination is taken, not the core. */
const GUT_X = [1012, 1036];
const GUT_Y = [1012, 1035];

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/output/lavatiles/probe-sheet.html`, { waitUntil: 'load' });

const out = await page.evaluate(async ({ PORT, GUT_X, GUT_Y }) => {
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej;
    i.src = `http://127.0.0.1:${PORT}/output/lavatiles/SHEET-02-styled.png`;
  });
  const W = img.width, H = img.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, H).data;
  const V = (c, r) => { const i = (r * W + c) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };

  /* the four nominal quadrant boxes, bounded by the sheet edge and the gutter */
  const Q = {
    TL: [0, GUT_X[0] - 1, 0, GUT_Y[0] - 1],
    TR: [GUT_X[1] + 1, W - 1, 0, GUT_Y[0] - 1],
    BL: [0, GUT_X[0] - 1, GUT_Y[1] + 1, H - 1],
    BR: [GUT_X[1] + 1, W - 1, GUT_Y[1] + 1, H - 1],
  };
  const med = (a) => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };

  const res = {};
  for (const [k, [x0, x1, y0, y1]] of Object.entries(Q)) {
    const cy0 = Math.round(y0 + (y1 - y0) * 0.2), cy1 = Math.round(y0 + (y1 - y0) * 0.8);
    const cx0 = Math.round(x0 + (x1 - x0) * 0.2), cx1 = Math.round(x0 + (x1 - x0) * 0.8);
    const colM = [], rowM = [];
    for (let c = x0; c <= x1; c++) { const v = []; for (let r = cy0; r <= cy1; r++) v.push(V(c, r)); colM.push(med(v)); }
    for (let r = y0; r <= y1; r++) { const v = []; for (let c = cx0; c <= cx1; c++) v.push(V(c, r)); rowM.push(med(v)); }
    /* the quadrant's own interior level, so the frame test is relative */
    const interior = med(colM.slice(Math.round(colM.length * 0.25), Math.round(colM.length * 0.75)));
    res[k] = { box: [x0, x1, y0, y1], interior: +interior.toFixed(1),
               colM: colM.map((v) => +v.toFixed(1)), rowM: rowM.map((v) => +v.toFixed(1)) };
  }
  return res;
}, { PORT, GUT_X, GUT_Y });

await browser.close();

/* Walk in from each edge until the line reaches HALF the quadrant's interior
 * level — a photograph's own edge fluctuates, a drawn frame is a cliff. */
const summary = {};
for (const [k, q] of Object.entries(out)) {
  const th = q.interior * 0.5;
  const walk = (arr, fromStart) => {
    let i = 0;
    const at = (j) => arr[fromStart ? j : arr.length - 1 - j];
    while (i < arr.length && at(i) < th) i++;
    return i;
  };
  summary[k] = {
    box: q.box, interior: q.interior, halfLevel: +th.toFixed(1),
    insetL: walk(q.colM, true), insetR: walk(q.colM, false),
    insetT: walk(q.rowM, true), insetB: walk(q.rowM, false),
    edgeCols: [q.colM.slice(0, 30), q.colM.slice(-30)],
    edgeRows: [q.rowM.slice(0, 30), q.rowM.slice(-30)],
  };
}
writeFileSync(join(HERE, 'probe-frame.json'), JSON.stringify(summary, null, 1));
for (const [k, s] of Object.entries(summary)) {
  console.log(k, 'box', s.box.join(','), 'interior', s.interior, 'half', s.halfLevel,
    '| inset L', s.insetL, 'R', s.insetR, 'T', s.insetT, 'B', s.insetB);
  console.log('   colhead', s.edgeCols[0].slice(0, 22).join(' '));
  console.log('   coltail', s.edgeCols[1].slice(-22).join(' '));
  console.log('   rowhead', s.edgeRows[0].slice(0, 22).join(' '));
  console.log('   rowtail', s.edgeRows[1].slice(-22).join(' '));
}
