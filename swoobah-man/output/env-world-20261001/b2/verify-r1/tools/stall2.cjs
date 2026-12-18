/* verify-r1 A4 F-STALL, REAL window (shipped LOAD_STALL_MS 380000), ONE page only (a second tab pauses the first tab rAF; the first attempt hung on that).
 * usage: VPORT=5487 node stall2.cjs h1|h6.  h1: zone-2 manifest never answers; h6: manifest answers, all zone-2 images never answer (7 held sockets of one HTTP/1.1 origin).
 * Samples every ~10 s: readyState, BOARD_XL_READY, art ready, rAF count in 1 s (timeout 2.5 s), same-origin probe fetch latency (8 s timeout), env state. Output ../stall2-<variant>.json */
const cp = require("child_process"), fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const variant = process.argv[2] || "h1", PORT = L.PORT, sleep = L.sleep, VV = L.VV;
const HANG = variant === "h1" ? "/assets/env-world/zone2/manifest.json" : "/assets/env-world/zone2/clean/,/assets/env-world/zone2/masks/,/assets/env-world/zone2/layers/";
const out = { variant, hang: HANG, samples: [], events: [] }; const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 1000);
const save = () => fs.writeFileSync(path.join(VV, "stall2-" + variant + ".json"), JSON.stringify(out, null, 1)); const note = (s) => { out.events.push({ t: el(), s }); console.log(el() + "s " + s); save(); };
const SAMP = () => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); setTimeout(() => res(n), 2500); });
const PROBE = async () => { const t = performance.now(), c = new AbortController(), k = setTimeout(() => c.abort(), 8000); try { const r = await fetch("js/xlmath.js?probe=" + Math.random(), { signal: c.signal }); await r.text(); return Math.round(performance.now() - t); } catch (e) { return "TIMEOUT>8000"; } finally { clearTimeout(k); } };
const STATE = () => { const E = window.SwoobahEnvWorld; const c = E ? E.census() : null; return { rs: document.readyState, boardReady: window.BOARD_XL_READY === true, art: window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady ? window.SwoobahXLPlay.__artReady().all : null, env: !E ? "noEnv" : (c.ready ? "READY" : (c.failed ? "FAILED" : "pending")), zones: c ? c.zones.map((z) => z.id + ":" + z.ready + (z.failed ? ":" + String(z.failed).slice(0, 70) : "")) : null, mode: window.__envMode && window.__envMode() }; };
(async () => {
  const srv = cp.spawn(process.execPath, [path.join(__dirname, "hangserve.mjs"), String(PORT)], { env: Object.assign({}, process.env, { HANG, HANGLOG: path.join(VV, "logs", "hang2-" + variant + ".log") }), stdio: "ignore" }); out.serverPid = srv.pid; let browser;
  try {
    for (let i = 0; i < 50; i++) { try { const r = await fetch(L.BASE + "boardxl.html"); if (r.ok) break; } catch (e) {} await sleep(200); }
    browser = await L.launch(); const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 }); const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 100)); });
    page.goto(L.BASE + "boardxl.html?env=new", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}); await sleep(1500); const tLoad = el(); note("navigation started (PORT " + PORT + ")"); let fired = null, last = "";
    while (el() - tLoad < 900 && (!fired || el() - fired < 75)) {
      const s = { t: el() - tLoad }; try { Object.assign(s, await page.evaluate(STATE)); } catch (e) { s.stateErr = e.message.slice(0, 50); } try { s.rafPerSec = await page.evaluate(SAMP); } catch (e) { s.rafPerSec = "ERR"; } try { s.probeMs = await page.evaluate(PROBE); } catch (e) { s.probeMs = "ERR"; }
      out.samples.push(s); const key = [s.rs, s.boardReady, s.env, s.probeMs === "TIMEOUT>8000", (s.zones || []).join(",")].join("|"); if (key !== last || s.t % 120 < 12) console.log(JSON.stringify(s).slice(0, 330)); last = key; save();
      if (!fired && (s.env === "READY" || s.env === "FAILED")) { fired = el(); out.firedAtSinceNavS = s.t; note("env state changed: " + s.env + " " + JSON.stringify(s.zones)); }
      await sleep(6000);
    }
    out.pageErrors = errs.filter((e) => !/Failed to load resource/.test(e)).slice(0, 6); out.fired = fired !== null; note("done fired=" + out.fired);
  } finally { if (browser) await browser.close(); try { srv.kill(); } catch (e) {} }
})().catch((e) => { console.error(e); process.exit(1); });
