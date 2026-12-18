/* verify-r1 A7: live frame intervals (own rAF sampler) default vs env zone 1 only vs env zones 1+2, CPU throttle 1x/4x, plus process-tree private working set per arm (fresh browser per arm).
 * usage: node perf.cjs <desktop|phone> <round> ; arms rotate with the round. Output ../perf-<vp>-r<round>.json. Timing numbers are labelled NOISY (shared PC). */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), PM = require("./procmem.cjs");
const vp = process.argv[2] || "desktop", round = Number(process.argv[3] || 1), MS = Number(process.argv[4] || 8000);
const Z2_404 = { "assets/env-world/zone2/manifest.json": { status: 404, body: "", type: "application/json" } };
const ARMS = { D: ["", {}], Z1: ["?env=new", { routes: Z2_404 }], FULL: ["?env=new", {}] };
const order = ["D", "Z1", "FULL"]; for (let i = 0; i < round - 1; i++) order.push(order.shift());
const sampler = (ms) => new Promise((res) => { const a = []; let last = performance.now(), t0 = last; const f = (t) => { a.push(t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else res(a); }; requestAnimationFrame(f); });
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))] * 100) / 100; };
const stat = (a) => { a = a.slice(2); return { n: a.length, fps: Math.round(1000 / (a.reduce((s, x) => s + x, 0) / a.length) * 10) / 10, p50: q(a, 0.5), p95: q(a, 0.95), p99: q(a, 0.99), max: Math.round(Math.max(...a) * 10) / 10, over25: a.filter((x) => x > 25).length, over40: a.filter((x) => x > 40).length }; };
(async () => {
  const out = { vp, round, order, note: "NOISY: shared PC, not quiet; read counts and the env-own drawMs, not single timings", arms: {} };
  for (const name of order) {
    const [qs, extra] = ARMS[name]; let browser;
    try {
      await L.startServer(); browser = await L.launch();
      const { page, errs } = await L.open(browser, vp, qs, "v7", extra);
      await page.waitForFunction("window.SwoobahXLPlay.__artReady().all", { timeout: 120000 }); await L.sleep(1500);
      if (vp === "phone") await page.evaluate(() => { try { window.SwoobahXLPlay.__placeAt(24, 2); } catch (e) {} });
      await L.sleep(6000);
      const mem = PM.tree(browser.process().pid);
      const info = await page.evaluate(() => { const E = window.SwoobahEnvWorld; const c = E && E.census(); return { jsHeapMiB: window.performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null, envMiB: c ? c.totalMiB : null, byKindMiB: c ? c.byKindMiB : null, groups: c ? c.surfaces.filter((q) => /group:/.test(q.id)).map((q) => q.id + ":" + q.w + "x" + q.h) : null, zones: c ? c.zones.map((z) => z.id + ":" + z.ready + ":cache" + z.cacheBuilt) : null, cacheBuilds: c ? c.cacheBuilds : null, evictions: c ? c.evictions : null, canvas: [document.getElementById("screen").width, document.getElementById("screen").height], mode: window.__envMode() }; });
      const cdp = await page.createCDPSession(); const res = { mem, info, errs: errs.filter((e) => !/Failed to load resource/.test(e)).length, fr: {} };
      for (const rate of [1, 4]) {
        await cdp.send("Emulation.setCPUThrottlingRate", { rate }); await L.sleep(1500);
        await page.evaluate(() => { if (window.SwoobahEnvWorld) window.SwoobahEnvWorld.resetLogs(); });
        const a = await page.evaluate(sampler, MS); res.fr["x" + rate] = stat(a);
        res.fr["x" + rate].envDrawMs = await page.evaluate(() => { const E = window.SwoobahEnvWorld; return E ? E.census().drawMs : null; });
      }
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }); out.arms[name] = res;
      console.log(vp, "r" + round, name, JSON.stringify({ fps1: res.fr.x1.fps, p95_1: res.fr.x1.p95, fps4: res.fr.x4.fps, p95_4: res.fr.x4.p95, privMiB: mem.privMiB, envMiB: info.envMiB, errs: res.errs }));
      await page.close();
    } finally { if (browser) await browser.close(); }
  }
  fs.writeFileSync(path.join(L.VV, "perf-" + vp + "-r" + round + ".json"), JSON.stringify(out, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
