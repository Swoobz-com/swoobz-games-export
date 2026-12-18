/* The five bank cobbles (S08, S10, S11, S12, S14) must be COMPLETELY still: with the lava flow ON their pixels equal the picture with the flow OFF (0 px > 3 L*), and the flow mask is 0 on their bodies.
 *
 *   NODE_PATH=<repo>/node_modules node cobblecheck.cjs --port 5475 [--phone] [--out ../cobble-check-desktop.json]
 *
 * Footprints = the alpha files of the layers that were cut out of the plate (assets/env-world/zone1/layers/S*.png, positions from manifest.removed-fixed-stones.json), body = alpha >= 128.
 * Method: pin env + play clocks, switch events/steam/plants/SN1 off so only the flow can differ, take the canvas with toDataURL (no getImageData on the board canvas: it flips Chrome to CPU raster),
 * decode it into a SCRATCH canvas, compare flow on vs flow off at env times 9 s, 14 s, 19 s, 26 s over the footprint pixels, in L*. Also asks the module for innerAlpha('P10', x, y) on every body pixel.
 * Must-fail control: the same comparison on a window that DOES move (the P10 pool interior) must read many pixels > 3 L*.
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(arg('--port', 5475));
const PHONE = args.includes('--phone');
const EVENTS = args.includes('--events');          /* keep the E1 eruption (flash, dome, sparks over the bank) ON and pin times inside one: flow on vs flow off must still agree on the cobble bodies */
const OUT = arg('--out', path.join(__dirname, '..', 'cobble-check-' + (PHONE ? 'phone' : 'desktop') + (EVENTS ? '-events' : '') + '.json'));
const ROOT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const removed = JSON.parse(fs.readFileSync(ROOT + 'manifest.removed-fixed-stones.json', 'utf8')).layers.filter((l) => /^S(08|10|11|12|14)$/.test(l.id));
const files = removed.map((l) => ({ id: l.id, x: l.x, y: l.y, b64: fs.readFileSync(ROOT + l.file).toString('base64') }));

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: PHONE ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
    await page.waitForFunction('window.__envReady && window.__envReady() && window.BOARD_XL_READY && window.SwoobahXLPlay.__artReady().all', { timeout: 90000 });
    await sleep(900);
    await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(500);
    await page.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); SwoobahXLPlay.__pinClock(7000);');
    if (PHONE) await page.evaluate('SwoobahXLPlay.__placeAt(49, 13)');
    for (const k of EVENTS ? ['steam', 'plants', 'stones'] : ['events', 'steam', 'plants', 'stones', 'bubbles']) await page.evaluate(`window.SwoobahEnvWorld.setOpt('${k}', false)`);
    for (let k = 0; k < 20; k++) { await sleep(100); await page.evaluate('window.pinDrift(1234)'); }
    const res = await page.evaluate(async (files, TIMES) => {
      const B = window.SwoobahBoardXL, E = window.SwoobahEnvWorld, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const dec = async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const bm = await createImageBitmap(new Blob([u], { type: 'image/png' })); const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, 0, 0); return { w: bm.width, h: bm.height, d: g.getImageData(0, 0, bm.width, bm.height).data }; };
      const bodies = [];
      for (const f of files) { const im = await dec(f.b64); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.d[(y * im.w + x) * 4 + 3] >= 128) bodies.push({ id: f.id, px: f.x + x, py: f.y + y }); }
      // the flow mask on every body pixel
      let innerNonZero = 0, innerMax = 0; const innerPer = {};
      for (const b of bodies) { const a = E.innerAlpha('P10', b.px, b.py); if (a > 0) { innerNonZero++; innerPer[b.id] = (innerPer[b.id] || 0) + 1; } innerMax = Math.max(innerMax, a); }
      const L = (r, g, bb) => { const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }; const Y = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bb); return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; };
      const grab = async () => { const c = document.getElementById('screen'), u = c.toDataURL('image/png'), im = new Image(); im.src = u; await im.decode(); const sc = new OffscreenCanvas(c.width, c.height), g = sc.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, d: g.getImageData(0, 0, c.width, c.height).data }; };
      const v = B.view, out = { bodyPixels: bodies.length, innerAlphaNonZeroOnBodies: innerNonZero, innerAlphaMax: innerMax, innerNonZeroPerCobble: innerPer, times: [] };
      const lav = [];                                        // control window: P10 lava interior (a point set that must move)
      for (let y = 760; y < 880; y += 3) for (let x = 2000; x < 2060; x += 3) lav.push([x, y]);
      for (const T of TIMES) {
        window.__envPin(T); window.SwoobahEnvWorld.setOpt('flow', true); window.pinDrift(1234); await sleep(250); const on = await grab();
        window.SwoobahEnvWorld.setOpt('flow', false); window.pinDrift(1234); await sleep(250); const off = await grab();
        window.SwoobahEnvWorld.setOpt('flow', true);
        let over3 = 0, maxd = 0; const per = {};
        for (const b of bodies) { const cx = Math.round(v.x + b.px * v.scale), cy = Math.round(v.y + b.py * v.scale), i = (cy * on.w + cx) * 4; if (cx < 0 || cy < 0 || cx >= on.w) continue;
          const d = Math.abs(L(on.d[i], on.d[i + 1], on.d[i + 2]) - L(off.d[i], off.d[i + 1], off.d[i + 2])); if (d > maxd) maxd = d; if (d > 3) { over3++; per[b.id] = (per[b.id] || 0) + 1; } }
        let ctrl = 0; for (const p of lav) { const cx = Math.round(v.x + p[0] * v.scale), cy = Math.round(v.y + p[1] * v.scale), i = (cy * on.w + cx) * 4; const d = Math.abs(L(on.d[i], on.d[i + 1], on.d[i + 2]) - L(off.d[i], off.d[i + 1], off.d[i + 2])); if (d > 3) ctrl++; }
        out.times.push({ t: T, bodyPixelsOver3Lstar: over3, maxLstarDiff: +maxd.toFixed(2), perCobble: per, controlLavaPoints: lav.length, controlPointsOver3Lstar: ctrl });
      }
      return out;
    }, files, EVENTS ? [3300, 4100, 4700, 5200] : [9000, 14000, 19000, 26000]);
    res.viewport = PHONE ? 'phone 390x844@3 (thief at 49,13)' : 'desktop 1600x900@1';
    res.pass = res.innerAlphaNonZeroOnBodies === 0 && res.times.every((t) => t.bodyPixelsOver3Lstar === 0) && res.times.every((t) => t.controlPointsOver3Lstar > 20);
    fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
    console.log(JSON.stringify({ viewport: res.viewport, body: res.bodyPixels, innerNonZero: res.innerAlphaNonZeroOnBodies, over3: res.times.map((t) => t.bodyPixelsOver3Lstar), maxd: res.times.map((t) => t.maxLstarDiff), control: res.times.map((t) => t.controlPointsOver3Lstar + '/' + t.controlLavaPoints), pass: res.pass }));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
