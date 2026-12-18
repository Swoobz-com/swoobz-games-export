/* verify-r1 A6b: control for sprite-bitmap-fail: does the injected createImageBitmap failure alone change the default board? */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const SRC = fs.readFileSync(path.join(L.WT, "js/envworld.js"), "utf8"), sleep = L.sleep;
const rep = (s, a, b) => { if (s.indexOf(a) < 0) throw new Error("patch anchor missing: " + a); return s.replace(a, () => b); };
const NOCANVASBM = () => { const orig = window.createImageBitmap.bind(window); window.createImageBitmap = function (src) { if (src instanceof HTMLCanvasElement || (typeof OffscreenCanvas !== "undefined" && src instanceof OffscreenCanvas)) return Promise.reject(new Error("injected bitmap failure")); return orig.apply(null, arguments); }; };
(async () => {
  let browser; const out = {}; const PINS = [4200, 24382];
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser);
    const fr = async (page) => { await L.settle(page, "desktop"); const o = []; for (const T of PINS) o.push(await L.pinShot(page, T)); return o; };
    let D; { const { page } = await L.open(browser, "desktop", "", "v7", {}); D = await fr(page); await page.close(); }
    let C; { const { page } = await L.open(browser, "desktop", "", "v7", { onNewDoc: NOCANVASBM }); C = await fr(page); await page.close(); }
    out.defaultWithInjection_vs_D = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(D[i], C[i]); out.defaultWithInjection_vs_D.push({ pin: PINS[i], diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max) }); }
    let E; { const o = await L.open(browser, "desktop", "?env=new", "v7", { onNewDoc: NOCANVASBM, noEnvWait: true }); await sleep(8000); const st = await o.page.evaluate(() => { const c = window.SwoobahEnvWorld && window.SwoobahEnvWorld.census(); return c && { ready: c.ready, failed: String(c.failed).slice(0, 80) }; }); out.envState = st; E = await fr(o.page); await o.page.close(); }
    out.envFail_vs_defaultWithInjection = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(C[i], E[i]); out.envFail_vs_defaultWithInjection.push({ pin: PINS[i], diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max) }); }
    console.log(JSON.stringify(out)); L.writeJson("a6b.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
