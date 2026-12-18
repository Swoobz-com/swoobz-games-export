/* verify-r2 (mine): WHERE do late-join frames differ from the all-at-once frames? latejoin.cjs showed B (zone2 +6 s) and C (zone1 +6 s) differ from A at every pin by 181-430 px, max 10 levels, D by 0.
 * Variants: A none, B zone2 manifest +6 s, C zone1 manifest +6 s, N zone2 404 (reference = v6-equal zone 1 alone). Frames at pins; per pair bbox of ALL differing px converted to plate coordinates,
 * class by zone boxes (+reach) from census, level histogram. Also pixel diff of A and B vs N OUTSIDE zone 2 reach (gate 1b under late join). Output ../latejoin3.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const OUT = path.join(L.VV, "latejoin3.json"); const PINS = [1500, 4200, 24382];
const VARS = { A: {}, B: { d: { "assets/env-world/zone2/manifest.json": 6000 } }, C: { d: { "assets/env-world/zone1/manifest.json": 6000 } }, N: { r: { "assets/env-world/zone2/manifest.json": { status: 404, type: "text/plain", body: "nf" } } } };
const INFO = () => { const c = window.SwoobahEnvWorld.census(), v = window.SwoobahBoardXL.view; return { view: { x: v.x, y: v.y, s: v.scale }, zones: c.zones.map((z) => ({ id: z.id, box: z.box, reach: z.reachPx, ready: z.ready, joinMs: z.joinMs })), notes: c.notes.length, cacheBuilds: c.cacheBuilds, evictions: c.evictions }; };
const DIFF = async (a, b) => { const p = window.__cp; return p(a, b); };
(async () => {
  let br; const out = { variants: {}, pairs: {} };
  try {
    await L.startServer(); br = await L.launch(); const cp = await br.newPage();
    await cp.evaluate(() => { window.decode = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
      window.diffs = async (u1, u2) => { const a = await decode(u1), b = await decode(u2); const hist = {}; let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const pts = []; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2]), Math.abs(a.d[i + 3] - b.d[i + 3])); if (!d) continue; n++; hist[d] = (hist[d] || 0) + 1; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; if (pts.length < 100000) pts.push([x, y, d]); } return { w: a.w, h: a.h, n, hist, bbox: n ? [x0, y0, x1, y1] : null, pts }; }; });
    const F = {};
    for (const vn of Object.keys(VARS)) {
      const V = VARS[vn]; const router = async (u) => { for (const k of Object.keys(V.d || {})) if (u.indexOf(k) === 0) await L.sleep(V.d[k]); return null; };
      const { page } = await L.open(br, "desktop", "?env=new", "v7", { router, routes: Object.fromEntries(Object.entries(V.r || {})), noEnvWait: true });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 120000, polling: 250 });
      await L.settle(page, "desktop"); const info = await page.evaluate(INFO); out.variants[vn] = info; F[vn] = []; for (const T of PINS) F[vn].push(await L.pinShot(page, T)); await page.close();
      console.log(vn, JSON.stringify(info.zones.map((z) => z.id + ":" + z.ready + "@" + z.joinMs)), "cacheBuilds", info.cacheBuilds, "evictions", info.evictions); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
    const v = out.variants.A.view, zb = {}; out.variants.A.zones.forEach((z) => { zb[z.id] = z; });
    const toPlate = (x, y) => [(x - v.x) / v.s, (y - v.y) / v.s]; const inBox = (p, z, m) => p[0] >= z.box[0] - m && p[0] < z.box[2] + m && p[1] >= z.box[1] - m && p[1] < z.box[3] + m;
    for (const [a, b] of [["A", "B"], ["A", "C"], ["N", "A"], ["N", "B"], ["N", "C"]]) for (let i = 0; i < PINS.length; i++) {
      const r = await cp.evaluate((u1, u2) => window.diffs(u1, u2), F[a][i], F[b][i]); const cls = { z1box: 0, z2box: 0, z2reach: 0, z1only: 0, other: 0 }; let maxOutsideReach = 0, nOutsideReach = 0, over1OutsideReach = 0;
      for (const [x, y, d] of r.pts) { const p = toPlate(x, y); const in2 = inBox(p, zb.zone2, 0), in2r = inBox(p, zb.zone2, zb.zone2.reach + 3), in1 = inBox(p, zb.zone1, 0); if (in2) cls.z2box++; else if (in2r) cls.z2reach++; else { nOutsideReach++; if (d > maxOutsideReach) maxOutsideReach = d; if (d > 1) over1OutsideReach++; if (in1) cls.z1box++; else cls.other++; } }
      const key = a + "_vs_" + b + "@" + PINS[i]; out.pairs[key] = { n: r.n, hist: r.hist, bboxPlate: r.bbox && [toPlate(r.bbox[0], r.bbox[1]).map(Math.round), toPlate(r.bbox[2], r.bbox[3]).map(Math.round)], cls, nOutsideReach, maxOutsideReach, over1OutsideReach, ptsKept: r.pts.length };
      console.log(key, JSON.stringify(out.pairs[key]).slice(0, 420));
    }
    out.zoneBoxes = { z1: zb.zone1.box, z2: zb.zone2.box, z2reach: zb.zone2.reach }; fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { if (br) await br.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
