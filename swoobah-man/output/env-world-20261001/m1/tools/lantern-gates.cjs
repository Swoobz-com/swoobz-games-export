/* F1 / F2 / F3 gates (lanterns and halos at the first env paint).  NODE_PATH=<export>/node_modules node lantern-gates.cjs desktop|phone [v7|v6]
 *   F1: the first env paint (pinned env clock 0) against the same state a second later (E0 vs E0b), in the lantern ROIs; and how many 'lighter' sprite draws the first paint makes against a settled paint.
 *   F2: reduced motion switched ON (or OFF) between script load and env-ready: the lantern step from the last HEAD-path frame to the first env frame.
 *   F3: a page that LOADS reduced: HEAD's reduced picture against the first env paint, whole lantern ROI; plus the lantern guard (normal, loaded-reduced, drifted boardxl.js = must-fail control).
 * The v6 run (engine = v6, served by interception) is the control: it must show the defect the gate looks for.  Output ../f-lantern-<engine>-<vp>.json */
const L = require('./m1lib.cjs');
const vp = process.argv[2] || 'desktop', engine = process.argv[3] || 'v7';
const v6src = L.fs.readFileSync(L.V6, 'utf8');
const only = (process.argv[4] || 'F1,F2,F3').split(',');
const holdKey = engine === 'v7' ? 'zones.json' : 'zone1/manifest.json';
const ZONE = [1790, 56, 2440, 950];

/* installed before any page script: wrap the engine's drawBack / drawFront as soon as it exists, count 'lighter' sprite draws per env paint, and take the first env paint's canvas */
function hook() {
  const pin0 = !!window.__pin0;
  window.__f = { first: null, paints: [], inBack: false, cur: null };
  const P = CanvasRenderingContext2D.prototype, di = P.drawImage;
  P.drawImage = function (img) {
    const F = window.__f;
    if (F.inBack && this.canvas && this.canvas.id === 'screen' && this.globalCompositeOperation === 'lighter' && F.cur) {
      if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) F.cur.bitmapDraws++; else F.cur.canvasDraws++;
    }
    return di.apply(this, arguments);
  };
  const iv = setInterval(() => {
    const E = window.SwoobahEnvWorld; if (!E || !E.drawBack) return; clearInterval(iv);
    const db = E.drawBack, df = E.drawFront;
    E.drawBack = function () { const F = window.__f; F.cur = { bitmapDraws: 0, canvasDraws: 0, ready: E.ready() }; F.inBack = true; try { return db.apply(this, arguments); } finally { F.inBack = false; } };
    E.drawFront = function () { const r = df.apply(this, arguments); const F = window.__f; if (F.cur) { F.paints.push(F.cur); if (!F.first && F.cur.ready) { F.first = document.getElementById('screen').toDataURL('image/png'); F.viewFirst = JSON.stringify(window.SwoobahBoardXL.view); F.clockFirst = E.census().clock; F.alphaEnv = window.SwoobahBoardXL.LANTERNS.map(function (Ln) { return E.lanternAlphaEnv(F.clockFirst.lt, Ln.p, F.clockFirst.lw); }); F.tNowHint = window.SwoobahBoardXL.view.t; } F.cur = null; } return r; };
    if (pin0) E.pin(0);
  }, 1);
}

async function lanternRects(page) {
  return page.evaluate((ZONE) => {
    const B = window.SwoobahBoardXL, v = B.view, sc = v.baseW / B.PLATE_W, c = document.getElementById('screen'), out = [];
    B.LANTERNS.forEach((Ln, i) => {
      const R = Ln.g * sc; if (R < 1) return;
      const cx = v.x + Ln.x * v.scale, cy = v.y + Ln.y * v.scale;
      const x0 = Math.max(0, Math.floor(cx - R - 2)), y0 = Math.max(0, Math.floor(cy - R - 2)), x1 = Math.min(c.width, Math.ceil(cx + R + 2)), y1 = Math.min(c.height, Math.ceil(cy + R + 2));
      if (x1 <= x0 || y1 <= y0) return;
      const inZone = !(Ln.x + Ln.g < ZONE[0] || Ln.x - Ln.g > ZONE[2] || Ln.y + Ln.g < ZONE[1] || Ln.y - Ln.g > ZONE[3]);
      out.push({ i, x: x0, y: y0, w: x1 - x0, h: y1 - y0, inZone });
    });
    return out;
  }, ZONE);
}
async function installCmp2(page) {
  await page.evaluate(() => {
    window.__g = { async dec(url) { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; },
      rect(a, b, r) { let n = 0, mx = 0, any = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2])); if (d > 2) n++; if (d > 0) any++; if (d > mx) mx = d; } return { over2: n, anyDiff: any, max: mx }; },
      async lant(u1, u2, rects) { const a = await this.dec(u1), b = await this.dec(u2); if (a.w !== b.w || a.h !== b.h) return { sizeMismatch: true };
        const agg = (list) => { const o = { lanterns: list.length, px: 0, over2: 0, anyDiff: 0, max: 0 }; for (const r of list) { const q = this.rect(a, b, r); o.px += r.w * r.h; o.over2 += q.over2; o.anyDiff += q.anyDiff; if (q.max > o.max) o.max = q.max; } return o; };
        return { all: agg(rects), outsideZone1: agg(rects.filter((r) => !r.inZone)), insideZone1: agg(rects.filter((r) => r.inZone)) }; } };
  });
}
const cmp = (page, a, b, rects) => page.evaluate((x, y, r) => window.__g.lant(x, y, r), a, b, rects);

