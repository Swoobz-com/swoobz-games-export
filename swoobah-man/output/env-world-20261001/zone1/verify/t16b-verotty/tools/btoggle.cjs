/* t16b verotty: reduce / un-reduce cycles at several moments. node btoggle.cjs <desktop|phone>
 * Each moment = a fresh page on the REAL load path (callback held, released), stepped with __envStep to the moment, then
 * reduce (emulated media feature, the real change event) -> 16 fade frames -> 40 held frames -> un-reduce -> 100 resume frames. */
const B = require('./bextras.cjs'); const path = require('path');
const vp = process.argv[2] || 'desktop'; const CAP = path.join(__dirname, '..', 'cap');
async function cycle(browser, name, how) {
  const o = await B.openHeld(browser, vp, '?env=new'); const page = o.page;
  await B.install(page); await B.extras(page); await B.freezePlay(page, vp);
  const es = await page.evaluate(() => window.SwoobahEnvWorld.eventStarts(4));
  await page.evaluate(() => { window.__hold = false; window.__heldCb(); }); await B.settle(page); await B.settle(page);
  const R = { name, rows: [], es: es.map((e) => e.start) };
  const M = async (label, vs) => { const m = await B.measure(page, label, vs || []); const p = await B.pose(page); R.rows.push({ label, pose: p, m }); return { m, p }; };
  const snap = (n) => page.evaluate((n) => window.__vt.snap(n), n);
  await how(page, R, es, M, snap);
  await B.step(page, 0); const f0 = await M('F0'); await snap('F0');
  await B.setRM(page, true); const on = await M('ON', ['F0']);
  for (let i = 1; i <= 16; i++) { await B.step(page, 50); await M('fade' + i, ['F0']); }
  await snap('HELD'); const heldP0 = R.rows[R.rows.length - 1].pose;
  for (let i = 1; i <= 40; i++) { await B.step(page, 50); await M('held' + i, ['HELD']); }
  await B.setRM(page, false); const off = await M('OFF', ['HELD']);
  for (let i = 1; i <= 100; i++) { await B.step(page, 50); await M('res' + i, ['HELD']); }
  const S = summarise(R, f0, on, off, heldP0); S.errs = o.errs; await page.close(); return S;
}
function summarise(R, f0, on, off, heldP0) {
  const rows = R.rows; const ix = (l) => rows.findIndex((r) => r.label === l);
  const lanKeys = Object.keys(on.m.vs_F0).filter((k) => /^lant/.test(k));
  const roiMap = (v) => Object.fromEntries(Object.keys(v).filter((k) => !/^lant/.test(k)).map((k) => [k, v[k].n2 + '/' + v[k].max]));
  const S = { name: R.name, clockAtToggle: f0.p.clock, ampAtToggle: f0.p.amp, mtAtToggle: f0.p.mt, ltAtToggle: f0.p.lt, eventStarts: R.es,
    onVsF0: { all: on.m.vs_F0.all, zone: on.m.vs_F0.zone, lanternMaxStep: Math.max(...lanKeys.map((k) => on.m.vs_F0[k].max)), lanternPx: lanKeys.reduce((a, k) => a + on.m.vs_F0[k].n2, 0), nLantRois: lanKeys.length, rois: roiMap(on.m.vs_F0) },
    offVsHeld: { all: off.m.vs_HELD.all, zone: off.m.vs_HELD.zone, lanternMaxStep: Math.max(...lanKeys.map((k) => off.m.vs_HELD[k].max)), lanternPx: lanKeys.reduce((a, k) => a + off.m.vs_HELD[k].n2, 0), rois: roiMap(off.m.vs_HELD) } };
  let lastChange = 0; for (let i = 1; i <= 16; i++) { const d = rows[ix('fade' + i)].m.dPrev.all; if (d.n2 > 0 || d.max > 0) lastChange = i; }
  S.fadeLastChangingFrame = lastChange; S.fadeTw = [1, 2, 4, 8, 9, 16].map((i) => rows[ix('fade' + i)].pose.tw);
  let heldChanged = 0; for (let i = 1; i <= 40; i++) { const d = rows[ix('held' + i)].m.dPrev.all; if (d.max > 0) heldChanged++; } S.heldFramesWithAnyChange = heldChanged;
  S.poseF0 = f0.p; S.poseHeld = heldP0; S.poseOFF = off.p;
  const hold = rows.slice(ix('ON'), ix('OFF'));
  S.mtConstThroughHold = new Set(hold.map((r) => r.pose.mt)).size === 1; S.ltConstThroughHold = new Set(hold.map((r) => r.pose.lt)).size === 1; S.ampConstThroughHold = new Set(hold.map((r) => r.pose.amp)).size === 1; S.ampHeld = heldP0.amp;
  const res = rows.slice(ix('OFF')); let ampDrops = 0; for (let i = 1; i < res.length; i++) if (res[i].pose.amp - res[i - 1].pose.amp < -1e-12) ampDrops++;
  S.ampMinAfterResumeMinusHeld = Math.min(...res.map((r) => r.pose.amp)) - heldP0.amp; S.ampDrops = ampDrops; S.ampAt = [1, 10, 30, 60, 100].map((i) => res[i].pose.amp);
  const sp = (k, mod) => { const a = []; for (let i = 1; i < res.length; i++) { let d = res[i].pose[k] - res[i - 1].pose[k]; if (mod && d < -mod / 2) d += mod; a.push(+(d / 50).toFixed(4)); } return a; };
  const ms = sp('mt'), ls = sp('lt', 2600); S.mtSpeedFirst6 = ms.slice(0, 6); S.ltSpeedFirst6 = ls.slice(0, 6); S.mtSpeedAt = [10, 30, 60, 99].map((i) => ms[i - 1]);
  S.maxMtSpeedStep = Math.max(...ms.slice(1).map((v, i) => Math.abs(v - ms[i]))); S.lwAt = [1, 10, 30, 60, 100].map((i) => res[i].pose.lw);
  S.resumeZoneMean = [1, 10, 30, 60, 100].map((i) => res[i].m.dPrev.zone.mean); S.resumeAllN2First10 = res.slice(1, 11).map((r) => r.m.dPrev.all.n2);
  S.resumeS15dyStep = Math.max(...res.slice(1).map((r, i) => Math.abs((r.pose.S15dy || 0) - (res[i].pose.S15dy || 0))));
  S.resumeLanternRoiMaxStep = Math.max(...res.slice(1).map((r) => Math.max(...lanKeys.map((k) => r.m.dPrev[k].max))));
  return S;
}
async function stepN(page, n, dt) { for (let i = 0; i < n; i++) await B.step(page, dt); }
(async () => {
  const browser = await B.launch(); const out = { vp, cycles: [] };
  try {
    out.cycles.push(await cycle(browser, 'load_t1000', async (page) => { await stepN(page, 20, 50); }));
    out.cycles.push(await cycle(browser, 'load_t3000', async (page) => { await stepN(page, 60, 50); }));
    out.cycles.push(await cycle(browser, 'load_t4500', async (page) => { await stepN(page, 90, 50); }));
    out.cycles.push(await cycle(browser, 'load_midEruption0', async (page, R, es) => { await stepN(page, Math.ceil((es[0].start + 700) / 50), 50); }));
    out.cycles.push(await cycle(browser, 'restart_midBubble', async (page, R, es, M) => {
      await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(16000, 16000, 3500)); await B.step(page, 0); await M('scan');
      let best = { e: -1, i: 0 };
      for (let i = 0; i < 80; i++) { await B.step(page, 50); const mm = await M('scan' + i); if (mm.m.ellLast > best.e) best = { e: mm.m.ellLast, i }; }
      const tB = 16000 + 50 * (best.i + 1) - 500; R.bubble = best;
      await page.evaluate((t) => window.SwoobahEnvWorld.restartMotion(t, t, 3500), tB); await B.step(page, 0); await stepN(page, 10, 50); R.rows.length = 0;
    }));
    out.cycles.push(await cycle(browser, 'restart_quiet19000', async (page) => { await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(19000, 19000, 3500)); await B.step(page, 0); await stepN(page, 4, 50); }));
  } finally { await browser.close(); }
  B.fs.writeFileSync(path.join(CAP, 'toggle-' + vp + '.json'), JSON.stringify(out, null, 1));
  for (const c of out.cycles) console.log(vp, c.name, 'clk', c.clockAtToggle, 'amp', c.ampAtToggle, '| ON all', JSON.stringify(c.onVsF0.all), 'lant', c.onVsF0.lanternPx + '/' + c.onVsF0.lanternMaxStep, '(' + c.onVsF0.nLantRois + ' rois) | OFF all', JSON.stringify(c.offVsHeld.all), 'lant', c.offVsHeld.lanternPx + '/' + c.offVsHeld.lanternMaxStep, '| heldChg', c.heldFramesWithAnyChange, 'lastFade', c.fadeLastChangingFrame, '| ampDrops', c.ampDrops, 'minAmpAfter-held', c.ampMinAfterResumeMinusHeld, 'errs', c.errs.length);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
