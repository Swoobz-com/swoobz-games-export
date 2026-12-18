/* verify-r1 A5 (S47 motion share, rule 5): temporal frequency 0.5-3 Hz. N frames at DT ms from env clock T0 (pinned, so the 125 ms step is exact); per 4x4 block mean L*, DFT amplitude at every bin 0.5..3 Hz; share of blocks (of the zone-2 reach crop, and of the whole canvas)
 * whose in-band amplitude >= 0.5 L*. Control: the same frames plus a synthetic 1 Hz, 2 L* flicker on a 100 x 100 px patch (must be flagged). usage: node a5motion.cjs <desktop|phone>. Output ../a5motion-<vp>.json */
const L = require("./vlib.cjs"); const vp = process.argv[2] || "desktop", N = 64, DT = 125, T0 = 10000;
(async () => {
  let browser;
  try {
    await L.startServer(); browser = await L.launch();
    const { page } = await L.open(browser, vp, "?env=new", "v7", {}); await L.settle(page, vp);
    if (vp === "phone") { await page.evaluate(() => { window.SwoobahXLPlay.__placeAt(24, 2); window.pinDrift(1234); }); await L.sleep(2500); await page.evaluate(() => { const B = window.SwoobahBoardXL, c = B.camera(); window.__camfix = () => B.camera(c); window.__camfix(); window.pinDrift(1234); }); }
    const info = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(), v = window.SwoobahBoardXL.view, z = c.zones.find((q) => q.id === "zone2"), cv = document.getElementById("screen"); return { box: z.box, r: z.reachPx, v: { x: v.x, y: v.y, s: v.scale }, w: cv.width, h: cv.height }; });
    await page.evaluate((N) => { window.__B = 4; window.__acc = []; const cv = document.getElementById("screen"); window.__bw = Math.floor(cv.width / 4); window.__bh = Math.floor(cv.height / 4);
      const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; window.__L = (r, g, b) => { const y = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };
      window.grab = () => { const t = document.createElement("canvas"); t.width = cv.width; t.height = cv.height; const g = t.getContext("2d", { willReadFrequently: true }); g.drawImage(cv, 0, 0); const d = g.getImageData(0, 0, t.width, t.height).data; const out = new Float32Array(window.__bw * window.__bh);
        for (let by = 0; by < window.__bh; by++) for (let bx = 0; bx < window.__bw; bx++) { let s = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const i = ((by * 4 + y) * t.width + bx * 4 + x) * 4; s += window.__L(d[i], d[i + 1], d[i + 2]); } out[by * window.__bw + bx] = s / 16; } window.__acc.push(out); }; }, N);
    for (let k = 0; k < N; k++) { if (vp === "phone") await page.evaluate(() => window.__camfix()); await page.evaluate((T) => { window.__envPin(T); window.pinDrift(1234); }, T0 + k * DT); await L.sleep(60); await L.quiet(page); await L.sleep(30); await page.evaluate(() => window.grab()); }
    const res = await page.evaluate((N, DT, info) => {
      const bw = window.__bw, bh = window.__bh, acc = window.__acc, fs = 1000 / DT, df = fs / N; const bins = []; for (let b = 1; b < N / 2; b++) { const f = b * df; if (f >= 0.5 && f <= 3.0) bins.push(b); }
      const crop = [Math.max(0, Math.floor((info.v.x + (info.box[0] - info.r) * info.v.s) / 4)), Math.max(0, Math.floor((info.v.y + (info.box[1] - info.r) * info.v.s) / 4)), Math.min(bw, Math.ceil((info.v.x + (info.box[2] + info.r) * info.v.s) / 4)), Math.min(bh, Math.ceil((info.v.y + (info.box[3] + info.r) * info.v.s) / 4))];
      const run = (flicker) => { let nBlocks = 0, hit = 0, cropN = 0, cropHit = 0, maxAmp = 0, moved = 0; const hist = {}; for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) { const ser = new Float64Array(N); for (let t = 0; t < N; t++) { ser[t] = acc[t][by * bw + bx]; if (flicker && bx >= 20 && bx < 45 && by >= 20 && by < 45) ser[t] += 2 * Math.sin(2 * Math.PI * 1.0 * t * DT / 1000); }
          let mean = 0; for (let t = 0; t < N; t++) mean += ser[t]; mean /= N; let amp = 0; for (const b of bins) { let re = 0, im = 0; for (let t = 0; t < N; t++) { const a = 2 * Math.PI * b * t / N; re += (ser[t] - mean) * Math.cos(a); im -= (ser[t] - mean) * Math.sin(a); } const A = 2 * Math.hypot(re, im) / N; if (A > amp) amp = A; }
          nBlocks++; if (amp >= 0.5) hit++; if (amp > maxAmp) maxAmp = amp; const inCrop = bx >= crop[0] && bx < crop[2] && by >= crop[1] && by < crop[3]; if (inCrop) { cropN++; if (amp >= 0.5) cropHit++; } }
        return { blocks: nBlocks, hitPctCanvas: Math.round(hit / nBlocks * 10000) / 100, cropBlocks: cropN, hitPctCrop: Math.round(cropHit / cropN * 10000) / 100, maxAmpLstar: Math.round(maxAmp * 1000) / 1000 }; };
      return { crop, binsHz: bins.map((b) => Math.round(b * df * 1000) / 1000), real: run(false), control: run(true) }; }, N, DT, info);
    console.log(vp, JSON.stringify(res)); L.writeJson("a5motion-" + vp + ".json", { info, res }); await page.close();
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
