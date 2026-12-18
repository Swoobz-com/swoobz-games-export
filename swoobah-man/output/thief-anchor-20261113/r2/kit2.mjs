import { SRC, sleep } from './lib2.mjs';
export const HOOK2 = () => {
  window.__R = null;
  const C = CanvasRenderingContext2D.prototype, od = C.drawImage;
  C.drawImage = function (img) {
    if (window.__R && arguments.length === 9 && arguments[3] === 128 && arguments[4] === 128 && this.canvas.id === 'screen') {
      window.__R.push({ img, a: Array.prototype.slice.call(arguments, 1), t: this.getTransform() });
    }
    return od.apply(this, arguments);
  };
};

export async function open(b, url, ver) {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 2 });
  await p.evaluateOnNewDocument(HOOK2);
  if (SRC[ver]) {
    await p.setRequestInterception(true);
    p.on('request', (q) => { if (q.url().includes('/js/xlplay.js')) q.respond({ status: 200, contentType: 'application/javascript', body: SRC[ver] }); else q.continue(); });
  }
  await p.goto(url, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  if (url.includes('env=new')) await p.waitForFunction(() => window.__envReady && __envReady(), { timeout: 120000 });
  await sleep(2000);
  await p.evaluate(async () => { await SwoobahXLPlay.startRound(); window.pinDrift(0); SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); });
  return p;
}

export const KIT = () => {
  const P = SwoobahXLPlay, cv = document.getElementById('screen');
  const off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
  const og = off.getContext('2d', { willReadFrequently: true });
  window.__K = {
    rec() { window.__R = []; P.repaint(); const L = window.__R; window.__R = null; return L; },
    thiefSet(L) {
      const pl = P.__play(), pos = P.__pos(), s = P.__cellPx(pl.col, pl.row), lift = P.PLAYER_ART_LIFT_CELLS, out = [];
      L.forEach((e, i) => { const cx = e.a[4] + e.a[6] / 2, cy = e.a[5] + e.a[7] / 2; if (Math.abs(cx - pos[0]) < 0.3 * s && Math.abs(cy - (pos[1] - lift * s)) < 0.35 * s && Math.abs(e.a[6] - 3.3 * s) < 0.4 * s) out.push(i); });
      return out;
    },
    mask(L, idx, x0, y0, w, h) {
      og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, off.width, off.height);
      for (const i of idx) { og.setTransform(L[i].t); og.drawImage(L[i].img, ...L[i].a); }
      og.setTransform(1, 0, 0, 1, 0, 0);
      const d = og.getImageData(x0, y0, w, h).data, m = new Uint8Array(w * h);
      for (let q = 0; q < w * h; q++) m[q] = d[q * 4 + 3] > 127 ? 1 : 0;
      return m;
    },
    cover(L, tset, oset, span) {
      const pl = P.__play(), pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
      const x0 = Math.max(0, Math.round(pos[0] - span * s)), y0 = Math.max(0, Math.round(pos[1] - 6 * s));
      const w = Math.min(Math.round(2 * span * s), cv.width - x0), h = Math.min(Math.round(8 * s), cv.height - y0);
      const T = this.mask(L, tset, x0, y0, w, h), O = this.mask(L, oset, x0, y0, w, h);
      let tn = 0, on = 0, n = 0, ty = 0, oy = 0;
      for (let q = 0; q < T.length; q++) { const Y = y0 + Math.floor(q / w); if (T[q]) { tn++; ty += Y; } if (O[q]) { on++; oy += Y; } if (T[q] && O[q]) n++; }
      return { thiefCovered: tn ? +(n / tn).toFixed(3) : null, otherOnThief: on ? +(n / on).toFixed(3) : null,
               thiefCy: tn ? +((ty / tn - pos[1]) / s).toFixed(3) : null, otherCy: on ? +((oy / on - pos[1]) / s).toFixed(3) : null, tn, on };
    },
  };
};

