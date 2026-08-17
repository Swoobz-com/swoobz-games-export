/* texrow-identity.mjs — PROVE the texRowPat fix changes nothing at POV_KY = 1.
 *
 * The fix's whole safety argument is that it is a strict generalisation: at
 * POV_KY = 1 the anchor `povY(row) - rowH*row` collapses to `povY(0)`, the old
 * literal. The comment in js/game.js says so. A comment saying so is not a
 * measurement, and this repo has been bitten three times by exactly that.
 *
 * So: render the shipped frame with the NEW function, render it again with the
 * OLD one patched back in by string, and compare the two buffers pixel for
 * pixel. Zero differing pixels is the claim. Anything else and the fix is not
 * safe to land ahead of a camera decision.
 *
 * It also reports the arithmetic residual, because "the same number" and "the
 * same picture" are different claims and only one of them is load-bearing:
 * povY(row) is computed through a camera transform and rowH*row through a
 * multiply, so they can differ by an ulp while the frame is identical.
 *
 *   node output/pitch/texrow-identity.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5451);
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/* the OLD body, exactly as it stood before the fix */
const OLD = `    var u = row + 0.5, n = cells || TEX_CELLS, ph = phase || 0;
    var w = (povX(1, u) - povX(0, u)) * n;
    var h = (povY(1) - povY(0)) * n;
    p.setTransform(new DOMMatrix()
      .translateSelf(povX(0, u) + w * ph, povY(0) + (dy || 0) + h * ph * 1.7)
      .scaleSelf(w / img.width, h / img.height));`;
const NEW_RE = /    var u = row \+ 0\.5, n = cells \|\| TEX_CELLS, ph = phase \|\| 0;\r?\n    var w = \(povX\(1, u\) - povX\(0, u\)\) \* n;\r?\n    var rowH = povY\(row \+ 1\) - povY\(row\);\r?\n    var h = rowH \* n;\r?\n    var y0 = povY\(row\) - rowH \* row;\r?\n    p\.setTransform\(new DOMMatrix\(\)\r?\n      \.translateSelf\(povX\(0, u\) \+ w \* ph, y0 \+ \(dy \|\| 0\) \+ h \* ph \* 1\.7\)\r?\n      \.scaleSelf\(w \/ img\.width, h \/ img\.height\)\);/;

let REVERT = false;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    let b = await readFile(f);
    if (REVERT && rel.replace(/\\/g, '/').endsWith('/js/game.js')) {
      const s = b.toString('utf8');
      if (!NEW_RE.test(s)) throw new Error('the NEW body was not found — cannot revert it');
      b = Buffer.from(s.replace(NEW_RE, OLD), 'utf8');
    }
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch (e) { res.writeHead(500).end(String(e.message)); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
  protocolTimeout: 600000,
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
      S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.paused = false;
      const c = 10, r = 23;
      if (M.isWall(S.grid, c, r)) throw new Error('probe tile is a WALL');
      S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
      S.player.col = c; S.player.row = r; S.player.dir = 'up';
      S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
      G.tick(S); V.CAM.zoom(1.62); G.render(S); G.render(S);
      const x = cv.getContext('2d', { willReadFrequently: true });
      const d = x.getImageData(0, 0, cv.width, cv.height).data;
      let s = ''; const CH = 32768;
      for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
      /* the arithmetic residual, for the record */
      let worst = 0;
      for (let rr = 0; rr <= V.ROWS; rr++) {
        const rowH = V.povY(rr + 1) - V.povY(rr);
        worst = Math.max(worst, Math.abs((V.povY(rr) - rowH * rr) - V.povY(0)));
      }
      return { w: cv.width, h: cv.height, b64: btoa(s), worst };
    });
  };

  const cmp = (a, b) => {
    const A = Buffer.from(a.b64, 'base64'), B = Buffer.from(b.b64, 'base64');
    let diff = 0, maxCh = 0;
    for (let i = 0; i < A.length; i += 4) {
      let d = 0;
      for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(A[i + k] - B[i + k]));
      if (d > 0) { diff++; if (d > maxCh) maxCh = d; }
    }
    return { diff, maxCh, px: A.length / 4 };
  };

  /* ── THE CONTROL, AND IT COMES FIRST ──────────────────────────────────────
   * Two loads of the SAME code. Whatever this reports is the harness's own
   * noise floor — reloads, bake timing, anything time-driven in the paint. A
   * treatment number is meaningless until this is known, and the first version
   * of this file went straight to the treatment, read 217,789 differing pixels
   * and concluded the fix was unsafe. It had measured the page reload. */
  REVERT = false;
  const a1 = await shoot();
  const a2 = await shoot();
  const ctrl = cmp(a1, a2);
  REVERT = true;
  const old = await shoot();
  const treat = cmp(a1, old);
  const treat2 = cmp(a2, old);

  console.log(`\n  frame ${a1.w} x ${a1.h} = ${ctrl.px} px, POV_KY = 1 (the shipped value)`);
  console.log(`  arithmetic residual  max |povY(row) - rowH*row - povY(0)| = ${a1.worst.toExponential(3)} px`);
  console.log(`\n  CONTROL   new vs new   ${String(ctrl.diff).padStart(8)} px differ (${(ctrl.diff / ctrl.px * 100).toFixed(2)}%)  worst delta ${ctrl.maxCh}`);
  console.log(`  TREATMENT new vs old   ${String(treat.diff).padStart(8)} px differ (${(treat.diff / ctrl.px * 100).toFixed(2)}%)  worst delta ${treat.maxCh}`);
  console.log(`  TREATMENT new vs old   ${String(treat2.diff).padStart(8)} px differ (second new load, same old)`);
  const noisy = ctrl.diff > 0;
  const within = treat.diff <= ctrl.diff * 1.15 && treat.maxCh <= ctrl.maxCh;
  console.log(`\n  ==> ${!noisy
    ? (treat.diff === 0
      ? 'IDENTICAL, and the harness is deterministic. The fix is a strict generalisation.'
      : `NOT IDENTICAL — ${treat.diff} px differ against a SILENT control. The safety argument fails.`)
    : (within
      ? 'INDISTINGUISHABLE FROM THE HARNESS\'S OWN NOISE. The control shows this frame is not\n' +
        '      reproducible across reloads, so pixel equality cannot be the test — the treatment\n' +
        '      sits inside the control and the arithmetic residual above is the real evidence.'
      : `THE TREATMENT EXCEEDS THE CONTROL (${treat.diff} vs ${ctrl.diff}). Something really changed.`)}\n`);
  if (noisy && !within) process.exitCode = 1;
  if (!noisy && treat.diff !== 0) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
