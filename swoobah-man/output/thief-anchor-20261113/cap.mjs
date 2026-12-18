/* Thief anchor (variant C) evidence: captures + measurements, read-only on the game.
 *   node cap.mjs <label> [xlplay-override.js]
 * Uses the preview server already running on :5470. With an override path, every request for
 * js/xlplay.js is answered with that file (used for the BEFORE run off xlplay.pre.js); without
 * one, the served worktree file is used as-is (the AFTER run).
 * Measurement = the page's own draw calls, recorded by wrapping CanvasRenderingContext2D
 * ellipse/drawImage for exactly one repaint: the thief's shadow is the ellipse right after his
 * spotlight ellipse (rx = SPOT_R_CELLS * s at his x), his sprite is the next 128x128 blit.
 * The hem is the lowest row of that source frame with alpha > 191 (0.75), mapped through the
 * transform in force at the blit. The dot is measured by a pixel diff: the eaten flag of the
 * square is cleared, repainted, set, repainted, and the bright-pixel centroid of the difference
 * is the dot's drawn centre. */
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json');
const puppeteer = require('puppeteer-core');
const HERE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/';
const label = process.argv[2] || 'run';
const override = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : null;
const OUT = HERE + label + '/';
fs.mkdirSync(OUT, { recursive: true });
const URLS = { env: 'http://localhost:5470/boardxl.html?env=new', def: 'http://localhost:5470/boardxl.html' };
const DPR = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const HOOK = () => {
  window.__rec = false; window.__log = [];
  const P = CanvasRenderingContext2D.prototype;
  const oe = P.ellipse, od = P.drawImage;
  P.ellipse = function (x, y, rx, ry) {
    if (window.__rec) window.__log.push({ k: 'e', c: this.canvas, x, y, rx, ry, t: this.getTransform() });
    return oe.apply(this, arguments);
  };
  P.drawImage = function (img) {
    if (window.__rec && arguments.length === 9 && arguments[3] === 128 && arguments[4] === 128)
      window.__log.push({ k: 'd', c: this.canvas, img, a: Array.prototype.slice.call(arguments, 1), t: this.getTransform() });
    return od.apply(this, arguments);
  };
};

