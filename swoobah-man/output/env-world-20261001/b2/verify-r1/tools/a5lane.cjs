/* verify-r1 A5 (ST1 steam lane cut): lane ink = |dL*| between steam ON and OFF over the move-grid lane cells (own lane mask from B.laneAt / B.moveToCanvas), over the whole puff loop.
 * usage: node a5lane.cjs <desktop|phone> [ctl]   ctl = zone-2 manifest copy with laneAlpha 1.0 (must-fail control). Output ../a5lane-<vp>[-ctl].json */
const L = require("./vlib.cjs"); const fs = require("fs"), path = require("path");
const vp = process.argv[2] || "desktop", ctl = process.argv[3] === "ctl";
const z2 = JSON.parse(fs.readFileSync(path.join(L.WT, "assets/env-world/zone2/manifest.json"), "utf8"));
if (ctl) z2.vents[0].laneAlpha = 1.0;
const routes = ctl ? { "assets/env-world/zone2/manifest.json": { body: JSON.stringify(z2), type: "application/json" } } : {};
const PREP = () => {
  const B = window.SwoobahBoardXL, cv = document.getElementById("screen");
  window.__mask = null; window.__off = null; window.__stat = [];
  window.buildMask = () => { const m = document.createElement("canvas"); m.width = cv.width; m.height = cv.height; const g = m.getContext("2d"); g.fillStyle = "#fff"; g.strokeStyle = "#fff"; g.lineWidth = 0;
    for (let r = 0; r < B.MOVE.rows; r++) for (let c = 0; c < B.MOVE.cols; c++) { if (!B.laneAt(c, r)) continue; const q = [B.moveToCanvas(c, r), B.moveToCanvas(c + 1, r), B.moveToCanvas(c + 1, r + 1), B.moveToCanvas(c, r + 1)]; g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]); g.closePath(); g.fill(); }
    window.__mask = m.getContext("2d").getImageData(0, 0, m.width, m.height).data; return [m.width, m.height]; };
  window.snap = () => { const t = document.createElement("canvas"); t.width = cv.width; t.height = cv.height; const g = t.getContext("2d", { willReadFrequently: true }); g.drawImage(cv, 0, 0); return g.getImageData(0, 0, t.width, t.height).data; };
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const Ls = (d, i) => { const y = 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };
  window.takeOff = () => { window.__off = window.snap(); };
  window.cmpOn = (x0, y0, x1, y1) => { const on = window.snap(), off = window.__off, m = window.__mask, W = cv.width; const C = () => ({ max: 0, n1: 0, n2: 0, n3: 0, at: null }); const cls = { any: C(), half: C(), full: C() }; let outMax = 0, outN2 = 0;
    for (let y = Math.max(0, y0); y < Math.min(cv.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) { const i = (y * W + x) * 4; if (on[i] === off[i] && on[i + 1] === off[i + 1] && on[i + 2] === off[i + 2]) continue;
      const d = Math.abs(Ls(on, i) - Ls(off, i)); const a = m[i + 3];
      if (a > 0) { for (const k of ["any", "half", "full"]) { if (k === "half" && a < 128) continue; if (k === "full" && a < 255) continue; const c = cls[k]; if (d > c.max) { c.max = d; c.at = [x, y, a]; } if (d > 1) c.n1++; if (d > 2) c.n2++; if (d > 3) c.n3++; } } else { if (d > outMax) outMax = d; if (d > 2) outN2++; } }
    for (const k of Object.keys(cls)) cls[k].max = Math.round(cls[k].max * 1000) / 1000; return { cls, outMax: Math.round(outMax * 100) / 100, outN2 }; };
};
(async () => {
  let browser; const out = { vp, ctl, pins: [], note: "lane ink in L* units, ON vs OFF of the live steam only" };
  try {
    await L.startServer(); browser = await L.launch();
    const { page, errs } = await L.open(browser, vp, "?env=new", "v7", { routes });
    await L.settle(page, vp); await page.evaluate(PREP);
    if (vp === "phone") { await page.evaluate(() => { window.SwoobahXLPlay.__placeAt(19, 1); window.pinDrift(1234); }); await L.sleep(2500); await page.evaluate(() => { const B = window.SwoobahBoardXL, c = B.camera(); window.__camfix = () => B.camera(c); window.__camfix(); window.pinDrift(1234); }); }
    await L.sleep(300);
    const info = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(), v = window.SwoobahBoardXL.view, z = c.zones.find((q) => q.id === "zone2"); return { z2: z && { ready: z.ready, box: z.box, laneAlpha: z.laneAlpha }, view: { x: v.x, y: v.y, s: v.scale }, mask: window.buildMask() }; });
    const v = info.view, rect = [Math.floor(v.x + 840 * v.s), Math.floor(v.y + 20 * v.s), Math.ceil(v.x + 1080 * v.s), Math.ceil(v.y + 330 * v.s)]; out.info = Object.assign({ rect }, info);
    const AG = { any: { max: 0, n2: 0, n3: 0, at: null, T: null }, half: { max: 0, n2: 0, n3: 0, at: null, T: null }, full: { max: 0, n2: 0, n3: 0, at: null, T: null } }; let outMaxAll = 0;
    for (let k = 0; k < 57; k++) {
      const T = 20000 + k * 200; if (vp === "phone") await page.evaluate(() => window.__camfix());
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt("steam", false)); await L.pinShot(page, T).then(() => 0); await page.evaluate(() => window.takeOff());
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt("steam", true)); await L.pinShot(page, T);
      const r = await page.evaluate((rc) => window.cmpOn(rc[0], rc[1], rc[2], rc[3]), rect); out.pins.push(Object.assign({ T }, r));
      for (const k of Object.keys(AG)) { const c = r.cls[k]; if (c.max > AG[k].max) { AG[k].max = c.max; AG[k].at = c.at; AG[k].T = T; } AG[k].n2 += c.n2; AG[k].n3 += c.n3; } outMaxAll = Math.max(outMaxAll, r.outMax);
    }
    out.summary = { laneInk: AG, steamOutsideLaneMaxLstar: outMaxAll, pageErrs: errs.filter((e) => !/Failed to load resource/.test(e)).slice(0, 4) };
    console.log(vp, ctl ? "CTL" : "REAL", JSON.stringify(out.summary), "laneAlpha", JSON.stringify(info.z2 && info.z2.laneAlpha));
    L.writeJson("a5lane-" + vp + (ctl ? "-ctl" : "") + ".json", out); await page.close();
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