function step(r) {
  if (!r.alphaHead || !r.alphaEnv) return null;
  let mx = 0; r.alphaHead.forEach((a, i) => { mx = Math.max(mx, Math.abs(a - r.alphaEnv[i])); });
  return { lanterns: r.alphaHead.length, maxAlphaDiff: mx, maxStepLevels: +(mx * 255).toFixed(3), envLt: r.clockFirst && r.clockFirst.lt, envLw: r.clockFirst && r.clockFirst.lw, headAlphaSample: r.alphaHead[0], envAlphaSample: r.alphaEnv[0],
    note: 'level bound = 255 x |alpha_HEAD - alpha_env|: the lantern sprite adds at most 255 x alpha per channel through the lighter blend' };
}
async function scenario(browser, name, o) {
  const gate = {}; gate.promise = new Promise((r) => { gate.release = r; });
  const intercept = {};
  if (engine === 'v6') intercept['js/envworld.js'] = { body: v6src };
  if (o.boardMix) intercept['js/boardxl.js'] = async (req) => { const r = await fetch(L.BASEURL + 'js/boardxl.js'); let t = await r.text(); t = t.replace('LANTERN_BREATH_MIX = 0.62', 'LANTERN_BREATH_MIX = 0.60'); return { status: 200, contentType: 'text/javascript; charset=utf-8', body: t }; };
  const op = await L.openPage(browser, vp, '?env=new', { rm: o.rmAtStart, intercept: Object.keys(intercept).length ? intercept : undefined, hold: { [holdKey]: gate }, onNewDoc: [() => { if (window.top === window) window.__pin0 = false; }].concat(o.pin0 ? [() => { window.__pin0 = true; }] : [], [hook]), early: true, waitUntil: 'domcontentloaded' });
  const page = op.page;
  const res = { scenario: name, engine, vp };
  try {
    await page.waitForFunction('window.SwoobahEnvWorld && window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady()', { timeout: 120000 });
    await L.settleArt(page); await L.freeze(page, vp);      /* the board, the cast art and the layout are settled BEFORE the env is released: only the env arrives afterwards */
    await installCmp2(page);
    {
      if (o.toggle) { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: o.toggle === 'on' ? 'reduce' : 'no-preference' }]); await page.waitForFunction((on) => window.SwoobahEnvWorld.reduced() === on, { timeout: 5000 }, o.toggle === 'on'); await L.sleep(400); await page.evaluate('window.pinDrift(1234)'); await L.sleep(300); }
      res.envReadyBeforeRelease = await page.evaluate('window.__envReady()');
      res.pre = await L.shot(page); res.viewPre = await page.evaluate('JSON.stringify(window.SwoobahBoardXL.view)'); res.alphaHead = await page.evaluate('window.SwoobahBoardXL.LANTERNS.map(function (Ln) { return window.SwoobahBoardXL.lanternAlpha(1234, Ln.p); })');       /* the last HEAD-path frame, in the state the page is in */
      gate.release();
    }
    await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 120000 });
    await L.sleep(1500);
    res.firstEnvPaint = await page.evaluate('!!window.__f.first');
    res.paints = await page.evaluate('window.__f.paints.slice(0, 6)');
    res.first = await page.evaluate('window.__f.first'); res.viewFirst = await page.evaluate('window.__f.viewFirst'); res.clockFirst = await page.evaluate('window.__f.clockFirst'); res.alphaEnv = await page.evaluate('window.__f.alphaEnv');
    const rects = await lanternRects(page); res.lanternCount = rects.length;
    res.censusLantern = await page.evaluate('(function(){var c=window.SwoobahEnvWorld.census();return c.lantern||null})()');
    res.errs = op.errs.filter((e) => !/404/.test(e));
    res._rects = rects;
  } catch (e) { res.error = String(e); }
  res._page = page; res._op = op; return res;
}

