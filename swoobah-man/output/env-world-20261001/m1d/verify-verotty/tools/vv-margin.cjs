/* verotty M1c (copy of M1b) extras: F7 window, planner at runtime, bubble reach, planAudit throw (MINOR 6 gap), margin vs spark pop-in on phone (MINOR 7). One server, one Chrome. */
const H = require('./vv-page.cjs'); const fs = require('fs'); const out = { md5: require('./vv-vm.cjs').MD5 };
const SRC = fs.readFileSync(H.WT + '/js/envworld.js', 'utf8'); const V7 = fs.readFileSync(H.ENV + '/m1/source-snapshot/envworld.v7-1de0a4b9.js', 'utf8');
const cen = (p) => p.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { transientMax: c.clock.transientMaxMs, planner: c.planner && { gate: c.planner.gate, minGap: c.planner.minGapMs, minPop: c.planner.minPopGapMs, rej: c.planner.rejectedInScan, shf: c.planner.shiftedInScan }, zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, reach: z.reachPx, bm: z.buildMarginPx, km: z.keepMarginPx, cache: z.cacheBuilt, why: z.failed && String(z.failed).slice(0, 120) })), MiB: c.totalMiB, ready: c.ready, failed: c.failed, mode: window.__envMode() }; });

async function margin(br) {
  const a = await H.open(br, 'phone', '?env=new', {}); await H.settle(a.page, 'phone');
  const vw = await a.page.evaluate(() => { const B = window.SwoobahBoardXL; B.camera({ zoom: 4.166885497662992, fx: 1100, fy: 300 }); window.pinDrift(1234); const v = B.view, c = document.getElementById('screen'); return { x: v.x, y: v.y, s: v.scale, cw: c.width, ch: c.height, X0: -v.x / v.scale, X1: (c.width - v.x) / v.scale, Y0: -v.y / v.scale, Y1: (c.height - v.y) / v.scale }; });
  await a.page.close(); out.marginView = vw;
  const Bt = Math.round(vw.Y1 + 250), dy = 0, dx = 0;
  const Cx = Math.round((vw.X0 + vw.X1) / 2);
  const mkMan = () => JSON.stringify(H.shifted((m) => { m.layers = []; m.masks = []; m.pools = []; m.vents = []; m.cleanPatches = []; delete m.groups; const e = m.events[0]; e.reactsWith = []; delete e.flash; e.x = Cx; e.y = Bt + 40; e.riseMin = 400; e.riseMax = 400; m.box = [Cx - 100, Bt, Cx + 100, Bt + 60]; }));
  const arms = { v7b: SRC, v7: V7, none: SRC }; const res = {};
  for (const name of ['v7b', 'v7', 'none']) {
    const o = await H.open(br, 'phone', '?env=new', { index: name === 'none' ? H.INDEX1 : H.INDEX2, man: mkMan(), engine: arms[name] }); await H.settle(o.page, 'phone'); if (name !== 'none') { const zz = await cen(o.page); console.log('margin arm', name, JSON.stringify(zz.zones)); }
    await o.page.evaluate((v) => { window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 1100, fy: 300 }); window.pinDrift(1234); }, vw);
    let T; if (name === "none") T = res.v7b.T; else { const info = await o.page.evaluate(() => { const E = window.SwoobahEnvWorld; return E.eventStarts(8, "ztest").map((s) => ({ i: s.i, start: s.start })); });
      const pick = info.find((s) => s.start !== null && s.i >= 2); const SW = [900, 760, 1000, 830, 950, 710, 880][pick.i % 7]; T = pick.start + SW + 150 + 700; }          /* 700 ms after the pop: sparks are rising */
    const z = name === "none" ? { zones: [] } : await cen(o.page); await H.pinAt(o.page, T); await o.page.evaluate(() => window.pinDrift(1234)); await H.sleep(200);
    const shot = await H.grab(o.page, { top: [vw.X0, vw.Y0, vw.X1 - vw.X0, (vw.Y1 - vw.Y0)] }); res[name] = { T, zone: z.zones.find((q) => q.id === 'ztest') || null, shot: shot.top }; await o.page.close();
  }
  out.margin = { view: vw, boxTop: Bt, dx, dy, v7b: res.v7b.zone, v7: res.v7.zone, diff_v7b_vs_none: H.diff(res.v7b.shot, res.none.shot), diff_v7_vs_none: H.diff(res.v7.shot, res.none.shot), diff_v7b_vs_v7: H.diff(res.v7b.shot, res.v7.shot) };
  console.log('margin', JSON.stringify(out.margin).slice(0, 700));
}

(async () => { await H.startServer(); let br;
  try { br = await H.launch(); await margin(br); } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + "/../vv-margin.json", JSON.stringify(out, null, 1)); } })().catch((e) => { console.error("FATAL", e.message); H.stopServer(); });
