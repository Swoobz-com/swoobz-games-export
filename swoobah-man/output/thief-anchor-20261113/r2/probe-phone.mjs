import { launch, URLS, sleep } from './lib2.mjs';
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => { window.__D = null; const C = CanvasRenderingContext2D.prototype, od = C.drawImage; C.drawImage = function () { if (window.__D) window.__D.push([this.canvas.id, arguments.length, ...Array.prototype.slice.call(arguments, 1).map((v) => +(+v).toFixed(1))]); return od.apply(this, arguments); }; });
  await p.goto(URLS.def, { waitUntil: 'load' });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  await sleep(2000);
  const r = await p.evaluate(async () => {
    const P = SwoobahXLPlay, pl = P.__play(); await P.startRound(); window.pinDrift(0); P.__setManual(true); P.__ghostsVisible(true);
    P.__placeAt(13, 1); for (let i = 0; i < 50; i++) P.update(8);
    const gw = pl.ghosts[0]; gw.col = 13; gw.row = 1; gw.dir = [0, 1]; gw.prog = 0;
    window.__D = []; P.repaint(); const D = window.__D; window.__D = null;
    return { g: P.__ghostScreen(0), pos: P.__pos(), ids: [...new Set(D.map((d) => d[0]))], D: D.filter((d) => d[1] === 9).slice(0, 30) };
  });
  console.log(JSON.stringify(r));
} finally { await b.close(); }
