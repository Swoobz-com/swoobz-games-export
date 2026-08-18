/* platewho.mjs — WHOSE PIXELS ARE IN THE WEDGE?
 *
 * drawPlate() paints the whole canvas and the board blit lands on top, so the
 * wedge beside the far rows SHOULD be plate. But the plate's own top-left
 * corner measures a spread of 227 (sum RGB) while the wedge measures 0.00009
 * of luminance contrast. Both cannot be the same surface.
 *
 * Reasoning further about it is how this repo has repeatedly got things wrong.
 * Instead: serve a game.js whose plate is FLAT MAGENTA and look at the wedge.
 * If the wedge is magenta it is plate and the grain change belongs there. If it
 * is not, something opaque is painting over the plate and the grain will never
 * be visible no matter what value it is given.
 *
 * js/game.js is never written — the substitution is served over HTTP, the same
 * pattern _qa-recess.mjs's KYCTL control uses.
 *
 *   node output/pitch/platewho.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5487);
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const SRC = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
/* the plate's base fill, and nothing else in the file */
/* CRLF in the working copy (core.autocrlf=true), so the marker is a regex with
 * \r?\n rather than a template literal — a literal newline match silently finds
 * nothing here and the failure looks like "the code moved". */
const NEEDLE = /(var x = surf\.x;\r?\n\s*x\.fillStyle = )PAL\.pit(;)/;
if (!NEEDLE.test(SRC)) throw new Error('bakePlate base fill not found — the marker moved');
const PATCHED = SRC.replace(NEEDLE, `$1'#ff00ff'$2`);

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
let MAGENTA = false;
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if (MAGENTA && rel.replace(/\\/g, '/').endsWith('/js/game.js')) {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(PATCHED); return;
    }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'], protocolTimeout: 600000,
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  const shoot = async () => {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
    }, { timeout: 40000 });
    return page.evaluate(() => {
      const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
      const cv = document.querySelector('canvas');
      const S = G.state();
      S.paused = true;
      S.round.phase = { kind: 'active' };
      S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
      S.warden = null; S.phase = 'play'; S.paused = false;
      const c = 10, r = 5;                       // the worst-exposure spot cave.mjs found
      if (M.isWall(S.grid, c, r)) throw new Error('probe tile is a WALL');
      S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
      S.player.col = c; S.player.row = r; S.player.dir = 'up';
      S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
      G.tick(S); V.CAM.zoom(1.62); G.render(S); G.render(S);
      const k = cv.width / V.W;
      const x = cv.getContext('2d', { willReadFrequently: true });
      /* find a scanline where the board genuinely does not reach the left edge */
      const probes = [];
      for (let rr = 0; rr < V.ROWS; rr++) {
        const y0 = V.povY(rr) * k, y1 = V.povY(rr + 1) * k;
        if (y1 < 0 || y0 > cv.height) continue;
        const xl = V.povX(0, rr + 0.5) * k;
        if (xl < 4) continue;
        const py = Math.round((Math.max(0, y0) + Math.min(cv.height, y1)) / 2);
        const px = Math.round(xl / 2);
        const d = x.getImageData(px, py, 1, 1).data;
        probes.push({ row: rr, px, py, rgb: [d[0], d[1], d[2]], wedgeCss: xl / (cv.width / cv.getBoundingClientRect().width) });
        if (probes.length >= 6) break;
      }
      return { probes, cw: cv.width, ch: cv.height };
    });
  };
  MAGENTA = false;
  const base = await shoot();
  MAGENTA = true;
  const mag = await shoot();
  console.log('\n  a point HALFWAY INTO THE WEDGE on each of the first few exposed rows');
  console.log('  row   at(px,py)      normal plate       magenta plate     verdict');
  console.log('  ' + '-'.repeat(74));
  let plateWins = 0;
  for (let i = 0; i < Math.min(base.probes.length, mag.probes.length); i++) {
    const b = base.probes[i], m = mag.probes[i];
    const isMag = m.rgb[0] > 120 && m.rgb[2] > 120 && m.rgb[1] < 90;
    if (isMag) plateWins++;
    console.log(`  ${String(b.row).padStart(3)}   ${String(b.px).padStart(4)},${String(b.py).padStart(5)}   ` +
      `rgb(${b.rgb.join(',')})`.padEnd(20) + `rgb(${m.rgb.join(',')})`.padEnd(19) +
      (isMag ? 'PLATE' : 'NOT the plate'));
  }
  console.log(`\n  ==> ${plateWins === 0
    ? 'THE WEDGE IS NOT THE PLATE. Something opaque paints over it, so no value of\n' +
      '      PLATE_GRAIN_A can ever show there. Find that surface before tuning anything.'
    : plateWins === base.probes.length
      ? 'The wedge IS the plate everywhere sampled. The grain belongs in bakePlate.'
      : `Mixed: ${plateWins} of ${base.probes.length} sampled points are plate.`}\n`);
} finally {
  await browser.close();
  server.close();
}
