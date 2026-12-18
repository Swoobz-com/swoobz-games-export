/* verify-r1 noise floor: 4 loads of v6 (A), 4 of B2 shipped (B), 2 of B2 with zone 2 = 404 (N), same 10 pins, desktop; every pair compared outside zone 2 reach and overall. usage: node noise.cjs. Output ../noise-desktop.json */
const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const Z2_404 = { "assets/env-world/zone2/manifest.json": { status: 404, body: "", type: "application/json" } };
const PINS = [0, 2600, 4200, 7000, 12000, 24382, 33333, 41000, 59000, 87654];
(async () => {
  let browser; const out = { arms: [], pairs: [] };
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser);
    const HZ = require("fs").readFileSync(require("path").join(L.VV, "baseline/zones.m1.json"), "utf8"); const list = [["A1", "v6", {}], ["B1", "v7", {}], ["A2", "v6", {}], ["N1", "v7", { routes: Z2_404 }], ["H1", { engine: L.M1SRC }, { routes: { "assets/env-world/zones.json": { body: HZ, type: "application/json" } } }], ["B2", "v7", {}], ["A3", "v6", {}], ["N2", "v7", { routes: Z2_404 }], ["H2", { engine: L.M1SRC }, { routes: { "assets/env-world/zones.json": { body: HZ, type: "application/json" } } }], ["A4", "v6", {}], ["N3", "v7", { routes: Z2_404 }], ["B3", "v7", {}]];
    const F = {}; let rects = null;
    for (const [name, arm, extra] of list) {
      const { page } = await L.open(browser, "phone", "?env=new", arm, extra); await L.settle(page, "phone"); await page.evaluate(() => { window.__camfix = () => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.__camfix(); window.pinDrift(1234); }); await L.sleep(300);
      if (name === "B1") { const i = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(), v = window.SwoobahBoardXL.view, z = c.zones.find((q) => q.id === "zone2"); return { box: z.box, r: z.reachPx, v: { x: v.x, y: v.y, s: v.scale } }; });
        const rr = (m) => [Math.floor(i.v.x + (i.box[0] - m) * i.v.s - 2), Math.floor(i.v.y + (i.box[1] - m) * i.v.s - 2), Math.ceil(i.v.x + (i.box[2] + m) * i.v.s + 2) + 1, Math.ceil(i.v.y + (i.box[3] + m) * i.v.s + 2) + 1]; rects = { box: rr(0), reach: rr(i.r) }; out.rects = rects; }
      F[name] = []; for (const T of PINS) { await page.evaluate(() => window.__camfix()); F[name].push(await L.pinShot(page, T)); } out.arms.push(name); console.log("captured", name); await page.close();
    }
    const names = out.arms;
    for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) {
      const rows = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(F[names[a]][i], F[names[b]][i], rects.box, rects.reach); rows.push({ T: PINS[i], out_n: q.outside.n, out_max: q.outside.max, out_over1: q.outside.n2, ring_n: q.reachRing.n, box_n: q.box.n, box_max: q.box.max }); }
      const s = { pair: names[a] + "-" + names[b], out_n: rows.reduce((x, r) => x + r.out_n, 0), out_max: Math.max(...rows.map((r) => r.out_max)), out_over1: rows.reduce((x, r) => x + r.out_over1, 0), ring_n: rows.reduce((x, r) => x + r.ring_n, 0), box_n: rows.reduce((x, r) => x + r.box_n, 0), zeroOutPins: rows.filter((r) => r.out_n === 0).length };
      out.pairs.push(s); console.log(JSON.stringify(s));
    }
    L.writeJson("noise-phone.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
