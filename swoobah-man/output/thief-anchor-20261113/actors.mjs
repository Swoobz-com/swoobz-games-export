/* Task 3: warden + ghosts, shadow vs logical position, measured off the recorded draw calls.
 *   node actors.mjs   (reads :5470; changes nothing) */
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json');
const puppeteer = require('puppeteer-core');
const HERE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/';
const HOOK = () => {
  window.__rec = false; window.__log = [];
  const P = CanvasRenderingContext2D.prototype, oe = P.ellipse, od = P.drawImage;
  P.ellipse = function (x, y, rx, ry) { if (window.__rec) window.__log.push({ k: 'e', x, y, rx, ry, t: this.getTransform() }); return oe.apply(this, arguments); };
  P.drawImage = function (img) { if (window.__rec && arguments.length === 9 && arguments[3] === 128) window.__log.push({ k: 'd', img, a: Array.prototype.slice.call(arguments, 1), t: this.getTransform() }); return od.apply(this, arguments); };
};
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-gl=angle', '--use-angle=gl'] });
const out = {};
try {
  const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 2 });
  await p.evaluateOnNewDocument(HOOK);
  await p.goto('http://localhost:5470/boardxl.html', { waitUntil: 'load' });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 2000));
  const r = await p.evaluate(async () => {
    const P = SwoobahXLPlay;
    await P.startRound(); window.pinDrift(0); P.__setManual(true);
    const geom = (x, y, s, sh, di, T0) => {
      const res = { shadowCy: +((sh.y - y) / s).toFixed(4), shadowRy: +(sh.ry / s).toFixed(4) };
      if (di) {
        const [sx, sy, sw, shh, dx, dy, dw, dh] = di.a, M = T0.inverse().multiply(di.t);
        const map = (px, py) => new DOMPoint(px, py).matrixTransform(M).y;
        const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d');
        g.drawImage(di.img, sx, sy, sw, shh, 0, 0, 128, 128); const A = g.getImageData(0, 0, 128, 128).data;
        let hem = -1; for (let rr = 0; rr < 128; rr++) for (let c = 0; c < 128; c++) if (A[(rr * 128 + c) * 4 + 3] > 191) { hem = rr; break; }
        res.boxCentreY = +((map(dx + dw / 2, dy + dh / 2) - y) / s).toFixed(4);
        res.hemY = +((map(dx + dw / 2, dy + (hem + 1) / 128 * dh) - y) / s).toFixed(4);
        res.hemToShadow = +(res.shadowCy - res.hemY).toFixed(4);
      }
      return res;
    };
    const rec = async () => { window.__log = []; window.__rec = true; P.repaint(); await new Promise((q) => requestAnimationFrame(q)); window.__rec = false; return window.__log; };
    /* ghosts: let them walk a little, then measure each at its walk pose */
    const ghosts = [];
    for (let n = 0; n < 120; n++) P.update(8);
    for (let rep = 0; rep < 3; rep++) {
      for (let n = 0; n < 37; n++) P.update(8);
      const L = await rec();
      for (let i = 0; i < 4; i++) {
        const g = P.__ghostScreen(i); if (!g) continue;
        const ei = L.findIndex((e) => e.k === 'e' && Math.abs(e.x - g.x) < 0.01 && Math.abs(e.rx - 0.62 * g.sq) < 0.05);
        if (ei < 0) { ghosts.push({ i, err: 'no shadow (s41 path or hidden)' }); continue; }
        const rect = P.__ghostRect(i);
        const di = L.slice(ei + 1).find((e) => e.k === 'd' && rect && Math.abs(e.a[4] - rect[0]) < 0.01);
        ghosts.push({ i, dir: g.dir, lift: g.lift, ...geom(g.x, g.y, g.sq, L[ei], di, L[ei].t) });
      }
    }
    /* the warden: a FAKE Buster (harness seam, presentation), sampled while he walks in */
    P.__forceBuster(true, 233, 'A');
    const hunter = [];
    for (let k = 0; k < 6; k++) {
      for (let n = 0; n < 12; n++) P.update(8);
      const h = P.__hunter(); if (!h) break;
      const s = P.__cellPx(h.col, h.row), L = await rec();
      const ei = L.findIndex((e) => e.k === 'e' && Math.abs(e.x - h.x) < 0.01 && Math.abs(e.y - h.y) > 0.01 && e.rx > 0.4 * s && e.rx < 0.8 * s);
      if (ei < 0) { hunter.push({ err: 'no shadow', stage: h.stage }); continue; }
      const di = L.slice(ei + 1).find((e) => e.k === 'd');
      hunter.push({ stage: h.stage, cell: [h.col, h.row], prog: +h.prog.toFixed(2), facing: P.__hunterFacing(), ...geom(h.x, h.y, s, L[ei], di, L[ei].t) });
    }
    return { ghosts, hunter };
  });
  Object.assign(out, r);
  console.log(JSON.stringify(r, null, 1));
} finally { await b.close(); }
fs.writeFileSync(HERE + 'actors.json', JSON.stringify(out, null, 1));
