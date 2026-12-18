/* copy of verotty's vlane2.cjs (compositor screenshots, port 5475), run by Codotty for the 2026-10-02 fix round */
/* B2 run 2 (copy of verotty AC3 lane2): per-pixel L* range over env time on the lane cells of ZONE 2 (move cols 10-41, rows 0-8); PLACE=c,r for the phone camera. --phone, --mode new|oldDriftControl, --opt k=0 */
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const a = process.argv.slice(2); const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const PHONE = a.includes('--phone'), MODE = arg('--mode', 'new'), OUT = arg('--out'), T1 = +arg('--t1', 36000), STEP = +arg('--step', 60), OPT = arg('--opt', '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const VW = PHONE ? 390 : 1600, VH = PHONE ? 844 : 900, DPR = PHONE ? 3 : 1;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--no-first-run', '--disable-background-timer-throttling'], defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE } });
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + (process.env.ENVPORT || 5475) + '/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.__envReady && window.__envReady()', { timeout: 120000 });
  await sleep(1500);
  await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(800);
  await page.evaluate((PHONE, PL) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); if (PHONE) P.__placeAt(PL[0], PL[1]); P.__pinClock(7000); window.pinDrift(1234); }, PHONE, (process.env.PLACE || '24,2').split(',').map(Number));
  for (let k = 0; k < 30; k++) { await sleep(100); await page.evaluate('window.pinDrift(1234)'); }
  if (OPT) await page.evaluate((o) => { o.split(',').forEach((kv) => { const [k, v] = kv.split('='); window.SwoobahEnvWorld.setOpt(k, v !== '0'); }); }, OPT);
  if (MODE === 'oldDriftControl') await page.evaluate("window.__envSet('old')");
  await sleep(500);
  const setup = await page.evaluate(() => {
    const B = window.SwoobahBoardXL, c = document.getElementById('screen'), W = c.width, H = c.height;
    const m = document.createElement('canvas'); m.width = W; m.height = H; const g = m.getContext('2d');
    const e = document.createElement('canvas'); e.width = W; e.height = H; const ge = e.getContext('2d');
    let n = 0;
    const quad = (gg, cc, r) => { const p = [B.moveToCanvas(cc, r), B.moveToCanvas(cc + 1, r), B.moveToCanvas(cc + 1, r + 1), B.moveToCanvas(cc, r + 1)]; gg.beginPath(); gg.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 4; i++) gg.lineTo(p[i][0], p[i][1]); gg.closePath(); };
    for (let r = 0; r <= 8; r++) for (let cc = 10; cc <= 41; cc++) { if (!B.laneAt(cc, r)) continue; n++; quad(g, cc, r); g.fillStyle = '#fff'; g.fill(); }
    ge.drawImage(m, 0, 0); ge.globalCompositeOperation = 'destination-out'; ge.lineWidth = 4 * (window.devicePixelRatio || 1);
    for (let r = 0; r <= 8; r++) for (let cc = 10; cc <= 41; cc++) { if (B.laneAt(cc, r)) continue; quad(ge, cc, r); ge.stroke(); }
    const md = g.getImageData(0, 0, W, H).data, ed = ge.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = 0, y1 = 0; const idx = [], inner = [];
    for (let i = 0; i < W * H; i++) if (md[i * 4 + 3] > 200) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W - 1, x1); y1 = Math.min(H - 1, y1);
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * W + x; if (md[i * 4 + 3] > 200) { idx.push((y - y0) * bw + (x - x0)); inner.push(ed[i * 4 + 3] > 200 ? 1 : 0); } }
    window.__vl = { x0, y0, bw, bh, idx, inner, mn: new Float32Array(idx.length).fill(1e9), mx: new Float32Array(idx.length).fill(-1e9), tmx: new Float32Array(idx.length) };
    const rr = c.getBoundingClientRect(); return { cssOff: [rr.left, rr.top], W, H, cells: n, box: [x0, y0, bw, bh], lanePx: idx.length, innerPx: inner.reduce((s, v) => s + v, 0) };
  });
  console.log('setup', JSON.stringify(setup));
  const times = [-1, -1, -1, -1]; for (let t = 0; t <= T1; t += STEP) times.push(t);
  const DPRv = DPR;
  const clip = { x: (setup.box[0]) / DPRv + setup.cssOff[0], y: (setup.box[1]) / DPRv + setup.cssOff[1], width: setup.box[2] / DPRv, height: setup.box[3] / DPRv, scale: DPRv };
  for (const t of times) {
    await page.evaluate((t, MODE) => { if (MODE === 'oldDriftControl') window.pinDrift(Math.max(0, t) % 2600); else if (MODE === 'static') window.__envPin(5000); else window.__envPin(Math.max(0, t)); }, t, MODE);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const b64 = await page.screenshot({ clip, type: 'png', captureBeyondViewport: false, encoding: 'base64' });
    if (t < 0) continue;
    await page.evaluate(async (b64, t) => {
      const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()); const w = bm.width, h = bm.height; const cv = new OffscreenCanvas(w, h); const gx = cv.getContext('2d', { willReadFrequently: true }); gx.drawImage(bm, 0, 0); const data = gx.getImageData(0, 0, w, h).data; window.__vlwh = [w, h];
      const V = window.__vl; const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      for (let k = 0; k < V.idx.length; k++) { const bx = V.idx[k] % V.bw, by = (V.idx[k] / V.bw) | 0; if (bx >= w || by >= h) continue; const j = (by * w + bx) * 4;
        const Y = 0.2126 * lin(data[j]) + 0.7152 * lin(data[j + 1]) + 0.0722 * lin(data[j + 2]);
        const L = Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; if (L < V.mn[k]) V.mn[k] = L; if (L > V.mx[k]) { V.mx[k] = L; V.tmx[k] = t; } }
    }, b64, t);
  }
  const res = await page.evaluate(() => {
    const V = window.__vl, n = V.idx.length; const rng = new Float32Array(n); let c05 = 0, c2 = 0, c5 = 0, mx = 0, mxk = -1, i05 = 0, i2 = 0, imx = 0;
    for (let k = 0; k < n; k++) { const r = V.mx[k] - V.mn[k]; rng[k] = r; if (r > 0.5) { c05++; if (V.inner[k]) i05++; } if (r > 2) { c2++; if (V.inner[k]) i2++; } if (r > 5) c5++; if (r > mx) { mx = r; mxk = k; } if (V.inner[k] && r > imx) imx = r; }
    const cv = document.createElement('canvas'); cv.width = V.bw; cv.height = V.bh; const g = cv.getContext('2d'); const im = g.createImageData(V.bw, V.bh);
    for (let k = 0; k < n; k++) { const j = V.idx[k] * 4; const v = Math.min(255, rng[k] * 25); im.data[j] = v; im.data[j + 1] = v > 0 ? 0 : 40; im.data[j + 2] = 40; im.data[j + 3] = 255; }
    g.putImageData(im, 0, 0);
    const hot = []; for (let k = 0; k < n; k++) { if (hot.length >= 4000) break; if (rng[k] > 2) hot.push([V.x0 + V.idx[k] % V.bw, V.y0 + ((V.idx[k] / V.bw) | 0), Math.round(rng[k] * 10) / 10, V.tmx[k], V.inner[k]]); }
    return { lanePx: n, over05: c05, over2: c2, over5: c5, maxRange: mx, maxAt: mxk >= 0 ? [V.x0 + V.idx[mxk] % V.bw, V.y0 + ((V.idx[mxk] / V.bw) | 0), V.tmx[mxk]] : null, inner_over05: i05, inner_over2: i2, inner_max: imx, heat: cv.toDataURL('image/png'), hot };
  });
  fs.writeFileSync(OUT + '-heat.png', Buffer.from(res.heat.split(',')[1], 'base64'));
  const png = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  fs.writeFileSync(OUT + '-last.png', Buffer.from(png.split(',')[1], 'base64'));
  delete res.heat; res.setup = setup; res.mode = MODE; res.phone = PHONE; res.opt = OPT; res.samples = times.length; res.step = STEP; res.pageErrors = errs;
  fs.writeFileSync(OUT + '.json', JSON.stringify(res));
  const h = res.hot; delete res.hot; console.log(JSON.stringify(res)); console.log('hot sample', JSON.stringify(h.slice(0, 30)));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
