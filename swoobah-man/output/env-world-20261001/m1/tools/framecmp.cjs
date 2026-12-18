/* PROOF 1: zone-1 frames at fixed pin times, v7 (worktree) against v6 (source-snapshot/envworld.v6-9ddd9ab0.js served by interception). Same Chrome, same viewport, same pins.
 * Per viewport: load v6 (frames A), load v6 again (control A2), load v7 (B), load v7 again (control B2). anyDiff = pixels with ANY channel (incl. alpha) different.
 *   NODE_PATH=<export>/node_modules node framecmp.cjs desktop|phone   -> ../proof1-framecmp-<vp>.json */
const L = require('./m1lib.cjs');
const vp = process.argv[2] || 'desktop';
const v6src = L.fs.readFileSync(L.V6, 'utf8');
const crypto = require('crypto');
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

async function capture(browser, label, useV6, pins, keep) {
  const o = await L.openPage(browser, vp, '?env=new', useV6 ? { intercept: { 'js/envworld.js': { body: v6src } } } : {});
  await L.settleArt(o.page);
  await L.freeze(o.page, vp);
  await L.installCmp(o.page);
  if (!pins) { pins = await o.page.evaluate(() => { const st = window.SwoobahEnvWorld.eventStarts(3); const s0 = st[0].start, s1 = st[1].start; return [0, 700, 1400, 2300, s0 + 200, s0 + 900, s0 + 1100, s0 + 1400, s0 + 2200, s0 + 3200, 5200, 9000, 10300, s1 + 1100, s1 + 2500, 14000, 19000, 31000]; }); }
  const frames = [], meta = [];
  const eng = await o.page.evaluate("(function(){return {md5Hint: window.SwoobahEnvWorld.census().zones ? 'v7' : 'v6', ready: window.SwoobahEnvWorld.ready()}})()");
  for (const T of pins) {
    await L.pinAt(o.page, T);
    const u = await L.shot(o.page);
    frames.push(u); meta.push({ T, urlMd5: md5(u).slice(0, 12) });
  }
  const view = await o.page.evaluate('JSON.stringify(window.SwoobahBoardXL.view)');
  return { o, pins, frames, meta, eng, view, errs: o.errs.filter((e) => !/404/.test(e)) };
}

(async () => {
  const browser = await L.launch();
  const out = { vp, at: new Date().toISOString(), pins: null, methodNote: 'two separate page loads per engine; v6 served from engine/source-snapshot/envworld.v6-9ddd9ab0.js by request interception', rows: [] };
  try {
    const A = await capture(browser, 'v6', true); out.pins = A.pins; out.engineA = A.eng; out.viewA = A.view;
    await A.o.page.close();
    const A2 = await capture(browser, 'v6b', true, A.pins);
    await A2.o.page.close();
    const B = await capture(browser, 'v7', false, A.pins); out.engineB = B.eng; out.viewB = B.view;
    const B2 = await capture(browser, 'v7b', false, A.pins);
    const page = B2.o.page; await L.installCmp(page);
    const rows = [];
    for (let i = 0; i < A.pins.length; i++) {
      const T = A.pins[i];
      const row = { T, v6_vs_v7: await page.evaluate((a, b) => window.__m1.cmpUrls(a, b), A.frames[i], B.frames[i]),
        control_v6_vs_v6: await page.evaluate((a, b) => window.__m1.cmpUrls(a, b), A.frames[i], A2.frames[i]),
        control_v7_vs_v7: await page.evaluate((a, b) => window.__m1.cmpUrls(a, b), B.frames[i], B2.frames[i]) };
      if (i > 0) row.mustFailControl_v6_T_vs_v6_prevT = await page.evaluate((a, b) => window.__m1.cmpUrls(a, b), A.frames[i], A.frames[i - 1]);
      rows.push(row);
      if (i === 0 || i === 6 || i === 12) L.savePng(B.frames[i], L.path.join(L.M1, 'proof1-frames', `v7-${vp}-T${T}.png`));
    }
    out.rows = rows;
    const worst = (k) => Math.max.apply(null, rows.map((r) => r[k].full.anyDiff));
    out.summary = { framesCompared: rows.length, v6_vs_v7_maxAnyDiffFull: worst('v6_vs_v7'), v6_vs_v7_maxAnyDiffZone: Math.max.apply(null, rows.map((r) => r.v6_vs_v7.zone.anyDiff)),
      control_v6_vs_v6_maxAnyDiffFull: worst('control_v6_vs_v6'), control_v7_vs_v7_maxAnyDiffFull: worst('control_v7_vs_v7'),
      mustFail_minAnyDiffZone: Math.min.apply(null, rows.filter((r) => r.mustFailControl_v6_T_vs_v6_prevT).map((r) => r.mustFailControl_v6_T_vs_v6_prevT.zone.anyDiff)),
      sizeMismatch: rows.some((r) => r.v6_vs_v7.sizeMismatch), errsA: A.errs, errsB: B.errs, errsB2: B2.errs };
    out.summary.PASS = out.summary.v6_vs_v7_maxAnyDiffFull === 0 && out.summary.mustFail_minAnyDiffZone > 0 && !out.summary.sizeMismatch && rows.length > 10;
    out.summary.controlsRepeatable = out.summary.control_v6_vs_v6_maxAnyDiffFull === 0 && out.summary.control_v7_vs_v7_maxAnyDiffFull === 0;
    await B2.o.page.close();
  } finally { await browser.close(); }
  L.fs.writeFileSync(L.path.join(L.M1, `proof1-framecmp-${vp}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.summary, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
