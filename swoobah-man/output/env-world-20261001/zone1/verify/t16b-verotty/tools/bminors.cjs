/* t16b verotty: second-opinion minors 4 (pin / restartMotion vs the reduce toggle rmAt) and 6 (poses clock split, blocks pruned). */
const B = require('./bextras.cjs'); const path = require('path');
(async () => {
  const browser = await B.launch(); const out = {};
  try {
    const o = await B.openPage(browser, 'desktop', '?env=new'); const page = o.page; await B.install(page); await B.extras(page); await B.freezePlay(page, 'desktop');
    const E = (f, ...a) => page.evaluate((f, a) => { const e = window.SwoobahEnvWorld; const r = e[f](...a); return r === undefined ? null : r; }, f, a);
    const st = () => page.evaluate(() => { const e = window.SwoobahEnvWorld, c = e.census().clock; return { clock: +c.now.toFixed(1), tw: c.tw, ev: e.eventInfo(), blocks: c.blocks, reduced: c.reduced }; });
    const es = await E('eventStarts', 4); out.eventStarts = es.map((e) => e.start);
    /* m4: reduce at clock mid eruption 0, then pin earlier, at, later */
    const t0 = es[0].start + 700; await E('restartMotion', 0, 0, 0); for (let i = 0; i < Math.ceil(t0 / 50); i++) await B.step(page, 50);
    out.m4_before = await st(); await B.setRM(page, true); out.m4_afterReduce = await st();
    for (const t of [3000, es[0].start + 700, 1000, 9000]) { await E('pin', t); await B.settle(page); out['m4_pin' + t] = await st(); }
    await E('pin', null); await E('restartMotion', 2400); out.m4_restart2400 = await st(); await B.step(page, 50); out.m4_restart2400_step = await st(); await E('restartMotion', es[0].start + 100); out.m4_restartInEvent = await st();
    await B.setRM(page, false);
    /* m6: poses(t, clk) clock split: same mt, clock inside vs outside eruption 0 */
    await E('restartMotion', 19000, 19000, 3500, 3500);
    const pz = (t, c) => page.evaluate((t, c) => { const p = window.SwoobahEnvWorld.poses(t, c); return { S15dy: p.stones.S15.dy, rot: p.stones.S15.rotDeg, amp: p.amp, mt: p.mt, clock: p.clock, sn1: p.stones.SN1 }; }, t, c);
    out.m6_clockInEvent = await pz(5000, es[0].start + 700); out.m6_clockOutside = await pz(5000, 19000); out.m6_default = await pz(undefined, undefined);
    /* blocks pruning: 40 toggles 1.05 s apart */
    await E('restartMotion', 0, 0, 0, 3500); let mxBlocks = 0, seq = [];
    for (let i = 0; i < 40; i++) { await B.setRM(page, true); for (let k = 0; k < 9; k++) await B.step(page, 50); await B.setRM(page, false); for (let k = 0; k < 12; k++) await B.step(page, 50); const s = await st(); seq.push(s.blocks); mxBlocks = Math.max(mxBlocks, s.blocks); }
    out.blocks = { maxOver40Toggles: mxBlocks, seq };
    out.errs = o.errs; await page.close();
  } finally { await browser.close(); }
  B.fs.writeFileSync(path.join(__dirname, '..', 'cap', 'minors.json'), JSON.stringify(out, null, 1));
  for (const k of Object.keys(out)) console.log(k, JSON.stringify(out[k]).slice(0, 220));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
