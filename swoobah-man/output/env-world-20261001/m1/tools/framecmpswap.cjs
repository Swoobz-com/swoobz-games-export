/* PROOF 1 (same-page method, for the phone where two loads never share a camera): ONE page load with v6 (served by interception), frames at fixed pins; then v7 (the worktree file) is evaluated in the
 * SAME page, loaded (its own load() on the same board), its api is installed over the page's engine object (Object.defineProperties onto the object the page holds as E), and the same pins are captured again.
 * Same canvas, same layout, same camera, same dpr: any pixel that differs is the engine. Controls: v6 against v6 and v7 against v7 (second pass inside the same page), and a must-fail (different pin).
 *   NODE_PATH=<export>/node_modules node framecmpswap.cjs desktop|phone   -> ../proof1-swap-<vp>.json */
const L = require('./m1lib.cjs');
const vp = process.argv[2] || 'phone';
const v6src = L.fs.readFileSync(L.V6, 'utf8');
const v7src = L.fs.readFileSync('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js', 'utf8');
const crypto = require('crypto');
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

(async () => {
  const browser = await L.launch();
  const out = { vp, at: new Date().toISOString(), v6md5: md5(v6src), v7md5: md5(v7src), method: 'same page; v6 (interception) then v7 evaluated in the page and installed over the page\'s engine object' };
  try {
    const o = await L.openPage(browser, vp, '?env=new', { intercept: { 'js/envworld.js': { body: v6src } } });
    const page = o.page;
    await L.settleArt(page); await L.freeze(page, vp); await L.installCmp(page);
    out.engineBefore = await page.evaluate("window.SwoobahEnvWorld.census().zones ? 'v7' : 'v6'");
    const pins = await page.evaluate(() => { const st = window.SwoobahEnvWorld.eventStarts(3); const s0 = st[0].start, s1 = st[1].start; return [0, 700, 1400, 2300, s0 + 200, s0 + 900, s0 + 1100, s0 + 1400, s0 + 2200, s0 + 3200, 5200, 9000, 10300, s1 + 1100, s1 + 2500, 14000, 19000, 31000]; });
    out.pins = pins;
    const pass = async () => { const f = []; for (const T of pins) { await L.pinAt(page, T); f.push(await L.shot(page)); } return f; };
    const A = await pass(), A2 = await pass();
    out.viewA = await page.evaluate('JSON.stringify(window.SwoobahBoardXL.view)');
    /* install v7 into the same page */
    const swap = await page.evaluate(async (src) => {
      const E6 = window.SwoobahEnvWorld;
      (0, eval)(src + '\n//# sourceURL=envworld.v7.js');
      const E7 = window.SwoobahEnvWorld;
      if (E7 === E6) return { error: 'v7 did not replace the global' };
      const ok = await new Promise((res) => E7.load(res));
      if (!ok) return { error: 'v7 load failed', census: E7.census().failed };
      E7.onReducedChange(function () { window.__envStep(0); }); E7.onNeedsPaint(function () { window.__envStep(0); });
      Object.defineProperties(E6, Object.getOwnPropertyDescriptors(E7));
      return { ok: true, zones: E7.census().zones.map((z) => z.id + ':' + z.ready), engine: E6.census().zones ? 'v7' : 'v6' };
    }, v7src);
    out.swap = swap;
    if (!swap.ok) throw new Error('swap failed ' + JSON.stringify(swap));
    await L.pinAt(page, 0);
    const B = await pass(), B2 = await pass();
    out.viewB = await page.evaluate('JSON.stringify(window.SwoobahBoardXL.view)');
    const rows = [];
    for (let i = 0; i < pins.length; i++) {
      const q = (a, b) => page.evaluate((x, y) => window.__m1.cmpUrls(x, y), a, b);
      const row = { T: pins[i], v6_vs_v7: await q(A[i], B[i]), warm_v6_vs_v7: await q(A2[i], B2[i]), warm_v6_vs_v7_firstpassB: await q(A2[i], B[i]), control_v6_vs_v6: await q(A[i], A2[i]), control_v7_vs_v7: await q(B[i], B2[i]) };
      if (i > 0) row.mustFailControl_v6_T_vs_v6_prevT = await q(A[i], A[i - 1]);
      rows.push(row);
      if (i === 0 || i === 6 || i === 12) { L.savePng(A[i], L.path.join(L.M1, 'proof1-frames', `swap-v6-${vp}-T${pins[i]}.png`)); L.savePng(B[i], L.path.join(L.M1, 'proof1-frames', `swap-v7-${vp}-T${pins[i]}.png`)); }
    }
    out.rows = rows;
    const mx = (k, f) => Math.max.apply(null, rows.map((r) => f(r[k])));
    out.summary = { framesCompared: rows.length, v6_vs_v7_maxAnyDiffFull: mx('v6_vs_v7', (c) => c.full.anyDiff), v6_vs_v7_maxAnyDiffZone: mx('v6_vs_v7', (c) => c.zone.anyDiff),
      control_v6_vs_v6_maxAnyDiffFull: mx('control_v6_vs_v6', (c) => c.full.anyDiff), control_v7_vs_v7_maxAnyDiffFull: mx('control_v7_vs_v7', (c) => c.full.anyDiff),
      mustFail_minAnyDiffZone: Math.min.apply(null, rows.filter((r) => r.mustFailControl_v6_T_vs_v6_prevT).map((r) => r.mustFailControl_v6_T_vs_v6_prevT.zone.anyDiff)),
      sizeMismatch: rows.some((r) => r.v6_vs_v7.sizeMismatch), sameView: out.viewA === out.viewB, errs: o.errs.filter((e) => !/404/.test(e)) };
    /* the very first frame the page ever paints (v6 pass 1, T=0) is a cold frame: v6 differs from ITSELF there (control_v6_vs_v6 row T=0). The proof therefore compares the WARM v6 pass (A2) with both v7 passes; the cold comparison stays in the file as v6_vs_v7 */
    out.summary.warm_v6_vs_v7_maxAnyDiffFull = mx('warm_v6_vs_v7', (c) => c.full.anyDiff); out.summary.warm_v6_vs_v7_firstpassB_maxAnyDiffFull = mx('warm_v6_vs_v7_firstpassB', (c) => c.full.anyDiff);
    out.summary.coldFrameRowsWhereV6DiffersFromItself = rows.filter((r) => r.control_v6_vs_v6.full.anyDiff > 0).map((r) => r.T);
    out.summary.PASS = out.summary.warm_v6_vs_v7_maxAnyDiffFull === 0 && out.summary.warm_v6_vs_v7_firstpassB_maxAnyDiffFull === 0 && out.summary.mustFail_minAnyDiffZone > 0 && !out.summary.sizeMismatch && out.summary.sameView && rows.length > 10;
    out.summary.controlsRepeatable = out.summary.control_v6_vs_v6_maxAnyDiffFull === 0 && out.summary.control_v7_vs_v7_maxAnyDiffFull === 0;
  } finally { await browser.close(); }
  L.fs.writeFileSync(L.path.join(L.M1, `proof1-swap-${vp}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.summary || out, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
