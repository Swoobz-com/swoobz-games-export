/* B2 run 3 (F1): hung-request gate on the REAL window (LOAD_STALL_MS as shipped, no engine patch), one page, own hang server (hangserve.mjs, port 5488, child of this script).
 * Based on verify-r1/tools/stall2.cjs. usage: node stall3.cjs base|h1|h6   -> ../stall3-<variant>.json, server log ../logs/hang3-<variant>.log
 *   base: nothing held (the no-fault baseline on the same server).  h1: zone 2's manifest never answers.  h6: zone 2's clean/, masks/, layers/ never answer (more than the 6 sockets of one HTTP/1.1 origin).
 * Samples every ~5 s: census (ready, settled, inflight, per zone ready / joinMs / failed / inflight), pending env-world requests seen by CDP (requestWillBeSent minus loadingFinished/Failed),
 * a same-origin probe fetch (8 s timeout), rAF per second. Stops 40 s after zone 2 is dropped (h1/h6) or 10 s after settled (base); hard stop at 540 s. */
const cp = require("child_process"), fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const variant = process.argv[2] || "h1", PORT = 5488, BASE = "http://127.0.0.1:" + PORT + "/", sleep = L.sleep, VV = L.VV;
const HANG = variant === "h1" ? "/assets/env-world/zone2/manifest.json" : variant === "h6" ? "/assets/env-world/zone2/clean/,/assets/env-world/zone2/masks/,/assets/env-world/zone2/layers/" : "";
const out = { variant, hang: HANG, port: PORT, samples: [], events: [] }; const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 100) / 10;
const save = () => fs.writeFileSync(path.join(VV, "stall3-" + variant + ".json"), JSON.stringify(out, null, 1)); const note = (s) => { out.events.push({ t: el(), s }); console.log(el() + "s " + s); save(); };
const SAMP = () => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); setTimeout(() => res(n), 2500); });
const PROBE = async () => { const t = performance.now(), c = new AbortController(), k = setTimeout(() => c.abort(), 8000); try { const r = await fetch("js/xlmath.js?probe=" + Math.random(), { signal: c.signal }); await r.text(); return Math.round(performance.now() - t); } catch (e) { return "TIMEOUT>8000"; } finally { clearTimeout(k); } };
const STATE = () => { const E = window.SwoobahEnvWorld; const c = E ? E.census() : null; return { rs: document.readyState, env: !E ? "noEnv" : (c.ready ? "READY" : (c.failed ? "FAILED" : "pending")), settled: c ? c.settled : null, censusInflight: c ? c.inflight : null, loadMs: c ? c.loadMs : null, settleMs: c ? c.settleMs : null,
  zones: c ? c.zones.map((z) => ({ id: z.id, ready: z.ready, joinMs: z.joinMs, finished: z.finished, inflight: z.inflight, failed: z.failed ? String(z.failed).slice(0, 120) : null, wd: z.wd })) : null, mode: window.__envMode ? window.__envMode() : null }; };
