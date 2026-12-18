/* t16 verotty: deterministic motion probe. node vmotion.cjs desktop or phone
 * Drift and play clock pinned; env stepped with window.__envStep(dt); every step = one paint, measured from the canvas backing store. */
const L = require('./vlib.cjs'); const path = require('path');
const vp = process.argv[2] || 'desktop'; const OUTD = path.join(__dirname, '..', 'cap'); const LOOK = path.join(__dirname, '..', 'look');
(async () => {
  const browser = await L.launch(); const rec = { vp, runs: {}, notes: [] };
  try {
    const o = await L.openPage(browser, vp, '?env=new'); const page = o.page;
    await L.install(page); await L.freezePlay(page, vp);
    rec.view = await page.evaluate(() => { const v = window.SwoobahBoardXL.view, c = document.getElementById('screen'); return { v: JSON.parse(JSON.stringify(v)), cw: c.width, ch: c.height, sn1rect: window.__vt.rect(window.__vt.ROIS.SN1), count: window.__vt.count, period: window.__vt.period }; });
    const es = await page.evaluate(() => window.SwoobahEnvWorld.eventStarts(4)); rec.eventStarts = es;
    let cur;
    const M = async (label, vs) => { const m = await L.measure(page, label, vs); cur.push(m); return m; };
    const restart = async (c, m, r) => { await page.evaluate((c, m, r) => window.SwoobahEnvWorld.restartMotion(c, m, r), c, m, r); await L.step(page, 0); };
    const steps = async (n, dt, tag, vs) => { for (let i = 0; i < n; i++) { await L.step(page, dt); await M(tag + i, vs); } };
    const rm = async (on, tag, vs) => { await L.setRM(page, on); return M(tag, vs); };
    const snap = (n) => page.evaluate((n) => window.__vt.snap(n), n);
    cur = rec.runs.R0_ramp = []; await restart(0, 0, 0); await M('start'); await steps(110, 50, 'ramp');
    cur = rec.runs.R1_identity = [];
    await page.evaluate(() => window.SwoobahEnvWorld.setOpt('events', false));
    await restart(0, 0, 0); for (let i = 0; i < 60; i++) await L.step(page, 50); await M('afterRamp3000'); await snap('A');
    let mt = await page.evaluate(() => window.SwoobahEnvWorld.motionPhase()); await page.evaluate((m) => window.__envPin(m), mt); await L.settle(page); await M('pinnedAtSameMt_' + mt, ['A']);
    await page.evaluate(() => window.__envPin(null));
    await restart(0, 5000, 3500); for (let i = 0; i < 20; i++) await L.step(page, 50);
    await L.setRM(page, true); for (let i = 0; i < 10; i++) await L.step(page, 50); await L.setRM(page, false); for (let i = 0; i < 30; i++) await L.step(page, 50);
    await M('midResumeRamp'); await snap('B'); mt = await page.evaluate(() => window.SwoobahEnvWorld.motionPhase());
    await page.evaluate((m) => window.__envPin(m), mt); await L.settle(page); await M('pinnedAtSameMtAfterResume_' + mt, ['B']); await page.evaluate(() => window.__envPin(null));
    await page.evaluate(() => window.SwoobahEnvWorld.setOpt('events', true));
    cur = rec.runs.R2_wrapFull = []; await restart(8000, 7800, 3500); await M('w0');
    let lastIdx = -1;
    for (let i = 0; i < 120; i++) { await L.step(page, 10); const m = await M('w' + (i + 1)); if (m.idx !== lastIdx && [21, 22, 23, 0, 1, 2].includes(m.idx)) await L.savePng(page, path.join(LOOK, 'sn1-' + vp + '-full-idx' + String(m.idx).padStart(2, '0') + '-mt' + Math.round(m.mt) + '.png'), L.ROIS.SN1, vp === 'phone' ? 2 : 5); lastIdx = m.idx; }
    cur = rec.runs.R3_wrapSlow = []; await restart(8000, 8390, 0); await M('s0'); await steps(60, 50, 'slow');
    const moment = async (name, c, m, r, pre, after) => {
      cur = rec.runs['R4_' + name] = []; await restart(c, m, r); await M('setup');
      for (let i = 0; i < pre; i++) { await L.step(page, 50); await M('pre' + i); }
      await snap('F0'); await rm(true, 'RM_ON', ['F0']);
      await steps(16, 50, 'fade', ['F0']); await snap('HELD'); await steps(40, 50, 'held', ['HELD']);
      await rm(false, 'RM_OFF', ['HELD']); await steps(after || 80, 50, 'resume', ['HELD']);
    };
    await moment('duringLoadRamp_clock1500', 0, 0, 0, 30);
    const tE0 = es[0].start + 700; await moment('midEruption0_clock' + tE0, 0, 0, 0, Math.ceil(tE0 / 50));
    await moment('sn1Idx23_atWrap', 8000, 8345, 3500, 1);
    cur = rec.runs.scanBubble = []; await restart(16000, 16000, 3500); await M('scan');
    let best = { e: -1, i: 0 }; for (let i = 0; i < 80; i++) { await L.step(page, 50); const mm = await M('scan' + i); if (mm.ellLast > best.e) best = { e: mm.ellLast, i }; }
    rec.bubbleScan = best; const tB = 16000 + 50 * (best.i + 1) - 500;
    await moment('bubble_clock' + (tB + 500), tB, tB, 3500, 10);
    await moment('quiet_clock19000', 19000, 19000, 3500, 4);
    const t1 = es[1].start + 500;
    cur = rec.runs.R5_reReduceInsideFade = []; await restart(t1 - 1000, t1 - 1000, 3500); await M('setup'); await steps(20, 50, 'pre'); await snap('F0');
    await rm(true, 'ON1', ['F0']); await steps(4, 50, 'f1'); await rm(false, 'OFF1'); await steps(2, 50, 'r1'); await rm(true, 'ON2'); await steps(16, 50, 'f2'); await snap('HELD'); await steps(20, 50, 'held', ['HELD']);
    await rm(false, 'OFF2', ['HELD']); await steps(60, 50, 'resume');
    cur = rec.runs.R6_unReduceInsideFade = []; await restart(es[1].start + 300, es[1].start + 300, 3500); await M('setup'); await steps(4, 50, 'pre');
    await rm(true, 'ON'); await steps(4, 50, 'f'); await rm(false, 'OFF'); await steps(40, 50, 'resume');
    cur = rec.runs.R7_fullFadeThenNext = []; const t7 = es[1].start + 800; await restart(t7, t7, 3500); await M('setup'); await steps(2, 50, 'pre');
    await rm(true, 'ON'); await steps(20, 50, 'f'); await rm(false, 'OFF');
    const nSteps = Math.ceil((es[2].start + 800 - (t7 + 100)) / 50); await steps(nSteps, 50, 'run');
    rec.errs = o.errs; rec.reqFails = o.reqs.filter((r) => !/ 200$/.test(r));
  } finally { await browser.close(); }
  L.fs.writeFileSync(path.join(OUTD, 'motion-' + vp + '.json'), JSON.stringify(rec));
  console.log('done', vp, Object.keys(rec.runs).map((k) => k + ':' + rec.runs[k].length).join(' '), 'errs', JSON.stringify(rec.errs));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
