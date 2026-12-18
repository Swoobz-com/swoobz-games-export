/* verify-r1: is a page with the env module loaded but NOT ready (zones.json never answers, shipped engine) identical to the default board? frames WITHOUT the __envPin seam (what a player gets)
 * and WITH it (the harness seam). Also HEAD (M1 v7d) engine as control for "pre-existing". Output ../pend.json */
const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs"); const never = () => new Promise(() => {});
const noPin = async (page, T) => { await page.evaluate(() => { window.pinDrift(1234); }); await L.sleep(150); await L.quiet(page); await L.sleep(80); return page.evaluate("document.getElementById(\"screen\").toDataURL(\"image/png\")"); };
(async () => {
  let browser; const out = {};
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser); const F = {};
    const arms = [["D", "", "v7", {}], ["P-shipped", "?env=new", "v7", { router: async (u) => { if (u === "assets/env-world/zones.json") await never(); }, noEnvWait: true }], ["P-m1", "?env=new", { engine: L.M1SRC }, { router: async (u) => { if (u === "assets/env-world/zones.json") await never(); }, noEnvWait: true }]];
    for (const [name, q, arm, extra] of arms) {
      const { page } = await L.open(browser, "desktop", q, arm, extra); await L.settle(page, "desktop");
      const st = await page.evaluate(() => ({ mode: window.__envMode(), hasE: typeof window.SwoobahEnvWorld, ready: window.SwoobahEnvWorld ? window.SwoobahEnvWorld.ready() : null }));
      F[name] = { noPin: [await noPin(page, 0), await noPin(page, 0)], withPin: [await L.pinShot(page, 4200), await L.pinShot(page, 24382)], st }; await page.close();
    }
    for (const k of ["P-shipped", "P-m1"]) { out[k] = { state: F[k].st, noPin_vs_D: [], withPin_vs_D: [] }; for (let i = 0; i < 2; i++) { const a = await cmp(F.D.noPin[i], F[k].noPin[i]); out[k].noPin_vs_D.push(a.total); const b = await cmp(F.D.withPin[i], F[k].withPin[i]); out[k].withPin_vs_D.push({ diffPx: b.total, max: Math.max(b.box.max, b.reachRing.max, b.outside.max) }); } }
    out.D = F.D.st; console.log(JSON.stringify(out)); L.writeJson("pend.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
