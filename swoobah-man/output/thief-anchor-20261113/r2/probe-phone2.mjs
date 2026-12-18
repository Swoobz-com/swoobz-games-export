import { launch, URLS, sleep, SRC } from './lib2.mjs';
const VER = process.argv[2] || 'R2';
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => { window.__D = null; const C = CanvasRenderingContext2D.prototype, od = C.drawImage; C.drawImage = function () { if (window.__D) window.__D.push([this.canvas.id || this.canvas.className || 'anon', arguments.length, arguments[3]]); return od.apply(this, arguments); }; });
  if (SRC[VER]) { await p.setRequestInterception(true); p.on('request', (q) => { if (q.url().includes('/js/xlplay.js')) q.respond({ status: 200, contentType: 'application/javascript', body: SRC[VER] }); else q.continue(); }); }
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
  await p.goto(URLS.def, { waitUntil: 'load' });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  await sleep(2000);
  const r = await p.evaluate(async () => {
    const P = SwoobahXLPlay, pl = P.__play(); await P.startRound(); window.pinDrift(0); P.__setManual(true); P.__ghostsVisible(true);
    const out = [];
    for (let c = 1; c < 14; c++) {
      P.__placeAt(c, 1); for (let i = 0; i < 51; i++) P.update(8);
      window.__D = []; let err = null; try { P.repaint(); } catch (e) { err = String(e && e.stack || e).slice(0, 300); } const D = window.__D; window.__D = null;
      const ids = {}; D.forEach((d) => { const k = d[0] + '/' + d[1] + '/' + d[2]; ids[k] = (ids[k] || 0) + 1; });
      out.push({ c, err, n: D.length, ids, clock: pl.clockMs, running: !!(window.SwoobahXLRound), banner: pl.banner, hidden: pl.ghostsHidden, cv: document.querySelectorAll('canvas').length, scr: !!document.getElementById('screen') });
    }
    return out;
  });
  for (const x of r) console.log(JSON.stringify(x));
} finally { await b.close(); }