(async () => {
  const logf = path.join(VV, "logs", "hang3-" + variant + ".log"); try { fs.unlinkSync(logf); } catch (e) {}
  const srv = cp.spawn(process.execPath, [path.join(__dirname, "hangserve.mjs"), String(PORT)], { env: Object.assign({}, process.env, { HANG, HANGLOG: logf }), stdio: "ignore" }); out.serverPid = srv.pid; let browser;
  try {
    for (let i = 0; i < 50; i++) { try { const r = await fetch(BASE + "boardxl.html"); if (r.ok) break; } catch (e) {} await sleep(200); }
    browser = await L.launch(); const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
    const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 140)); });
    const cdp = await page.target().createCDPSession(); await cdp.send("Network.enable"); const envReq = new Map(); const envAll = []; const T = () => el();
    cdp.on("Network.requestWillBeSent", (e) => { if (/env-world\//.test(e.request.url)) { envReq.set(e.requestId, e.request.url.replace(/^.*env-world\//, "")); envAll.push([T(), "sent", e.request.url.replace(/^.*env-world\//, "")]); } });
    const fin = (kind) => (e) => { if (envReq.has(e.requestId)) { envAll.push([T(), kind + (e.canceled ? ":canceled" : "") + (e.errorText ? ":" + e.errorText : ""), envReq.get(e.requestId)]); envReq.delete(e.requestId); } };
    cdp.on("Network.loadingFinished", fin("finished")); cdp.on("Network.loadingFailed", fin("failed"));
    page.goto(BASE + "boardxl.html?env=new", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}); const tNav = el(); note("navigation started (port " + PORT + ", hang " + (HANG || "none") + ")");
    let dropAt = null, settledAt = null, last = "";
    while (el() - tNav < 540) {
      const s = { t: Math.round((el() - tNav) * 10) / 10 }; try { Object.assign(s, await page.evaluate(STATE)); } catch (e) { s.stateErr = e.message.slice(0, 60); }
      s.pendingEnv = envReq.size; s.pendingEnvUrls = Array.from(envReq.values()).slice(0, 4);
      try { s.rafPerSec = await page.evaluate(SAMP); } catch (e) { s.rafPerSec = "ERR"; } try { s.probeMs = await page.evaluate(PROBE); } catch (e) { s.probeMs = "ERR"; }
      out.samples.push(s);
      const z2 = (s.zones || []).find((z) => z.id === "zone2"), z1 = (s.zones || []).find((z) => z.id === "zone1");
      const key = [s.env, s.settled, z1 && z1.ready, z2 && z2.ready, z2 && !!z2.failed, s.pendingEnv, s.probeMs === "TIMEOUT>8000"].join("|");
      if (key !== last || Math.floor(s.t) % 60 < 6) console.log(JSON.stringify({ t: s.t, env: s.env, settled: s.settled, inflight: s.censusInflight, pendingEnv: s.pendingEnv, probe: s.probeMs, raf: s.rafPerSec, z: (s.zones || []).map((z) => z.id + ":" + z.ready + ":" + z.joinMs + (z.failed ? ":DROP" : "")) }));
      last = key; save();
      if (z1 && z1.ready && out.zone1ReadyAtS === undefined) { out.zone1ReadyAtS = s.t; out.zone1JoinMs = z1.joinMs; out.envLoadMs = s.loadMs; note("zone1 in (sample t " + s.t + " s, joinMs " + z1.joinMs + ", env ready loadMs " + s.loadMs + ")"); }
      if (z2 && z2.failed && dropAt === null) { dropAt = el(); out.zone2DropSampleS = s.t; out.zone2Failed = z2.failed; note("zone2 dropped: " + z2.failed); }
      if (s.settled && settledAt === null) { settledAt = el(); out.settledSampleS = s.t; out.settleMs = s.settleMs; }
      if (dropAt !== null && out.firstProbeAfterDropMs === undefined) { out.firstProbeAfterDropMs = s.probeMs; out.pendingEnvAfterDrop = s.pendingEnv; out.censusInflightAfterDrop = s.censusInflight; }
      if (dropAt !== null && el() - dropAt >= 40) break;
      if (variant === "base" && settledAt !== null && el() - settledAt >= 10) break;
      await sleep(variant === "base" ? 1000 : 5000);
    }
    out.pendingEnvAtEnd = envReq.size; out.pendingEnvUrlsAtEnd = Array.from(envReq.values()); out.envRequestLog = envAll; out.pageErrors = errs.filter((e) => !/Failed to load resource/.test(e)).slice(0, 8);
    try { out.hangLog = fs.readFileSync(logf, "utf8").trim().split("\n").map((l) => { const p = l.split(" "); return [Math.round((+p[0] - T0) / 100) / 10 - tNav].concat(p.slice(1)).join(" "); }); } catch (e) { out.hangLog = []; }
    note("done");
  } finally { if (browser) await browser.close(); try { srv.kill(); } catch (e) {} }
})().catch((e) => { console.error(e); process.exit(1); });
