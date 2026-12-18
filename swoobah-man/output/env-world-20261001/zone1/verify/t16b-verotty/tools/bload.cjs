/* t16b verotty: LOAD START. node bload.cjs <desktop|phone> <fresh|rm>
 * Real load path: the env load callback is HELD, E.ready() is false during the hold (no env clock), drift + play frozen, the last pre-ready frame (PRE) is grabbed,
 * then the callback is released in the same JS task as the grab of E0 (the paint that the release itself triggers), then E0b (after the async bitmaps landed),
 * 10 x 16.7 ms steps (E1..E10), then 50 ms steps (R*). Every frame: full-frame + ROI change vs the previous frame and vs PRE; pose + clock state. */
const B = require('./bextras.cjs'); const path = require('path');
const vp = process.argv[2] || 'desktop', mode = process.argv[3] || 'fresh';
const CAP = path.join(__dirname, '..', 'cap'), LOOK = path.join(__dirname, '..', 'look');
const NSTEP = +(process.argv[4] || 140);
const rows = []; const tag = 'load-' + mode + '-' + vp;
function compact(m, p) {
  const pick = (d) => { const o = {}; for (const k of Object.keys(d || {})) { const q = d[k]; o[k] = q.n2 + '/' + q.max + '/' + q.mean; } return o; };
  return { label: m.label, pose: p, dPrev: pick(m.dPrev), vsPRE: pick(m.vs_PRE), sn1: m.sn1, idx: m.idx, ev: m.ev, paints: m.paints };
}
(async () => {
  const browser = await B.launch(); const out = { vp, mode, notes: [] };
  try {
    const o = await B.openHeld(browser, vp, '?env=new', { rm: mode === 'rm' }); const page = o.page;
    await B.install(page); await B.extras(page); await B.freezePlay(page, vp);
    out.holdState = await page.evaluate(() => ({ ready: window.SwoobahEnvWorld.ready(), mode: window.__envMode(), hold: window.__hold, loadOk: window.__loadOk, reduced: window.SwoobahEnvWorld.reduced(), clock: window.SwoobahEnvWorld.now() }));
    const snap = (n) => page.evaluate((n) => window.__vt.snap(n), n);
    const M = async (label) => { const m = await B.measure(page, label, ['PRE']); const p = await B.pose(page); rows.push(compact(m, p)); return m; };
    /* PRE twice: the second is the control (noise floor of the HEAD path, frozen) */
    await page.evaluate(() => window.__vt.measure('PRE0')); await B.settle(page);
    await B.measure(page, 'PRE'); await snap('PRE'); const pre2 = await B.measure(page, 'PRE_b', ['PRE']); rows.push(compact(pre2, await B.pose(page)));
    await snap('PRE_b');
    /* release: the paint triggered by the callback, grabbed in the same task */
    const m0 = await page.evaluate(() => { window.__hold = false; window.__heldCb(); return window.__vt.measure('E0', ['PRE']); });
    rows.push(compact(m0, await B.pose(page))); await snap('E0');
    out.afterRelease = await page.evaluate(() => ({ mode: window.__envMode(), stale: window.SwoobahEnvWorld.staleFrame() }));
    await B.settle(page); await B.settle(page);
    const mb = await M('E0b'); await snap('E0b'); out.E0b_stale = await page.evaluate(() => window.SwoobahEnvWorld.staleFrame());
    for (let i = 1; i <= 10; i++) { await B.step(page, 16.7); await M('E' + i); if (i === 1) await snap('E1'); if (i === 10) await snap('E10'); }
    for (let i = 1; i <= NSTEP; i++) {
      await B.step(page, 50); await M('R' + i);
      if (i === 30) await snap('R30'); if (i === 60) await snap('R60'); if (i === 105) await snap('R105'); if (i === NSTEP) await snap('RLAST');
    }
    /* un-reduce for the page that loaded reduced */
    if (mode === 'rm') {
      await snap('HELDLAST'); await B.setRM(page, false); const mu = await B.measure(page, 'UNREDUCE', ['HELDLAST', 'PRE']); rows.push(compact(mu, await B.pose(page)));
      out.unreduceVsHeld = {}; for (const k of Object.keys(mu.vs_HELDLAST)) out.unreduceVsHeld[k] = mu.vs_HELDLAST[k];
      for (let i = 1; i <= 100; i++) { await B.step(page, 50); await M('U' + i); if (i === 100) await snap('U100'); }
    }
    /* swap anatomy: where do the PRE -> E0b pixels live? */
    out.swapBoxes_PRE_E0b = (await B.boxes(page, 'PRE', 'E0b', 2)).slice(0, 14);
    out.swapBoxes_PRE_E0 = (await B.boxes(page, 'PRE', 'E0', 2)).slice(0, 14);
    out.noise_PRE_PREb = (await B.boxes(page, 'PRE', 'PRE_b', 0)).slice(0, 5);
    const S = vp === 'phone' ? 2 : 4;
    for (const [nm, roi] of Object.entries({ S15: B.ROIS.S15, FN1: B.ROIS.FN1, FB: B.ROIS.FB, P10: B.ROIS.P10, P03: B.ROIS.P03, steam: B.ROIS.steam, E1: B.ROIS.E1 }))
      for (const sn of ['PRE', 'E0b', 'E10', 'R105']) await B.saveCropSnap(page, path.join(LOOK, tag + '-' + nm + '-' + sn + '.png'), sn, roi, S);
    await B.saveHeat(page, path.join(LOOK, tag + '-HEAT-zone-PRE-vs-E0b.png'), 'PRE', 'E0b', B.ROIS.zone, vp === 'phone' ? 1 : 1, 4);
    await B.saveHeat(page, path.join(LOOK, tag + '-HEAT-S15-PRE-vs-E0b.png'), 'PRE', 'E0b', B.ROIS.S15, S, 8);
    await B.saveHeat(page, path.join(LOOK, tag + '-HEAT-FN1-PRE-vs-E0b.png'), 'PRE', 'E0b', B.ROIS.FN1, S, 8);
    out.errs = o.errs; out.nonOk = o.reqs.filter((r) => !/ 200$| 304$/.test(r));
  } finally { await browser.close(); }
  out.rows = rows;
  B.fs.writeFileSync(path.join(CAP, tag + '.json'), JSON.stringify(out));
  console.log('done', tag, 'rows', rows.length, 'errs', JSON.stringify(out.errs));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
