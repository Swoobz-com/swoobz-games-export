/* run4 M2 cause probe 3 (maker). WHERE in the plant path do A (all at once) and B (zone2 manifest +6 s) differ? Instrumented copy exposes zone 1's plant layer bitmaps (L.bm), its plant
 * group rasters (g.bm, g.gbm, after a forced re-render at the pinned time) and counts OffscreenCanvas / createImageBitmap calls over time. Each bitmap is read back through a fresh
 * willReadFrequently (CPU) canvas and hashed, so the hash is the bitmap's pixels and not the reader's raster path. usage: node m2dump.cjs [engineFile] [tag] [sw]. Output ../m2dump<tag>.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const ENG = process.argv[2] || path.join(L.WT, "js/envworld.js"); const TAG = process.argv[3] || ""; const SW = process.argv[4] === "sw"; const SRC = fs.readFileSync(ENG, "utf8");
const A1 = "var oldQuads = null, lanternSprites = null, lanternFor = '';"; if (SRC.indexOf(A1) < 0) throw new Error("anchor missing");
const INSTR = SRC.replace(A1, A1 + " root.__z1 = function () { var Z = S.zoneById.zone1; return { layers: Z.layers.filter(function (L) { return L.kind === 'stem' || L.kind === 'cap'; }).map(function (L) { return [L.id, L.bm]; }), groups: Z.cache ? Object.keys(Z.cache.groups).map(function (k) { var g = Z.cache.groups[k]; g.tq = NaN; return [k, g]; }) : [] }; };");
const HOOK = () => { window.__cnt = { oc: [], cib: [] }; const t0 = performance.now(); const OC = window.OffscreenCanvas; window.OffscreenCanvas = class extends OC { constructor(w, h) { super(w, h); window.__cnt.oc.push([Math.round(performance.now() - t0), w, h]); } };
  const cib = window.createImageBitmap; window.createImageBitmap = function () { window.__cnt.cib.push(Math.round(performance.now() - t0)); return cib.apply(this, arguments); }; };
const OUT = path.join(L.VV, "m2dump" + TAG + ".json"); const PIN = 4200;
const VARS = { A: {}, B: { "assets/env-world/zone2/manifest.json": 6000 } };
const READ = async () => { const h = async (bm) => { const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let x = 2166136261; for (let i = 0; i < d.length; i++) { x ^= d[i]; x = Math.imul(x, 16777619) >>> 0; } return bm.width + "x" + bm.height + ":" + x.toString(16); };
  const z = window.__z1(); const lay = {}; for (const [id, bm] of z.layers) lay[id] = await h(bm); return { lay, nGroups: z.groups.length }; };
const READG = async () => { const h = async (bm) => { if (!bm) return null; const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let x = 2166136261; for (let i = 0; i < d.length; i++) { x ^= d[i]; x = Math.imul(x, 16777619) >>> 0; } return bm.width + "x" + bm.height + ":" + x.toString(16); };
  const z = window.__z1(); const o = {}; for (const [k, g] of z.groups) o[k] = { bm: await h(g.bm), gbm: await h(g.gbm), tq: g.tq }; return o; };
(async () => {
  let br; const out = { engine: ENG, sw: SW, v: {} };
  try {
    await L.startServer(); br = await L.launch(SW ? ["--disable-accelerated-2d-canvas"] : []); const F = {};
    for (const vn of Object.keys(VARS)) {
      const dl = VARS[vn]; const router = async (u) => { for (const k of Object.keys(dl)) if (u.indexOf(k) === 0) await L.sleep(dl[k]); return null; };
      const { page } = await L.open(br, "desktop", "?env=new", { engine: INSTR }, { router, noEnvWait: true, onNewDoc: HOOK });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 120000, polling: 250 });
      await L.settle(page, "desktop"); const lay = await page.evaluate(READ);
      await page.evaluate((T) => { window.__z1(); window.__envPin(T); window.pinDrift(1234); }, PIN); await L.quiet(page); await L.sleep(300);      /* __z1 cleared g.tq: the next frame re-renders every group at the pinned time */
      const grp = await page.evaluate(READG); const cnt = await page.evaluate(() => ({ oc: window.__cnt.oc.length, cib: window.__cnt.cib.length, ocTimes: window.__cnt.oc.map((x) => x[0]) }));
      const zones = await page.evaluate(() => window.SwoobahEnvWorld.census().zones.map((z) => z.id + "@" + Math.round(z.joinMs)));
      out.v[vn] = { zones, lay: lay.lay, grp, cnt: { oc: cnt.oc, cib: cnt.cib } }; out.v[vn].ocTimes = cnt.ocTimes;
      console.log(vn, JSON.stringify(zones), "oc", cnt.oc, "cib", cnt.cib, "groups", JSON.stringify(grp).slice(0, 400)); await page.close(); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
    const dl = Object.keys(out.v.A.lay).filter((k) => out.v.A.lay[k] !== out.v.B.lay[k]); const dg = Object.keys(out.v.A.grp).filter((k) => JSON.stringify(out.v.A.grp[k]) !== JSON.stringify(out.v.B.grp[k]));
    out.layersDiffer = dl; out.groupsDiffer = dg; console.log("layers differ", JSON.stringify(dl), "of", Object.keys(out.v.A.lay).length, "groups differ", JSON.stringify(dg), "of", Object.keys(out.v.A.grp).length);
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { if (br) await br.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
