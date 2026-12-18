// r3c phone fx probe: node fxphone.mjs <port> <env|def> [rm]
// pickup ('o' and 'O'): camera pinned, actors muted (P.draw), clock pinned per frame -> only the pellet fx moves.
// breath: real frames around a round commit (camera pinned), consecutive full-canvas diff share; idle control before.
import { launch, open } from '../../verify-r3/tools/lib3.mjs';
import fs from 'node:fs';
const [port, envS, rmS] = [+process.argv[2], process.argv[3], process.argv[4]];
const tag = 'phone-' + envS + (rmS ? '-rm' : '');
const OUTD = new URL('../data/fx_' + tag + '/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUTD, { recursive: true });
const b = await launch();
const p = await open(b, { w: 390, h: 844, dpr: 2, mobile: true, env: envS === 'env', port, reduced: !!rmS });
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__frame2());
const res = await p.evaluate(async () => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, M = window.SwoobahXLMobile, cv = document.getElementById('screen'), cx = cv.getContext('2d');
  const W = cv.width, H = cv.height, COLS = B.MOVE.cols, DT = 16.667;
  window.pinDrift(0);
  const out = { W, H, cam: M.__state(), pick: {}, errs: [] };
  const full = () => cx.getImageData(0, 0, W, H).data;
  const crop = (x, y, w, h) => { x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y)); w = Math.min(W - x, Math.round(w)); h = Math.min(H - y, Math.round(h)); return { x, y, w, h, d: cx.getImageData(x, y, w, h).data }; };
  const cmp = (a, b2, w) => { let n = 0, e = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let i = 0; i < a.length; i += 4) { const s = Math.abs(a[i] - b2[i]) + Math.abs(a[i + 1] - b2[i + 1]) + Math.abs(a[i + 2] - b2[i + 2]);
      if (s > 24) { n++; e += s; const q = i / 4, xx = q % w, yy = (q / w) | 0; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } }
    return { n, e, span: x1 >= 0 ? Math.max(x1 - x0 + 1, y1 - y0 + 1) : 0 }; };
  const until = async (f, n = 2000) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 0)); };
  const paint = () => { P.repaint(); window.__runRaf(0); };
  function measurePick(idx, kind) {
    const c = idx % COLS, r = (idx / COLS) | 0, now = P.__play().clockMs, c0 = window.__fxProbe.pick[idx];
    const st = M.__state(); M.__pinCamera(st.camPlate[0], st.camPlate[1]);
    const d = P.draw; P.draw = function () {};
    const tiles = [];
    for (let j = 0; j <= 14; j++) { P.__pinClock(c0 + j * DT); paint();
      const sc = B.cellToScreen(c, r), cs = B.cellSize(c, r), s = Math.min(cs[0], cs[1]);
      tiles.push(crop(sc[0] - 1.5 * s, sc[1] - 1.5 * s, 3 * s, 3 * s)); }
    const ref = tiles[14], rows = tiles.map((t) => cmp(t.d, ref.d, t.w));
    P.draw = d; P.__pinClock(now); paint(); M.__pinCamera(null);
    const vis = rows.slice(0, 14).filter((q) => q.n > 0).length;
    const pk = rows.slice(0, 14).map((q) => q.n);
    const sp = rows.slice(0, 14).map((q) => q.span), en = rows.slice(0, 14).map((q) => q.e);
    const live = sp.slice(0, vis);
    out.pick[kind] = { cell: [c, r], cellPx: B.cellSize(c, r), changedPx: pk, energy: en, span: sp, framesVisible: vis,
      spanMonotoneUp: live.every((v, i, a) => i === 0 || v >= a[i - 1]),
      energyMonotoneDown: en.slice(0, vis).every((v, i, a) => i === 0 || v <= a[i - 1]),
      maxShareOfCanvas: Math.max(...pk) / (W * H) };
  }
  window.__fxProbe = null;   // pick stamp = play.clockMs of the frame that ate it (eat runs inside update)
  const bot = window.__bot; bot.mode = 'eat';
  const goBtn = document.getElementById('go');
  goBtn.click(); await until(() => P.roundRunning()); for (let i = 0; i < 3; i++) window.__runRaf(DT);
  let k = 0;
  const eaten0 = () => P.eatenMask().slice();
  for (k = 0; k < 9000 && !(out.pick.o && out.pick.O); k++) {
    const m0 = eaten0(); bot.decide(); window.__runRaf(DT);
    const m1 = P.eatenMask();
    for (let i = 0; i < m1.length; i++) if (m1[i] && !m0[i] && k > 30) {
      const ch = B.pelletAt(i % COLS, (i / COLS) | 0);
      if (!out.pick[ch]) { window.__fxProbe = { pick: {} }; window.__fxProbe.pick[i] = P.__play().clockMs; measurePick(i, ch); }
    }
    if (!P.roundRunning() && !P.__play().hunter && !goBtn.disabled) { goBtn.click(); await until(() => P.roundRunning()); window.__runRaf(DT); }
  }
  out.pickFrames = k;
  // breath: settle a round (bot walks to the rope), then commit the next one
  bot.mode = 'cash';
  for (k = 0; k < 9000; k++) { if (k % 50 === 0) await until(() => false, 1); if (!P.roundRunning() && !P.__play().hunter && !goBtn.disabled) break; bot.decide(); window.__runRaf(DT); }
  for (let i = 0; i < 40; i++) window.__runRaf(DT);
  const st = M.__state(); M.__pinCamera(st.camPlate[0], st.camPlate[1]); window.__runRaf(DT);
  const seq = [full()];
  for (let j = 0; j < 8; j++) { window.__runRaf(DT); seq.push(full()); }
  const nIdle = seq.length;
  goBtn.click(); await until(() => P.roundRunning() || (P.breathBusy && P.breathBusy()));
  const busy = [];
  for (let j = 0; j < 20; j++) { window.__runRaf(DT); seq.push(full()); busy.push(P.breathBusy ? P.breathBusy() : null); }
  const share = [];
  for (let j = 1; j < seq.length; j++) share.push(Math.round(cmp(seq[j - 1], seq[j], W).n / (W * H) * 10000) / 100);
  M.__pinCamera(null);
  out.breath = { settleFrames: k, idleSharePct: share.slice(0, nIdle - 1), breathSharePct: share.slice(nIdle - 1), busy,
    maxBreathPct: Math.max(...share.slice(nIdle - 1, nIdle - 1 + 14)), maxIdlePct: Math.max(...share.slice(0, nIdle - 1)) };
  return out;
});
res.errs = p.__errs;
fs.writeFileSync(OUTD + 'fx.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await b.close();
