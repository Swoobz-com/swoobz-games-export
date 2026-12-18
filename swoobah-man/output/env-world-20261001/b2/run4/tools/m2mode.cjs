/* run4 M2 cause probe 4 (maker). Which raster path does each variant's plant group take? Shots at pin 4200 of A (all at once), B (zone2 manifest +6 s), N (zone2 404) for:
 *   gpu/E0  : default Chrome, engine as given
 *   sw/E0   : Chrome --disable-accelerated-2d-canvas, engine as given
 *   gpu/E1  : default Chrome, engine with the plant group canvas context forced to the CPU path (willReadFrequently), the candidate fix
 * Every shot is compared with gpu/E0/A. usage: node m2mode.cjs [engineFile] [tag]. Output ../m2mode<tag>.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const ENG = process.argv[2] || path.join(L.WT, "js/envworld.js"); const TAG = process.argv[3] || ""; const E0 = fs.readFileSync(ENG, "utf8");
const M = "g.cx = g.cv.getContext('2d');"; if (E0.indexOf(M) < 0) throw new Error("mutation anchor missing");
const E1 = E0.replace(M, "g.cx = g.cv.getContext('2d', kind === 'plants' ? { willReadFrequently: true } : undefined);");
const OUT = path.join(L.VV, "m2mode" + TAG + ".json"); const PIN = 4200;
const VARS = { A: { d: {} }, B: { d: { "assets/env-world/zone2/manifest.json": 6000 } }, N: { d: {}, r: { "assets/env-world/zone2/manifest.json": { status: 404, type: "text/plain", body: "nf" } } } };
const RUNS = [["gpu", "E0", E0], ["gpu", "E1", E1], ["sw", "E0", E0]];
(async () => {
  const out = { engine: ENG, pin: PIN, zones: {}, vsGpuE0A: {}, pairs: {} }; const F = {};
  try {
    await L.startServer();
    for (const mode of ["gpu", "sw"]) {
      const br = await L.launch(mode === "sw" ? ["--disable-accelerated-2d-canvas"] : []);
      try {
        for (const [m, en, src] of RUNS) { if (m !== mode) continue;
          for (const vn of Object.keys(VARS)) {
            const V = VARS[vn]; const router = async (u) => { for (const k of Object.keys(V.d)) if (u.indexOf(k) === 0) await L.sleep(V.d[k]); return null; };
            const { page } = await L.open(br, "desktop", "?env=new", { engine: src }, { router, routes: V.r || {}, noEnvWait: true });
            await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 120000, polling: 250 });
            await L.settle(page, "desktop"); const key = m + "/" + en + "/" + vn; F[key] = await L.pinShot(page, PIN);
            out.zones[key] = await page.evaluate(() => window.SwoobahEnvWorld.census().zones.map((z) => z.id + ":" + z.ready + "@" + Math.round(z.joinMs))); console.log(key, JSON.stringify(out.zones[key])); await page.close();
          }
        }
      } finally { await br.close(); }
    }
    const br2 = await L.launch(); const cmp = await L.comparator(br2);
    try {
      for (const k of Object.keys(F)) { const r = await cmp.cmp(F["gpu/E0/A"], F[k]); out.vsGpuE0A[k] = { diffPx: r.diffPx, max: r.max, bbox: r.bbox }; console.log("gpu/E0/A vs", k, JSON.stringify(out.vsGpuE0A[k])); }
      for (const [a, b] of [["gpu/E0/N", "gpu/E1/N"], ["gpu/E1/A", "gpu/E1/B"], ["sw/E0/A", "sw/E0/B"], ["gpu/E0/B", "sw/E0/B"]]) { const r = await cmp.cmp(F[a], F[b]); out.pairs[a + "_vs_" + b] = { diffPx: r.diffPx, max: r.max, bbox: r.bbox }; console.log(a + "_vs_" + b, JSON.stringify(out.pairs[a + "_vs_" + b])); }
    } finally { await br2.close(); }
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
