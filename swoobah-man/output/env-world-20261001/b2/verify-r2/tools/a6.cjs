/* verify-r1 A6: the B2 backlog items exercised in a page with injected faults in COPIES of the engine (served by interception): index-callback throw, host-callback throw,
 * late bitmaps closed after a watchdog drop (window patched to 4000 ms), sprite bitmap failure (stale census), pending-lantern warning. Output ../a6.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const SRC = fs.readFileSync(path.join(L.WT, "js/envworld.js"), "utf8"), sleep = L.sleep;
const rep = (s, a, b) => { if (s.indexOf(a) < 0) throw new Error("patch anchor missing: " + a); return s.replace(a, () => b); };
const W4 = (s) => rep(s, "var LOAD_STALL_MS = 410000;", "var LOAD_STALL_MS = 4000;");
const IDXT = rep(SRC, "function indexed(err, idx) {", "function indexed(err, idx) { throw new Error(\"injected index throw\");");
const HOST = rep(SRC, "function load(cb) {", "function load(cb) { var cb0 = cb; cb = function (ok) { if (cb0) cb0(ok); throw new Error(\"injected host throw\"); };");
const STUB = "(function () { var B = window.SwoobahBoardXL; if (B) { var m = (B.LANTERN_BREATH_MIN + B.LANTERN_BREATH_MAX) / 2; B.lanternAlpha = function () { return m; }; } })();\n";
const LATEFN = () => { const orig = window.createImageBitmap.bind(window); const isZ2 = (s) => s instanceof HTMLImageElement && ((s.naturalWidth === 104 && s.naturalHeight === 195) || (s.naturalWidth === 32 && s.naturalHeight === 25)); window.__late = { delayed: 0, closes: 0 };
  window.createImageBitmap = function (src) { const a = arguments; if (!isZ2(src)) return orig.apply(null, a); window.__late.delayed++; return new Promise((res, rej) => { orig.apply(null, a).then((bm) => setTimeout(() => res(bm), window.__lateMs), rej); }); };
  const oc = ImageBitmap.prototype.close; ImageBitmap.prototype.close = function () { if ((this.width === 104 && this.height === 195) || (this.width === 32 && this.height === 25)) window.__late.closes++; return oc.apply(this, arguments); }; window.__lateMs = __MS__; };
const LATE = (ms) => "(" + LATEFN.toString().replace("__MS__", String(ms)) + ")()";
const NOCANVASBM = () => { const orig = window.createImageBitmap.bind(window); window.createImageBitmap = function (src) { if (src instanceof HTMLCanvasElement || (typeof OffscreenCanvas !== "undefined" && src instanceof OffscreenCanvas)) return Promise.reject(new Error("injected bitmap failure")); return orig.apply(null, arguments); }; };
const STATE = () => { const E = window.SwoobahEnvWorld; if (!E) return null; const c = E.census(); return { ready: c.ready, failed: c.failed && String(c.failed).slice(0, 100), notes: c.notes, zones: c.zones.map((z) => z.id + ":" + z.ready), z2surfaces: c.surfaces.filter((s) => /zone2/.test(s.id)).length, allSurfaces: c.surfaces.length, guard: c.lantern.guard }; };
(async () => {
  let browser; const out = { cases: {} }; const PINS = [4200, 24382];
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser); const F = {};
    const fr = async (page) => { await L.settle(page, "desktop"); const o = []; for (const T of PINS) o.push(await L.pinShot(page, T)); return o; };
    { const { page } = await L.open(browser, "desktop", "", "v7", {}); F.D = await fr(page); await page.close(); }
    const cases = [
      ["index-throw", { engine: IDXT }, {}, "D", 12],
      ["host-cb-throw", { engine: HOST }, {}, "B?", 6],
      ["late-bitmaps-drop", { engine: W4(SRC) }, { onNewDoc: LATE(14000) }, null, 26],
      ["late-bitmaps-control-no-drop", { engine: W4(SRC) }, { onNewDoc: LATE(1500) }, null, 12],
      ["sprite-bitmap-fail", { engine: SRC }, { onNewDoc: NOCANVASBM }, "D", 8],
      ["lantern-pending-stub", { engine: STUB + SRC }, {}, null, 24],
      ["lantern-pending-reduced", { engine: STUB + SRC }, { rm: true }, null, 24],
      ["lantern-control-normal", { engine: SRC }, {}, null, 14]
    ];
    for (const [name, arm, extra, ref, waitS] of cases) {
      const r = { name }; const warns = []; const t0 = Date.now();
      try {
        const o = await L.open(browser, "desktop", "?env=new", arm, Object.assign({ noEnvWait: true }, extra)); const page = o.page;
        page.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") warns.push(m.type() + ": " + m.text().slice(0, 130)); });
        for (let k = 0; k < waitS; k++) { await sleep(1000); }
        r.state = await page.evaluate(STATE); if (name.indexOf("late-bitmaps") === 0) r.late = await page.evaluate(() => window.__late);
        r.pageErrors = o.errs.filter((e) => /^pageerror/.test(e)); r.consoleErrors = o.errs.filter((e) => !/^pageerror/.test(e) && !/Failed to load resource/.test(e)).slice(0, 4);
        r.lanternWarns = warns.filter((w) => /LANTERN GUARD/.test(w)).length; r.hostThrowLogs = o.errs.filter((e) => /host load callback threw/.test(e)).length;
        if (name.indexOf("lantern-pending") === 0) { await sleep(10000); r.lanternWarnsAfter10sMore = warns.filter((w) => /LANTERN GUARD/.test(w)).length; r.state2 = await page.evaluate(STATE); }
        if (ref) { const f = await fr(page); const refName = ref === "B?" ? "D" : ref; r.pix = []; if (ref === "D") for (let i = 0; i < PINS.length; i++) { const q = await cmp(F.D[i], f[i]); r.pix.push({ vs: "D", pin: PINS[i], diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max) }); } }
        await page.close();
      } catch (e) { r.exception = String(e.message).slice(0, 200); }
      out.cases[name] = r; console.log(name, JSON.stringify({ state: r.state && { ready: r.state.ready, failed: r.state.failed, zones: r.state.zones, z2s: r.state.z2surfaces, notes: r.state.notes }, late: r.late, pageErrors: r.pageErrors && r.pageErrors.length, cons: r.consoleErrors, lw: r.lanternWarns, lw2: r.lanternWarnsAfter10sMore, hostLogs: r.hostThrowLogs, pix: r.pix && r.pix.map((p) => p.diffPx), ex: r.exception }));
    }
    L.writeJson("a6.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
