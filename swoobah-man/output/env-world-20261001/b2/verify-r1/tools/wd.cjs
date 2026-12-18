/* verify-r1 A4 load watchdog LOGIC with a COPY of the engine whose LOAD_STALL_MS is 4000 (served by interception; the worktree file is untouched), hangs/delays by interception.
 * usage: node wd.cjs. Output ../wd.json. The REAL 380000 window is tested apart in stall-real.cjs. */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const SRC = fs.readFileSync(path.join(L.WT, "js/envworld.js"), "utf8"); const PATCHED = SRC.replace("var LOAD_STALL_MS = 380000;", "var LOAD_STALL_MS = 4000;"); if (PATCHED === SRC) throw new Error("patch not applied");
const never = () => new Promise(() => {}), sleep = L.sleep, Z2 = "assets/env-world/zone2/";
const sets = {
  "W1-hang-zones-json": { router: async (u) => { if (u === "assets/env-world/zones.json") await never(); }, exp: "failclosed-timeout", pix: "D" },
  "W2-hang-z2-manifest": { router: async (u) => { if (u === Z2 + "manifest.json") await never(); }, exp: "z2-dropped-timeout", pix: "N" },
  "W3-hang-z2-mask-P05": { router: async (u) => { if (u === Z2 + "masks/P05.png") await never(); }, exp: "z2-dropped-timeout", pix: "N" },
  "W4-slow-but-progressing": { router: async (u) => { const d = { "layers/S01.png": 3000, "clean/S01-under.png": 6000, "clean/ST1-wall.png": 9000, "masks/P04.png": 12000, "masks/P02.png": 13500, "masks/P05.png": 15000 }[u.replace(Z2, "")]; if (u.indexOf(Z2) === 0 && d) await sleep(d); }, exp: "all-ready", pix: "B" },
  "W5-late-after-drop": { router: async (u) => { if (u === Z2 + "manifest.json") { await sleep(16000); } }, exp: "z2-dropped-timeout", pix: "N" },
  "W6-ctl-no-hang-patched": { router: async () => {}, exp: "all-ready", pix: "B" }
};
(async () => {
  let browser; const out = { cases: {} };
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser); const F = {}, PINS = [4200, 24382];
    const fr = async (page, vp) => { await L.settle(page, vp); const o = []; for (const T of PINS) o.push(await L.pinShot(page, T)); return o; };
    { const { page } = await L.open(browser, "desktop", "", "v7", {}); F.D = await fr(page, "desktop"); await page.close(); }
    { const { page } = await L.open(browser, "desktop", "?env=new", "v7", { routes: { [Z2 + "manifest.json"]: { status: 404, body: "", type: "text/plain" } } }); F.N = await fr(page, "desktop"); await page.close(); }
    { const { page } = await L.open(browser, "desktop", "?env=new", "v7", {}); F.B = await fr(page, "desktop"); await page.close(); }
    for (const [name, cs] of Object.entries(sets)) {
      const t0 = Date.now(), r = { name, exp: cs.exp };
      const { page, errs } = await L.open(browser, "desktop", "?env=new", { engine: PATCHED }, { router: cs.router, noEnvWait: true, early: false }).catch((e) => ({ page: null, errs: [String(e.message)] }));
      if (!page) { r.exception = errs; out.cases[name] = r; continue; }
      let t = null; for (let k = 0; k < 120; k++) { const s = await page.evaluate(() => { const E = window.SwoobahEnvWorld; if (!E) return null; const c = E.census(); return { ready: c.ready, failed: c.failed, zones: c.zones.map((z) => z.id + ":" + z.ready + ":" + String(z.failed || "").slice(0, 90)) }; }); if (s && (s.ready || s.failed)) { t = s; r.settledAfterMs = Date.now() - t0; break; } await sleep(500); }
      r.state = t; r.tag = !t ? "never-settled" : (t.failed ? (/timed out/.test(t.failed) ? "failclosed-timeout" : "failclosed") : (t.zones.every((z) => /:true/.test(z)) ? "all-ready" : (t.zones.some((z) => /zone2:false:.*timed out/.test(z)) ? "z2-dropped-timeout" : "z2-dropped-other")));
      if (cs.exp === "z2-dropped-timeout" && name.indexOf("W5") === 0) { await sleep(14000); r.after = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, zones: c.zones.map((z) => z.id + ":" + z.ready), surfaces: c.surfaces.filter((s) => /zone2/.test(s.id)).length }; }); }
      const f = await fr(page, "desktop"); r.pix = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(F[cs.pix][i], f[i]); r.pix.push({ vs: cs.pix, pin: PINS[i], diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max) }); }
      r.errs = errs.filter((e) => !/Failed to load resource/.test(e)).slice(0, 4); r.ok = r.tag === cs.exp; out.cases[name] = r; console.log(name, r.tag, "exp", cs.exp, r.ok ? "ok" : "BAD", "after", r.settledAfterMs, "ms pix", JSON.stringify(r.pix.map((p) => p.diffPx)), "errs", r.errs.length, JSON.stringify(r.after || ""));
      await page.close();
    }
    L.writeJson("wd.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
