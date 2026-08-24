/* WHAT DOES ONE FRAME OF THIS BOARD COST?
 *
 * The board went unresponsive in a real browser at a real window size. Headless
 * at 1800x1100 it was fine -- which is exactly why headless lies. So this
 * measures the draw at the canvas sizes a real machine actually produces
 * (window width x devicePixelRatio), and splits the cost so the fix aims at the
 * right thing.
 *
 *   node _qa-xl-drawcost.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const PORT = 5354;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const srv = createServer((q, r) => {
  try {
    let rel = normalize(decodeURIComponent(q.url.split('?')[0]));
    while (rel.startsWith('/') || rel.startsWith('\\')) rel = rel.slice(1);
    const b = readFileSync(join(process.cwd(), rel || 'boardxl.html'));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream' });
    r.end(b);
  } catch { r.writeHead(404); r.end('x'); }
});
await new Promise((r) => srv.listen(PORT, r));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'],
});
try {
  const p = await browser.newPage();
  await p.setViewport({ width: 1600, height: 950, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true', { timeout: 20000 });
  await p.evaluate(() => window.pinDrift(0));   /* stop the loop while measuring */

  const out = await p.evaluate(async () => {
    const B = window.SwoobahBoardXL;
    const cv = document.getElementById('screen');
    const g = cv.getContext('2d');
    const time = (fn, n) => {
      fn(); fn();                                   /* warm */
      const t0 = performance.now();
      for (let k = 0; k < n; k++) fn();
      return (performance.now() - t0) / n;
    };
    const rows = [];
    /* the canvas sizes a real machine produces: window width x DPR */
    for (const [label, W, H] of [
      ['1600 x 950   dpr 1  (headless QA)', 1600, 950],
      ['1920 x 1080  dpr 1', 1920, 1080],
      ['1920 x 1080  dpr 1.25', 2400, 1350],
      ['2560 x 1440  dpr 1', 2560, 1440],
      ['2560 x 1440  dpr 1.5  (Tim-ish)', 3840, 2160],
    ]) {
      cv.width = W; cv.height = H;
      const plateOnly = time(() => B.draw(g, W, H, { marks: false, t: 0 }), 8);
      const full = time(() => B.draw(g, W, H, { marks: true, t: 0 }), 8);
      rows.push({ label, W, H, plateOnly: +plateOnly.toFixed(2), full: +full.toFixed(2),
                  marks: +(full - plateOnly).toFixed(2), fps: +(1000 / full).toFixed(1) });
    }
    return rows;
  });

  console.log('\n  canvas                                 plate only    + lights&dots    total    fps');
  console.log('  ' + '-'.repeat(84));
  for (const r of out) {
    const bad = r.fps < 60;
    console.log('  ' + r.label.padEnd(36) +
      (r.plateOnly + ' ms').padStart(11) +
      (r.marks + ' ms').padStart(16) +
      (r.full + ' ms').padStart(10) +
      (r.fps + (bad ? '  <-- misses 60fps' : '')).padStart(9));
  }
  console.log('');
} finally {
  await browser.close();
  srv.close();
}
