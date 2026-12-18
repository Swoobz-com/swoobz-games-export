/* run4 M2 cause probe 2 (maker). Is the A-vs-B difference in the DATA of zone 1's plant rasters or in the canvas OBJECTS they are drawn on?
 * Instrumented copy: window.__evict() evicts every zone cache (quiet) and repaints, so the next frame builds fresh canvases from the same data.
 * Per variant (A all at once, B zone2 manifest +6 s): shot at pin 4200 (base), __evict, shot (rebuilt), __evict again, shot (rebuilt2).
 * usage: node m2accel.cjs [engineFile] [tag] [sw]   sw = launch Chrome with --disable-accelerated-2d-canvas. Output ../m2accel<tag>.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const ENG = process.argv[2] || path.join(L.WT, "js/envworld.js"); const TAG = process.argv[3] || ""; const SW = process.argv[4] === "sw"; const SRC = fs.readFileSync(ENG, "utf8");
const A1 = "var oldQuads = null, lanternSprites = null, lanternFor = '';"; if (SRC.indexOf(A1) < 0) throw new Error("anchor missing");
const INSTR = SRC.replace(A1, A1 + " root.__evict = function () { S.zones.forEach(function (Z) { evictZone(Z, true); }); needPaint(); }; root.__builds = function () { return S.cacheBuilds; };");
const OUT = path.join(L.VV, "m2accel" + TAG + ".json"); const PIN = 4200;
const VARS = { A: {}, B: { "assets/env-world/zone2/manifest.json": 6000 } };
(async () => {
  let br; const out = { engine: ENG, sw: SW, pin: PIN, info: {}, pairs: {} };
  try {
    await L.startServer(); br = await L.launch(SW ? ["--disable-accelerated-2d-canvas"] : []); const cmp = await L.comparator(br); const F = {};
    for (const vn of Object.keys(VARS)) {
      const dl = VARS[vn]; const router = async (u) => { for (const k of Object.keys(dl)) if (u.indexOf(k) === 0) await L.sleep(dl[k]); return null; };
      const { page, errs } = await L.open(br, "desktop", "?env=new", { engine: INSTR }, { router, noEnvWait: true });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 120000, polling: 250 });
      await L.settle(page, "desktop"); F[vn] = { base: await L.pinShot(page, PIN) }; const b0 = await page.evaluate(() => window.__builds());
      await page.evaluate(() => window.__evict()); await L.sleep(300); F[vn].rebuilt = await L.pinShot(page, PIN); const b1 = await page.evaluate(() => window.__builds());
      await page.evaluate(() => window.__evict()); await L.sleep(300); F[vn].rebuilt2 = await L.pinShot(page, PIN); const b2 = await page.evaluate(() => window.__builds());
      out.info[vn] = { zones: await page.evaluate(() => window.SwoobahEnvWorld.census().zones.map((z) => z.id + ":" + z.ready + "@" + Math.round(z.joinMs))), cacheBuilds: [b0, b1, b2], errs: errs.filter((e) => !/favicon|Failed to load resource/.test(e)).slice(0, 3) };
      console.log(vn, JSON.stringify(out.info[vn])); await page.close();
    }
    for (const [a, b] of [["A.base", "B.base"], ["A.rebuilt", "B.rebuilt"], ["A.rebuilt2", "B.rebuilt2"], ["A.base", "A.rebuilt"], ["B.base", "B.rebuilt"], ["A.base", "B.rebuilt"], ["A.rebuilt", "A.rebuilt2"]]) {
      const [va, sa] = a.split("."), [vb, sb] = b.split("."); const r = await cmp.cmp(F[va][sa], F[vb][sb]); out.pairs[a + "_vs_" + b] = { diffPx: r.diffPx, max: r.max, bbox: r.bbox }; console.log(a + "_vs_" + b, JSON.stringify(out.pairs[a + "_vs_" + b]));
    }
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { if (br) await br.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
