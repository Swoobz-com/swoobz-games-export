/* verify-r2: watchdog LOGIC in many states, on a COPY of the shipped engine with LOAD_STALL_MS 410000 changed to 4000 (interception; the worktree file is untouched). usage: node wdpatched.cjs [filter]. Output ../wdpatched.json
 * Per scenario: hung / slow requests via the request router (paused requests), the host load callback (counted), engine timers still pending, drop timing from the engine own message, final census. */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const SRC = fs.readFileSync(path.join(L.ENV, "b2", "run4", "source-snapshot", "envworld.2ae2f520.js"), "utf8"); const PATCHED = SRC.replace("var LOAD_STALL_MS = 410000;", "var LOAD_STALL_MS = 4000;"); if (PATCHED === SRC) throw new Error("patch not applied");
const OLDSRC = fs.readFileSync(path.join(L.ENV, "b2", "run3", "source-snapshot", "envworld.911f7ebe.js"), "utf8"); const OLDP = OLDSRC.replace("var LOAD_STALL_MS = 380000;", "var LOAD_STALL_MS = 4000;"); if (OLDP === OLDSRC) throw new Error("old patch not applied");
const THROW = (x) => x.replace("function buildSprites(done, failed, progress) {", "function buildSprites(done, failed, progress) { throw new Error(\"inject-sprites\");"); const OUT = path.join(L.VV, "wdpatched-ctl-2ae2f520.json"); const E = "assets/env-world/"; const Z2IMG = E + "zone2/";
const HOOK = () => { let v; window.__cb = []; Object.defineProperty(window, "SwoobahEnvWorld", { configurable: true, get() { return v; }, set(x) { v = x; if (x && x.load) { const l = x.load; x.load = function (cb) { return l.call(this, function (ok) { window.__cb.push([Math.round(performance.now()), ok]); return cb && cb.apply(this, arguments); }); }; } } });
  window.__tm = { live: new Set(), total: 0 }; const st = window.setTimeout, ct = window.clearTimeout; window.setTimeout = function (fn, ms) { const a = Array.prototype.slice.call(arguments, 2); if (!/envworld\.js/.test(String(new Error().stack))) return st.apply(this, [fn, ms].concat(a)); const id = st.apply(this, [function () { window.__tm.live.delete(id); return fn.apply(this, arguments); }, ms].concat(a)); window.__tm.live.add(id); window.__tm.total++; return id; };
  window.clearTimeout = function (id) { window.__tm.live.delete(id); return ct.call(this, id); }; };
const H = "hang"; let ser = 0;
const SC = [
  { n: "S1-index-hang", f: (u) => (u === E + "zones.json" ? H : null), exp: { env: "failclosed", cbs: [false] } },
  { n: "S2-z1-manifest-hang", f: (u) => (u === E + "zone1/manifest.json" ? H : null), exp: { env: "ready", ready: ["zone2"], dropped: ["zone1"], cbs: [true] } },
  { n: "S3-both-manifests-hang", f: (u) => (u === E + "zone1/manifest.json" || u === E + "zone2/manifest.json" ? H : null), exp: { env: "failclosed", cbs: [false] } },
  { n: "S4-z2-images-hang", f: (u) => (u.indexOf(Z2IMG) === 0 && !/manifest/.test(u) ? H : null), exp: { env: "ready", ready: ["zone1"], dropped: ["zone2"], cbs: [true] } },
  { n: "S5-z2-serial-slow-progress", f: (u) => (u.indexOf(Z2IMG) === 0 && !/manifest/.test(u) ? 1500 * (++ser) : null), exp: { env: "ready", ready: ["zone1", "zone2"], dropped: [], cbs: [true] } },
  { n: "S6-z2-one-image-hangs", f: (u) => (u === Z2IMG + "masks/P05.png" ? H : null), exp: { env: "ready", ready: ["zone1"], dropped: ["zone2"], cbs: [true] } },
  { n: "S7-z1-one-frame-hangs", f: (u) => (u === E + "zone1/layers/SN1-frames/frame_05.png" ? H : null), exp: { env: "ready", ready: ["zone2"], dropped: ["zone1"], cbs: [true] } },
  { n: "S9-sprites-sync-throw", mut: THROW, f: () => null, exp: { env: "failclosed", cbs: [false] } },
  { n: "S9old-sprites-sync-throw-911f7ebe", old: true, mut: THROW, f: () => null, exp: { env: "failclosed", cbs: [false] } },
  { n: "S8-z2-manifest-slow", f: (u) => (u === E + "zone2/manifest.json" ? 2500 : null), exp: { env: "ready", ready: ["zone1", "zone2"], dropped: [], cbs: [true] } }];
