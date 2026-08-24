/* XL BOARD — STAGE 1 DELIVERABLE: the board as the game renders it.
 *
 * Shoots boardxl.html at three viewport shapes so the letterbox is judged
 * where it actually has to work — a wide desktop box, a tall desktop box, and
 * a phone — plus the grid-overlay diagnostic on the same frame.
 *
 * Serves the project on its own port from inside this script and closes it in
 * a finally, so no dev server is left listening after the run (the hygiene law
 * exists because they used to be).
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, normalize, join } from 'node:path';

const PORT = 5317;
const OUT = 'output/boardxl/';
mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.json': 'application/json', '.jpg': 'image/jpeg',
};
const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '');
    const p = join(process.cwd(), rel || 'boardxl.html');
    const body = readFileSync(p);
    r.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
    r.end(body);
  } catch {
    r.writeHead(404); r.end('nope');
  }
});
await new Promise((res) => server.listen(PORT, res));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--force-device-scale-factor=1'],
});

const SHOTS = [
  ['wide', 1600, 900, 2],
  ['tall', 900, 1100, 2],
  ['phone', 412, 915, 3],
];

try {
  for (const [name, w, h, dpr] of SHOTS) {
    const page = await browser.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('requestfailed', (q) => errs.push('requestfailed ' + q.url()));
    await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr });
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 20000 });

    const geom = await page.evaluate(() => {
      const B = window.SwoobahBoardXL, c = document.getElementById('screen');
      return { canvas: [c.width, c.height], view: { ...B.view }, ready: B.ready(), grid: B.GRID_READY };
    });
    await page.screenshot({ path: `${OUT}STAGE1-board-${name}.png` });
    await page.keyboard.press('g');
    await new Promise((r) => setTimeout(r, 120));
    await page.screenshot({ path: `${OUT}STAGE1-grid-${name}.png` });
    /* The same overlay with the lava wash off. The washed version answers "does
     * mapspec agree with the paint"; this one answers the separate question
     * "did the corner solve land" — with the magenta on, a bad perspective and
     * a wrong map look identical. */
    await page.keyboard.press('l');
    await new Promise((r) => setTimeout(r, 120));
    await page.screenshot({ path: `${OUT}STAGE1-lattice-${name}.png` });

    const fill = (geom.view.w * geom.view.h) / (geom.canvas[0] * geom.canvas[1]);
    console.log(`  ${name.padEnd(6)} ${w}x${h} @${dpr}   canvas ${geom.canvas[0]}x${geom.canvas[1]}` +
      `   board ${Math.round(geom.view.w)}x${Math.round(geom.view.h)} at (${geom.view.x},${geom.view.y})` +
      `   fills ${(100 * fill).toFixed(1)}% of the canvas` +
      `   ${errs.length ? '⚠ ' + errs.length + ' page errors: ' + errs[0] : 'clean'}`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`\n  wrote ${OUT}STAGE1-board-{wide,tall,phone}.png and STAGE1-grid-{...}.png\n`);
