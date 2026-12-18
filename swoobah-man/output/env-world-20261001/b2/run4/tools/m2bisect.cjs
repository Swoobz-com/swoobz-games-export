/* run4 M2 layer bisect (maker). A (all at once) vs B (zone2 manifest +6 s). After settle, at pin 4200: base shot, a "bump" shot (setOpt of a key to its own value: only optGen moves, so every
 * cached raster re-renders), then one shot per opt key switched off (restored after). The key whose removal makes A == B names the layer. usage: node m2bisect.cjs [engineFile] [tag] */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const ENG = process.argv[2] || path.join(L.WT, "js/envworld.js"); const TAG = process.argv[3] || ""; const SRC = fs.readFileSync(ENG, "utf8");
const OUT = path.join(L.VV, "m2bisect" + TAG + ".json"); const PIN = 4200;
const VARS = { A: {}, B: { "assets/env-world/zone2/manifest.json": 6000 } };
(async () => {
  let br; const out = { engine: ENG, pin: PIN, shots: {}, pairs: {} };
  try {
    await L.startServer(); br = await L.launch(); const cmp = await L.comparator(br); const F = {};
    for (const vn of Object.keys(VARS)) {
      const dl = VARS[vn]; const router = async (u) => { for (const k of Object.keys(dl)) if (u.indexOf(k) === 0) await L.sleep(dl[k]); return null; };
      const { page } = await L.open(br, "desktop", "?env=new", { engine: SRC }, { router, noEnvWait: true });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 120000, polling: 250 });
      await L.settle(page, "desktop"); const keys = Object.keys(await page.evaluate(() => window.SwoobahEnvWorld.getOpt())); out.keys = keys;
      F[vn] = { base: await L.pinShot(page, PIN) };
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt("flow", true)); F[vn].bump = await L.pinShot(page, PIN);
      for (const k of keys) { await page.evaluate((k) => window.SwoobahEnvWorld.setOpt(k, false), k); F[vn]["off:" + k] = await L.pinShot(page, PIN); await page.evaluate((k) => window.SwoobahEnvWorld.setOpt(k, true), k); }
      F[vn].again = await L.pinShot(page, PIN);
      console.log(vn, "shots", Object.keys(F[vn]).length); await page.close();
    }
    for (const s of Object.keys(F.A)) { const r = await cmp.cmp(F.A[s], F.B[s]); out.pairs[s] = { diffPx: r.diffPx, max: r.max, bbox: r.bbox }; console.log(s, JSON.stringify(out.pairs[s])); }
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { if (br) await br.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
