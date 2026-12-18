/* scratch (t13, B3): what does the still band around the bank cobbles look like in motion? Two env times (full speed, events/steam/plants/SN1 off so only the flow moves), |dL| x10 over the west bank window, 3 pairs of times summed (max), nearest-neighbour 3x. */
const puppeteer = require('puppeteer-core'); const fs = require('fs'); const path = require('path'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force-color-profile=srgb', '--no-first-run'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try { const p = await b.newPage(); await p.goto('http://127.0.0.1:5471/boardxl.html?env=new', { waitUntil: 'load' });
    await p.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.__envReady && window.__envReady()', { timeout: 120000 }); await sleep(900);
    await p.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(500);
    await p.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); SwoobahXLPlay.__pinClock(7000); ["events","steam","plants","stones"].forEach(function(k){ SwoobahEnvWorld.setOpt(k,false); });');
    const grab = async (T) => { await p.evaluate(`window.__envPin(${T})`); for (let k = 0; k < 4; k++) { await sleep(90); await p.evaluate('window.pinDrift(1234)'); } await sleep(200);
      return p.evaluate(async () => { const c = document.getElementById('screen'), im = new Image(); im.src = c.toDataURL('image/png'); await im.decode(); const v = window.SwoobahBoardXL.view;
        const x0 = Math.round(v.x + 1895 * v.scale), y0 = Math.round(v.y + 598 * v.scale), w = Math.round(290 * v.scale), h = Math.round(147 * v.scale);
        const o = new OffscreenCanvas(w, h), g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(im, x0, y0, w, h, 0, 0, w, h); return { w, h, d: Array.from(g.getImageData(0, 0, w, h).data) }; }); };
    const Ts = [8000, 9200, 10400, 11600]; const gs = []; for (const T of Ts) gs.push(await grab(T));
    const { w, h } = gs[0]; const acc = new Float32Array(w * h);
    for (let i = 1; i < gs.length; i++) for (let k = 0; k < w * h; k++) { const a = gs[i - 1].d, c = gs[i].d; const d = Math.max(Math.abs(a[k * 4] - c[k * 4]), Math.abs(a[k * 4 + 1] - c[k * 4 + 1]), Math.abs(a[k * 4 + 2] - c[k * 4 + 2])); if (d > acc[k]) acc[k] = d; }
    const out = await p.evaluate((w, h, acc, base) => { const Z = 3, o = document.createElement('canvas'); o.width = w * Z; o.height = h * Z; const g = o.getContext('2d'); const im = g.createImageData(w * Z, h * Z);
      for (let y = 0; y < h * Z; y++) for (let x = 0; x < w * Z; x++) { const k = ((y / Z) | 0) * w + ((x / Z) | 0), v = Math.min(255, acc[k] * 12), j = (y * w * Z + x) * 4; im.data[j] = v; im.data[j + 1] = v; im.data[j + 2] = v; im.data[j + 3] = 255; } g.putImageData(im, 0, 0); return o.toDataURL('image/png'); }, w, h, Array.from(acc));
    fs.writeFileSync(path.join(__dirname, 'band-flowdiff-desktop.png'), Buffer.from(out.split(',')[1], 'base64')); console.log('ok', w, h, 'max', Math.max(...acc));
  } finally { await b.close(); } })();
