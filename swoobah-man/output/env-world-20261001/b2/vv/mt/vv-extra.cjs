/* verotty M1c (copy of M1b) extras: F7 window, planner at runtime, bubble reach, planAudit throw (MINOR 6 gap), margin vs spark pop-in on phone (MINOR 7). One server, one Chrome. */
const H = require('./vv-page.cjs'); const fs = require('fs'); const out = { md5: require('./vv-vm.cjs').MD5 };
const SRC = fs.readFileSync(H.WT + '/js/envworld.js', 'utf8'); const V7 = fs.readFileSync(H.ENV + '/m1/source-snapshot/envworld.v7-1de0a4b9.js', 'utf8');
const cen = (p) => p.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { transientMax: c.clock.transientMaxMs, planner: c.planner && { gate: c.planner.gate, minGap: c.planner.minGapMs, minPop: c.planner.minPopGapMs, rej: c.planner.rejectedInScan, shf: c.planner.shiftedInScan }, zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, reach: z.reachPx, bm: z.buildMarginPx, km: z.keepMarginPx, cache: z.cacheBuilt, why: z.failed && String(z.failed).slice(0, 120) })), MiB: c.totalMiB, ready: c.ready, failed: c.failed, mode: window.__envMode() }; });
async function f7(br) {
  const a = await H.open(br, 'desktop', '?env=new', {}); out.f7_zone1 = (await cen(a.page)).transientMax; await a.page.close();
  const b = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man: JSON.stringify(H.shifted((m) => { m.pools[0].bubblePeriod = 20000; })) }); out.f7_bubble20s = (await cen(b.page)).transientMax; await b.page.close();
  const c = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man: JSON.stringify(H.shifted((m) => { m.pools[0].bubblePeriod = 60000; m.events[0].periodMs = 600000; m.events[0].jitterMs = 1000; })) }); out.f7_bubble60s_period600s = (await cen(c.page)).transientMax; await c.page.close();
  console.log('F7', out.f7_zone1, out.f7_bubble20s, out.f7_bubble60s_period600s);
}
async function planner(br) {
  const man = JSON.stringify(H.shifted((m) => { m.events[0].periodMs = 4100; m.events[0].jitterMs = 0; }));
  const o = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man }); await H.settle(o.page, 'desktop');
  const r = await o.page.evaluate(() => { const E = window.SwoobahEnvWorld, z = E.eventStarts(150, 'ztest'), z1 = E.eventStarts(60, 'zone1'); let skipped = 0, planned = 0, plannedOk = 0, skipDrawn = 0, bad = 0;
    z.forEach((s) => { if (s.start === null) { skipped++; const i = E.eventInfo(s.nominal + 500, 'ztest'); if (i && i.i === s.i) skipDrawn++; } else { planned++; const i = E.eventInfo(s.start + 1, 'ztest'); if (i && i.i === s.i) plannedOk++; else bad++; } });
    let z1ok = 0; z1.forEach((s) => { const i = E.eventInfo(s.start + 1, 'zone1'); if (i && i.i === s.i) z1ok++; });
    return { ztest: { n: z.length, planned, plannedOk, bad, skipped, skipDrawn }, zone1: { n: z1.length, drawnAtPlannedStart: z1ok } }; });
  out.plannerRuntime = r; console.log('planner runtime', JSON.stringify(r)); await o.page.close();
}
async function bubbleReach(br) {
  const man = JSON.stringify(H.shifted((m) => { m.pools[0].bubbles[0].x += 900; m.pools[0].bubbles[0].y -= 300; }));
  const o = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man }); const z = (await cen(o.page)).zones.find((q) => q.id === 'ztest');
  const o2 = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man: JSON.stringify(H.shifted()) }); const z2 = (await cen(o2.page)).zones.find((q) => q.id === 'ztest');
  out.bubbleReach = { bubble900pxAway: z, normal: z2 }; console.log('bubble reach', JSON.stringify(out.bubbleReach)); await o.page.close(); await o2.page.close();
}
async function auditThrow(br) {
  const eng = SRC.replace('function planAudit(okZ) {', 'function planAudit(okZ) { if (okZ.some(function (q) { return q.id === "ztest"; })) throw new Error("verotty-injected planAudit fault");');
  if (eng === SRC) throw new Error('anchor');
  const o = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man: JSON.stringify(H.shifted()), engine: eng, nowait: true }); await H.sleep(9000);
  const r = await o.page.evaluate(() => { const E = window.SwoobahEnvWorld, c = E.census(); return { ready: c.ready, failed: c.failed, mode: window.__envMode(), zones: c.zones.map((z) => z.id + ':' + z.ready + ':' + (z.failed || '')) }; });
  out.planAuditThrow = { state: r, errs: o.errs.slice(0, 4) }; console.log('planAudit throw', JSON.stringify(out.planAuditThrow).slice(0, 500)); await o.page.close();
}
async function margin(br) {
  const a = await H.open(br, 'phone', '?env=new', {}); await H.settle(a.page, 'phone');
  const vw = await a.page.evaluate(() => { const B = window.SwoobahBoardXL; B.camera({ zoom: 4.166885497662992, fx: 1100, fy: 300 }); window.pinDrift(1234); const v = B.view, c = document.getElementById('screen'); return { x: v.x, y: v.y, s: v.scale, cw: c.width, ch: c.height, X0: -v.x / v.scale, X1: (c.width - v.x) / v.scale, Y0: -v.y / v.scale, Y1: (c.height - v.y) / v.scale }; });
  await a.page.close(); out.marginView = vw;
  const Bt = Math.round(vw.Y1 + 250), dy = 0, dx = 0;
  const Cx = Math.round((vw.X0 + vw.X1) / 2);
  const mkMan = () => JSON.stringify(H.shifted((m) => { m.layers = []; m.masks = []; m.pools = []; m.vents = []; m.cleanPatches = []; delete m.groups; const e = m.events[0]; e.reactsWith = []; delete e.flash; e.x = Cx; e.y = Bt + 40; e.riseMin = 400; e.riseMax = 400; m.box = [Cx - 100, Bt, Cx + 100, Bt + 60]; }));
  const arms = { v7b: SRC, v7: V7, none: SRC }; const res = {};
  for (const name of ['v7b', 'v7', 'none']) {
    const o = await H.open(br, 'phone', '?env=new', { index: name === 'none' ? H.INDEX1 : H.INDEX2, man: mkMan(), engine: arms[name] }); await H.settle(o.page, 'phone');
    await o.page.evaluate((v) => { window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 1100, fy: 300 }); window.pinDrift(1234); }, vw);
    let T; if (name === "none") T = res.v7b.T; else { const info = await o.page.evaluate(() => { const E = window.SwoobahEnvWorld; return E.eventStarts(8, "ztest").map((s) => ({ i: s.i, start: s.start })); });
      const pick = info.find((s) => s.start !== null && s.i >= 2); const SW = [900, 760, 1000, 830, 950, 710, 880][pick.i % 7]; T = pick.start + SW + 150 + 700; }          /* 700 ms after the pop: sparks are rising */
    const z = name === "none" ? { zones: [] } : await cen(o.page); await H.pinAt(o.page, T); await o.page.evaluate(() => window.pinDrift(1234)); await H.sleep(200);
    const shot = await H.grab(o.page, { top: [vw.X0, vw.Y0, vw.X1 - vw.X0, (vw.Y1 - vw.Y0)] }); res[name] = { T, zone: z.zones.find((q) => q.id === 'ztest') || null, shot: shot.top }; await o.page.close();
  }
  out.margin = { view: vw, boxTop: Bt, dx, dy, v7b: res.v7b.zone, v7: res.v7.zone, diff_v7b_vs_none: H.diff(res.v7b.shot, res.none.shot), diff_v7_vs_none: H.diff(res.v7.shot, res.none.shot), diff_v7b_vs_v7: H.diff(res.v7b.shot, res.v7.shot) };
  console.log('margin', JSON.stringify(out.margin).slice(0, 700));
}
async function bigArrays(br) {
  const run = async (name, mut) => { const o = await H.open(br, "desktop", "?env=new", { index: H.INDEX2, man: JSON.stringify(H.shifted(mut)) }); await H.settle(o.page, "desktop");
    await o.page.evaluate(() => { window.pinDrift(1234); window.SwoobahEnvWorld.resetLogs && window.SwoobahEnvWorld.resetLogs(); });
    const r = await o.page.evaluate(async () => { const E = window.SwoobahEnvWorld; E.pin(null); for (let i = 0; i < 90; i++) { window.__envStep(16); } const c = E.census(); return { back: c.drawMs.back, mid: c.drawMs.mid, front: c.drawMs.front, loadMs: c.loadMs }; });
    out["bigArrays_" + name] = { back: { p50: r.back.p50, p95: r.back.p95, max: r.back.max, n: r.back.n }, mid: { p95: r.mid.p95 }, front: { p95: r.front.p95 }, loadMs: r.loadMs }; console.log("bigArrays", name, JSON.stringify(out["bigArrays_" + name])); await o.page.close(); };
  await run("normal", null);
  await run("bubbles20000", (m) => { const b = m.pools[0].bubbles; for (let i = 0; i < 20000; i++) b.push({ x: b[0].x, y: b[0].y, off: (i * 37) % 9000 }); });
  await run("events40", (m) => { const e0 = m.events[0]; for (let i = 1; i < 40; i++) { const e = JSON.parse(JSON.stringify(e0)); e.id = "X" + i; e.periodMs = 5000 + i * 977; e.jitterMs = 200; e.firstMs = 1000 + i * 313; m.events.push(e); } });
}
async function m0(br) {
  const idx = JSON.stringify({ version: 1, zones: [{ id: "ztest", manifest: "ztest/manifest.json" }] });
  const man = JSON.stringify(H.shifted((m) => { m.events = []; m.pools = []; m.masks = []; }));
  const o = await H.open(br, "desktop", "?env=new", { index: idx, man }); const c = await cen(o.page); await H.settle(o.page, "desktop"); await H.sniffReset(o.page); await H.pinAt(o.page, 7000); await H.pinAt(o.page, 31000);
  out.m0 = { census: c, sniff: await H.sniff(o.page), errs: o.errs.filter((e) => /^pageerror/.test(e)), notes: await o.page.evaluate(() => window.SwoobahEnvWorld.census().notes.filter((n) => /transient/.test(n))) }; console.log("m0", JSON.stringify(out.m0).slice(0, 500)); await o.page.close();
}
(async () => { await H.startServer(); let br;
  try { br = await H.launch(); for (const f of [f7, m0, planner, bubbleReach, auditThrow, margin, bigArrays]) { try { await f(br); } catch (e) { out['ERR_' + f.name] = e.message.slice(0, 300); console.log('ERR', f.name, e.message.slice(0, 200)); } } }
  finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-extra.json', JSON.stringify(out, null, 1)); } })();
