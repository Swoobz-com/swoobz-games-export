/* S46 r2 · (1) contact-shadow centre vs the logical point, per actor and facing, off the RECORDED
 * ellipse() calls; (2) top-edge clipping of ghost and warden bodies on the board's top two lane rows,
 * desktop 1600x900 and phone 390x844, both URLs.   node shadows.mjs -> shadows.json */
import fs from 'fs';
import { launch, URLS, HERE, SRC, sleep } from './lib2.mjs';
import { KIT } from './kit2.mjs';

const HOOK3 = () => {
  window.__R = null; window.__E = null;
  const C = CanvasRenderingContext2D.prototype, od = C.drawImage, oe = C.ellipse;
  C.drawImage = function (img) {
    if (window.__R && arguments.length === 9 && arguments[3] === 128 && arguments[4] === 128 && this.canvas.id === 'screen') window.__R.push({ img, a: Array.prototype.slice.call(arguments, 1), t: this.getTransform() });
    return od.apply(this, arguments);
  };
  C.ellipse = function (x, y, rx, ry) {
    if (window.__E && this.canvas.id === 'screen') window.__E.push({ x, y, rx, ry, t: this.getTransform() });
    return oe.apply(this, arguments);
  };
};
async function open(b, url, ver, vp) {
  const p = await b.newPage();
  await p.setViewport(vp);
  await p.evaluateOnNewDocument(HOOK3);
  if (SRC[ver]) { await p.setRequestInterception(true); p.on('request', (q) => { if (q.url().includes('/js/xlplay.js')) q.respond({ status: 200, contentType: 'application/javascript', body: SRC[ver] }); else q.continue(); }); }
  await p.goto(url, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  if (url.includes('env=new')) await p.waitForFunction(() => window.__envReady && __envReady(), { timeout: 120000 });
  await sleep(2000);
  await p.evaluate(async () => { await SwoobahXLPlay.startRound(); window.pinDrift(0); SwoobahXLPlay.__setManual(true); });
  return p;
}
const VP = { desk: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const DIRV = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
const b = await launch();
const all = {};
try {
  for (const vk of (process.env.VKS || 'desk,phone').split(',')) for (const uk of ['def', 'env']) for (const ver of ['R0', 'R2']) {
    const p = await open(b, URLS[uk], ver, VP[vk]);
    await p.evaluate(KIT);
    const res = await p.evaluate((DIRV, doShadow) => {
      const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play(), K = __K, cv = document.getElementById('screen');
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      P.__ghostsVisible(true);
      const recE = () => { window.__E = []; P.repaint(); const E = window.__E; window.__E = null; return E; };
      /* the ellipse's centre in canvas px, through its own transform */
      const ctr = (e) => { const q = new DOMPoint(e.x, e.y).matrixTransform(e.t); return [q.x, q.y]; };
      const sh = { thief: {}, ghost: {}, warden: {} };
      const put = (o, k, v) => { (o[k] = o[k] || []).push(+v.toFixed(4)); };
      if (doShadow) {
        /* thief: standing, facing forced (draw state only) */
        for (const F of ['U', 'D', 'L', 'R']) for (const [c, r] of [[13, 13], [28, 23], [40, 12]]) {
          P.__placeAt(c, r); P.update(8); pl.facing = F;
          const E = recE(), pos = P.__pos(), s = P.__cellPx(c, r);
          const e = E.find((q) => Math.abs(q.x - pos[0]) < 0.01 && Math.abs(q.rx - 0.62 * s) < 0.6 && Math.abs(q.ry / q.rx - 0.26 / 0.62) < 0.01);
          if (e) put(sh.thief, F, (e.y - pos[1]) / s); else put(sh.thief, F + '_miss', 0);
        }
        /* ghosts: each index, each facing, set on its walker record (draw state only) */
        for (let i = 0; i < 4; i++) for (const F of ['U', 'D', 'L', 'R']) {
          const gw = pl.ghosts[i]; gw.dir = DIRV[F]; gw.prog = 0.25;
          const E = recE(), g = P.__ghostScreen(i);
          const e = E.find((q) => Math.abs(q.x - g.x) < 0.01 && Math.abs(q.rx - 0.62 * g.sq) < 0.6 && Math.abs(q.ry / q.rx - 0.26 / 0.62) < 0.01);
          if (e) put(sh.ghost, F, (e.y - g.y) / g.sq); else put(sh.ghost, F + '_miss', 0);
        }
        /* warden: forced Busters, every 5th step, keyed by facing and stage */
        P.__ghostsVisible(false);
        for (const [c, r] of [[28, 23], [13, 13], [40, 12], [13, 1], [6, 19]]) for (const dot of [137, 11]) for (const script of ['A', 'B']) {
          for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
          pl.hunter = null; pl.tik = null; P.__placeAt(c, r); P.update(8);
          P.__forceBuster(false, dot, script);
          for (let k = 0; k < 400; k++) {
            P.update(8); const h = P.__hunter(); if (!h) break;
            if (k % 5) continue;
            const s = P.__cellPx(h.col, h.row), E = recE();
            const ok = (q) => Math.abs(q.x - h.x) < 0.01 && q.rx > 0.62 * 1.2 * (1 - 0.35) * s - 0.5 && q.rx < 0.62 * 1.2 * s + 0.5 && Math.abs(q.ry / q.rx - 0.26 / 0.62) < 0.01;
            const e = E.filter(ok).pop();   /* the warden is drawn LAST; the thief's own ellipse (rx 0.62 s) can share his x at the catch */
            const f = P.__hunterFacing();
            if (e) { put(sh.warden, f, (e.y - h.y) / s); put(sh.warden, 'stage:' + h.stage, (e.y - h.y) / s); } else put(sh.warden, f + '_miss', 0);
          }
          pl.hunter = null;
        }
      }
      /* (2) TOP-EDGE CLIPPING. The thief stands on each cell of the top two lane rows (so a follow cam
       * frames that row), then a ghost is stood on the same cell in each facing and its body blit alone
       * is rendered through its own transform: clipped = its top alpha row is the canvas's row 0. */
      const W = []; for (let r = 0; r < 29; r++) for (let c = 0; c < 57; c++) if (B.isWalkable(c, r)) W.push([c, r]);
      const minR = Math.min(...W.map((x) => x[1]));
      const top = W.filter(([, r]) => r <= minR + 1);
      const topOf = (L, idx) => {
        let m = 1e9;
        const s0 = L[idx[0]];
        const off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
        const og = off.getContext('2d', { willReadFrequently: true });
        for (const i of idx) { og.setTransform(L[i].t); og.drawImage(L[i].img, ...L[i].a); }
        og.setTransform(1, 0, 0, 1, 0, 0);
        const q = new DOMPoint(s0.a[4] + s0.a[6] / 2, s0.a[5]).matrixTransform(s0.t);
        const x0 = Math.max(0, Math.round(q.x - 80)), w = Math.min(160, cv.width - x0);
        if (w <= 0) return null;
        const d = og.getImageData(x0, 0, w, cv.height).data;
        for (let y = 0; y < cv.height && m === 1e9; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 127) { m = y; break; }
        return m === 1e9 ? null : m;
      };
      const edge = { ghost: [], warden: [] };
      P.__ghostsVisible(true);
      for (const [c, r] of top) {
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        pl.hunter = null; pl.tik = null;
        P.__placeAt(c, r); P.update(8); for (let i = 0; i < 50; i++) P.update(8);
        if (document.body.classList.contains('is-portrait')) { P.repaint(); const pp = P.__pos(), v = B.view; SwoobahXLMobile.__pinCamera((pp[0] - v.x) / v.scale, (pp[1] - v.y) / v.scale); }
        for (const F of ['U', 'D', 'L', 'R']) {
          pl.tik = null; pl.hunter = null; P.__ghostsVisible(true);
          const gw = pl.ghosts[0]; gw.col = c; gw.row = r; gw.dir = DIRV[F]; gw.prog = 0;
          const L = K.rec(); const g = P.__ghostScreen(0);
          const gi = L.findIndex((e) => { const cx = e.a[4] + e.a[6] / 2; return Math.abs(cx - g.x) < 0.5 * g.sq && Math.abs(e.a[6] - 2 * 1.8889 * g.sq) < 0.6 * g.sq; });
          if (gi < 0) { edge.ghost.push({ c, r, F, err: 'no blit', n: L.length, g: [g.x, g.y, g.sq], first: L.slice(0, 3).map((e) => e.a.map((v) => +v.toFixed(1))) }); continue; }
          const t = topOf(L, [gi]);
          edge.ghost.push({ c, r, F, topPx: t, clipped: t === 0 });
        }
      }
      P.__ghostsVisible(false);
      for (const [c, r] of top.filter((x, k) => k % 4 === 0)) {
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        pl.hunter = null; pl.tik = null; P.__placeAt(c, r); P.update(8);
        if (document.body.classList.contains('is-portrait')) { P.repaint(); const pp = P.__pos(), v = B.view; SwoobahXLMobile.__pinCamera((pp[0] - v.x) / v.scale, (pp[1] - v.y) / v.scale); }
        P.__forceBuster(false, 137, 'A');
        for (let k = 0; k < 600; k++) {
          P.update(8); const h = P.__hunter(); if (!h) break;
          if (h.row > minR + 1 || k % 3) continue;
          const L = K.rec(), tset = K.thiefSet(L), hset = [];
          L.forEach((e, ii) => { if (!tset.includes(ii)) hset.push(ii); });
          if (!hset.length) continue;
          const t = topOf(L, hset);
          edge.warden.push({ c, r, hc: h.col, hr: h.row, stage: h.stage, facing: P.__hunterFacing(), topPx: t, clipped: t === 0 });
        }
        pl.hunter = null;
      }
      const rc = cv.getBoundingClientRect();
      return { sh, edge, minR, nTop: top.length, canvas: [cv.width, cv.height], rect: [rc.left, rc.top, rc.width, rc.height], portrait: document.body.classList.contains('is-portrait') };
    }, DIRV, vk === 'desk');
    all[vk + '-' + uk + '-' + ver] = res;
    const st = (a) => a.length ? Math.min(...a).toFixed(3) + '..' + Math.max(...a).toFixed(3) : '-';
    const line = [vk, uk, ver];
    for (const who of ['thief', 'ghost', 'warden']) line.push(who + ' ' + Object.keys(res.sh[who]).sort().map((k) => k + ' ' + st(res.sh[who][k])).join(' '));
    console.log(line.join(' | '));
    const gE = res.edge.ghost, wE = res.edge.warden;
    const minTop = (a) => Math.min(...a.filter((x) => x.topPx != null).map((x) => x.topPx));
    console.log('   edge: top rows', res.nTop, 'cells; ghost samples', gE.length, 'clipped', gE.filter((x) => x.clipped).length, 'errs', gE.filter((x) => x.err).length, 'minTopPx', minTop(gE),
      '| warden samples', wE.length, 'clipped', wE.filter((x) => x.clipped).length, 'minTopPx', minTop(wE), '| canvas', res.canvas.join('x'), 'rectTop', res.rect[1].toFixed(1), 'portrait', res.portrait);
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'shadows-' + (process.env.VKS || 'desk,phone').replace(',', '-') + '.json', JSON.stringify(all, null, 1)); }
