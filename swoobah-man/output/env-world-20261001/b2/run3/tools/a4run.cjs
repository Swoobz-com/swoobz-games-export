/* verify-r1 A4 + security runner. usage: node a4run.cjs [filterRegex]. Output ../a4.json (written after every case) */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const all = [].concat(require("./a4cases2.cjs").cases(), require("./a4cases3.cjs").cases3(), require("./a4cases4.cjs").cases4());
const re = process.argv[2] ? new RegExp(process.argv[2]) : null; const OUT = path.join(L.VV, "a4" + (process.argv[3] || "") + ".json");
const PINS = [4200, 24382];
const ARM = process.env.ENGINE ? { engine: fs.readFileSync(process.env.ENGINE, "utf8") } : "v7";      /* run 3: ENGINE=<file> serves that engine (the must-fail control on the pre-fix file) */
const FINAL = "window.SwoobahEnvWorld && (function () { var c = window.SwoobahEnvWorld.census(); return (c.ready && c.settled !== false) || !!c.failed; })()";      /* run 3: wait until every zone has finished */
async function frames(page) { const o = []; for (const T of PINS) o.push(await L.pinShot(page, T)); return o; }
(async () => {
  let browser; const out = { cases: [], refs: {} };
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser); const F = {};
    { const { page } = await L.open(browser, "desktop", "", "v7", {}); await L.settle(page, "desktop"); F.D = await frames(page); await page.close(); }
    for (const cs of all) {
      if (re && !re.test(cs.name) && !(cs.pix === undefined ? false : (cs.name === "ctl-all-ok" || cs.name === "ctl-z2-404"))) continue;
      const t0 = Date.now(), r = { name: cs.name, expect: cs.expect, note: cs.note || null };
      try {
        const { page, errs, reqs } = await L.open(browser, "desktop", "?env=new", ARM, { routes: cs.routes, noEnvWait: true });
        await page.waitForFunction(FINAL, { timeout: 150000 });
        if (process.env.POLLUTE) await page.evaluate(() => { Object.prototype.polluted = 1; }); r.st = await page.evaluate(() => { const E = window.SwoobahEnvWorld, c = E.census(); return { ready: c.ready, failed: c.failed, notes: c.notes, zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, failed: z.failed && String(z.failed).slice(0, 110) })), mode: window.__envMode(), protoKeys: Object.keys(Object.prototype), polluted: ({}).polluted, evCount: c.zones.reduce((s, z) => s + z.events.length, 0) }; });
        r.errs = errs.filter((e) => !/Failed to load resource/.test(e)).slice(0, 5); r.nErrConsole = errs.length;
        const z = {}; r.st.zones.forEach((q) => { z[q.id] = q; });
        let e = cs.expect; const bad = []; if (process.env.INVERT) e = e.env ? { z1: "ready", z2: "ready" } : { z1: "ready", z2: e.z2 === "dropped" ? "ready" : "dropped" };
        if (e.env === "failclosed") { if (r.st.ready || !r.st.failed || r.st.zones.some((q) => q.ready)) bad.push("expected fail-closed"); }
        else { if (e.z1 === "ready" && !(z.zone1 && z.zone1.ready && r.st.ready)) bad.push("zone1 not ready"); if (e.z2 === "ready" && !(z.zone2 && z.zone2.ready)) bad.push("zone2 not ready"); if (e.z2 === "dropped" && (z.zone2 && z.zone2.ready)) bad.push("zone2 ready but should be dropped"); }
        if (cs.poll && (r.st.protoKeys.length || r.st.polluted !== undefined)) bad.push("PROTOTYPE POLLUTED " + JSON.stringify(r.st.protoKeys) + " " + r.st.polluted);
        if (cs.trav) { r.travRequests = reqs.filter((u) => u.indexOf(cs.trav) >= 0 && u.indexOf("env-world") < 0); r.escaped = r.travRequests.length > 0; r.travAny = reqs.filter((u) => u.indexOf(cs.trav) >= 0); r.zone2Reqs = reqs.filter((u) => u.indexOf("env-world/zone2/") >= 0).length; }      /* run 3: ANY request naming the target, inside env-world too, and the zone-2 requests made */
        if (cs.pix) {
          await L.settle(page, "desktop"); const fr = await frames(page); r.pix = {};
          if (cs.pix === "D" || cs.pix === "N" || cs.pix === "B") { r.pixRef = cs.pix; r.pixFrames = fr; }
          F[cs.name] = fr;
        }
        r.bad = bad; r.ok = bad.length === 0; await page.close();
      } catch (ex) { r.ok = false; r.exception = String(ex.message).slice(0, 200); }
      r.sec = Math.round((Date.now() - t0) / 1000); out.cases.push(r);
      console.log(cs.name, r.ok ? "ok" : "BAD", JSON.stringify(r.bad || r.exception), r.escaped === undefined ? "" : "escaped=" + r.escaped, r.sec + "s");
      if (r.pixFrames) { F[cs.name] = r.pixFrames; delete r.pixFrames; }
      fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
    // pixel comparisons against the named reference
    for (const r of out.cases) if (r.pixRef && F[r.name]) { const refName = r.pixRef === "D" ? "D" : (r.pixRef === "N" ? "ctl-z2-404" : "ctl-all-ok"); const ref = F[refName]; r.pix = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(ref[i], F[r.name][i]); r.pix.push({ pin: PINS[i], ref: refName, diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max) }); } console.log("pix", r.name, JSON.stringify(r.pix)); }
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
