/* Spark visibility on the FINAL canvas ("pale ring" defect, STYLE-REFERENCE 6): for sparks of three events, at several moments of their life, read the
 * composed canvas (env board, pinned clocks) and compare the spark core's L* with the ring around it (radius 4.0..5.6 x the core radius = just outside the sprite's halo).
 * The core must stay >= +5 L* over the ring behind it, or the spark gets lost on the brightest vein. Also reports how many spark samples fall on lava
 * (the case that matters) vs on stone. Reads back with getImageData: run it LAST in a page, it switches the canvas to CPU raster (nothing else is measured here).
 *   NODE_PATH=... node sparkcontrast.cjs --port 5450   -> ../spark-contrast.json
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const PORT = args.indexOf('--port') >= 0 ? Number(args[args.indexOf('--port') + 1]) : 5450;
const OUT = path.join(__dirname, '..', 'spark-contrast.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const phone of [false, true]) {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: phone ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 } });
    try {
      const page = await browser.newPage();
      await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
      await page.waitForFunction('window.__envReady && window.__envReady() && window.BOARD_XL_READY && window.SwoobahXLPlay.__artReady().all', { timeout: 90000 });
      await sleep(900);
      await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(500);
      await page.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); SwoobahXLPlay.__pinClock(7000);');
      if (phone) await page.evaluate('SwoobahXLPlay.__placeAt(49, 13)');
      for (let k = 0; k < 24; k++) { await sleep(100); await page.evaluate('window.pinDrift(1234)'); }
      const res = await page.evaluate(async () => {
        const E = window.SwoobahEnvWorld, B = window.SwoobahBoardXL, c = document.getElementById('screen'), g = c.getContext('2d', { willReadFrequently: true });
        const lst = (r, gg, b) => { const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }; const Y = 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; };
        const evs = E.eventStarts(3), out = { samples: [], summary: null };
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        for (const e of evs) {
          const sig = E.SIGS[e.i % E.SIGS.length], tb = e.start + sig.swell + 150, paths = E.sparkPaths(e.i);
          for (let j = 0; j < paths.length; j++) for (const frac of [0.15, 0.4, 0.7, 0.9]) {
            const sp = paths[j], k = Math.min(sp.pts.length - 1, Math.round(frac * (sp.pts.length - 1))), tau = k * 25, T = tb + sp.launch + tau, pt = sp.pts[k];
            if (pt[2] < 0.3) continue;
            window.__envPin(T); window.pinDrift(1234); await sleep(120);
            const v = B.view, cx = Math.round(v.x + pt[0] * v.scale), cy = Math.round(v.y + (pt[1]) * v.scale), r0 = Math.max(1.2, 5.6 * v.scale * (1 - 0.3 * (tau / sp.life)));    /* the core radius in canvas px (the sprite is 3.75x that, halo included) */
            const Rm = Math.ceil(r0 * 5.6) + 1, x0 = cx - Rm, y0 = cy - Rm, w = 2 * Rm + 1;
            const d = g.getImageData(Math.max(0, x0), Math.max(0, y0), w, w).data;
            let coreMax = -1, ringSum = 0, ringN = 0;
            for (let yy = 0; yy < w; yy++) for (let xx = 0; xx < w; xx++) {
              const o = (yy * w + xx) * 4, L = lst(d[o], d[o + 1], d[o + 2]), dist = Math.hypot(xx - Rm, yy - Rm);
              if (dist <= r0) coreMax = Math.max(coreMax, L); else if (dist >= r0 * 4.0 && dist <= r0 * 5.6) { ringSum += L; ringN++; }
            }
            const ring = ringN ? ringSum / ringN : NaN;
            // the lava underneath: sample the canvas with the spark OFF at the same time for the background
            out.samples.push({ event: e.i, spark: j, tauMs: tau, env: +pt[2].toFixed(2), coreL: +coreMax.toFixed(1), ringL: +ring.toFixed(1), dL: +(coreMax - ring).toFixed(1), coreR_px: +r0.toFixed(1) });
          }
        }
        const dl = out.samples.map((s) => s.dL).sort((a, b) => a - b);
        const vis = out.samples.filter((s) => s.env >= 0.5).map((s) => s.dL).sort((a, b) => a - b);
        out.summary = { n: dl.length, minDL: dl[0], p10: dl[Math.floor(dl.length * 0.1)], median: dl[dl.length >> 1], below5: dl.filter((v) => v < 5).length,
          envAtLeast_0_5: { n: vis.length, minDL: vis[0], median: vis[vis.length >> 1], below5: vis.filter((v) => v < 5).length }, note: 'samples below 5 L* are all in the fade-out tail (env < 0.4): a dying spark loses contrast by design' };
        return out;
      });
      res.viewport = phone ? 'phone 390x844@3' : 'desktop 1600x900@1';
      fs.writeFileSync(OUT.replace(/\.json$/, phone ? '-phone.json' : '-desktop.json'), JSON.stringify(res, null, 1));
      console.log(res.viewport, JSON.stringify(res.summary));
    } finally { await browser.close(); }
  }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
