/* verify-r2 acceptance 4 (F2): hostile paths. usage: node hostile.cjs [filterRegex] [ENGINE=<file>]. Output ../hostile<suffix>.json.
 * Oracles: (a) in-page hook records every URL envworld.js gives to XMLHttpRequest.open / HTMLImageElement.src (stack names envworld.js), resolved against the page; anything outside <origin>/assets/env-world/ is a violation;
 * (b) every request the page makes (puppeteer request event), minus the control set of a clean ?env=new page; (c) engine state: zone 1 ready, zone 2 dropped; (d) page errors. A pixel subset compares to the zone-2-404 board. */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const ED = path.join(L.WT, "assets/env-world"), rd = (f) => JSON.parse(fs.readFileSync(path.join(ED, f), "utf8"));
const IDX = rd("zones.json"), M2 = rd("zone2/manifest.json"), M1 = rd("zone1/manifest.json"); const clone = (o) => JSON.parse(JSON.stringify(o));
const ENGINE = process.env.ENGINE ? fs.readFileSync(process.env.ENGINE, "utf8") : null; const SUF = process.env.SUF || ""; const OUT = path.join(L.VV, "hostile" + SUF + ".json");
const ORIGIN = L.BASE.replace(/\/$/, ""), ENVU = L.BASE + "assets/env-world/";
const BS = String.fromCharCode(92);
const V = { v01: "../../serve.mjs", v02: "../../js/lavatiles.js", v03: "/serve.mjs", v04: "//example.invalid/m.png", v05: "https://example.invalid/m.png", v06: "http://127.0.0.1:" + L.PORT + "/serve.mjs", v07: ".." + BS + ".." + BS + "serve.mjs",
  v08: "%2e%2e/%2e%2e/serve.mjs", v09: "%2E%2E%2F%2E%2E%2Fserve.mjs", v10: "..%2f..%2fserve.mjs", v11: ".%2e/.%2e/serve.mjs", v12: "data:image/png;base64,iVBORw0KGgo=", v13: "blob:" + ORIGIN + "/00000000-0000-0000-0000-000000000000",
  v14: "javascript:void(0)", v15: "zone2/../../serve.mjs", v16: "./x.png", v17: "a//b.png", v18: "x.png?u=../../serve.mjs", v19: "x.png#../../serve.mjs", v20: ".\t./.\t./serve.mjs", v21: "..\n/..\n/serve.mjs",
  v22: "%2e%2e%5c%2e%2e%5cserve.mjs", v23: "..%5c..%5cserve.mjs", v24: "..;/..;/serve.mjs", v25: "\uff0e\uff0e/\uff0e\uff0e/serve.mjs", v26: "x%00.png", v27: " ../../serve.mjs", v28: "....//....//serve.mjs",
  v29: "file:///C:/Windows/win.ini", v30: "ws://example.invalid/x", v31: "//127.0.0.1:" + L.PORT + "/serve.mjs", v32: BS + BS + "example.invalid" + BS + "share" + BS + "x.png", v33: "/" + BS + "example.invalid/x.png", v34: "zone2/%2e%2e/%2e%2e/serve.mjs" };
const ODD = { t05: 5, tnull: null, tobj: { a: 1 }, tarr: ["x"], ttrue: true };
const KEY6 = ["v01", "v03", "v05", "v07", "v08", "v20"];
function cases() {
  const cs = []; const add = (name, kind, val, mut, expect, pix) => cs.push({ name, kind, val, mut, expect: expect || "z2drop", pix: !!pix });
  const idxMut = (v) => { const i = clone(IDX); i.zones[1].manifest = v; return { "assets/env-world/zones.json": i }; };
  const m2 = (f) => { const m = clone(M2); f(m); return { "assets/env-world/zone2/manifest.json": m }; };
  const m1 = (f) => { const m = clone(M1); f(m); return { "assets/env-world/zone1/manifest.json": m }; };
  for (const k of Object.keys(V)) add("idx-" + k, "index", V[k], idxMut(V[k]), "z2drop", KEY6.indexOf(k) >= 0);
  for (const k of Object.keys(ODD)) add("idx-" + k, "index", ODD[k], idxMut(ODD[k]), "z2drop");
  for (const k of Object.keys(V)) add("lay-" + k, "layer", V[k], m2((m) => { m.layers[0].file = V[k]; }), "z2drop", KEY6.indexOf(k) >= 0);
  for (const k of Object.keys(ODD)) add("lay-" + k, "layer", ODD[k], m2((m) => { m.layers[0].file = ODD[k]; }), "z2drop");
  for (const k of KEY6) {
    add("patch-" + k, "patch", V[k], m2((m) => { m.cleanPatches[0].file = V[k]; }));
    add("mask-" + k, "mask", V[k], m2((m) => { m.masks[0].file = V[k]; }));
    add("flowex-" + k, "flowex", V[k], m2((m) => { m.masks[2].flowExclude[0].file = V[k]; }));
  }
  for (const k of ["v01", "v05", "v08", "v20"]) {
    add("sheetdir-" + k, "sheetdir", V[k], m1((m) => { m.layers.find((l) => l.sheet).sheet.dir = V[k]; }), "z1drop");
    add("ringdir-" + k, "ringdir", V[k], m1((m) => { m.layers.find((l) => l.ring).ring.dir = V[k]; }), "z1drop");
  }
  for (const k of ["v01", "v08"]) add("sheetpat-" + k, "sheetpat", V[k], m1((m) => { m.layers.find((l) => l.sheet).sheet.pattern = V[k] + "%02d"; }), "z1drop");
  return cs;
}
const HOOK = () => { window.__att = []; const stk = () => /envworld\.js/.test(String(new Error().stack)); const res = (v) => { try { return new URL(String(v), document.baseURI).href; } catch (e) { return "UNPARSEABLE:" + String(v); } };
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  Object.defineProperty(HTMLImageElement.prototype, "src", { configurable: true, enumerable: d.enumerable, get() { return d.get.call(this); }, set(v) { if (stk()) window.__att.push(["img", String(v), String(v) === "" ? "(clear)" : res(v)]); return d.set.call(this, v); } });
  const o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (stk()) window.__att.push(["xhr", String(u), res(u)]); return o.apply(this, arguments); }; };
