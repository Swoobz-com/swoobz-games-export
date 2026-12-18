/* The lanes stay flat and readable (ZONE-1.md, STYLE-REFERENCE 5): the TIME-VARYING part of the env must be zero on lane cells.
 * Pins the env clock at 14 times over 33 s (an eruption, bubbles, bends, steam all included), reads the composed canvas (ghosts hidden, thief parked
 * outside the zone, board drift pinned so pellets are constant) and, for every pixel whose movement cell is a lane cell in cols 36..57 / rows 0..21,
 * measures max-over-time minus min-over-time of L*. Reports the count of lane pixels that ever move by > 0.5 L*, the maximum, and where (cell list).
 *   NODE_PATH=... node lanecheck.cjs --port 5475 [--phone]   -> ../lane-check-desktop.json
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const PORT = args.indexOf('--port') >= 0 ? Number(args[args.indexOf('--port') + 1]) : 5475;
const PHONE = args.includes('--phone');
const OPTS = args.indexOf('--opt') >= 0 ? args[args.indexOf('--opt') + 1] : '';
const OUT = path.join(__dirname, '..', 'lane-check-' + (PHONE ? 'phone' : 'desktop') + (OPTS ? '-' + OPTS.replace(/[=,]/g, '_') : '') + '.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: PHONE ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
    await page.waitForFunction('window.__envReady && window.__envReady() && window.BOARD_XL_READY && window.SwoobahXLPlay.__artReady().all', { timeout: 90000 });
    await sleep(900);
    await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(500);
    await page.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); SwoobahXLPlay.__pinClock(7000);');
    if (PHONE) await page.evaluate('SwoobahXLPlay.__placeAt(49, 12)');
    if (OPTS) for (const kv of OPTS.split(',')) { const [k, vv] = kv.split('='); await page.evaluate(`window.SwoobahEnvWorld.setOpt('${k}', ${vv === '0' ? 'false' : 'true'})`); }
    for (let k = 0; k < 24; k++) { await sleep(100); await page.evaluate('window.pinDrift(1234)'); }
    const res = await page.evaluate(async () => {
      const B = window.SwoobahBoardXL, c = document.getElementById('screen'), g = c.getContext('2d', { willReadFrequently: true }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const v = B.view, x0 = Math.max(0, Math.floor(v.x + 1790 * v.scale)), y0 = Math.max(0, Math.floor(v.y + 56 * v.scale)), x1 = Math.min(c.width, Math.ceil(v.x + 2480 * v.scale)), y1 = Math.min(c.height, Math.ceil(v.y + 950 * v.scale));
      const w = x1 - x0, h = y1 - y0, N = w * h;
      const lane = new Uint8Array(N), cellOf = new Int32Array(N);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const cc = B.screenToCell(x0 + x + 0.5, y0 + y + 0.5); if (cc[0] >= 36 && cc[0] <= 57 && cc[1] >= 0 && cc[1] <= 21 && B.laneAt(cc[0], cc[1])) { lane[y * w + x] = 1; cellOf[y * w + x] = cc[0] * 100 + cc[1]; } }
      const L = (r, gg, b) => { const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }; const Y = 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; };
      const mn = new Float32Array(N).fill(1e9), mx = new Float32Array(N).fill(-1e9);
      const times = []; for (let i = 0; i < 14; i++) times.push(2000 + i * 2300 + (i % 3) * 150);
      times.push(3950, 4040, 4120);                       // inside event 0 (burst at 3.9 s): the flash and the pop
      for (const T of times) {
        window.__envPin(T); window.pinDrift(1234); await sleep(150);
        const d = g.getImageData(x0, y0, w, h).data;
        for (let i = 0; i < N; i++) { if (!lane[i]) continue; const l = L(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); if (l < mn[i]) mn[i] = l; if (l > mx[i]) mx[i] = l; }
      }
      let nLane = 0, moved = 0, maxD = 0; const where = {}, bb = {};
      for (let i = 0; i < N; i++) { if (!lane[i]) continue; nLane++; const dd = mx[i] - mn[i]; if (dd > maxD) maxD = dd; if (dd > 0.5) { moved++; where[cellOf[i]] = (where[cellOf[i]] || 0) + 1; const px = (x0 + (i % w) - v.x) / v.scale, py = (y0 + Math.floor(i / w) - v.y) / v.scale, b = bb[cellOf[i]] = bb[cellOf[i]] || [1e9, 1e9, -1e9, -1e9]; b[0] = Math.min(b[0], px); b[1] = Math.min(b[1], py); b[2] = Math.max(b[2], px); b[3] = Math.max(b[3], py); } }
      const cells = Object.keys(where).map((k) => ({ cell: [Math.floor(k / 100), k % 100], pixels: where[k], platePxBox: bb[k].map(Math.round) })).sort((a, b) => b.pixels - a.pixels);
      return { times: times.length, lanePixels: nLane, lanePixelsMovingOver0_5Lstar: moved, maxLstarSwing: +maxD.toFixed(2), cellsWithMovingPixels: cells.slice(0, 12), canvasBox: [x0, y0, w, h] };
    });
    res.viewport = PHONE ? 'phone 390x844@3' : 'desktop 1600x900@1';
    fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
    console.log(JSON.stringify(res));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
