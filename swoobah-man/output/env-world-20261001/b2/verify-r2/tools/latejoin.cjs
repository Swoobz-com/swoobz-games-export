/* verify-r2 races: zones that arrive after env-ready / out of index order. usage: node latejoin.cjs [old]. Variants via request delays (puppeteer router): A none, B zone2 manifest +6 s (joins after ready), C zone1 manifest +6 s (lower index late: re-plans zone 2 already on screen),
 * D zone1 +6 s and zone2 images +3 s. Per variant: join timeline, final planner/census state vs A, pinned frames vs A, frame-time hitch around each join, engine setTimeout still pending after settle, console messages. Output ../latejoin<suffix>.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const old = process.argv[2] === "old"; const OLD = path.join(L.ENV, "b2", "run3", "source-snapshot", "envworld.911f7ebe.js"); const OUT = path.join(L.VV, "latejoin" + (old ? "-911f7ebe" : "") + ".json"); const PINS = [1500, 4200, 9000, 15000, 24382];
const HOOK = () => { window.__fl = []; let last = performance.now(); (function f() { const t = performance.now(); const E = window.SwoobahEnvWorld; let rc = -1; if (E) { try { rc = E.census().zones.filter((z) => z.ready).length; } catch (e) {} } window.__fl.push([Math.round(t), +(t - last).toFixed(1), rc]); last = t; if (window.__fl.length < 4000) requestAnimationFrame(f); })();
  window.__tm = { live: new Set(), total: 0 }; const st = window.setTimeout, ct = window.clearTimeout;
  window.setTimeout = function (fn, ms) { const a = Array.prototype.slice.call(arguments, 2); if (!/envworld\.js/.test(String(new Error().stack))) return st.apply(this, [fn, ms].concat(a)); const id = st.apply(this, [function () { window.__tm.live.delete(id); return fn.apply(this, arguments); }, ms].concat(a)); window.__tm.live.add(id); window.__tm.total++; return id; };
  window.clearTimeout = function (id) { window.__tm.live.delete(id); return ct.call(this, id); }; window.__msgs = []; };
const VARS = { A: {}, B: { "assets/env-world/zone2/manifest.json": 6000 }, C: { "assets/env-world/zone1/manifest.json": 6000 }, D: { "assets/env-world/zone1/manifest.json": 6000, "assets/env-world/zone2/layers/": 3000, "assets/env-world/zone2/clean/": 3000 } };
const STATE = () => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, settled: c.settled, loadMs: c.loadMs, settleMs: c.settleMs, inflight: c.inflight, notes: c.notes, planner: c.planner, totalBytes: c.totalBytes, nSurf: c.surfaces.length, transientMaxMs: c.clock.transientMaxMs, lanternGuard: c.lantern.guard,
  zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, failed: z.failed, joinMs: z.joinMs, layers: z.layers, pools: z.pools, events: z.events, vents: z.vents, transientMax: z.transientMax, planner: z.planner, reachPx: z.reachPx, laneAlpha: z.laneAlpha })), live: window.__tm.live.size, timersTotal: window.__tm.total }; };
(async () => {
  let b; const out = { arm: old ? "911f7ebe" : "2ae2f520", variants: {} };
  try {
    await L.startServer(); b = await L.launch(); const cmp = await cmpPage(b); const arm = old ? { engine: fs.readFileSync(OLD, "utf8") } : "v7"; const F = {};
    for (const vn of Object.keys(VARS)) {
      const dl = VARS[vn], msgs = []; const router = async (u) => { for (const k of Object.keys(dl)) if (u.indexOf(k) === 0) await L.sleep(dl[k]); return null; };
      const { page, errs } = await L.open(b, "desktop", "?env=new", arm, { router, noEnvWait: true, onNewDoc: HOOK, preGoto: async (p) => { p.on("console", (m) => { if (m.type() === "error" || m.type() === "warn" || m.type() === "warning") msgs.push(m.type() + ": " + m.text().slice(0, 140)); }); } });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return (c.ready && (c.settled === undefined || c.settled === true)) || !!c.failed;})()", { timeout: 120000, polling: 250 });
      const st = await page.evaluate(STATE); await L.settle(page, "desktop"); const fr = []; for (const T of PINS) fr.push(await L.pinShot(page, T)); F[vn] = fr;
      const fl = await page.evaluate(() => window.__fl); const dts = fl.map((x) => x[1]).slice(5).sort((a, b2) => a - b2), med = dts[Math.floor(dts.length / 2)]; const joins = []; for (let i = 1; i < fl.length; i++) if (fl[i][2] > fl[i - 1][2] && fl[i - 1][2] >= 0) { let mx = 0; for (let j = Math.max(0, i - 6); j <= Math.min(fl.length - 1, i + 6); j++) mx = Math.max(mx, fl[j][1]); joins.push({ atMs: fl[i][0], rcFrom: fl[i - 1][2], rcTo: fl[i][2], maxDtAround: mx }); }
      const settledMsgs = msgs.slice(); const live = await page.evaluate(() => window.__tm.live.size);
      const cmpA = {}; if (vn !== "A") for (let i = 0; i < PINS.length; i++) { const q = await cmp(F.A[i], fr[i]); cmpA[PINS[i]] = { diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max), over1: q.box.n2 + q.reachRing.n2 + q.outside.n2 }; }
      out.variants[vn] = { delay: dl, st, medianDt: med, joins, liveTimersAfterSettle: live, msgs: settledMsgs, pageErrs: errs.filter((e) => !/favicon|Failed to load resource/.test(e)).slice(0, 5), cmpA };
      console.log(vn, "ready", st.ready, "settled", st.settled, "zones", st.zones.map((z) => z.id + ":" + z.ready + "@" + z.joinMs).join(" "), "notes", st.notes.length, "joins", JSON.stringify(joins), "liveTimers", live, "cmpA", JSON.stringify(cmpA).slice(0, 300)); await page.close(); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
    const norm = (v) => JSON.stringify({ planner: v.st.planner, z: v.st.zones.map((z) => ({ id: z.id, ready: z.ready, layers: z.layers, pools: z.pools, events: z.events, vents: z.vents, transientMax: z.transientMax, planner: z.planner, reachPx: z.reachPx })), tm: v.st.transientMaxMs, g: v.st.lanternGuard });
    out.stateEqualToA = {}; for (const vn of Object.keys(VARS)) out.stateEqualToA[vn] = norm(out.variants[vn]) === norm(out.variants.A); out.notesByVariant = {}; for (const vn of Object.keys(VARS)) out.notesByVariant[vn] = out.variants[vn].st.notes;
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); console.log("stateEqualToA", JSON.stringify(out.stateEqualToA));
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
