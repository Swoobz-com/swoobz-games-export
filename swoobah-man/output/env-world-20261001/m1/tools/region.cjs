/* copy of verotty's vregion.cjs (compositor screenshots, port 5475): per-pixel L* range over env time in plate rects */
/* verotty: per-pixel L* range over env time inside plate rects (compositor screenshots). Optional per-rect alpha mask from a layer PNG (opaque px only, eroded).
 * node vregion.cjs <out> [--phone] [--thief c,r] [--opt k=0,...] [--t1 ms] [--step ms] */
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const a = process.argv.slice(2); const OUT = a[0]; const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const PHONE = a.includes('--phone'), OPT = arg('--opt', ''), T1 = +arg('--t1', 30000), STEP = +arg('--step', 100), THIEF = arg('--thief', '');
const RECTS = JSON.parse(arg('--rects', '[]'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const VW = PHONE ? 390 : 1600, VH = PHONE ? 844 : 900, DPR = PHONE ? 3 : 1;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--no-first-run'], defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE } });
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + (process.env.ENVPORT || 5475) + '/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.__envReady && window.__envReady()', { timeout: 120000 });
  await sleep(1500);
  await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(800);
  await page.evaluate((th) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); if (th) { const [c, r] = th.split(',').map(Number); P.__placeAt(c, r); } P.__pinClock(7000); window.pinDrift(1234); }, THIEF);
  for (let k = 0; k < 30; k++) { await sleep(100); await page.evaluate('window.pinDrift(1234)'); }
  if (OPT) await page.evaluate((o) => { o.split(',').forEach((kv) => { const [k, v] = kv.split('='); window.SwoobahEnvWorld.setOpt(k, v !== '0'); }); }, OPT);
  await sleep(300);
  const geo = await page.evaluate((RECTS) => { const B = window.SwoobahBoardXL, v = B.view, c = document.getElementById('screen'), r = c.getBoundingClientRect(), d = window.devicePixelRatio;
    return { off: [r.left, r.top], dpr: d, rects: RECTS.map((R) => { const x0 = v.x + R.x * v.scale, y0 = v.y + R.y * v.scale; return { id: R.id, cx: Math.floor(x0), cy: Math.floor(y0), cw: Math.ceil(R.w * v.scale) + 1, ch: Math.ceil(R.h * v.scale) + 1, R }; }), scale: v.scale }; }, RECTS);
  const stats = {};
  for (const g of geo.rects) stats[g.id] = { mn: null, mx: null, w: 0, h: 0 };
  const times = [-1, -1]; for (let t = 0; t <= T1; t += STEP) times.push(t);
  for (const t of times) {
    await page.evaluate((t) => window.__envPin(Math.max(0, t)), t);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const g of geo.rects) {
      const b64 = await page.screenshot({ clip: { x: g.cx / geo.dpr + geo.off[0], y: g.cy / geo.dpr + geo.off[1], width: g.cw / geo.dpr, height: g.ch / geo.dpr, scale: geo.dpr }, encoding: 'base64' });
      if (t < 0) continue;
      const L = await page.evaluate(async (b64) => { const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()); const cv = new OffscreenCanvas(bm.width, bm.height); const gx = cv.getContext('2d', { willReadFrequently: true }); gx.drawImage(bm, 0, 0); const d = gx.getImageData(0, 0, bm.width, bm.height).data;
        const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; const o = new Array(bm.width * bm.height);
        for (let i = 0; i < o.length; i++) { const Y = 0.2126 * lin(d[i * 4]) + 0.7152 * lin(d[i * 4 + 1]) + 0.0722 * lin(d[i * 4 + 2]); o[i] = Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; } return { w: bm.width, h: bm.height, o }; }, b64);
      const S = stats[g.id]; if (!S.mn) { S.mn = L.o.slice(); S.mx = L.o.slice(); S.w = L.w; S.h = L.h; S.first = b64; }
      for (let i = 0; i < L.o.length; i++) { if (L.o[i] < S.mn[i]) S.mn[i] = L.o[i]; if (L.o[i] > S.mx[i]) S.mx[i] = L.o[i]; }
      S.last = b64;
    }
  }
  const out = { phone: PHONE, opt: OPT, thief: THIEF, samples: times.length - 2, step: STEP, scale: geo.scale, dpr: geo.dpr, rects: {} };
  for (const g of geo.rects) { const S = stats[g.id]; const n = S.mn.length; let c1 = 0, c3 = 0, c6 = 0, mx = 0; const heat = Buffer.alloc(n);
    for (let i = 0; i < n; i++) { const r = S.mx[i] - S.mn[i]; if (r > 1) c1++; if (r > 3) c3++; if (r > 6) c6++; if (r > mx) mx = r; heat[i] = Math.min(255, Math.round(r * 20)); }
    out.rects[g.id] = { px: n, over1: c1, over3: c3, over6: c6, max: Math.round(mx * 10) / 10, size: [S.w, S.h] };
    fs.writeFileSync(`${OUT}-${g.id}-heat.raw`, heat); fs.writeFileSync(`${OUT}-${g.id}-first.png`, Buffer.from(S.first, 'base64')); fs.writeFileSync(`${OUT}-${g.id}-last.png`, Buffer.from(S.last, 'base64')); }
  out.errors = errs; fs.writeFileSync(OUT + '.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
