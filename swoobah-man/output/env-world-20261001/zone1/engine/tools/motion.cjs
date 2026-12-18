/* MOTION PHASE proofs (fix round t13): the start ramp, reduced motion ON / OFF at several moments, the SN1 draw (one silhouette, one frame, wrap).
 *
 *   NODE_PATH=<repo>/node_modules node motion.cjs --port 5450 [--phone] [--out ../motion-check-desktop.json]
 *
 * Deterministic stepping: the page's drift is pinned (so its own loop never moves the env clock) and the env clock is advanced by hand, 50 ms per step, with __envStep(dt)
 * (exactly E.update(dt) + a repaint). Every frame is read back through toDataURL (not repeated getImageData on the board canvas) and compared with the previous one in L* over
 * windows of zone 1. The board's own lantern/lava-breath redraw is switched off (oldAmbience) so only the env moves. Scenarios:
 *   load   : a fresh page state (restartMotion()), 6.5 s of steps: the speed ramp and its END at 3.5 s
 *   rm@M   : at env clock M (full speed) reduced motion ON (emulated media change), 0.8 s of steps, then OFF, 5.5 s of steps; M = 4100 (mid eruption, sparks + S15 nudge),
 *            3300 (mid dome swell), 10300 (mid bubble, no eruption), 19000 (quiet), 4900 (late sparks), plus a quick ON/OFF 200 ms apart at 4100
 * Per scenario: per-frame mean/max |dL*| of zone, of the CONTINUOUS windows (steam, F-B, F-N1, P10 flow points, P03 flow ring around SN1) and of the TRANSIENT window (E1 + north bank),
 * the transient weight tw, the motion phase mt, and for SN1 every drawImage of its frames on the board canvas (count, alpha, index, ring index).
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(arg('--port', 5450));
const PHONE = args.includes('--phone');
const OUT = arg('--out', path.join(__dirname, '..', 'motion-check-' + (PHONE ? 'phone' : 'desktop') + '.json'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STEP = 50;
const ONLY_LOAD = args.includes('--only-load');            // t13 v5: run just the load ramp (used with --events0 to separate the eruption's sparks from the continuous windows)
const EVENTS0 = args.includes('--events0');

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 900000, args: ['--force-color-profile=srgb', '--no-first-run'], defaultViewport: PHONE ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const result = { viewport: PHONE ? 'phone 390x844@3 (thief at 55,3)' : 'desktop 1600x900@1', stepMs: STEP, scenarios: {} };
  try {
    const page = await browser.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
    await page.waitForFunction('window.__envReady && window.__envReady() && window.BOARD_XL_READY && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all', { timeout: 90000 });
    await sleep(900);
    await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(500);
    await page.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); SwoobahXLPlay.__pinClock(7000);');
    if (PHONE) await page.evaluate('SwoobahXLPlay.__placeAt(55, 3)');
    await page.evaluate("SwoobahEnvWorld.setOpt('oldAmbience', false)");
    if (EVENTS0) await page.evaluate("SwoobahEnvWorld.setOpt('events', false)");
    await page.evaluate('window.__envPin(null)');
    for (let k = 0; k < 15; k++) { await sleep(100); await page.evaluate('window.pinDrift(1234)'); }

    await page.evaluate(() => {
      const E = window.SwoobahEnvWorld, B = window.SwoobahBoardXL;
      const M = window.__m = { ctr: { stone: 0, ring: 0, paints: 0, bad: 0, idx: [], ridx: [] } };
      const fr = E.sheetFrames('SN1'); M.fr = fr;
      const set = (arr) => new Set(arr);
      const stoneSet = set(fr.stone), ringSet = set(fr.ring);
      const orig = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img) {
        if (this.canvas && this.canvas.id === 'screen') {
          if (stoneSet.has(img)) { M.ctr.stone++; M.ctr.idx.push(fr.stone.indexOf(img)); if (this.globalAlpha !== 1 || this.globalCompositeOperation !== 'source-over') M.ctr.bad++; }
          else if (ringSet.has(img)) { M.ctr.ring++; M.ctr.ridx.push(fr.ring.indexOf(img)); }
        }
        return orig.apply(this, arguments);
      };
      const od = E.drawBack; E.drawBack = function () { M.ctr.paints++; return od.apply(this, arguments); };
      const L = (r, g, b) => { const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }; const Y = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; };
      const v = () => B.view;
      const box = (x0, y0, x1, y1) => { const w = v(); return [Math.max(0, Math.round(w.x + x0 * w.scale)), Math.max(0, Math.round(w.y + y0 * w.scale)), Math.round(w.x + x1 * w.scale), Math.round(w.y + y1 * w.scale)]; };
      const WIN = () => ({
        zone: box(1790, 56, 2440, 950), steam: box(2273, 40, 2437, 275), fb: box(2268, 130, 2425, 282), fn1: box(2350, 575, 2480, 705),
        sn1: box(2020, 290, 2150, 410), p10: box(2120, 805, 2185, 905) /* P10 lava east of E1's warmth (spots reach x 2101-2150) and west of the P10 bubble (2205,868) */, e1: box(1960, 640, 2130, 800),
      });
      M.WIN = WIN;
      M.grab = async () => {
        const c = document.getElementById('screen'), im = new Image(); im.src = c.toDataURL('image/png'); await im.decode();
        const sc = new OffscreenCanvas(c.width, c.height), g = sc.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
        const Z = box(1780, 20, 2450, 955), zw = Z[2] - Z[0], zh = Z[3] - Z[1];                 // L* only over the zone box (every window lies inside it)
        const d = g.getImageData(Z[0], Z[1], zw, zh).data, o = new Float32Array(zw * zh);
        for (let i = 0; i < o.length; i++) o[i] = L(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
        return { w: zw, x0: Z[0], y0: Z[1], L: o };
      };
      M.diff = (a, b, w) => { const [x0, y0, x1, y1] = w; let s = 0, n = 0, mx = 0, c3 = 0; for (let y = y0 - a.y0; y < y1 - a.y0; y++) for (let x = x0 - a.x0; x < x1 - a.x0; x++) { const dd = Math.abs(a.L[y * a.w + x] - b.L[y * a.w + x]); s += dd; n++; if (dd > mx) mx = dd; if (dd > 3) c3++; } return [+(s / n).toFixed(5), +mx.toFixed(2), c3]; };
      /* one step: advance by dt, repaint, read back; returns the frame facts */
      M.prev = null;
      M.step = async (dt) => {
        M.ctr.stone = 0; M.ctr.ring = 0; M.ctr.paints = 0; M.ctr.bad = 0; M.ctr.idx = []; M.ctr.ridx = [];
        window.__envStep(dt); window.pinDrift(1234);
        await new Promise((r) => setTimeout(r, 60));
        const cen = E.census().clock, cur = await M.grab(), W = WIN(), rec = { clock: Math.round(cen.now), mt: Math.round(cen.mt), tw: +cen.tw.toFixed(3), reduced: cen.reduced };
        if (M.prev) { rec.d = {}; for (const k in W) rec.d[k] = M.diff(M.prev, cur, W[k]); }
        rec.sn1 = { stoneDraws: M.ctr.stone, ringDraws: M.ctr.ring, paints: M.ctr.paints, nonOpaqueDraws: M.ctr.bad, idx: M.ctr.idx.slice(0, 3), ridx: M.ctr.ridx.slice(0, 3) };
        M.prev = cur; return rec;
      };
      M.series = async (n, dt) => { const out = []; for (let i = 0; i < n; i++) out.push(await M.step(dt)); return out; };
    });

    const setState = async (clock, mt, ramp) => { await page.evaluate((c, m, r) => { window.SwoobahEnvWorld.restartMotion(c, m, r); window.__m.prev = null; }, clock, mt, ramp); };
    const seriesN = async (n, dt) => { const out = []; while (out.length < n) { const k = Math.min(20, n - out.length); out.push(...(await page.evaluate((k, dt) => window.__m.series(k, dt), k, dt))); } return out; };
    const stepN = (dt) => page.evaluate((dt) => window.__m.step(dt), dt);
    const media = async (v) => { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: v }]); await sleep(250); };

    /* ---- load ramp ---- */
    await setState(0, undefined, args.includes('--fast') ? 3500 : 0); await media('no-preference');       // --fast: the same poses at full speed from mt 0 (a like-for-like reference for the ramp)
    await stepN(0);
    result.scenarios.load = { frames: await seriesN(130, STEP) };

    if (ONLY_LOAD) { result.pageErrors = errs; result.eventsOff = EVENTS0; fs.writeFileSync(OUT, JSON.stringify(result)); console.log('written', OUT, 'errors', errs.length); return; }
    /* ---- reduced ON / OFF at several moments ---- */
    const moments = [[4100, 'mid eruption (sparks rising, S15 nudge)'], [3300, 'mid dome swell'], [10300, 'mid bubble (P03 second bubble, no eruption)'], [19000, 'quiet'], [4900, 'late sparks'], [3922, 'at the pop']];
    for (const [M, label] of moments) {
      await media('no-preference'); await setState(M, M, 3500);
      const pre = await seriesN(4, STEP);
      await media('reduce');
      const atToggle = await stepN(0);             // the repaint at the toggle itself: dt = 0
      const on = await seriesN(16, STEP);          // 0.8 s
      await media('no-preference');
      const atResume = await stepN(0);
      const off = await seriesN(110, STEP);        // 5.5 s
      result.scenarios['rm@' + M] = { label, pre, atToggle, on, atResume, off };
    }
    /* quick ON then OFF 200 ms later (inside the fade) at 4100 */
    await media('no-preference'); await setState(4100, 4100, 3500);
    const q0 = await seriesN(4, STEP); await media('reduce'); const q1 = await stepN(0); const q2 = await seriesN(4, STEP); await media('no-preference'); const q3 = await stepN(0); const q4 = await seriesN(30, STEP);
    result.scenarios['rm@4100 quick on/off (200 ms)'] = { pre: q0, atToggle: q1, on: q2, atResume: q3, off: q4 };

    /* ---- SN1: sheet index and the wrap, in the page ---- */
    result.sn1 = await page.evaluate(async () => {
      const E = window.SwoobahEnvWorld, f = E.sheetFrames('SN1'), n = f.count, P = f.periodMs;
      const px = async (img) => { const c = new OffscreenCanvas(img.naturalWidth || img.width, img.naturalHeight || img.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
      const st = [], rg = [];
      for (let i = 0; i < n; i++) { st.push(await px(f.stone[i])); rg.push(await px(f.ring[i])); }
      const stats = (arr) => arr.map((a, i) => { const b = arr[(i + 1) % n]; let s = 0, al = 0, cx = 0, cy = 0, cx2 = 0, cy2 = 0, m1 = 0, m2 = 0;
        for (let k = 0; k < a.d.length; k += 4) { s += Math.abs(a.d[k] - b.d[k]) + Math.abs(a.d[k + 1] - b.d[k + 1]) + Math.abs(a.d[k + 2] - b.d[k + 2]) + Math.abs(a.d[k + 3] - b.d[k + 3]); al += Math.abs(a.d[k + 3] - b.d[k + 3]);
          const x = (k / 4) % a.w, y = Math.floor(k / 4 / a.w); m1 += a.d[k + 3]; cx += x * a.d[k + 3]; cy += y * a.d[k + 3]; m2 += b.d[k + 3]; cx2 += x * b.d[k + 3]; cy2 += y * b.d[k + 3]; }
        return { from: i, to: (i + 1) % n, meanAbsRGBA: +(s / (a.d.length / 4)).toFixed(3), meanAbsAlpha: +(al / (a.d.length / 4)).toFixed(3), centroidShiftPx: +Math.hypot(cx2 / m2 - cx / m1, cy2 / m2 - cy / m1).toFixed(3) }; });
      const ss = stats(st), rs = stats(rg);
      const idx = []; for (const t of [0, 1, P / n - 1, P / n, P - 2 * P / n - 1, P - P / n - 1, P - P / n, P - 1, P, P + 1, P + P / n, 3 * P - 1, 3 * P, -1, -P / n, -P]) idx.push([Math.round(t), E.sheetIndex('SN1', t)]);
      return { count: n, periodMs: P, frameMs: P / n, stone: ss, ring: rs, indexAt: idx, w: st[0].w, h: st[0].h };
    });
    result.pageErrors = errs;
    fs.writeFileSync(OUT, JSON.stringify(result));
    console.log('written', OUT, 'errors', errs.length);
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
