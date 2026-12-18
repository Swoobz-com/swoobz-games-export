/* t13r2 minors 4, 5, 6 (desktop; the logic is viewport-free):
 * m4: pin() / restartMotion() keep clock and rmAt consistent: under reduced motion no transient has weight > 0 after a pin / restart to a time before the toggle.
 * m5: steam on a page that LOADS reduced: puff alphas of the held arrangement (phase 0) vs the v4 REST_CLOCK 4300 arrangement, computed with the module's formula; stills saved.
 * m6: poses(t, clk) uses mt for the poses and clk for the event, honours blocked + the transient weight; blocks stays bounded over 40 toggles.
 * Usage: node minors.cjs <out.json> */
const L = require('./vlib.cjs'); const path = require('path');
const outFile = process.argv[2] || path.join(__dirname, 'minors.json');
(async () => {
  const browser = await L.launch(); const out = {};
  try {
    const o = await L.openPage(browser, 'desktop', '?env=new'); const page = o.page; await L.freezePlay(page, 'desktop'); await L.install(page);
    const E = (f, ...a) => page.evaluate(f, ...a);
    /* m4 */
    await E(() => window.SwoobahEnvWorld.restartMotion(4100, 4100, 3500)); await L.step(page, 50);
    const before = await E(() => ({ ev: window.SwoobahEnvWorld.eventInfo(), tw: window.SwoobahEnvWorld.census().clock.tw }));
    await L.setRM(page, true); for (let i = 0; i < 3; i++) await L.step(page, 50);
    const m4 = { beforeReduce: before, midFade: await E(() => ({ clock: window.SwoobahEnvWorld.now(), tw: window.SwoobahEnvWorld.census().clock.tw })) };
    m4.pinBack3000 = await E(() => { const W = window.SwoobahEnvWorld; W.pin(3000); const r = { clock: W.now(), tw: W.census().clock.tw, ev: W.eventInfo(), s15: W.poses().stones.S15 }; W.pin(null); return r; });
    m4.pinBack4150 = await E(() => { const W = window.SwoobahEnvWorld; W.pin(4150); const r = { clock: W.now(), tw: W.census().clock.tw, ev: W.eventInfo() }; W.pin(null); return r; });
    m4.restart2400 = await E(() => { const W = window.SwoobahEnvWorld; W.restartMotion(2400, 2400, 3500); return { clock: W.now(), tw: W.census().clock.tw, ev: W.eventInfo(), evAt2600: W.eventInfo(2600) }; });
    await L.step(page, 50); m4.restart2400.afterStep = await E(() => ({ clock: window.SwoobahEnvWorld.now(), tw: window.SwoobahEnvWorld.census().clock.tw, ev: window.SwoobahEnvWorld.eventInfo() }));
    await L.setRM(page, false);
    m4.pass = m4.pinBack3000.tw === 0 && !m4.pinBack3000.ev && m4.pinBack4150.tw === 0 && !m4.pinBack4150.ev && m4.restart2400.tw === 0 && !m4.restart2400.ev && !m4.restart2400.evAt2600 && m4.restart2400.afterStep.tw === 0;
    out.m4 = m4;
    /* m6 */
    const m6 = await E(() => { const W = window.SwoobahEnvWorld; W.restartMotion(4100, 4100, 3500);
      const a = W.poses(4150), b = W.poses(4150, 19000), c = W.poses(19000, 4150);
      return { s15_mt4150_clk4150: a.stones.S15, s15_mt4150_clk19000: b.stones.S15, s15_mt19000_clk4150: c.stones.S15, sameMtDifferentClockDiffers: a.stones.S15.dy !== b.stones.S15.dy, ampReported: a.amp }; });
    /* blocked + weight: reduce at 4150 then the same query: the nudge is weighted by tw (0 after the fade) */
    await E(() => window.SwoobahEnvWorld.restartMotion(4100, 4100, 3500)); await L.step(page, 50); await L.setRM(page, true);
    for (let i = 0; i < 10; i++) await L.step(page, 50);
    m6.underReduceAfterFade = await E(() => { const W = window.SwoobahEnvWorld, c = W.now(); return { clock: c, tw: W.census().clock.tw, s15: W.poses(4150, c).stones.S15, s15NoEventRef: W.poses(4150, 30000).stones.S15 }; });
    await L.setRM(page, false);
    const blocks = []; for (let i = 0; i < 40; i++) { await L.setRM(page, true); await L.step(page, 50); await L.setRM(page, false); for (let k = 0; k < 20; k++) await L.step(page, 50); blocks.push(await E(() => window.SwoobahEnvWorld.census().clock.blocks)); }
    m6.blocksOver40Toggles = blocks; m6.blocksMax = Math.max(...blocks);
    m6.pass = m6.sameMtDifferentClockDiffers === true && m6.underReduceAfterFade.tw === 0 && m6.underReduceAfterFade.s15.dy === m6.underReduceAfterFade.s15NoEventRef.dy && m6.blocksMax <= 16;
    out.m6 = m6;
    out.errs = o.errs; await page.close();
    /* m5: a page that loads reduced */
    const r = await L.openPage(browser, 'desktop', '?env=new', { rm: true }); await L.freezePlay(r.page, 'desktop'); await L.install(r.page);
    out.m5 = { state: await r.page.evaluate(() => window.SwoobahEnvWorld.census().clock) };
    await L.savePng(r.page, path.join(__dirname, 'steam-rmload-phase0-desktop.png'), L.ROIS.steam, 4);
    await L.setRM(r.page, false); await r.page.evaluate(() => window.SwoobahEnvWorld.pin(4300)); await L.step(r.page, 0);
    await L.savePng(r.page, path.join(__dirname, 'steam-v4rest4300-desktop.png'), L.ROIS.steam, 4);
    out.m5.errs = r.errs; await r.page.close();
  } finally { await browser.close(); }
  /* m5 puff alphas, the module's formula (envworld.js renderSteam: STEAM_N 13, LIFE 5600, ALPHA 0.80; qclock(t, 50, 11)) */
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const puffs = (t) => { const tt = Math.floor((t + 11) / 50) * 50 - 11; const a = []; for (let k = 0; k < 13; k++) { const f = tt / 5600 + k / 13, u = f - Math.floor(f); a.push(+(0.8 * smooth(u / 0.14) * Math.pow(1 - u, 1.35)).toFixed(3)); } return a; };
  out.m5.puffAlpha_phase0 = puffs(0); out.m5.puffAlpha_4300 = puffs(4300);
  out.m5.visible_phase0 = out.m5.puffAlpha_phase0.filter((x) => x > 0.004).length; out.m5.visible_4300 = out.m5.puffAlpha_4300.filter((x) => x > 0.004).length;
  out.m5.sum_phase0 = +out.m5.puffAlpha_phase0.reduce((s, x) => s + x, 0).toFixed(3); out.m5.sum_4300 = +out.m5.puffAlpha_4300.reduce((s, x) => s + x, 0).toFixed(3);
  console.log(JSON.stringify({ m4pass: out.m4.pass, m4: out.m4.pinBack3000, m6: { diff: out.m6.sameMtDifferentClockDiffers, blocksMax: out.m6.blocksMax, ur: out.m6.underReduceAfterFade }, m5: { v0: out.m5.visible_phase0, v4300: out.m5.visible_4300, s0: out.m5.sum_phase0, s4300: out.m5.sum_4300, st: out.m5.state } }));
  L.fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
