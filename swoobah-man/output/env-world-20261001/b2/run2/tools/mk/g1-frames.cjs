/* B2 run 2, gate 1: zone 1 vs v6 at the pin times, desktop + phone (phone camera fixed on zone 1, as v1-frames).
 * Arms: A = v6 (engine + manifest by interception), A2 = v6 again (noise floor), N = worktree with zone2/manifest.json 404 (strict: whole frame vs A),
 * B = worktree with zone 2 (compare vs A OUTSIDE zone 2's derived reach rect; also B vs N: every changed px must lie inside that rect), M = v6 mutant HALO_ALPHA 0.26 (must fail).
 * Zone 2's reach rect in canvas px = view.x + (box - reachPx) * scale -/+ ZONE_CANVAS_PAD_PX (2), from census() of arm B. Output ../../g1-frames-<vp>.json */
const L = require('./vlib.cjs');
const vps = process.argv.slice(2).length ? process.argv.slice(2) : ['desktop', 'phone'];
const MUT = L.V6SRC.replace('HALO_ALPHA = 0.25,', 'HALO_ALPHA = 0.26,');
if (MUT === L.V6SRC) throw new Error('mutant not applied');
const Z2_404 = { 'assets/env-world/zone2/manifest.json': { status: 404, body: '', type: 'application/json' } };
const CAM = () => { window.__camfix = () => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.__camfix(); window.pinDrift(1234); };
async function cmpPage(b) {
  const p = await b.newPage();
  await p.evaluate(() => {
    window.dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
    /* ex = excluded rect [x0,y0,x1,y1] (inclusive-exclusive) or null; inside = also count px inside ex separately */
    window.cmpx = async (u1, u2, ex) => {
      const a = await dec(u1), b = await dec(u2); if (a.w !== b.w || a.h !== b.h) return { sizeMismatch: [a.w, a.h, b.w, b.h] };
      const o = { px: 0, diffPx: 0, over2: 0, max: 0, bbox: null, exPx: 0, exDiffPx: 0, exMax: 0 }; let bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1;
      for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
        const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2]), Math.abs(a.d[i + 3] - b.d[i + 3]));
        const inEx = ex && x >= ex[0] && x < ex[2] && y >= ex[1] && y < ex[3];
        if (inEx) { o.exPx++; if (d) { o.exDiffPx++; if (d > o.exMax) o.exMax = d; } continue; }
        o.px++; if (d) { o.diffPx++; if (d > 2) o.over2++; if (d > o.max) o.max = d; if (x < bx0) bx0 = x; if (y < by0) by0 = y; if (x > bx1) bx1 = x; if (y > by1) by1 = y; }
      }
      if (o.diffPx) o.bbox = [bx0, by0, bx1, by1]; return o;
    };
  });
  return (a, b, ex) => p.evaluate((a, b, ex) => window.cmpx(a, b, ex), a, b, ex || null);
}
(async () => {
  let browser;
  try {
    await L.startServer(); browser = await L.launch();
    const cmp = await cmpPage(browser);
    for (const vp of vps) {
      const out = { vp, arms: {} };
      const arms = [['A', 'v6', {}], ['A2', 'v6', {}], ['N', 'v7', { routes: Z2_404 }], ['B', 'v7', {}], ['M', { engine: MUT, manifest: L.V6MAN }, {}]];
      let pins = null; const F = {};
      for (const [name, arm, extra] of arms) {
        const { page, errs, reqs } = await L.open(browser, vp, '?env=new', arm, extra);
        await L.settle(page, vp); if (vp === 'phone') await page.evaluate(CAM); await L.sleep(300);
        const info = await page.evaluate(() => { const E = window.SwoobahEnvWorld; const c = E.census(); const v = window.SwoobahBoardXL.view; const cv = document.getElementById('screen');
          return { mode: window.__envMode(), ready: c.ready, notes: c.notes, zones: c.zones ? c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, box: z.box, reachPx: z.reachPx, cacheBuilt: z.cacheBuilt })) : null, starts: E.eventStarts(4).map(s => s.start), view: { x: v.x, y: v.y, s: v.scale }, canvas: [cv.width, cv.height] }; });
        if (!pins) { pins = [0, 333, 1111, 2600, 4200, 5555, 7000, 8888, 10000, 12000, 13800, 16000, 19999, 25000, 30000, 41000, 59000];
          for (const st of info.starts.slice(0, 3)) for (const o of [0, 150, 700, 1050, 1600, 2400, 3600]) pins.push(st + o); pins.sort((a, b) => a - b); out.pins = pins; }
        const p1 = [], p2 = [], frames = [];
        for (const T of pins) { if (vp === 'phone') await page.evaluate(() => window.__camfix()); p1.push(L.md5(await L.pinShot(page, T))); }
        for (const T of pins) { if (vp === 'phone') await page.evaluate(() => window.__camfix()); const u = await L.pinShot(page, T); p2.push(L.md5(u)); frames.push(u); }
        F[name] = frames;
        out.arms[name] = { info, errs: errs.slice(0, 6), envReqs: reqs.filter(r => /env-world|envworld/.test(r)), pass1VsPass2Equal: p1.filter((h, i) => h === p2[i]).length, of: pins.length };
        if (name === 'B') {
          const z2 = info.zones && info.zones.find(z => z.id === 'zone2');
          if (!z2 || !z2.ready) throw new Error('zone2 not ready in arm B');
          const v = info.view, r = z2.reachPx, P = 2, b = z2.box;
          const ex = [Math.floor(v.x + (b[0] - r) * v.s - P), Math.floor(v.y + (b[1] - r) * v.s - P), Math.ceil(v.x + (b[2] + r) * v.s + P) + 1, Math.ceil(v.y + (b[3] + r) * v.s + P) + 1];
          out.zone2ReachRectCanvasPx = { rect: ex, clipped: [Math.max(0, ex[0]), Math.max(0, ex[1]), Math.min(info.canvas[0], ex[2]), Math.min(info.canvas[1], ex[3])], box: b, reachPx: r, padCanvasPx: P, view: v,
            why: 'zone 2 draws only inside its box grown by its zoneReach (halo pad, steam, ring) in plate px plus the canvas-px stroke/AA pad; zone 1 is compared everywhere else' };
        }
        L.save(frames[pins.indexOf(7000)], L.VV + `/frames/g1-${vp}-${name}-T7000.png`);
        await page.close();
        console.log(vp, name, 'ready', info.ready, JSON.stringify(info.zones && info.zones.map(z => z.id + ':' + z.ready)), 'p1==p2', out.arms[name].pass1VsPass2Equal, 'errs', errs.length);
      }
      const ex = out.zone2ReachRectCanvasPx.rect;
      const rows = (k, ref, exr) => Promise.all(pins.map(async (T, i) => Object.assign({ T }, await cmp(F[ref][i], F[k][i], exr))));
      const sum = (rs) => ({ pins: rs.length, zeroPins: rs.filter(r => r.diffPx === 0).length, totalDiffPx: rs.reduce((s, r) => s + r.diffPx, 0), max: Math.max(0, ...rs.map(r => r.max)), exDiffPx: rs.reduce((s, r) => s + (r.exDiffPx || 0), 0), exMax: Math.max(0, ...rs.map(r => r.exMax || 0)) });
      const R = {};
      R.A2_vs_A_full = await rows('A2', 'A', null); R.N_vs_A_full = await rows('N', 'A', null); R.M_vs_A_full = await rows('M', 'A', null);
      R.B_vs_A_outsideZ2reach = await rows('B', 'A', ex); R.B_vs_N_outsideZ2reach = await rows('B', 'N', ex); R.A2_vs_A_outsideZ2reach = await rows('A2', 'A', ex);
      out.results = {}; for (const k of Object.keys(R)) out.results[k] = { summary: sum(R[k]), rows: R[k].filter(r => r.diffPx || r.exDiffPx) };
      out.verdict = { noiseFloorZero: out.results.A2_vs_A_full.summary.totalDiffPx === 0, zone2_404_strict0: out.results.N_vs_A_full.summary.totalDiffPx === 0,
        zone2Present_outsideReach0: out.results.B_vs_A_outsideZ2reach.summary.totalDiffPx === 0, zone2OnlyInsideReach: out.results.B_vs_N_outsideZ2reach.summary.totalDiffPx === 0,
        mutantFails: out.results.M_vs_A_full.summary.totalDiffPx > 0, envReqsN: out.arms.N.envReqs };
      for (const k of Object.keys(out.results)) console.log(vp, k, JSON.stringify(out.results[k].summary));
      console.log(vp, 'VERDICT', JSON.stringify(out.verdict));
      L.writeJson(`g1-frames-${vp}.json`, out);
    }
  } finally { if (browser) await browser.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
