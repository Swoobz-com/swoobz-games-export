/* verify-r1: W5 (late manifest after a watchdog drop) showed ~1,060 px vs the zone-2-404 reference. Is that the late arrival, or only the 14 s the page sat before the frames? Arms, all frames at pins 4200/24382 vs N captured at once:
 * N-wait (zone 2 = 404, then 14 s idle), HANG-wait (patched 4 s window, manifest never answers, 14 s idle), LATE-wait (as W5), LATE-nowait (late manifest at 16 s but frames taken at once after the drop). Output ../w5b.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const SRC = fs.readFileSync(path.join(L.WT, "js/envworld.js"), "utf8"); const P4 = SRC.replace("var LOAD_STALL_MS = 380000;", "var LOAD_STALL_MS = 4000;"); if (P4 === SRC) throw new Error("patch");
const Z2M = "assets/env-world/zone2/manifest.json", never = () => new Promise(() => {}), N404 = { [Z2M]: { status: 404, body: "", type: "text/plain" } };
(async () => {
  let browser; const out = {}; const PINS = [4200, 24382];
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser); let F = {};
    const arms = [["N-ref", SRC, { routes: N404 }, 0], ["N-wait", SRC, { routes: N404 }, 14], ["HANG-wait", P4, { router: async (u) => { if (u === Z2M) await never(); } }, 14], ["LATE-wait", P4, { router: async (u) => { if (u === Z2M) await L.sleep(16000); } }, 22], ["LATE-nowait", P4, { router: async (u) => { if (u === Z2M) await L.sleep(16000); } }, 0], ["N-ref2", SRC, { routes: N404 }, 0]];
    for (const [name, eng, extra, waitS] of arms) {
      const { page, errs } = await L.open(browser, "desktop", "?env=new", { engine: eng }, Object.assign({ noEnvWait: true }, extra));
      for (let k = 0; k < 90; k++) { const s = await page.evaluate(() => { const c = window.SwoobahEnvWorld && window.SwoobahEnvWorld.census(); return c && (c.ready || c.failed); }); if (s) break; await L.sleep(500); }
      if (waitS) for (let k = 0; k < waitS; k++) await L.sleep(1000);
      await L.settle(page, "desktop"); F[name] = []; for (const T of PINS) F[name].push(await L.pinShot(page, T));
      out[name] = { state: await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return c.zones.map((z) => z.id + ":" + z.ready); }), errs: errs.filter((e) => !/Failed to load resource/.test(e)).length }; await page.close(); console.log("captured", name);
    }
    for (const k of Object.keys(F)) if (k !== "N-ref") { out[k].vsNref = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(F["N-ref"][i], F[k][i]); out[k].vsNref.push(q.total); } }
    console.log(JSON.stringify(out)); L.writeJson("w5b.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