(async () => {
  let b; const out = { patched: "LOAD_STALL_MS=4000, tick 250 ms, window 4000-4250 ms", scen: [] }; const re = process.argv[2] ? new RegExp(process.argv[2]) : null;
  try {
    await L.startServer(); b = await L.launch();
    for (const sc of SC) {
      if (re && !re.test(sc.n)) continue; ser = 0; const r = { name: sc.n }; const page = await b.newPage(); await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 }); const errs = [], drops = []; const t0 = Date.now();
      page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") { const tx = m.text(); errs.push(tx.slice(0, 140)); if (/timed out/.test(tx)) drops.push([Date.now() - t0, tx.slice(0, 200)]); } });
      const cdp = await page.target().createCDPSession(); await cdp.send("Network.enable"); const rq = new Map(); cdp.on("Network.requestWillBeSent", (e) => { if (e.request.url.indexOf("env-world") >= 0) rq.set(e.requestId, { u: e.request.url, t: Date.now() - t0 }); });
      cdp.on("Network.loadingFinished", (e) => { const q = rq.get(e.requestId); if (q) q.end = "fin"; }); cdp.on("Network.loadingFailed", (e) => { const q = rq.get(e.requestId); if (q) q.end = "fail:" + e.errorText; });
      await page.setRequestInterception(true); page.on("request", async (q) => { const u = q.url().split("?")[0].replace(L.BASE, ""); if (u === "js/envworld.js") return q.respond({ status: 200, contentType: "text/javascript", body: (function () { var e = sc.old ? OLDP : PATCHED; return sc.mut ? sc.mut(e) : e; })() }); const a = sc.f(u); if (a === H) { await new Promise(() => {}); return; } if (typeof a === "number") await L.sleep(a); try { await q.continue(); } catch (e) {} });
      await page.evaluateOnNewDocument(HOOK); page.goto(L.BASE + "boardxl.html?env=new", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
      try { await page.waitForFunction("window.SwoobahEnvWorld && window.SwoobahEnvWorld.census && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 40000, polling: 100 }); r.settledAtMs = Date.now() - t0; } catch (e) { r.settledAtMs = null; }
      await L.sleep(1500);
      r.st = await page.evaluate(() => { const E = window.SwoobahEnvWorld; if (!E || !E.census) return null; const c = E.census(); return { ready: c.ready, failed: c.failed && String(c.failed).slice(0, 150), settled: c.settled, inflight: c.inflight, notes: c.notes, zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, joinMs: z.joinMs, failed: z.failed && String(z.failed).slice(0, 150), fin: z.finished, inflight: z.inflight })), z2surf: c.surfaces.filter((s) => s.id.indexOf("zone2:") === 0).length, z1surf: c.surfaces.filter((s) => s.id.indexOf("zone1:") === 0).length, total: c.totalBytes }; });
      r.cbs = await page.evaluate(() => window.__cb); r.liveTimers = await page.evaluate(() => window.__tm.live.size); r.timersTotal = await page.evaluate(() => window.__tm.total); r.drops = drops;
      const rs = [...rq.values()]; r.cdpPending = rs.filter((q) => !q.end).length; r.cdpEnds = rs.reduce((o, q) => { const k = q.end || "pending"; o[k] = (o[k] || 0) + 1; return o; }, {}); r.pageErrs = errs.filter((e) => !/favicon|Failed to load resource|EnvWorld: (zone|could not)/.test(e)).slice(0, 4);
      const x = sc.exp, st = r.st, bad = []; if (!st) bad.push("no engine"); else {
        if (x.env === "failclosed") { if (st.ready || !st.failed || st.zones.some((z) => z.ready)) bad.push("not failed closed"); } else { if (!st.ready) bad.push("env not ready"); (x.ready || []).forEach((id) => { const z = st.zones.find((q) => q.id === id); if (!z || !z.ready) bad.push(id + " not ready"); }); (x.dropped || []).forEach((id) => { const z = st.zones.find((q) => q.id === id); if (!z || z.ready || !z.failed) bad.push(id + " not dropped"); }); if (st.settled !== true) bad.push("not settled"); }
        if (st.inflight !== undefined && st.inflight !== 0) bad.push("census inflight " + st.inflight); }
      if (JSON.stringify((r.cbs || []).map((c) => c[1])) !== JSON.stringify(x.cbs)) bad.push("host callbacks " + JSON.stringify(r.cbs)); if (r.liveTimers !== 0) bad.push("engine timers still pending: " + r.liveTimers); if (r.pageErrs.length) bad.push("page errors");
      r.bad = bad; r.ok = !bad.length; out.scen.push(r); console.log(sc.n, r.ok ? "ok" : "BAD " + JSON.stringify(bad), "settledAt", r.settledAtMs, "drops", JSON.stringify(drops.map((d) => d[0] + "ms:" + (/(\d+) ms measured/.exec(d[1]) || [])[1])), "cbs", JSON.stringify(r.cbs), "cdp", JSON.stringify(r.cdpEnds)); await page.close(); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
