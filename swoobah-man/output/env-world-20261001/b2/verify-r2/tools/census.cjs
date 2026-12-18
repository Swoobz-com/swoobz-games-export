/* verify-r2 acceptance 5 (F4): the memory census with the steam cut canvas. usage: node census.cjs desktop|phone [old]  (old = the 911f7ebe snapshot engine as control)
 * Sweeps the env clock 0-12 s in 500 ms pins (plus 4 s live, plus 3 phone cameras), reads census() after every step, keeps the peak. Output ../census-<vp>-<arm>.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const vp = process.argv[2] || "desktop", old = process.argv[3] === "old"; const OUT = path.join(L.VV, "census-" + vp + "-" + (old ? "911f7ebe" : "2ae2f520") + ".json");
const OLD = path.join(L.ENV, "b2", "run3", "source-snapshot", "envworld.911f7ebe.js");
const SNAP = () => { const c = window.SwoobahEnvWorld.census(); const sc = c.surfaces.filter((s) => s.kind === "steam-cut"); return { total: c.totalBytes, mib: c.totalMiB, n: c.surfaces.length, cut: sc.map((s) => [s.id, s.w, s.h, s.bytes]), byKind: c.byKindMiB }; };
(async () => {
  let browser; const out = { vp, arm: old ? "911f7ebe" : "2ae2f520", steps: [] };
  try {
    await L.startServer(); browser = await L.launch(); const arm = old ? { engine: fs.readFileSync(OLD, "utf8") } : "v7";
    const { page, errs } = await L.open(browser, vp, "?env=new", arm, {}); await L.settle(page, vp);
    const snap = async (tag) => { const s = await page.evaluate(SNAP); s.tag = tag; out.steps.push(s); return s; };
    await snap("settled-pinned"); await page.evaluate(() => { window.SwoobahXLPlay.__setManual(false); }); await L.sleep(4000); await snap("live-4s");
    await page.evaluate(() => { window.SwoobahXLPlay.__setManual(true); window.SwoobahXLPlay.__ghostsVisible(false); });
    const cams = vp === "phone" ? [[55, 3], [24, 2], [13, 2], [55, 3]] : [null];
    for (const cam of cams) {
      if (cam) await page.evaluate((c) => { window.SwoobahXLPlay.__placeAt(c[0], c[1]); window.pinDrift(1234); }, cam);
      for (let T = 0; T <= 12000; T += 500) { await page.evaluate((T) => { window.__envPin(T); window.pinDrift(1234); }, T); await L.sleep(60); await L.quiet(page); if (T % 2000 === 0) await snap("cam" + (cam ? cam.join(",") : "-") + "@" + T); }
      await snap("cam" + (cam ? cam.join(",") : "-") + "-end");
    }
    out.peakTotal = Math.max.apply(null, out.steps.map((s) => s.total)); out.peakMiB = Math.round(out.peakTotal / 1048576 * 1000) / 1000; out.final = out.steps[out.steps.length - 1];
    out.maxCutBytes = Math.max.apply(null, out.steps.map((s) => s.cut.reduce((n, c) => n + c[3], 0)));
    out.state = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, settled: c.settled, zones: c.zones.map((z) => z.id + ":" + z.ready), groupCanvas: c.surfaces.filter((s) => /group:steam|steam-cut|group-out:steam/.test(s.id)).map((s) => [s.id, s.kind, s.w, s.h, s.bytes]), notes: c.notes }; });
    out.errs = errs.filter((e) => !/favicon|Failed to load resource/.test(e)).slice(0, 5); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    console.log(vp, out.arm, "peak MiB", out.peakMiB, "final MiB", out.final.mib, "cut bytes max", out.maxCutBytes, "cut", JSON.stringify(out.final.cut), "zones", out.state.zones.join(","), "errs", out.errs.length);
  } finally { if (browser) await browser.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
