/* r3a fx probe on the verify lib (fixed-dt synthetic loop, seeded).
 * node fx2.mjs <after|before> <desktop|phone> <def|env> <seedA> <seedB> <dt> <label> [rm]
 * pickup: marks-only render (P.draw muted) of the eaten cell vs the same crop 20 frames later, per frame
 * flare : full-frame crop around the power pellet, per frame
 * breath: changed-pixel fraction between consecutive full frames around the commit of round B
 * busy  : P.hunterBusy() vs !!play.hunter and P.breathBusy() vs (clock - commitClock < 220) every frame */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));
const LIB = readFileSync(join(HERE, 'vlib.js'), 'utf8');
const PORTS = { after: 5871, before: 5872 };
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const [, , build, vp, envS, sA, sB, dtS, label, ...flags] = process.argv;
const OUT = join(HERE, '..', '..', 'data', 'fx_' + label); mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 1800000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.evaluateOnNewDocument(LIB);
await page.setViewport(VP[vp]);
if (flags.includes('rm')) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.goto('http://127.0.0.1:' + PORTS[build] + '/boardxl.html' + (envS === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 90000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (envS === 'env') await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
await page.evaluate(() => window.__V.install());
const res = await page.evaluate(async (sA, sB, dt) => {
  const V = window.__V, P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, cv = document.getElementById('screen'), cx = cv.getContext('2d');
  const W = cv.width, H = cv.height, COLS = V.COLS;
  P.__setManual(true); window.pinDrift(0); V.setVirtual(true);
  const out = { busy: { frames: 0, hbBad: 0, brBad: 0, hunterFrames: 0, breathFrames: 0 }, errs: [] };
  let commitClk = null;
  const has = typeof P.breathBusy === 'function';
  function check() {
    const pl = P.__play(); out.busy.frames++;
    if (!has) return;
    if (P.hunterBusy() !== !!pl.hunter) out.busy.hbBad++;
    if (pl.hunter) out.busy.hunterFrames++;
    const want = commitClk !== null && pl.clockMs - commitClk >= 0 && pl.clockMs - commitClk < 220;
    if (P.breathBusy() !== want) out.busy.brBad++;
    if (P.breathBusy()) out.busy.breathFrames++;
  }
  function step() { if (V.phase() !== 'settled') V.walkTick(); V.advance(dt); P.update(dt); P.repaint(); check(); }
  function marksOnly(fn) { const d = P.draw; P.draw = function () {}; P.repaint(); const r = fn(); P.draw = d; P.repaint(); return r; }
  function crop(x, y, w, h) { x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y)); x = Math.min(x, W - 2); y = Math.min(y, H - 2); w = Math.max(1, Math.min(W - x, Math.round(w))); h = Math.max(1, Math.min(H - y, Math.round(h))); return { x, y, w, h, d: cx.getImageData(x, y, w, h).data }; }
  function diff(a, b) { let s = 0; for (let i = 0; i < a.d.length; i += 4) s += Math.abs(a.d[i] - b.d[i]) + Math.abs(a.d[i + 1] - b.d[i + 1]) + Math.abs(a.d[i + 2] - b.d[i + 2]); return s; }
  const strip = (tiles, tw, th) => { const c = document.createElement('canvas'); c.width = tiles.length * tw; c.height = th; const x = c.getContext('2d');
    tiles.forEach((t, k) => { const id = new ImageData(new Uint8ClampedArray(t.d), t.w, t.h); const tmp = document.createElement('canvas'); tmp.width = t.w; tmp.height = t.h; tmp.getContext('2d').putImageData(id, 0, 0);
      x.drawImage(tmp, k * tw, 0, tw, th); x.fillStyle = '#ff0'; x.font = '11px monospace'; x.fillText(String(k), k * tw + 3, 12); }); return c.toDataURL('image/png'); };
  const eatenN = () => { const m = P.eatenMask(); let n = 0; for (let i = 0; i < m.length; i++) n += m[i] ? 1 : 0; return n; };
  // ---- round A
  await V.fresh(sA, true); commitClk = P.__play().clockMs; V.hold = true;
  let k = 0, pick = null, flare = null, settledAt = null;
  for (k = 0; k < 16000; k++) {
    const m0 = P.eatenMask().slice(); step();
    const m1 = P.eatenMask();
    let newIdx = -1; for (let i = 0; i < m1.length; i++) if (m1[i] && !m0[i]) { newIdx = i; break; }
    if (newIdx >= 0 && k > 40) {
      const c = newIdx % COLS, r = Math.floor(newIdx / COLS), ch = B.pelletAt(c, r);
      const sc = B.cellToScreen(c, r), cs = P.__cellPx(c, r);
      if (ch === 'o' && !pick) {
        // pickup: 16 frames of marks-only crop + full crop
        const box = [sc[0] - cs, sc[1] - cs, cs * 2, cs * 2], mk = [], full = [];
        mk.push(marksOnly(() => crop(...box))); full.push(crop(sc[0] - cs * 2.5, sc[1] - cs * 2.5, cs * 5, cs * 5));
        for (let j = 1; j < 24; j++) { step(); k++; mk.push(marksOnly(() => crop(...box))); if (j < 12) full.push(crop(sc[0] - cs * 2.5, sc[1] - cs * 2.5, cs * 5, cs * 5)); }
        const ref = mk[mk.length - 1], d = mk.slice(0, 12).map((t) => diff(t, ref));
        pick = { cell: [c, r], cs, diff: d, visible: d.filter((v) => v > 0.05 * Math.max(1, d[0], ...d)).length, peakAt: d.indexOf(Math.max(...d)),
          monoAfterPeak: d.slice(d.indexOf(Math.max(...d))).every((v, i, a) => i === 0 || v <= a[i - 1] * 1.02 + 50),
          stripMarks: strip(mk.slice(0, 12), 96, 96), stripFull: strip(full, 160, 160) };
      } else if (ch === 'O' && !flare) {
        const R = cs * 7, frames = [], sums = [];
        const prev = crop(sc[0] - R, sc[1] - R, R * 2, R * 2);
        for (let j = 0; j < 30; j++) { const t = crop(sc[0] - R, sc[1] - R, R * 2, R * 2); frames.push(t); if (j < 29) { step(); k++; } }
        const ref = frames[frames.length - 1];
        flare = { cell: [c, r], diffVsEnd: frames.map((t) => diff(t, ref)), stripFull: strip(frames.filter((_, j) => j % 2 === 0).slice(0, 14), 200, 200) };
      }
    }
    if (V.phase() === 'settled' && settledAt === null) settledAt = k;
    if (settledAt !== null && k - settledAt > 40) break;
  }
  out.roundA = { frames: k, settledAt, eaten: eatenN() };
  out.pick = pick; out.flare = flare;
  // ---- breath: commit round B out of the settled board
  const seq = [crop(0, 0, W, H)];
  await V.fresh(sB, true); commitClk = P.__play().clockMs;
  const brs = [];
  for (let j = 0; j < 18; j++) { step(); seq.push(crop(0, 0, W, H)); brs.push(P.breathBusy ? P.breathBusy() : null); }
  const frac = [];
  for (let j = 1; j < seq.length; j++) { const a = seq[j - 1].d, b = seq[j].d; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; frac.push(Math.round(n / (a.length / 4) * 10000) / 10000); }
  const sw = 400, shh = Math.round(400 * H / W);
  out.breath = { frac, maxFrac: Math.max(...frac), breathBusy: brs, strip: strip(seq.slice(0, 16), sw, shh) };
  V.hold = false;
  return out;
}, +sA, +sB, +dtS);
const save = (name, url) => { if (url) writeFileSync(join(OUT, name + '.png'), Buffer.from(url.split(',')[1], 'base64')); };
if (res.pick) { save('pick_marks', res.pick.stripMarks); save('pick_full', res.pick.stripFull); delete res.pick.stripMarks; delete res.pick.stripFull; }
if (res.flare) { save('flare', res.flare.stripFull); delete res.flare.stripFull; }
save('breath', res.breath.strip); delete res.breath.strip;
res.errs = errs.slice(0, 10); res.label = label; res.build = build; res.vp = vp; res.env = envS; res.dt = +dtS;
writeFileSync(join(OUT, 'fx.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close();
