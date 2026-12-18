/* verify-r1 A6e: bisect the post-abort residue: abort at the very first global step; repaint/resize after the abort; two default loads for noise */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const SRC = fs.readFileSync(path.join(L.WT, "js/envworld.js"), "utf8"), sleep = L.sleep;
const rep = (s, a, b) => { if (s.indexOf(a) < 0) throw new Error("patch anchor missing: " + a); return s.replace(a, () => b); };
const NOCANVASBM = () => { const orig = window.createImageBitmap.bind(window); window.createImageBitmap = function (src) { if (src instanceof HTMLCanvasElement || (typeof OffscreenCanvas !== "undefined" && src instanceof OffscreenCanvas)) return Promise.reject(new Error("injected bitmap failure")); return orig.apply(null, arguments); }; };

const X1 = rep(SRC, "function settleSteps() {", "function settleSteps() { throw new Error(\"injected first-step throw\");");
(async () => {
  let browser; const out = {}; const PINS = [4200];
  try {
    await L.startServer(); browser = await L.launch(process.env.CPU ? ["--disable-gpu"] : []); const comp = await L.comparator(browser);
    const fr = async (page) => { await L.settle(page, "desktop"); const o = []; for (const T of PINS) o.push(await L.pinShot(page, T)); return o; };
    let D; { const { page } = await L.open(browser, "desktop", "", "v7", {}); D = await fr(page); await page.close(); }
    L.save(D[0], L.VV + "/frames/a6e" + (process.env.CPU ? "-cpu" : "") + "/D.png"); { const { page } = await L.open(browser, "desktop", "", "v7", {}); const D2 = await fr(page); await page.close(); out.defaultVsDefault = await comp.cmp(D[0], D2[0]); console.log("default-vs-default", JSON.stringify(out.defaultVsDefault)); }
    const cases = [["firststep-throw", { engine: X1 }, {}], ["sprite-fail-resize", { engine: SRC }, { onNewDoc: NOCANVASBM }, true]];
    for (const [name, arm, extra, doResize] of cases) {
      const o = await L.open(browser, "desktop", "?env=new", arm, Object.assign({ noEnvWait: true }, extra)); await sleep(8000);
      const st = await o.page.evaluate(() => { const c = window.SwoobahEnvWorld && window.SwoobahEnvWorld.census(); return c && { ready: c.ready, failed: String(c.failed).slice(0, 80), zones: c.zones.map((z) => z.id + ":" + z.ready), mode: window.__envMode(), envReady: window.__envReady() }; });
      if (doResize) { await o.page.evaluate(() => { window.dispatchEvent(new Event("resize")); }); await sleep(1500); }
      const E = await fr(o.page); L.save(E[0], L.VV + "/frames/a6e" + (process.env.CPU ? "-cpu" : "") + "/" + name + ".png");
      const q = await comp.cmp(D[0], E[0]); out[name] = { st, vsD: q }; console.log(name, JSON.stringify(out[name])); await o.page.close();
    }
    L.writeJson(process.env.CPU ? "a6e-cpu.json" : "a6e.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
