/* S46 r2 · strike / catch coverage on the SPRITES' OWN ALPHA (backdrop-independent), plus the
 * verifier's diff-mask number for the same frames. Same scenarios as verify/a7a (ghost strike at
 * 0/48/88/136 ms) and verify/a7b (warden lunge 16/32/56 ms, caught 0/96/400 ms).
 *   node cov-alpha.mjs            -> cov-alpha.json   (R0 = pre round 1, R1 = round 1, R2 = this round) */
import fs from 'fs';
import { launch, URLS, HERE, SRC, sleep } from './lib2.mjs';

const HOOK2 = () => {
  window.__R = null;
  const C = CanvasRenderingContext2D.prototype, od = C.drawImage;
  C.drawImage = function (img) {
    if (window.__R && arguments.length === 9 && arguments[3] === 128 && arguments[4] === 128 && this.canvas.id === 'screen') {
      window.__R.push({ img, a: Array.prototype.slice.call(arguments, 1), t: this.getTransform() });
    }
    return od.apply(this, arguments);
  };
};

async function open(b, url, ver) {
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

const KIT = () => {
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

const b = await launch();
const all = [];
try {
  for (const uk of ['def', 'env']) for (const ver of ['R0', 'R1', 'R2']) {
    const p = await open(b, URLS[uk], ver);
    await p.evaluate(KIT);
    const res = await p.evaluate(() => {
      const P = SwoobahXLPlay, pl = P.__play(), K = __K;
      const ghost = [], warden = [];
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      P.__ghostsVisible(true);
      for (const [c, r] of [[13, 13], [28, 23], [40, 12]]) for (let gi = 0; gi < 4; gi++) {
        pl.tik = null; pl.hunter = null; pl.hitAtMs = -1e9; P.__placeAt(c, r); P.update(8);
        for (let i = 0; i < 20; i++) P.update(8);
        pl.tik = { ghost: gi, atMs: pl.clockMs, strikeAtMs: null };
        let st = 0; while (pl.tik && pl.tik.strikeAtMs === null && st < 2500) { P.update(8); st++; }
        if (!pl.tik || pl.tik.strikeAtMs === null) { ghost.push({ c, r, gi, err: 'no strike' }); continue; }
        let el = 0;
        for (const w of [0, 48, 88, 136]) {
          while (el < w) { P.update(8); el += 8; }
          if (!pl.tik) break;
          const L = K.rec(), tset = K.thiefSet(L), gm = L.length - 1;
          if (!tset.length || tset.includes(gm)) { ghost.push({ c, r, gi, at: w, err: 'ids' }); continue; }
          ghost.push({ c, r, gi, at: w, dir: P.__ghostScreen(gi).dir, ...K.cover(L, tset, [gm], 3.4) });
        }
        while (pl.tik && el < 300) { P.update(8); el += 8; }
      }
      P.__ghostsVisible(false);
      for (const [c, r] of [[28, 23], [13, 13], [40, 12]]) for (const script of ['A', 'B']) {
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        pl.hunter = null; pl.tik = null; pl.hitAtMs = -1e9; pl.banner = '';
        P.__placeAt(c, r); P.update(8);
        P.__forceBuster(false, 137, script);
        let stg = '', since = 0; const done = {}, want = { lunge: [16, 32, 56], caught: [0, 96, 400] };
        for (let i = 0; i < 1200; i++) {
          P.update(8);
          const h = P.__hunter(); if (!h) break;
          if (h.stage !== stg) { stg = h.stage; since = 0; } else since += 8;
          const ws = want[stg]; if (!ws) continue;
          for (const t of ws) {
            const key = stg + t; if (done[key] || since < t) continue; done[key] = 1;
            const L = K.rec(), tset = K.thiefSet(L), hset = [];
            L.forEach((e, ii) => { if (!tset.includes(ii)) hset.push(ii); });
            if (!tset.length || !hset.length) { warden.push({ c, r, script, stage: stg, t, err: 'ids' }); continue; }
            warden.push({ c, r, script, stage: stg, t, facing: P.__hunterFacing(), ...K.cover(L, tset, hset, 3.8) });
          }
        }
        pl.hunter = null;
      }
      return { ghost, warden };
    });
    all.push({ url: uk, ver, res });
    const g = res.ghost.filter((x) => !x.err).map((x) => x.thiefCovered), w = res.warden.filter((x) => !x.err).map((x) => x.thiefCovered);
    console.log(uk, ver, 'ghost n', g.length, 'min', Math.min(...g), 'max', Math.max(...g), '| warden n', w.length, 'min', Math.min(...w), 'max', Math.max(...w),
      '| errs', res.ghost.filter((x) => x.err).length + res.warden.filter((x) => x.err).length);
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'cov-alpha.json', JSON.stringify(all, null, 1)); }
