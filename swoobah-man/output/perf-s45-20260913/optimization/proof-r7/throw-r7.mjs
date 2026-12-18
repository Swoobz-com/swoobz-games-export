/* S45 round 7 - item 4 + the paintDepth law: FORCED-THROW CONTROL.
 * The verifier's verify-r6/primary/throw.mjs, byte-identical except the output folder, the port and
 * the tree argument. R (ctx.restore throws inside touchResident) is the trial that measures round 7
 * item 4: on r6 the swallowed failure left the context in destination-over for the rest of the
 * session (201486 px, never recovered); r7 re-asserts the composite and alpha on that path.
 * Serves the working tree with ONE read-only addition to the js/xlplay.js RESPONSE: the census gets
 * shotDeadline/shotAttempted probes (artifact bytes on disk are untouched). At a pinned clock, on
 * the real board, four throws are forced one at a time and after each one the paint must recover:
 *   V  a VISIBLE actor drawImage throws once (composite op != destination-over, paintDepth > 0)
 *   S  ctx.save() throws once inside touchResident (js/xlplay.js:3963)
 *   R  ctx.restore() throws once inside touchResident (js/xlplay.js:3981)
 *   D  the drawImage of the touch throws once (js/xlplay.js:3974)
 * After each: the error that escaped paint(), paintDepth at once/+1 paint/+2 paints (must be 0/0/0)
 * and the pixels of the next frame vs the pre-throw reference (must be 0 differing px). */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r7';
const PORT = Number(process.env.PORT_THROW || 5205);
const ROOT = process.argv[2] || G;
const TAG = process.argv[3] || 'tree';
const ONLY = process.argv[4] || '';
const server = createServer((req, res) => {
  try {
    const p = join(ROOT, decodeURIComponent(req.url.split('?')[0])); let b = readFileSync(p);
    if (req.url.split('?')[0] === '/js/xlplay.js') {
      let s = b.toString(); const needle = 'paintDepth: s41DispPaintDepth, draining:';
      if (!s.includes(needle)) throw Error('missing diagnostic needle');
      s = s.replace(needle, 'shotDeadlineProbe: s41DispShotDeadline, shotAttemptedProbe: s41DispShotAttempted, paintDepth: s41DispPaintDepth, draining:');
      b = Buffer.from(s);
    }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
    res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store'); res.end(b);
  } catch (e) { res.statusCode = 404; res.end(String(e)); }
});
await new Promise((r, j) => { server.once('error', j); server.listen(PORT, '127.0.0.1', r); });
let browser; const report = {};
try {
  browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false,
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text'] });
  const page = (await browser.pages())[0]; const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41');
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all && SwoobahXLPlay.__warmReady().ghosts>0 && SwoobahXLPlay.__play().ghosts', { timeout: 180000 });
  await page.evaluate(() => { SwoobahXLPlay.startRound(); });
  await page.waitForFunction('SwoobahXLPlay.roundRunning()');
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; SwoobahXLPlay.__pinClock(8000); pinDrift(0); });
  await new Promise(r => setTimeout(r, 400));
  report.throws = await page.evaluate(async (ONLY) => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, cv = document.getElementById('screen'), g = cv.getContext('2d');
    const counters = () => { const c = P.__castS41().dispCache; return { paintDepth: c.paintDepth, shotDeadline: c.shotDeadlineProbe, shotAttempted: c.shotAttemptedProbe, building: c.building, oneShotQueued: c.oneShotQueued, syncBuilds: c.syncBuilds, touchDraws: P.__artReady().touch.draws, touchPaints: P.__artReady().touch.paints }; };
    const paint = (ms) => { P.__pinClock(ms === undefined ? 8000 : ms); B.camClock(0); if (window.SwoobahXLMobile) SwoobahXLMobile.beforeDraw(); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); };
    const read = async () => { const bm = await createImageBitmap(cv), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(bm, 0, 0); bm.close(); return q.getImageData(0, 0, c.width, c.height).data; };
    const diff = (a, b) => { let n = 0, m = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const W = cv.width; for (let i = 0; i < a.length; i += 4) { let d = 0; for (let k = 0; k < 4; k++) d = Math.max(d, Math.abs(a[i + k] - b[i + k])); if (d) { n++; const px = (i >> 2) % W, py = (i >> 2) / W | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; } if (d > m) m = d; } return { differing: n, maxDelta: m, bbox: n ? [x0, y0, x1, y1] : null }; };
    const inTouch = () => /touchResident/.test(new Error().stack);
    const out = {};
    /* The clock is STEPPED one 16 ms touch slot per paint so touchResident actually runs on the
     * throwing paint (a constant clock keeps the slot constant and the touch returns at :3956 -
     * which made the first version of this trial vacuous). Reference and result are both read at
     * clock 8000, so the comparison is the same frame twice. */
    const trial = async (name, arm) => {
      if (ONLY && name !== ONLY && !/^control/.test(name)) return;
      paint(8000); await new Promise(r => setTimeout(r, 80)); paint(8000); const ref = await read(); const before = counters();
      const armed = arm();
      let escaped = null; try { paint(8016); } catch (e) { escaped = e.message; } finally { armed.disarm(); }
      const at = counters(); paint(8032); const p1 = counters(); paint(8048); const p2 = counters();
      paint(8000); const after = await read();
      out[name] = { before, fired: armed.fired(), escaped, paintDepthSeries: [at.paintDepth, p1.paintDepth, p2.paintDepth],
        touchDrawsOnThrowPaint: at.touchDraws, at, p1, p2, pixels: diff(ref, after) };
    };
    await trial('controlNoThrow', () => ({ disarm: () => {}, fired: () => 0 }));
    await trial('visibleDraw', () => { const di = g.drawImage; let fired = 0;
      g.drawImage = function () { if (!fired && counters().paintDepth > 0 && this.globalCompositeOperation !== 'destination-over') { fired++; throw Error('verifier-visible-once'); } return di.apply(this, arguments); };
      return { disarm: () => { g.drawImage = di; }, fired: () => fired }; });
    await trial('touchSave', () => { const sv = g.save; let fired = 0;
      g.save = function () { if (!fired && inTouch()) { fired++; throw Error('verifier-touch-save-once'); } return sv.apply(this, arguments); };
      return { disarm: () => { g.save = sv; }, fired: () => fired }; });
    await trial('touchRestore', () => { const rs = g.restore; let fired = 0;
      g.restore = function () { if (!fired && inTouch()) { fired++; throw Error('verifier-touch-restore-once'); } return rs.apply(this, arguments); };
      return { disarm: () => { g.restore = rs; }, fired: () => fired }; });
    await trial('touchDrawImage', () => { const di = g.drawImage; let fired = 0;
      g.drawImage = function () { if (!fired && this.globalCompositeOperation === 'destination-over' && inTouch()) { fired++; throw Error('verifier-touch-draw-once'); } return di.apply(this, arguments); };
      return { disarm: () => { g.drawImage = di; }, fired: () => fired }; });
    await trial('controlNoThrow2', () => ({ disarm: () => {}, fired: () => 0 }));
    await trial('visibleDraw2', () => { const di = g.drawImage; let fired = 0;
      g.drawImage = function () { if (!fired && counters().paintDepth > 0 && this.globalCompositeOperation !== 'destination-over') { fired++; throw Error('verifier-visible-twice'); } return di.apply(this, arguments); };
      return { disarm: () => { g.drawImage = di; }, fired: () => fired }; });
    return out;
  }, ONLY);
  report.pageerrors = errors;
  writeFileSync(O + '/throw-' + TAG + '.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally { if (browser) await browser.close(); await new Promise(r => server.close(r)); }
