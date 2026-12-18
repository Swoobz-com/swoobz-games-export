/* verify-r2 acceptance 1+2: REAL window (shipped LOAD_STALL_MS), ONE page, own hang server on VPORT. usage: node stall4.cjs base|h1|h6  -> ../stall4-<variant>.json
 * base: no fault. h1: zone-2 manifest held. h6: zone-2 clean/ masks/ layers/ held (6 sockets of one origin). Independent clock: server log (HELD/CLOSED, Date.now) + CDP Network events. */
const cp = require("child_process"), fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const variant = process.argv[2] || "h1", PORT = L.PORT, sleep = L.sleep, VV = L.VV, BASE = L.BASE;
const HANG = variant === "h1" ? "/assets/env-world/zone2/manifest.json" : (variant === "h6" || variant === "h6b") ? "/assets/env-world/zone2/clean/,/assets/env-world/zone2/masks/,/assets/env-world/zone2/layers/" : "";
const SLOG = path.join(VV, "logs", "hs-" + variant + ".log"); try { fs.unlinkSync(SLOG); } catch (e) {}
const out = { variant, hang: HANG, samples: [], events: [], cdp: [], docReqs: [] }; const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 1000);
const save = () => fs.writeFileSync(path.join(VV, "stall4-" + variant + ".json"), JSON.stringify(out, null, 1)); const note = (s) => { out.events.push({ t: el(), wall: Date.now(), s }); console.log(el() + "s " + s); save(); };
const SAMP = () => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); setTimeout(() => res(n), 2500); });
const STATE = () => { const E = window.SwoobahEnvWorld; const c = E ? E.census() : null; return { rs: document.readyState, loadAt: window.__loadAt || null, env: !E ? "noEnv" : (c.ready ? "READY" : (c.failed ? "FAILED" : "pending")), settled: c && c.settled, inflight: c && c.inflight, nNotes: c && c.notes.length,
  zones: c ? c.zones.map((z) => ({ id: z.id, ready: z.ready, joinMs: z.joinMs, fin: z.finished, inflight: z.inflight, failed: z.failed ? String(z.failed).slice(0, 110) : null, wd: z.wd })) : null, loadMs: c && c.loadMs, settleMs: c && c.settleMs }; };
const ONDOC = () => { window.addEventListener("load", () => { window.__loadAt = Math.round(performance.now()); }); window.__probes = []; window.__probeOn = true;
  (async function loop() { while (window.__probeOn) { const t = Date.now(), c = new AbortController(), k = setTimeout(() => c.abort(), 4000); let d; try { const r = await fetch("js/xlmath.js?p=" + Math.random(), { signal: c.signal, cache: "no-store" }); await r.text(); d = Date.now() - t; } catch (e) { d = -1; } clearTimeout(k); window.__probes.push([t, d]); await new Promise((r) => setTimeout(r, 1000)); } })(); };
(async () => {
  const srv = cp.spawn(process.execPath, [path.join(__dirname, "hs2.mjs"), String(PORT)], { env: Object.assign({}, process.env, { HANG, LOG: SLOG, DELAY: variant === "h6b" ? "/assets/env-world/zone1/manifest.json=1500" : "" }), stdio: "ignore" }); out.serverPid = srv.pid; let browser;
  try {
    for (let i = 0; i < 50; i++) { try { const r = await fetch(BASE + "boardxl.html"); if (r.ok) break; } catch (e) {} await sleep(200); }
    browser = await L.launch(); const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 }); const errs = [], drops = [];
    page.on("pageerror", (e) => errs.push("pageerror: " + e.message)); page.on("console", (m) => { if (m.type() === "error") { const tx = m.text(); errs.push("console: " + tx.slice(0, 160)); if (/timed out|could not load/.test(tx)) drops.push({ wall: Date.now(), tx: tx.slice(0, 260) }); } });
    const cdp = await page.target().createCDPSession(); await cdp.send("Network.enable"); const rq = new Map();
    cdp.on("Network.requestWillBeSent", (e) => { const u = e.request.url; if (u.indexOf("env-world") >= 0) rq.set(e.requestId, { url: u.replace(BASE, ""), t0: Date.now(), type: e.type }); if (u === BASE + "boardxl.html?env=new" || u === BASE || u === BASE + "boardxl.html") out.docReqs.push({ url: u.replace(BASE, ""), type: e.type, t: Date.now() - T0 }); });
    cdp.on("Network.loadingFinished", (e) => { const r = rq.get(e.requestId); if (r) { r.t1 = Date.now(); r.end = "finished"; } });
    cdp.on("Network.loadingFailed", (e) => { const r = rq.get(e.requestId); if (r) { r.t1 = Date.now(); r.end = "failed:" + e.errorText + (e.canceled ? ":canceled" : ""); } });
    await page.evaluateOnNewDocument(ONDOC); const tNav = Date.now(); out.tNav = tNav;
    page.goto(BASE + "boardxl.html?env=new", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}); await sleep(1500); note("navigation started (PORT " + PORT + ")");
    let dropAt = null, readyAt = null, settledAt = null, last = "";
    const pending = () => [...rq.values()].filter((r) => !r.end).length;
    while (el() < 1000) {
      const s = { t: el(), wall: Date.now() }; try { Object.assign(s, await page.evaluate(STATE)); } catch (e) { s.stateErr = e.message.slice(0, 50); } try { s.rafPerSec = await page.evaluate(SAMP); } catch (e) { s.rafPerSec = "ERR"; } s.cdpPendingEnv = pending();
      out.samples.push(s); const key = [s.rs, s.env, s.settled, s.cdpPendingEnv, (s.zones || []).map((z) => z.ready + "/" + z.fin + "/" + !!z.failed).join(",")].join("|"); if (key !== last || s.t % 120 < 7) console.log(JSON.stringify(s).slice(0, 360)); last = key; save();
      if (!readyAt && s.env === "READY") { readyAt = Date.now(); note("env READY " + JSON.stringify((s.zones || []).map((z) => z.id + ":" + z.joinMs))); }
      if (!dropAt && s.zones && s.zones.some((z) => z.failed)) { dropAt = Date.now(); note("a zone failed: " + JSON.stringify(s.zones.map((z) => z.id + ":" + z.failed))); }
      if (variant === "base" && s.settled) { settledAt = Date.now(); break; }
      if (dropAt && Date.now() - dropAt > 70000) break;
      await sleep(6000);
    }
    const pr = await page.evaluate(() => { window.__probeOn = false; return window.__probes; }); out.probes = pr; out.drops = drops;
    out.requests = [...rq.values()].map((r) => ({ url: r.url, type: r.type, t0: r.t0 - tNav, t1: r.t1 ? r.t1 - tNav : null, end: r.end || "PENDING" })).filter((r) => r.end !== "finished" || /manifest|zones/.test(r.url));
    out.pendingAtEnd = pending(); out.pageErrors = errs.filter((e) => !/Failed to load resource|favicon/.test(e)).slice(0, 8); out.readyAtMs = readyAt ? readyAt - tNav : null; out.dropAtMs = dropAt ? dropAt - tNav : null;
    try { out.serverLog = fs.readFileSync(SLOG, "utf8").trim().split("\n").map((l) => l.replace(/^(\d+) /, (m, d) => (Number(d) - tNav) + "ms ")); } catch (e) { out.serverLog = ["no log: " + e.message]; }
    note("done ready=" + out.readyAtMs + " drop=" + out.dropAtMs);
  } finally { if (browser) await browser.close(); try { srv.kill(); } catch (e) {} }
})().catch((e) => { console.error(e); process.exit(1); });
