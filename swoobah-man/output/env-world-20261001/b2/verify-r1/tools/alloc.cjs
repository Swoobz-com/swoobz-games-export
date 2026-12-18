/* verify-r1 A6/A7 "v6 bytes-per-frame count": JS bytes allocated per rAF frame, CDP sampling heap profiler (minor + major GC objects included), live page, 12 s, arms D (no env) / v6 / HEAD M1 / B2 zone2=404 / B2 full.
 * usage: node alloc.cjs [rounds=2]. Output ../alloc.json. Sampled estimate: compare arms, do not read it as exact. */
const L = require("./vlib.cjs"); const rounds = Number(process.argv[2] || 2);
const Z2_404 = { "assets/env-world/zone2/manifest.json": { status: 404, body: "", type: "text/plain" } };
const HZ = require("fs").readFileSync(require("path").join(L.VV, "baseline/zones.m1.json"), "utf8");
const ARMS = { D: ["", "v7", {}], V6: ["?env=new", "v6", {}], M1: ["?env=new", { engine: L.M1SRC }, { routes: { "assets/env-world/zones.json": { body: HZ, type: "application/json" } } }], B2_z2off: ["?env=new", "v7", { routes: Z2_404 }], B2_full: ["?env=new", "v7", {}] };
const COUNT = (ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); });
function total(node) { let s = node.selfSize || 0; for (const c of node.children || []) s += total(c); return s; }
(async () => {
  let browser; const out = { rounds: [] };
  try {
    await L.startServer(); browser = await L.launch();
    for (let r = 0; r < rounds; r++) { const row = {}; for (const [name, [q, arm, extra]] of Object.entries(ARMS)) {
      const { page } = await L.open(browser, "desktop", q, arm, extra); await page.waitForFunction("window.SwoobahXLPlay.__artReady().all", { timeout: 120000 }); await L.sleep(2500);
      const cdp = await page.createCDPSession(); await cdp.send("HeapProfiler.enable"); await cdp.send("HeapProfiler.startSampling", { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
      const frames = await page.evaluate(COUNT, 12000); const prof = await cdp.send("HeapProfiler.stopSampling"); const bytes = total(prof.profile.head);
      row[name] = { frames, bytes, bytesPerFrame: Math.round(bytes / frames) }; await cdp.send("HeapProfiler.disable"); await page.close(); console.log("round", r, name, JSON.stringify(row[name])); }
      out.rounds.push(row); }
    L.writeJson("alloc.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
