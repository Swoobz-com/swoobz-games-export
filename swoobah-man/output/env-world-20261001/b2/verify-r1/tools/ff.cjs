/* verify-r1 A5 (first frame, maker gate 4.1): the board with the env PENDING (zone-2 manifest held by the router, page settled and pinned) vs the first env frames after the manifest is released
 * (zone 2 answers normally, or 404 as the reference). Diffs classified: inside zone-2 box+2 canvas px / zone-2 reach ring / inside zone-1 reach rect / outside both reaches.
 * usage: node ff.cjs. Output ../ff.json */
const L = require("./vlib.cjs"); const PINS = [4200, 7000, 24382];
const Z2M = "assets/env-world/zone2/manifest.json";
async function run(browser, kind) {
  let release; const gate = new Promise((r) => { release = r; });
  const extra = { noEnvWait: true, router: async (u) => { if (u === Z2M) await gate; }, routes: kind === "z2404" ? { [Z2M]: { status: 404, body: "", type: "text/plain" } } : {} };
  const { page } = await L.open(browser, "desktop", "?env=new", "v7", extra); await L.settle(page, "desktop");
  const st0 = await page.evaluate(() => ({ mode: window.__envMode(), ready: window.SwoobahEnvWorld.ready() })); const oldF = []; for (const T of PINS) oldF.push(await L.pinShot(page, T));
  release(); await page.waitForFunction("window.__envReady && window.__envReady()", { timeout: 60000 }); await L.sleep(300);
  const info = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(), v = window.SwoobahBoardXL.view; return { mode: window.__envMode(), zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, box: z.box, reach: z.reachPx })), v: { x: v.x, y: v.y, s: v.scale } }; });
  const newF = []; for (const T of PINS) newF.push(await L.pinShot(page, T)); await page.close(); return { st0, info, oldF, newF };
}
(async () => {
  let browser; const out = {};
  browser = await L.launch();
  try {
    const cp = await browser.newPage(); await cp.evaluate(() => {
      window.dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
      const inR = (r, x, y) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3];
      window.cls = async (a, b, z2box, z2reach, z1reach) => { const A = await dec(a), B = await dec(b); const o = { z2box: [0, 0], z2ring: [0, 0], z1reach: [0, 0], outside: [0, 0, 0] }; let bb = [1e9, 1e9, -1, -1];
        for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) { const i = (y * A.w + x) * 4, d = Math.max(Math.abs(A.d[i] - B.d[i]), Math.abs(A.d[i + 1] - B.d[i + 1]), Math.abs(A.d[i + 2] - B.d[i + 2])); if (!d) continue;
          let k; if (inR(z2box, x, y)) k = "z2box"; else if (inR(z2reach, x, y)) k = "z2ring"; else if (inR(z1reach, x, y)) k = "z1reach"; else k = "outside";
          o[k][0]++; if (d > o[k][1]) o[k][1] = d; if (k === "outside") { if (d > 1) o.outside[2]++; if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y; } }
        o.outsideBbox = o.outside[0] ? bb : null; return o; };
    });
    await L.startServer();
    const R = {}; for (const kind of ["z2on", "z2404"]) { R[kind] = await run(browser, kind); console.log(kind, JSON.stringify({ st0: R[kind].st0, mode: R[kind].info.mode, zones: R[kind].info.zones.map((z) => z.id + ":" + z.ready) })); }
    const z2 = R.z2on.info.zones.find((z) => z.id === "zone2"), z1 = R.z2on.info.zones.find((z) => z.id === "zone1"), v = R.z2on.info.v;
    const rr = (b, m, P) => [Math.floor(v.x + (b[0] - m) * v.s - P), Math.floor(v.y + (b[1] - m) * v.s - P), Math.ceil(v.x + (b[2] + m) * v.s + P) + 1, Math.ceil(v.y + (b[3] + m) * v.s + P) + 1];
    const z2box = rr(z2.box, 0, 2), z2reach = rr(z2.box, z2.reach, 2), z1reach = rr(z1.box, z1.reach, 2); out.rects = { z2box, z2reach, z1reach, z1reachPx: z1.reach, z2reachPx: z2.reach };
    for (const kind of ["z2on", "z2404"]) { out[kind] = []; for (let i = 0; i < PINS.length; i++) out[kind].push(Object.assign({ pin: PINS[i] }, await cp.evaluate((a, b, r) => window.cls(a, b, r[0], r[1], r[2]), R[kind].oldF[i], R[kind].newF[i], [z2box, z2reach, z1reach]))); }
    console.log(JSON.stringify(out)); L.writeJson("ff.json", out);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
