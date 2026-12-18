/* run4 M2 cause probe 5 (maker). Can a page-level GPU workload that has NOTHING to do with the engine reproduce the late-join difference?
 * All variants: zone 2 manifest 404 (zone 1 alone, no join after the first, the engine never sees a second zone). After settle, before the pinned shots:
 *   N   : nothing
 *   NP  : texture pressure: 24 noise bitmaps 1024x1024 made and drawn down-scaled (smoothing high) into an offscreen canvas outside the engine, kept alive
 *   NL  : the zone-2-sized load outside the engine: the plate (board-plate-XL.png) decoded, bitmapped, drawn into a plate-size offscreen canvas + one getImageData of a 600x400 crop
 *   N2  : N again (noise floor of the instrument)
 * Shots at pins 1500 / 4200 / 24382, each compared with N. usage: node m2perturb.cjs [engineFile] [tag] [sw]. Output ../m2perturb<tag>.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const ENG = process.argv[2] || path.join(L.WT, "js/envworld.js"); const TAG = process.argv[3] || ""; const SW = process.argv[4] === "sw"; const SRC = fs.readFileSync(ENG, "utf8");
const OUT = path.join(L.VV, "m2perturb" + TAG + ".json"); const PINS = [1500, 4200, 24382];
const R404 = { "assets/env-world/zone2/manifest.json": { status: 404, type: "text/plain", body: "nf" } };
const WORK = {
  N: null, N2: null,
  NP: async () => { window.__keep = []; const oc = new OffscreenCanvas(2048, 1024), g = oc.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    for (let i = 0; i < 24; i++) { const c = new OffscreenCanvas(1024, 1024), x = c.getContext("2d"); const id = x.createImageData(1024, 1024); for (let k = 0; k < id.data.length; k++) id.data[k] = (k * 2654435761 + i * 97) >>> 24; x.putImageData(id, 0, 0); const bm = await createImageBitmap(c); window.__keep.push(bm); g.drawImage(bm, (i % 8) * 256, Math.floor(i / 8) * 256, 497, 497); }
    window.__keep.push(oc); return window.__keep.length; },
  NL: async () => { window.__keep = []; const im = new Image(); im.src = "characterpacman/board-plate-XL.png?probe=1"; await im.decode(); const bm = await createImageBitmap(im); const oc = new OffscreenCanvas(im.naturalWidth, im.naturalHeight), g = oc.getContext("2d"); g.drawImage(bm, 0, 0);
    const d = g.getImageData(860, 0, 600, 400).data; window.__keep.push(bm, oc); return d.length; }
};
(async () => {
  let br; const out = { engine: ENG, sw: SW, work: {}, pairs: {} };
  try {
    await L.startServer(); br = await L.launch(SW ? ["--disable-accelerated-2d-canvas"] : []); const cmp = await L.comparator(br); const F = {};
    for (const vn of Object.keys(WORK)) {
      const { page, errs } = await L.open(br, "desktop", "?env=new", { engine: SRC }, { routes: R404, noEnvWait: true });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 120000, polling: 250 });
      await L.sleep(4000);      /* past the load ramp, the way a +6 s join comes after it */
      if (WORK[vn]) { out.work[vn] = await page.evaluate("(" + WORK[vn].toString() + ")()"); await L.sleep(500); }
      await L.settle(page, "desktop"); F[vn] = []; for (const T of PINS) F[vn].push(await L.pinShot(page, T));
      console.log(vn, "work", out.work[vn], "errs", JSON.stringify(errs.filter((e) => !/favicon|Failed to load resource|404/.test(e)).slice(0, 2))); await page.close();
    }
    for (const vn of ["N2", "NP", "NL"]) for (let i = 0; i < PINS.length; i++) { const r = await cmp.cmp(F.N[i], F[vn][i]); out.pairs["N_vs_" + vn + "@" + PINS[i]] = { diffPx: r.diffPx, max: r.max, bbox: r.bbox }; console.log("N_vs_" + vn + "@" + PINS[i], JSON.stringify(out.pairs["N_vs_" + vn + "@" + PINS[i]])); }
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { if (br) await br.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