/* in-page: one recorded repaint -> the thief's geometry, in cells, relative to his logical point */
const MEASURE = async () => {
  const P = SwoobahXLPlay, pl = P.__play();
  window.__log = []; window.__rec = true; P.repaint();
  await new Promise((r) => requestAnimationFrame(() => r()));
  window.__rec = false;
  const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
  const L = window.__log;
  const si = L.findIndex((e) => e.k === 'e' && Math.abs(e.x - pos[0]) < 0.01 && Math.abs(e.y - pos[1]) < 0.01 && Math.abs(e.rx - 0.78 * s) < 0.01);
  if (si < 0) return { err: 'no spotlight ellipse', n: L.length };
  const sh = L.slice(si + 1).find((e) => e.k === 'e');
  const di = L.slice(si + 1).find((e) => e.k === 'd');
  const T0 = sh.t;
  const res = { cell: [pl.col, pl.row], prog: +pl.prog.toFixed(3), dir: pl.dir, s: +s.toFixed(3),
    shadowCx: +((sh.x - pos[0]) / s).toFixed(4), shadowCy: +((sh.y - pos[1]) / s).toFixed(4),
    shadowRx: +(sh.rx / s).toFixed(4), shadowRy: +(sh.ry / s).toFixed(4) };
  if (di) {
    const [sx, sy, sw, shh, dx, dy, dw, dh] = di.a;
    const M = T0.inverse().multiply(di.t);           // blit space -> the space x,y live in
    const map = (px, py) => { const p = new DOMPoint(px, py).matrixTransform(M); return [p.x, p.y]; };
    res.boxCentreY = +((map(dx + dw / 2, dy + dh / 2)[1] - pos[1]) / s).toFixed(4);
    res.boxBottomY = +((map(dx + dw / 2, dy + dh)[1] - pos[1]) / s).toFixed(4);
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const g = cv.getContext('2d'); g.drawImage(di.img, sx, sy, 128, 128, 0, 0, 128, 128);
    const A = g.getImageData(0, 0, 128, 128).data;
    let hem = -1, top = -1;
    for (let r = 0; r < 128; r++) for (let c = 0; c < 128; c++) if (A[(r * 128 + c) * 4 + 3] > 191) { if (top < 0) top = r; hem = r; break; }
    res.hemY = +((map(dx + dw / 2, dy + (hem + 1) / 128 * dh)[1] - pos[1]) / s).toFixed(4);
    res.headY = +((map(dx + dw / 2, dy + top / 128 * dh)[1] - pos[1]) / s).toFixed(4);
    res.hemToShadow = +(res.shadowCy - res.hemY).toFixed(4);
    res.frameSrc = [sx, sy];
  }
  return res;
};

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new', args: ['--use-gl=angle', '--use-angle=gl'] });
const report = { label, override: !!override, runs: {} };
try {
  for (const [uk, url] of Object.entries(URLS)) {
    const p = await browser.newPage();
    await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: DPR });
    await p.evaluateOnNewDocument(HOOK);
    if (override) {
      await p.setRequestInterception(true);
      p.on('request', (q) => { if (/\/js\/xlplay\.js(\?|$)/.test(q.url())) q.respond({ status: 200, contentType: 'application/javascript', body: override }); else q.continue(); });
    }
    p.on('pageerror', (e) => console.log('PAGEERR', uk, e.message));
    await p.goto(url, { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
    await sleep(2500);
    const consts = await p.evaluate(async () => {
      await SwoobahXLPlay.startRound(); window.pinDrift(0); SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false);
      const P = SwoobahXLPlay;
      return { lift: P.PLAYER_ART_LIFT_CELLS, drop: P.PLAYER_SHADOW_DROP_CELLS, radius: P.PLAYER_ART_RADIUS_CELLS };
    });
    const R = report.runs[uk] = { consts, shots: [], dots: [], clips: [] };
    console.log(label, uk, JSON.stringify(consts));

    /* 1. the eight walk shots: four directions x {on the square, halfway} */
    const legs = [
      ['down', [13, 2], 'down', [13, 4]], ['up', [13, 12], 'up', [13, 10]],
      ['right', [14, 23], 'right', [16, 23]], ['left', [20, 23], 'left', [18, 23]],
    ];
    for (const [tag, from, dir, to] of legs) {
      for (const [pk, minProg] of [['on', 0.0], ['half', 0.45]]) {
        const r = await p.evaluate(async (from, dir, to, minProg) => {
          const P = SwoobahXLPlay, pl = P.__play();
          P.__placeAt(from[0], from[1]); P.setWant(dir);
          let n = 0;
          while (n++ < 400 && !(pl.col === to[0] && pl.row === to[1] && pl.prog >= minProg && pl.prog < minProg + 0.12)) P.update(8);
          return n;
        }, from, dir, to, minProg);
        const m = await p.evaluate(MEASURE);
        const box = await p.evaluate(() => { const P = SwoobahXLPlay, pl = P.__play(), c = document.querySelector('canvas'), rc = c.getBoundingClientRect(), pos = P.__pos();
          return { x: rc.left + pos[0] * rc.width / c.width, y: rc.top + pos[1] * rc.height / c.height, s: P.__cellPx(pl.col, pl.row) * rc.width / c.width }; });
        await sleep(150);
        const h = box.s * 2.6;
        const file = `${uk}-${tag}-${pk}.png`;
        await p.screenshot({ path: OUT + file, clip: { x: box.x - h, y: box.y - h * 1.35, width: 2 * h, height: 2 * h } });
        R.shots.push({ file, steps: r, ...m });
        console.log(' ', file, JSON.stringify(m));
      }
    }

    /* 2. the dots on a vertical lane: walk down col 13 rows 4 -> 9, then up rows 12 -> 7, and at
     *    the frame each dot disappears read the shadow centre (recorded draw) and the dot centre
     *    (pixel diff of the same frame with the square's eaten flag cleared / set). */
    const legsDot = [['down', [42, 2], 'down', 9], ['up', [25, 26], 'up', 19], ['down', [55, 2], 'down', 9], ['up', [13, 26], 'up', 19]];
    for (const [tag, from0, dir, stopRow] of legsDot) {
      let from = from0;
      for (let attempt = 0; attempt < 4; attempt++) {
      const st = await p.evaluate(async () => {
        const P = SwoobahXLPlay, pl = P.__play();
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);    // let a Buster / tik resolve
        await P.startRound(); P.__setManual(true); P.__ghostsVisible(false); window.pinDrift(0);
        return { hunter: !!pl.hunter, tik: !!pl.tik };
      });
      await p.evaluate((from, dir) => { const P = SwoobahXLPlay; P.__placeAt(from[0], from[1]); P.setWant(dir); }, from, dir);
      let lastStop = null;
      for (let guard = 0; guard < 12; guard++) {
        const ev = await p.evaluate((stopRow, dirTag) => {
          const P = SwoobahXLPlay, pl = P.__play(), COLS = 0;
          for (let n = 0; n < 400; n++) {
            const before = pl.eaten.slice();
            P.update(8);
            for (let k = 0; k < before.length; k++) if (!before[k] && pl.eaten[k]) return { idx: k, col: pl.col, row: pl.row, prog: pl.prog };
            if ((dirTag === 'down' && pl.row >= stopRow) || (dirTag === 'up' && pl.row <= stopRow) || !pl.dir)
              return { done: true, col: pl.col, row: pl.row, reached: (dirTag === 'down' ? pl.row >= stopRow : pl.row <= stopRow), hunter: !!pl.hunter, tik: !!pl.tik };
          }
          return { done: true, timeout: true };
        }, stopRow, tag);
        if (ev.done) { lastStop = ev; break; }
        const m = await p.evaluate(MEASURE);
        const dot = await p.evaluate((idx) => {
          const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play(), c = document.querySelector('canvas');
          const g = c.getContext('2d'); if (!g) return { err: 'not a 2d canvas' };
          const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row), T = g.getTransform();
          const off = document.createElement('canvas'); off.width = c.width; off.height = c.height;
          const o = off.getContext('2d');
          const paint = (mask) => { o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, off.width, off.height); o.setTransform(T); B.drawBoardMarks(o, 0, mask); };
          const dev = new DOMPoint(pos[0], pos[1]).matrixTransform(T), sc = Math.hypot(T.a, T.b);
          const half = Math.ceil(1.6 * s * sc), x0 = Math.max(0, Math.round(dev.x - half)), y0 = Math.max(0, Math.round(dev.y - 2 * half));
          const W = 2 * half, H = 3 * half;
          const m1 = pl.eaten.slice(); m1[idx] = 0; paint(m1); const withDot = o.getImageData(x0, y0, W, H).data;
          paint(pl.eaten); const without = o.getImageData(x0, y0, W, H).data;
          let sx = 0, sy = 0, sw = 0, n = 0;
          for (let i = 0; i < W * H; i++) {
            const d = Math.abs(withDot[i * 4 + 3] - without[i * 4 + 3]);
            const lum = withDot[i * 4] + withDot[i * 4 + 1] + withDot[i * 4 + 2];
            if (d > 128 && lum > 450) { sx += (x0 + i % W); sy += (y0 + Math.floor(i / W)); sw += 1; }
          }
          if (!sw) return { err: 'no diff' };
          const q = new DOMPoint(sx / sw + 0.5, sy / sw + 0.5).matrixTransform(T.inverse());
          return { dotDx: +((q.x - pos[0]) / s).toFixed(4), dotDy: +((q.y - pos[1]) / s).toFixed(4), px: sw };
        }, ev.idx);
        const dist = (dot.dotDy !== undefined) ? +Math.hypot(m.shadowCx - dot.dotDx, m.shadowCy - dot.dotDy).toFixed(4) : null;
        R.dots.push({ dir: tag, cell: [ev.col, ev.row], progAtEat: +ev.prog.toFixed(3), shadowCy: m.shadowCy, ...dot, shadowToDot: dist });
        console.log('  dot', tag, ev.col, ev.row, 'prog', ev.prog.toFixed(3), 'shadowCy', m.shadowCy, JSON.stringify(dot), 'dist', dist);
      }
      console.log('  leg stop', tag, JSON.stringify(lastStop), 'pre', JSON.stringify(st));
      if (!lastStop || lastStop.reached) break;
      from = [lastStop.col, lastStop.row];
      }
    }

    /* 3. the clips: hit, celebrate, idle_break, parked at [13,13] facing down */
    for (const clip of ['hit', 'celebrate', 'idle_break']) {
      await p.evaluate(async () => { await SwoobahXLPlay.startRound(); SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(0); });
      const cl = await p.evaluate((clip) => {
        const P = SwoobahXLPlay, pl = P.__play();
        P.__placeAt(13, 13); P.update(8);
        const t = pl.clockMs;
        pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9; pl.moveEdgeMs = t;
        if (clip === 'hit') pl.hitAtMs = t - 400;
        if (clip === 'celebrate') pl.celebrateAtMs = t - 500;
        if (clip === 'idle_break') pl.moveEdgeMs = t - 2600 - 500;
        return P.__playerClip();
      }, clip);
      const m = await p.evaluate(MEASURE);
      const box = await p.evaluate(() => { const P = SwoobahXLPlay, pl = P.__play(), c = document.querySelector('canvas'), rc = c.getBoundingClientRect(), pos = P.__pos();
        return { x: rc.left + pos[0] * rc.width / c.width, y: rc.top + pos[1] * rc.height / c.height, s: P.__cellPx(pl.col, pl.row) * rc.width / c.width }; });
      await sleep(150);
      const h = box.s * 2.6, file = `${uk}-clip-${clip}.png`;
      await p.screenshot({ path: OUT + file, clip: { x: box.x - h, y: box.y - h * 1.35, width: 2 * h, height: 2 * h } });
      R.clips.push({ clip, playing: cl, file, ...m });
      console.log('  clip', clip, JSON.stringify(cl), JSON.stringify(m));
    }
    await p.close();
  }
} finally {
  await browser.close();
}
fs.writeFileSync(OUT + 'REPORT.json', JSON.stringify(report, null, 1) + '\n');
console.log('-> ' + OUT + 'REPORT.json');
