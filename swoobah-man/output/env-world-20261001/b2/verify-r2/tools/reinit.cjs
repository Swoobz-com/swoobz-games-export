/* verify-r2: repeated init. After a healthy load (settled), call SwoobahEnvWorld.load() a second time (the host never does; this probes what the diff newly changes). Same on the 911f7ebe snapshot as control.
 * usage: node reinit.cjs. Output ../reinit.json: zones / surfaces / notes / page errors / engine timers before and after, per arm. */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const OLD = fs.readFileSync(path.join(L.ENV, "b2", "run3", "source-snapshot", "envworld.911f7ebe.js"), "utf8");
const TM = () => { window.__tm = { live: new Set() }; const st = window.setTimeout, ct = window.clearTimeout; window.setTimeout = function (fn, ms) { const a = Array.prototype.slice.call(arguments, 2); if (!/envworld\.js/.test(String(new Error().stack))) return st.apply(this, [fn, ms].concat(a)); const id = st.apply(this, [function () { window.__tm.live.delete(id); return fn.apply(this, arguments); }, ms].concat(a)); window.__tm.live.add(id); return id; }; window.clearTimeout = function (id) { window.__tm.live.delete(id); return ct.call(this, id); }; };
const ST = () => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, settled: c.settled, nZones: c.zones.length, zones: c.zones.map((z) => z.id + ":" + z.ready), nSurf: c.surfaces.length, notes: c.notes.length, live: window.__tm.live.size, bytes: c.totalBytes }; };
(async () => {
  let b; const out = {};
  try {
    await L.startServer(); b = await L.launch();
    for (const [nm, arm] of [["new", "v7"], ["old911", { engine: OLD }]]) {
      const { page, errs } = await L.open(b, "desktop", "?env=new", arm, { onNewDoc: TM }); const before = await page.evaluate(ST);
      await page.evaluate(() => { window.__cb2 = []; try { window.SwoobahEnvWorld.load(function (ok) { window.__cb2.push(ok); }); } catch (e) { window.__cb2.push("THROW " + e.message); } }); await L.sleep(9000);
      const after = await page.evaluate(ST); const cb2 = await page.evaluate(() => window.__cb2); out[nm] = { before, after, cb2, errs: errs.filter((e) => !/favicon|Failed to load resource/.test(e)).slice(0, 6) }; console.log(nm, JSON.stringify(out[nm]).slice(0, 700)); await page.close();
    }
    fs.writeFileSync(path.join(L.VV, "reinit.json"), JSON.stringify(out, null, 1));
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
