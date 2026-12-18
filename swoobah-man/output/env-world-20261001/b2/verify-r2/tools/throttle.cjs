/* verify-r2 acceptance 3: slow phone = phone viewport + CDP CPU 4x + Slow 4G (562.5 ms, 180000 B/s down, 84375 B/s up), both zones healthy, SHIPPED window. usage: K=<loads> node throttle.cjs [old]
 * Records: engine state at settle, engine per-zone longest gap (census wd.maxGapMs), an independent per-zone gap from CDP Network events (manifest send, every env request end), console drops, page errors. Output ../throttle<suffix>.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const old = process.argv[2] === "old"; const OLD = path.join(L.ENV, "b2", "run3", "source-snapshot", "envworld.911f7ebe.js"); const K = +(process.env.K || 1); const OUT = path.join(L.VV, "throttle" + (old ? "-911f7ebe" : "") + ".json");
(async () => {
  let b; const out = { cond: { cpu: 4, latencyMs: 562.5, down: 180000, up: 84375 }, arm: old ? "911f7ebe" : "2ae2f520", loads: [] };
  try {
    await L.startServer(); b = await L.launch(); const arm = old ? { engine: fs.readFileSync(OLD, "utf8") } : "v7";
    for (let k = 0; k < K; k++) {
      const ev = []; let t0 = 0; const drops = [];
      const pre = async (page) => { page.setDefaultNavigationTimeout(0); page.setDefaultTimeout(0); page.on("console", (m) => { if (m.type() === "error" && /timed out|could not load/.test(m.text())) drops.push(m.text().slice(0, 200)); });
        const c = await page.target().createCDPSession(); await c.send("Network.enable"); await c.send("Network.emulateNetworkConditions", { offline: false, latency: 562.5, downloadThroughput: 180000, uploadThroughput: 84375 }); await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        const m = new Map(); c.on("Network.requestWillBeSent", (e) => { if (/env-world|board-plate/.test(e.request.url)) { m.set(e.requestId, e.request.url); ev.push([Date.now() - t0, "send", e.request.url.replace(/^.*?(assets\/env-world\/|characterpacman\/)/, "")]); } });
        c.on("Network.loadingFinished", (e) => { if (m.has(e.requestId)) ev.push([Date.now() - t0, "end", m.get(e.requestId).replace(/^.*?(assets\/env-world\/|characterpacman\/)/, "")]); }); c.on("Network.loadingFailed", (e) => { if (m.has(e.requestId)) ev.push([Date.now() - t0, "FAIL:" + e.errorText, m.get(e.requestId).replace(/^.*?(assets\/env-world\/|characterpacman\/)/, "")]); }); };
      t0 = Date.now(); const { page, errs, reqs } = await L.open(b, "phone", "?env=new", arm, { preGoto: pre, early: true });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return (c.ready && (c.settled === undefined || c.settled)) || !!c.failed;})()", { timeout: 600000, polling: 2000 });
      const tDone = Date.now() - t0;
      const r = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, settled: c.settled, loadMs: c.loadMs, settleMs: c.settleMs, inflight: c.inflight, notes: c.notes.slice(0, 12), zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, joinMs: z.joinMs, failed: z.failed, wd: z.wd })) }; });
      const gap = {}; for (const z of ["zone1", "zone2"]) { const e = ev.filter((x) => x[2].indexOf(z + "/") === 0 && (x[1] === "end" || (x[1] === "send" && /manifest/.test(x[2])))).map((x) => x[0]).sort((a, b2) => a - b2); let g = 0, at = 0; for (let i = 1; i < e.length; i++) if (e[i] - e[i - 1] > g) { g = e[i] - e[i - 1]; at = e[i - 1]; } gap[z] = { n: e.length, firstMs: e[0], lastMs: e[e.length - 1], maxGapMs: g, gapStartedAtMs: at }; }
      out.loads.push(Object.assign(r, { wallToSettledMs: tDone, cdpGapByZone: gap, drops, nEv: ev.length, errs: errs.filter((e) => !/favicon|Failed to load resource/.test(e)).slice(0, 5), nReq: reqs.length }));
      console.log("throttle", k, JSON.stringify(Object.assign({}, r, { notes: r.notes.length })).slice(0, 700), JSON.stringify(gap)); await page.close(); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
