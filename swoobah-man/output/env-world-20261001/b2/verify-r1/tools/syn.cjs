/* verify-r1 A4/A7: MAX_TOTAL_EVENTS (24) boundary and planner cost with synthetic zones (clones of zone 1 served from assets/env-world/zone1/synK.json by interception; renamed pool ids; N copies of E1).
 * The engine is a COPY with timers around the global steps (window.__planMs = ownPools + transient window + capEvents + planZones). usage: node syn.cjs. Output ../syn.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const SRC = fs.readFileSync(path.join(L.WT, "js/envworld.js"), "utf8");
const rep = (s, a, b) => { if (s.indexOf(a) < 0) throw new Error("anchor missing " + a); return s.replace(a, () => b); };
let T = rep(SRC, "okZ = ownPools(okZ);", "window.__t0 = performance.now(); okZ = ownPools(okZ);"); T = rep(T, "okZ = planZones(okZ);", "okZ = planZones(okZ); window.__planMs = performance.now() - window.__t0;");
const z1 = JSON.parse(fs.readFileSync(path.join(L.WT, "assets/env-world/zone1/manifest.json"), "utf8")), idx = JSON.parse(fs.readFileSync(path.join(L.WT, "assets/env-world/zones.json"), "utf8"));
const J = (o) => ({ body: JSON.stringify(o), type: "application/json" });
function clone(k, nEv) { let s = JSON.stringify(z1); for (const [a, b] of [["P03", "P03s" + k], ["P10", "P10s" + k]]) s = s.split("\"" + a + "\"").join("\"" + b + "\""); const m = JSON.parse(s); m.zone = "zs" + k; const e0 = m.events[0]; m.events = []; for (let i = 0; i < nEv; i++) m.events.push(Object.assign(JSON.parse(JSON.stringify(e0)), { id: "E1_" + i, firstMs: 2300 + i * 977, periodMs: 9600 + i * 131 })); return m; }
const scen = { "today-z1-z2": [], "z1+z2+12+11=24": [12, 11], "z1+z2+12+12=25": [12, 12], "z1+z2+12+11+1=25": [12, 11, 1], "z1+z2+6x3=19": [6, 6, 6] };
const THR = (rate) => async (page) => { if (rate > 1) { const c = await page.createCDPSession(); await c.send("Emulation.setCPUThrottlingRate", { rate }); } };
(async () => {
  let browser; const out = { rows: [] };
  try {
    await L.startServer(); browser = await L.launch();
    for (const rate of [1, 4]) for (const [name, ns] of Object.entries(scen)) for (let rep_ = 0; rep_ < (name === "z1+z2+12+11=24" || name === "today-z1-z2" ? 3 : 1); rep_++) {
      const routes = {}, x = JSON.parse(JSON.stringify(idx)); ns.forEach((n, i) => { x.zones.push({ id: "zs" + i, manifest: "zone1/syn" + i + ".json" }); routes["assets/env-world/zone1/syn" + i + ".json"] = J(clone(i, n)); }); routes["assets/env-world/zones.json"] = J(x);
      const r = { rate, name, rep: rep_ };
      try {
        const { page, errs } = await L.open(browser, "desktop", "?env=new", { engine: T }, { routes, noEnvWait: true, preGoto: THR(rate) });
        for (let k = 0; k < 240; k++) { const s = await page.evaluate(() => { const c = window.SwoobahEnvWorld && window.SwoobahEnvWorld.census(); return c && (c.ready || c.failed); }); if (s) break; await L.sleep(500); }
        await L.sleep(500); Object.assign(r, await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { planMs: Math.round(window.__planMs * 10) / 10, ready: c.ready, failed: c.failed && String(c.failed).slice(0, 80), zones: c.zones.map((z) => z.id + ":" + z.ready + (z.failed ? ":" + String(z.failed).slice(0, 90) : "") + ":ev" + z.events.length), plannerEvents: c.planner && c.planner.events, starved: c.planner && c.planner.starved && c.planner.starved.length, totalMiB: c.totalMiB, notes: c.notes.slice(0, 3) }; }));
        r.pageErrors = errs.filter((e) => /^pageerror/.test(e)).length; await page.close();
      } catch (e) { r.exception = String(e.message).slice(0, 160); }
      out.rows.push(r); console.log(JSON.stringify(r)); L.writeJson("syn.json", out);
    }
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
