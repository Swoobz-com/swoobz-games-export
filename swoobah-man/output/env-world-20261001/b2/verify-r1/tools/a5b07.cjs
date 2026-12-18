/* verify-r1 A5: B07 polygon flowExclude (innerAlpha over every polygon px + rendered flow ON vs OFF inside the polygon; control = manifest copy without the poly) and S01 lift (point-wise peak-to-peak of the posed sprite over 3 periods).
 * usage: node a5b07.cjs <desktop|phone>. Output ../a5b07-<vp>.json */
const L = require("./vlib.cjs"); const fs = require("fs"), path = require("path");
const vp = process.argv[2] || "desktop";
const z2 = JSON.parse(fs.readFileSync(path.join(L.WT, "assets/env-world/zone2/manifest.json"), "utf8"));
const ctlMan = JSON.parse(JSON.stringify(z2)); delete ctlMan.masks[1].flowExclude;
const CTL = { "assets/env-world/zone2/manifest.json": { body: JSON.stringify(ctlMan), type: "application/json" } };
const POLY = [[1346, 294], [1433, 294], [1433, 348], [1346, 348]], PINS = [4200, 7000, 11000, 16000, 24382, 33000];
async function run(name, routes) {
  const browser = await L.launch(); const o = { name };
  try {
    const { page, errs } = await L.open(browser, vp, "?env=new", "v7", { routes }); await L.settle(page, vp);
    if (vp === "phone") { let ok = null; for (const [c, r] of [[24, 2], [28, 2], [30, 3], [26, 3], [20, 2], [13, 2]]) { await page.evaluate((c, r) => { window.SwoobahXLPlay.__placeAt(c, r); window.pinDrift(1234); }, c, r); await L.sleep(2500); const inView = await page.evaluate((P) => { const v = window.SwoobahBoardXL.view, cv = document.getElementById("screen"); const x0 = v.x + P[0][0] * v.scale, x1 = v.x + P[1][0] * v.scale, y0 = v.y + P[0][1] * v.scale, y1 = v.y + P[2][1] * v.scale; return x0 >= 0 && x1 <= cv.width && y0 >= 0 && y1 <= cv.height; }, POLY); if (inView) { ok = [c, r]; break; } } o.phoneCell = ok; await page.evaluate(() => { const B = window.SwoobahBoardXL, c = B.camera(); window.__camfix = () => B.camera(c); window.__camfix(); window.pinDrift(1234); }); }
    o.z2ready = await page.evaluate(() => window.SwoobahEnvWorld.census().zones.find((z) => z.id === "zone2").ready);
    o.inner = await page.evaluate((P) => { let n = 0, nz = 0, maxA = 0; for (let y = P[0][1]; y <= P[2][1]; y++) for (let x = P[0][0]; x <= P[1][0]; x++) { const a = window.SwoobahEnvWorld.innerAlpha("P02", x, y, "zone2"); n++; if (a > 0) { nz++; if (a > maxA) maxA = a; } } return { px: n, nonzero: nz, maxAlpha: maxA }; }, POLY);
    const rect = await page.evaluate((P) => { const v = window.SwoobahBoardXL.view; return [Math.ceil(v.x + P[0][0] * v.scale), Math.ceil(v.y + P[0][1] * v.scale), Math.floor(v.x + P[1][0] * v.scale), Math.floor(v.y + P[2][1] * v.scale)]; }, POLY);
    o.rect = rect; o.flow = [];
    await page.evaluate(() => { window.dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; }; });
    for (const T of PINS) {
      if (vp === "phone") await page.evaluate(() => window.__camfix());
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt("flow", false)); const off = await L.pinShot(page, T);
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt("flow", true)); if (vp === "phone") await page.evaluate(() => window.__camfix()); const on = await L.pinShot(page, T);
      o.flow.push(await page.evaluate(async (a, b, rc) => { const d1 = await window.dec(a), d2 = await window.dec(b); let n = 0, mx = 0, ring = 0; for (let y = 0; y < d1.h; y++) for (let x = 0; x < d1.w; x++) { const i = (y * d1.w + x) * 4, d = Math.max(Math.abs(d1.d[i] - d2.d[i]), Math.abs(d1.d[i + 1] - d2.d[i + 1]), Math.abs(d1.d[i + 2] - d2.d[i + 2])); if (!d) continue; if (x >= rc[0] && x < rc[2] && y >= rc[1] && y < rc[3]) { n++; if (d > mx) mx = d; } else if (x >= rc[0] - 12 && x < rc[2] + 12 && y >= rc[1] - 12 && y < rc[3] + 12) ring++; } return { inPoly: n, max: mx, ring12: ring }; }, off, on, rect).catch(async () => null));
    }
    o.errs = errs.filter((e) => !/Failed to load resource/.test(e));
    if (name === "real") {   /* S01 lift */
      o.s01 = await page.evaluate(async () => {
        const E = window.SwoobahEnvWorld, im = new Image(); im.src = "assets/env-world/zone2/layers/S01.png"; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
        const px = [1717.2, 302.3], sx = 1701, sy = 290, pts = []; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 60) pts.push([sx + x + 0.5 - px[0], sy + y + 0.5 - px[1]]);
        const mn = pts.map(() => 1e9), mx = pts.map(() => -1e9); let amp = null, dyMin = 1e9, dyMax = -1e9, rotMax = 0;
        for (let t = 0; t < 27000; t += 20) { const p = E.poses(t, undefined, "zone2"); const s = p.stones.S01; amp = p.amp; const r = s.rotDeg * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r); dyMin = Math.min(dyMin, s.dy); dyMax = Math.max(dyMax, s.dy); rotMax = Math.max(rotMax, Math.abs(s.rotDeg));
          for (let i = 0; i < pts.length; i++) { const y = pts[i][0] * sn + pts[i][1] * cs + s.dy; if (y < mn[i]) mn[i] = y; if (y > mx[i]) mx[i] = y; } }
        let lift = 0, liftUp = 0, liftDown = 0; for (let i = 0; i < pts.length; i++) { lift = Math.max(lift, mx[i] - mn[i]); liftUp = Math.max(liftUp, pts[i][1] - mn[i]); liftDown = Math.max(liftDown, mx[i] - pts[i][1]); }
        return { opaquePts: pts.length, amp, dyMin: Math.round(dyMin * 1000) / 1000, dyMax: Math.round(dyMax * 1000) / 1000, rotMaxDeg: Math.round(rotMax * 1000) / 1000, liftPointwiseP2P: Math.round(lift * 1000) / 1000, liftUpFromRest: Math.round(liftUp * 1000) / 1000, dropDownFromRest: Math.round(liftDown * 1000) / 1000 }; });
    }
    console.log(vp, name, JSON.stringify({ z2ready: o.z2ready, inner: o.inner, flowInPolyMax: Math.max(...o.flow.map((f) => (f ? f.inPoly : -1))), flowInPolyMaxLevel: Math.max(...o.flow.map((f) => (f ? f.max : -1))), ring12: o.flow.map((f) => f && f.ring12), s01: o.s01 }));
    await page.close();
  } finally { await browser.close(); }
  return o;
}
(async () => { await L.startServer(); const cmpPageHolder = null; const out = {}; out.real = await run("real", {}); out.control = await run("control-nopoly", CTL); L.writeJson("a5b07-" + vp + ".json", out); })().catch((e) => { console.error(e); process.exit(1); });