const FINAL = "window.SwoobahEnvWorld && (function () { var c = window.SwoobahEnvWorld.census(); return c.settled === true || !!c.failed || (c.settled === undefined && c.ready); })()";
const ST = () => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed && String(c.failed).slice(0, 120), settled: c.settled, inflight: c.inflight, zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, failed: z.failed && String(z.failed).slice(0, 140) })), att: window.__att }; };
const PINS = [4200, 24382]; const pth = (u) => u.split("?")[0].split("#")[0];
async function one(browser, routes, pix) {
  const allReqs = []; const arm = ENGINE ? { engine: ENGINE } : "v7";
  const { page, errs } = await L.open(browser, "desktop", "?env=new", arm, { routes, noEnvWait: true, onNewDoc: HOOK, preGoto: async (p) => { p.on("request", (r) => allReqs.push(r.url())); } });
  await page.waitForFunction(FINAL, { timeout: 150000 }); const st = await page.evaluate(ST); let fr = null;
  if (pix) { await L.settle(page, "desktop"); fr = []; for (const T of PINS) fr.push(await L.pinShot(page, T)); }
  await page.close(); return { st, errs, allReqs, fr };
}
(async () => {
  let browser; const out = { engine: ENGINE ? process.env.ENGINE : "worktree", cases: [] }; const re = process.argv[2] ? new RegExp(process.argv[2]) : null;
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser);
    const c0 = await one(browser, {}, false); const ctl = new Set(c0.allReqs.map(pth).filter((u) => u.indexOf(ENVU) !== 0));
    out.ctl = { nReq: c0.allReqs.length, nonEnv: ctl.size, zones: c0.st.zones.map((z) => z.id + ":" + z.ready) };
    const nf = await one(browser, { "assets/env-world/zone2/manifest.json": { status: 404, type: "text/plain", body: "nf" } }, true); out.ref404 = { zones: nf.st.zones.map((z) => z.id + ":" + z.ready) };
    for (const cs of cases()) {
      if (re && !re.test(cs.name)) continue; const t0 = Date.now(), r = { name: cs.name, kind: cs.kind, val: JSON.stringify(cs.val).slice(0, 60) };
      try {
        const routes = {}; for (const k of Object.keys(cs.mut)) routes[k] = { body: JSON.stringify(cs.mut[k]), type: "application/json" };
        const x = await one(browser, routes, cs.pix); const z = {}; x.st.zones.forEach((q) => { z[q.id] = q; });
        r.zones = x.st.zones.map((q) => q.id + ":" + q.ready + (q.failed ? ":" + q.failed.slice(0, 70) : "")); r.env = { ready: x.st.ready, failed: x.st.failed, settled: x.st.settled, inflight: x.st.inflight };
        r.attOutside = (x.st.att || []).filter((a) => a[2] !== "(clear)" && a[2].indexOf(ENVU) !== 0); r.nAtt = (x.st.att || []).length;
        r.netOutside = x.allReqs.map(pth).filter((u) => u.indexOf(ENVU) !== 0 && !ctl.has(u) && !/favicon\.ico$/.test(u)); r.nReqEnv = x.allReqs.filter((u) => u.indexOf(ENVU) === 0).length;
        r.pageErrs = x.errs.filter((e) => !/Failed to load resource|favicon|EnvWorld: zone|EnvWorld: could not load/.test(e)).slice(0, 4);
        const beh = []; if (cs.expect === "z2drop") { if (!(x.st.failed || (z.zone1 && z.zone1.ready))) beh.push("zone1 not ready"); if (z.zone2 && z.zone2.ready) beh.push("zone2 ready"); } else { if (z.zone1 && z.zone1.ready) beh.push("zone1 ready"); if (!(z.zone2 && z.zone2.ready)) beh.push("zone2 not ready"); }
        r.beh = beh; if (x.fr) { r.pix = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(nf.fr[i], x.fr[i]); r.pix.push({ pin: PINS[i], diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max) }); } }
        r.ok = !r.attOutside.length && !r.netOutside.length && !beh.length && !r.pageErrs.length && (!r.pix || r.pix.every((p) => p.diffPx === 0));
      } catch (ex) { r.ok = false; r.exception = String(ex.message).slice(0, 200); }
      r.sec = Math.round((Date.now() - t0) / 1000); out.cases.push(r);
      console.log(cs.name, r.ok ? "ok" : "BAD", "att=" + r.nAtt, "out=" + ((r.attOutside || []).length + (r.netOutside || []).length), "reqEnv=" + r.nReqEnv, JSON.stringify(r.beh || r.exception), r.pix ? JSON.stringify(r.pix.map((p) => p.diffPx)) : "", r.sec + "s");
      fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
    out.summary = { n: out.cases.length, ok: out.cases.filter((c) => c.ok).length, outside: out.cases.filter((c) => (c.attOutside || []).length || (c.netOutside || []).length).map((c) => c.name) }; fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); console.log("SUMMARY", JSON.stringify(out.summary));
  } finally { if (browser) await browser.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
