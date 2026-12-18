/* verify-r1 A4 F-STALL, REAL window (shipped LOAD_STALL_MS 380000): what a player sees while a zone-2 request never answers, on a server that holds the socket open.
 * usage: VPORT=5487 node stall-real.cjs h1|h6   (h1: zone-2 manifest never answers; h6: manifest answers, every zone-2 image never answers = the 6-socket pool of one origin is held)
 * Output ../stall-<variant>.json (timeline). Own hangserve child (own pid), killed in finally. */
const cp = require("child_process"), fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const variant = process.argv[2] || "h1", PORT = L.PORT, sleep = L.sleep, VV = L.VV;
const HANG = variant === "h1" ? "/assets/env-world/zone2/manifest.json" : "/assets/env-world/zone2/clean/,/assets/env-world/zone2/masks/,/assets/env-world/zone2/layers/";
const out = { variant, port: PORT, hang: HANG, timeline: [], events: [] }; const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 1000);
const note = (s) => { out.events.push({ t: el(), s }); console.log(el() + "s", s); fs.writeFileSync(path.join(VV, "stall-" + variant + ".json"), JSON.stringify(out, null, 1)); };
const SAMPLER = (ms) => new Promise((res) => { const a = []; let last = performance.now(), t0 = last; const f = (t) => { a.push(t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else res(a); }; requestAnimationFrame(f); });
async function openLoose(browser, query, extra) {
  const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 }); const errs = []; page.on("pageerror", (e) => errs.push("pageerror: " + e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
  if (extra && extra.n404) { await page.setRequestInterception(true); page.on("request", (r) => (r.url().indexOf("zone2/manifest.json") >= 0 ? r.respond({ status: 404, body: "", contentType: "text/plain" }) : r.continue())); }
  const o = { page, errs, ready: false }; try { await page.goto(L.BASE + "boardxl.html" + query, { waitUntil: "load", timeout: 150000 }); await page.waitForFunction("window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady()", { timeout: 150000 }); o.ready = true; } catch (e) { o.err = String(e.message).slice(0, 100); } return o;
}
(async () => {
  const srv = cp.spawn(process.execPath, [path.join(__dirname, "hangserve.mjs"), String(PORT)], { env: Object.assign({}, process.env, { HANG, HANGLOG: path.join(VV, "logs", "hang-" + variant + ".log") }), stdio: "ignore" }); out.serverPid = srv.pid;
  let browser;
  try {
    for (let i = 0; i < 50; i++) { try { const r = await fetch(L.BASE + "boardxl.html"); if (r.ok) break; } catch (e) {} await sleep(200); }
    browser = await L.launch(); const cmp = await cmpPage(browser); const PINS = [4200, 24382], F = {};
    for (const [k, q, ex] of [["D", "", null], ["N", "?env=new", { n404: true }]]) { const o = await openLoose(browser, q, ex); if (!o.ready) throw new Error("reference page not ready " + k); await L.settle(o.page, "desktop"); F[k] = []; for (const T of PINS) F[k].push(await L.pinShot(o.page, T)); await o.page.close(); }
    note("references D and N captured");
    const P1 = await openLoose(browser, "?env=new"); const tLoad = el(); note("P1 loaded: boardReady=" + P1.ready + " " + (P1.err || "")); let fired = null, p2 = null, p2done = false, lastState = "", n = 0;
    while (el() - tLoad < 900 && (!fired || el() - fired < 40)) {
      const s = {}; s.t = el() - tLoad;
      try { s.state = await P1.page.evaluate(() => { const E = window.SwoobahEnvWorld; if (!E) return "noEnv"; const c = E.census(); return (c.ready ? "READY " : "") + (c.failed ? "FAILED " + String(c.failed).slice(0, 80) : "") + " [" + c.zones.map((z) => z.id + ":" + z.ready + (z.failed ? ":" + String(z.failed).slice(0, 60) : "")).join(" ") + "]"; }); } catch (e) { s.state = "evalfail " + e.message.slice(0, 40); }
      try { const a = await P1.page.evaluate(SAMPLER, 1000); const b = a.slice(2); s.fps = Math.round(1000 / (b.reduce((x, y) => x + y, 0) / Math.max(1, b.length)) * 10) / 10; s.maxGap = Math.round(Math.max(...b)); } catch (e) { s.fps = "ERR"; }
      try { s.probeMs = await P1.page.evaluate(async () => { const t = performance.now(), c = new AbortController(), k = setTimeout(() => c.abort(), 8000); try { const r = await fetch("js/xlmath.js?probe=" + Math.random(), { signal: c.signal }); await r.text(); return Math.round(performance.now() - t); } catch (e) { return "TIMEOUT>8000"; } finally { clearTimeout(k); } }); } catch (e) { s.probeMs = "ERR"; }
      out.timeline.push(s); if ((n++ % 4) === 0 || s.state !== lastState) console.log(JSON.stringify(s)); lastState = s.state;
      if (!fired && /READY|FAILED/.test(s.state)) { fired = el(); out.firedAtSincePageLoadS = el() - tLoad; note("P1 env state changed: " + s.state); }
      if (!p2 && el() - tLoad > 60) { p2 = await openLoose(browser, "?env=new"); note("P2 opened (hung env) boardReady=" + p2.ready); try { await L.settle(p2.page, "desktop"); const fr = []; for (const T of PINS) fr.push(await L.pinShot(p2.page, T)); out.p2During = { state: await p2.page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed }; }), vsD: [] }; for (let i = 0; i < PINS.length; i++) { const q = await cmp(F.D[i], fr[i]); out.p2During.vsD.push({ pin: PINS[i], diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max) }); } note("P2 pinned frames while hung vs default board: " + JSON.stringify(out.p2During.vsD)); } catch (e) { note("P2 pinned check failed: " + e.message.slice(0, 100)); } }
      await sleep(8000);
    }
    out.p1Errors = P1.errs.filter((e) => !/Failed to load resource/.test(e)).slice(0, 6);
    if (p2) { try { await sleep(1000); const st = await p2.page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, zones: c.zones.map((z) => z.id + ":" + z.ready) }; }); out.p2End = st; if (st.ready) { const fr = []; for (const T of PINS) fr.push(await L.pinShot(p2.page, T)); out.p2End.vsN = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(F.N[i], fr[i]); out.p2End.vsN.push({ pin: PINS[i], diffPx: q.total }); } } note("P2 end state " + JSON.stringify(out.p2End)); } catch (e) { note("P2 end failed " + e.message.slice(0, 80)); } }
    note("done");
  } finally { if (browser) await browser.close(); try { srv.kill(); } catch (e) {} }
})().catch((e) => { console.error(e); process.exit(1); });
