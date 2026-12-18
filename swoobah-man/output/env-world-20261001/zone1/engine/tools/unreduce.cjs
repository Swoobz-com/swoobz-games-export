/* Un-reduce must not pop. A page under prefers-reduced-motion is pinned at T = 19 s, the OS setting is switched OFF at run time, and the env clock is stepped 50 ms at a time from T (steam, SN1, plants,
 * flow, glow all ON; bubbles/events are not scheduled at that time). For each step: mean |dL*| of the frame against the previous one over (a) the steam window, (b) the SN1 window, (c) the whole zone,
 * with the first step (reduced picture -> first live picture) and a late steady-state step for scale. A pop = the first steps being much larger than steady state.
 *   NODE_PATH=... node unreduce.cjs --port 5450 [--out ../unreduce-check.json]
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(arg('--port', 5450));
const OUT = arg('--out', path.join(__dirname, '..', 'unreduce-check.json'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
    await page.waitForFunction('window.__envReady && window.__envReady() && window.BOARD_XL_READY && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all', { timeout: 90000 });
    await sleep(900);
    await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(500);
    await page.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); SwoobahXLPlay.__pinClock(7000); window.__envPin(19000);');
    for (let k = 0; k < 25; k++) { await sleep(120); await page.evaluate('window.pinDrift(1234)'); }
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]); await sleep(400);
    const res = await page.evaluate(async () => {
      const B = window.SwoobahBoardXL, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const L = (r, g, b) => { const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }; const Y = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; };
      const grab = async () => { const c = document.getElementById('screen'), im = new Image(); im.src = c.toDataURL('image/png'); await im.decode(); const sc = new OffscreenCanvas(c.width, c.height), g = sc.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = L(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); return { w: c.width, L: o }; };
      const v = B.view, box = (x0, y0, x1, y1) => [Math.round(v.x + x0 * v.scale), Math.round(v.y + y0 * v.scale), Math.round(v.x + x1 * v.scale), Math.round(v.y + y1 * v.scale)];
      const WIN = { steam: box(2273, 40, 2437, 275), sn1: box(2040, 305, 2130, 395), zone: box(1790, 56, 2440, 950) };
      const diff = (a, b, w) => { const [x0, y0, x1, y1] = w; let s = 0, n = 0, mx = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const d = Math.abs(a.L[y * a.w + x] - b.L[y * a.w + x]); s += d; n++; if (d > mx) mx = d; } return { mean: +(s / n).toFixed(4), max: +mx.toFixed(2) }; };
      const steps = [], T0 = 19000; let prev = null;
      for (const dt of [0, 50, 100, 150, 200, 300, 500, 800, 1200, 1800, 2500, 3300, 4200, 4250, 4300]) {
        window.__envPin(T0 + dt); window.pinDrift(1234); await sleep(200);
        const cur = await grab();
        if (prev) steps.push({ fromMs: prev.dt, toMs: dt, stepMs: dt - prev.dt, steam: diff(prev.f, cur, WIN.steam), sn1: diff(prev.f, cur, WIN.sn1), zone: diff(prev.f, cur, WIN.zone) });
        prev = { dt, f: cur };
      }
      return steps;
    });
    // normalise by step length: mean dL per 50 ms
    for (const s of res) { const k = 50 / s.stepMs; s.steam.per50 = +(s.steam.mean * k).toFixed(4); s.sn1.per50 = +(s.sn1.mean * k).toFixed(4); s.zone.per50 = +(s.zone.mean * k).toFixed(4); }
    const first = res[0], steady = res[res.length - 1];
    const out = { steps: res, firstStepIsReducedToLive: { steam: first.steam, sn1: first.sn1, zone: first.zone }, steadyStep50ms: { steam: steady.steam, sn1: steady.sn1, zone: steady.zone },
      maxPer50InFirst500ms: { steam: Math.max(...res.filter((s) => s.toMs <= 500).map((s) => s.steam.per50)), sn1: Math.max(...res.filter((s) => s.toMs <= 500).map((s) => s.sn1.per50)), zone: Math.max(...res.filter((s) => s.toMs <= 500).map((s) => s.zone.per50)) } };
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    console.log(JSON.stringify({ firstStep_zoneMean: first.zone.mean, firstStep_steam: first.steam, firstStep_sn1: first.sn1, steady50_zone: steady.zone.mean, maxPer50_first500: out.maxPer50InFirst500ms }));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