(async () => {
  const browser = await L.launch();
  const out = { vp, engine, at: new Date().toISOString() };
  try {
    /* ---- F1 */
    if (only.includes('F1')) {
      const r = await scenario(browser, 'F1 first env paint', { pin0: true });
      const page = r._page;
      const e0b = await page.evaluate("document.getElementById('screen').toDataURL('image/png')");
      const diff = r.first ? await cmp(page, r.first, e0b, r._rects) : null;
      const settled = r.paints.length ? r.paints[r.paints.length - 1] : null;
      out.F1 = { firstPaintCaptured: !!r.first, lanternROIs: r.lanternCount, E0_vs_E0b: diff, firstPaintLighterDraws: r.paints[0], secondPaintLighterDraws: r.paints[1], lastRecordedPaintLighterDraws: settled,
        pendingBitmapsAtFirstPaint_sourceIsCanvasNotBitmap: r.paints[0] ? r.paints[0].canvasDraws : null, errs: r.errs, error: r.error };
      L.savePng(e0b, L.path.join(L.M1, 'f-frames', `F1-${engine}-${vp}-E0b.png`)); if (r.first) L.savePng(r.first, L.path.join(L.M1, 'f-frames', `F1-${engine}-${vp}-E0.png`));
      await page.close();
    }
    /* ---- F2 */
    if (only.includes('F2')) for (const [name, o] of [['F2z baseline: load unreduced, no toggle', { hold: true }], ['F2a load unreduced, toggle ON before env-ready', { hold: true, toggle: 'on' }], ['F2b load reduced, toggle OFF before env-ready', { hold: true, toggle: 'off', rmAtStart: true }]]) {
      const r = await scenario(browser, name, o);
      const diff = r.first && r.pre ? await cmp(r._page, r.pre, r.first, r._rects) : null;
      if (r.pre) L.savePng(r.pre, L.path.join(L.M1, 'f-frames', `${name.slice(0, 3)}-${engine}-${vp}-PRE.png`)); if (r.first) L.savePng(r.first, L.path.join(L.M1, 'f-frames', `${name.slice(0, 3)}-${engine}-${vp}-E0.png`));
      out[name.slice(0, 3)] = Object.assign(out[name.slice(0, 3)] || {}, { [name]: { envReadyBeforeRelease: r.envReadyBeforeRelease, firstPaintCaptured: !!r.first, lanternROIs: r.lanternCount, lanternAlphaStep: step(r), PRE_vs_E0_lanterns_pixels_includeCrossPathBaseline: diff, errs: r.errs, error: r.error } });
      await r._page.close();
    }
    /* ---- F3 */
    if (only.includes('F3')) {
      const r = await scenario(browser, 'F3 page loaded reduced, HEAD reduced picture vs first env paint', { hold: true, rmAtStart: true });
      const diff = r.first && r.pre ? await cmp(r._page, r.pre, r.first, r._rects) : null;
      if (r.pre) L.savePng(r.pre, L.path.join(L.M1, 'f-frames', `F3-${engine}-${vp}-PRE.png`)); if (r.first) L.savePng(r.first, L.path.join(L.M1, 'f-frames', `F3-${engine}-${vp}-E0.png`));
      out.F3 = { viewPre: r.viewPre, viewFirst: r.viewFirst, lanternAlphaStep: step(r), PRE_vs_E0_lanterns_pixels_includeCrossPathBaseline: diff, lanternMeanInEnv: r.censusLantern, boardMeanMinMax: await r._page.evaluate('[window.SwoobahBoardXL.LANTERN_BREATH_MIN, window.SwoobahBoardXL.LANTERN_BREATH_MAX]'), errs: r.errs, error: r.error };
      if (engine === 'v7') {
        out.F3.guardLoadedReduced_atReady = r.censusLantern;
        await r._page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
        await L.sleep(800); await r._page.evaluate('window.__envStep(16)'); await L.sleep(300);
        out.F3.guardAfterUnreduceAndFrame = await r._page.evaluate('window.SwoobahEnvWorld.census().lantern');
      }
      await r._page.close();
      if (engine === 'v7') {
        const d = await scenario(browser, 'F3 guard control: boardxl.js with LANTERN_BREATH_MIX 0.60', { boardMix: true });
        out.F3.guardMustFailControl = { census: d.censusLantern, consoleErrors: d.errs, error: d.error };
        await d._page.close();
      }
    }
  } finally { await browser.close(); }
  L.fs.mkdirSync(L.path.join(L.M1, 'f-frames'), { recursive: true });
  L.fs.writeFileSync(L.path.join(L.M1, `f-lantern-${engine}-${vp}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 5000));
})().catch((e) => { console.error(e); process.exit(1); });
