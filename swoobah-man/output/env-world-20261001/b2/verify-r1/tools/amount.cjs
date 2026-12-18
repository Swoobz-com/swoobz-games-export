/* verify-r1 A5/ruling 2: the live steam amount vs the old baked plume, as NUMBERS only (no verdict, user ruling 2026-11-11). Zone 2 box rect only.
 * baked(x) = L*(default board) - L*(env board, steam off); live(x) = L*(env, steam on) - L*(env, steam off). Sums of positive dL* and px over 2 L*, per pin. usage: node amount.cjs [desktop|phone]. Output ../amount-<vp>.json */
const L = require("./vlib.cjs"), fs = require("fs"); const vp = process.argv[2] || "desktop", sleep = L.sleep;
const PINS = [3000, 5000, 7000, 9000, 12000, 15000, 20400, 24382, 26800];
(async () => {
  let browser; const out = { vp, pins: PINS, note: "numbers only; box = zone 2 box in canvas px" };
  try {
    await L.startServer(); browser = await L.launch(); const comp = await L.comparator(browser);
    const fr = async (page) => { await L.settle(page, vp); const o = []; for (const T of PINS) o.push(await L.pinShot(page, T)); return o; };
    let Pd; { const { page } = await L.open(browser, vp, "", "v7", {}); Pd = await fr(page); await page.close(); }
    let P0, P1, rect;
    { const { page } = await L.open(browser, vp, "?env=new", "v7", {}); await L.settle(page, vp);
      rect = await page.evaluate(() => { const E = window.SwoobahEnvWorld; const c = E.census(); const z = (c.zones || []).find((q) => q.id === "zone2"); return z && (z.canvasBox || z.box || null); });
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt("steam", false)); P0 = []; for (const T of PINS) P0.push(await L.pinShot(page, T));
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt("steam", true)); P1 = []; for (const T of PINS) P1.push(await L.pinShot(page, T)); await page.close(); }
    out.rectFromCensus = rect;
    const box = process.env.BOX ? process.env.BOX.split(",").map(Number) : (vp === "desktop" ? [531, -2, 1017, 207] : null); out.boxUsed = box;
    const res = await comp.page.evaluate(async (Pd, P0, P1, box) => {
      const dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const Ls = (d, i) => { const Y = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; };
      const rows = [];
      for (let k = 0; k < Pd.length; k++) {
        const A = await dec(Pd[k]), B = await dec(P0[k]), C = await dec(P1[k]); const w = A.width, h = A.height;
        const x0 = Math.max(0, box ? box[0] : 0), y0 = Math.max(0, box ? box[1] : 0), x1 = Math.min(w - 1, box ? box[2] : w - 1), y1 = Math.min(h - 1, box ? box[3] : h - 1);
        let bakedSum = 0, bakedN2 = 0, liveSum = 0, liveN2 = 0, bakedMax = 0, liveMax = 0;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * w + x) * 4; const l0 = Ls(B.data, i); const b = Ls(A.data, i) - l0, l = Ls(C.data, i) - l0;
          if (b > 0) { bakedSum += b; if (b > 2) bakedN2++; if (b > bakedMax) bakedMax = b; } if (l > 0) { liveSum += l; if (l > 2) liveN2++; if (l > liveMax) liveMax = l; } }
        rows.push({ k, bakedSum: +bakedSum.toFixed(1), bakedN2, bakedMax: +bakedMax.toFixed(2), liveSum: +liveSum.toFixed(1), liveN2, liveMax: +liveMax.toFixed(2), ratioSum: bakedSum ? +(liveSum / bakedSum).toFixed(3) : null });
      }
      return rows;
    }, Pd, P0, P1, box);
    out.rows = res.map((r, i) => Object.assign({ T: PINS[i] }, r)); const tb = res.reduce((s, r) => s + r.bakedSum, 0), tl = res.reduce((s, r) => s + r.liveSum, 0);
    out.total = { bakedSum: +tb.toFixed(1), liveSum: +tl.toFixed(1), ratio: +(tl / tb).toFixed(3) }; console.log(JSON.stringify(out.total)); L.writeJson("amount-" + vp + (process.env.BOX ? "-vent" : "") + ".json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
