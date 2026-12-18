/* t16b verotty: rapid reduce / un-reduce toggling during the load ramp (real held-load path). node brapid.cjs desktop|phone */
const B = require('./bextras.cjs'); const path = require('path'); const vp = process.argv[2] || 'desktop';
(async () => {
  const browser = await B.launch(); const out = { vp };
  try {
    const o = await B.openHeld(browser, vp, '?env=new'); const page = o.page; await B.install(page); await B.extras(page); await B.freezePlay(page, vp);
    await page.evaluate(() => { window.__hold = false; window.__heldCb(); }); await B.settle(page); await B.settle(page);
    const rows = []; const M = async (label) => { const m = await B.measure(page, label); const p = await B.pose(page); rows.push({ label, p, all: m.dPrev ? m.dPrev.all : null, zone: m.dPrev ? m.dPrev.zone : null }); };
    await M('start'); for (let i = 0; i < 30; i++) { await B.step(page, 50); await M('pre' + i); }
    const ops = 'ON s1 OFF s1 ON s2 OFF ON s1 OFF s3 ON OFF ON s2 OFF s30 ON s10 OFF s20 ON s1 OFF ON s1 OFF s40'.split(' ');
    const toggleIdx = [];
    for (const op of ops) {
      if (op === 'ON') { await B.setRM(page, true); await M('T_ON'); toggleIdx.push(rows.length - 1); }
      else if (op === 'OFF') { await B.setRM(page, false); await M('T_OFF'); toggleIdx.push(rows.length - 1); }
      else { const n = +op.slice(1); for (let i = 0; i < n; i++) { await B.step(page, 50); await M('step'); } }
    }
    const base = rows.findIndex((r) => r.label === 'T_ON' || r.label === 'T_OFF');
    out.toggles = toggleIdx.length; out.toggleFramesChanged = toggleIdx.filter((i) => rows[i].all.n2 > 0 || rows[i].all.max > 0).map((i) => [i, rows[i].label, rows[i].all.n2, rows[i].all.max]);
    let ampDrop = 0, mtBack = 0, maxLtJump = 0, maxLtJumpAt = null, twBad = 0; const series = [];
    for (let i = 1; i < rows.length; i++) { const a = rows[i - 1].p, b = rows[i].p; if (b.amp < a.amp - 1e-12) ampDrop++; if (b.mt < a.mt - 1e-9) mtBack++; let dl = b.lt - a.lt; if (dl < -1300) dl += 2600; if (dl > 1300) dl -= 2600; if (Math.abs(dl) > maxLtJump) { maxLtJump = Math.abs(dl); maxLtJumpAt = rows[i].label; } if (b.tw < 0 || b.tw > 1) twBad++; }
    out.ampDrops = ampDrop; out.mtBackwards = mtBack; out.maxLanternPhaseStepPer50ms = maxLtJump; out.twOutOfRange = twBad; out.final = rows[rows.length - 1].p; out.rows3641 = rows.slice(35, 42).map((r) => [r.label, r.p.clock, r.p.mt, r.p.lt, r.p.amp, r.p.tw, r.p.reduced, r.all && (r.all.n2 + '/' + r.all.max + '/' + r.all.mean)]); out.ampSeries = rows.filter((r, i) => i % 6 === 0).map((r) => r.p.amp);
    out.errs = o.errs; await page.close();
  } finally { await browser.close(); }
  B.fs.writeFileSync(path.join(__dirname, '..', 'cap', 'rapid-' + vp + '.json'), JSON.stringify(out, null, 1));
  console.log(vp, JSON.stringify({ toggles: out.toggles, toggleFramesChanged: out.toggleFramesChanged, ampDrops: out.ampDrops, mtBackwards: out.mtBackwards, maxLtStep: out.maxLanternPhaseStepPer50ms, twBad: out.twOutOfRange, final: out.final, errs: out.errs.length }));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
