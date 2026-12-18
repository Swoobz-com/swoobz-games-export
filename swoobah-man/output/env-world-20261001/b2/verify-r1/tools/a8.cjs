/* verify-r1 A8: the flaky flowMotionVisibleAndControl check of the maker (whole-canvas hash, fixed sleeps). Repeat the check body in fresh pages, zone 2 = 404 (the failing arm) / present / zone-2-404 at CPU 4x,
 * with the maker's fixed-sleep pin ("fixed") and with the quiet-wait pin (staleFrame, "quiet"). A failure is classified: flowOnSame (f1==f2) or flowOffDiffer (g1!=g2), with the pixel diff of the differing pair.
 * usage: node a8.cjs [reps=16]. Output ../a8.json */
const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs"); const crypto = require("crypto");
const REPS = Number(process.argv[2] || 16), sleep = L.sleep, md5 = (u) => crypto.createHash("md5").update(u).digest("hex").slice(0, 10);
const Z2_404 = { "assets/env-world/zone2/manifest.json": { status: 404, body: "", type: "text/plain" } };
const shot = (page) => page.evaluate("document.getElementById(\"screen\").toDataURL(\"image/png\")");
const atFixed = async (page, T) => { await page.evaluate("window.__envPin(" + T + ")"); for (let k = 0; k < 4; k++) { await sleep(90); await page.evaluate("window.pinDrift(1234)"); } await sleep(150); return shot(page); };
const atQuiet = async (page, T) => L.pinShot(page, T);
const OFF = ["events", "steam", "stones", "plants", "bubbles", "oldAmbience"], ALL = ["flow"].concat(OFF);
(async () => {
  let browser; const out = { reps: REPS, arms: {} };
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser);
    const arms = [["z2off", Z2_404, 1], ["z2on", {}, 1], ["z2off-cpu4", Z2_404, 4]];
    for (const [name, routes, rate] of arms) {
      const { page } = await L.open(browser, "desktop", "?env=new", "v7", { routes }); await L.settle(page, "desktop");
      if (rate > 1) { const cdp = await page.createCDPSession(); await cdp.send("Emulation.setCPUThrottlingRate", { rate }); }
      const res = { fixed: { runs: 0, fail: 0, flowOnSame: 0, flowOffDiffer: 0, diffs: [] }, quiet: { runs: 0, fail: 0, flowOnSame: 0, flowOffDiffer: 0, diffs: [] } };
      for (const [mode, at] of [["fixed", atFixed], ["quiet", atQuiet]]) for (let i = 0; i < REPS; i++) {
        for (const k of OFF) await page.evaluate("window.SwoobahEnvWorld.setOpt(\"" + k + "\", false)");
        const f1 = await at(page, 7000), f2 = await at(page, 9500); await page.evaluate("window.SwoobahEnvWorld.setOpt(\"flow\", false)"); const g1 = await at(page, 7000), g2 = await at(page, 9500);
        for (const k of ALL) await page.evaluate("window.SwoobahEnvWorld.setOpt(\"" + k + "\", true)");
        const r = res[mode]; r.runs++; const flowOnSame = md5(f1) === md5(f2), flowOffDiffer = md5(g1) !== md5(g2);
        if (flowOnSame || flowOffDiffer) { r.fail++; if (flowOnSame) r.flowOnSame++; if (flowOffDiffer) { r.flowOffDiffer++; const q = await cmp(g1, g2); if (r.diffs.length < 4) r.diffs.push({ rep: i, diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max), bbox: q.outside.bbox || q.reachRing.bbox || q.box.bbox }); } }
      }
      out.arms[name] = res; console.log(name, JSON.stringify({ fixed: [res.fixed.fail, res.fixed.runs, res.fixed.flowOnSame, res.fixed.flowOffDiffer], quiet: [res.quiet.fail, res.quiet.runs, res.quiet.flowOnSame, res.quiet.flowOffDiffer], diffs: res.fixed.diffs.concat(res.quiet.diffs) })); await page.close();
    }
    L.writeJson("a8.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
