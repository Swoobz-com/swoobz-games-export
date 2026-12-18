/* M1d (maker) real-page proof, port 5481 (own server child, killed in finally). Engine md5 asserted (env M1D_MD5).
 *  A. MAJOR 1 faults, one real page each (engine served with an in-memory hook; zones = zone1 + the verifier's shifted ztest): buildStatic throws in ztest / in zone1; the plate is late (waiter path) and
 *     zone1's waiter throws; the plate is late with no fault (control: both ready); buildSprites throws; lanternAlpha missing. Survivors are compared with the 2-zone baseline at 2 pins (ROI px).
 *  B. MINOR 4: census().lantern.guard on an unreduced page, desktop and phone (and the reduced-motion page, which must say pending).
 *  C. INFO i-1: census().evictions / cacheBuilds over a 1,500-step phone play trace (the v-play key schedule, one real frame per step).
 * node m1d-page.cjs -> ../m1d-page.json */
const H = require('./vv-page.cjs'); const fs = require('fs'); const crypto = require('crypto');
const SRC = fs.readFileSync(H.WT + '/js/envworld.js', 'utf8'); const MD5 = crypto.createHash('md5').update(SRC).digest('hex');
if (!process.env.M1D_MD5 || MD5 !== process.env.M1D_MD5) throw new Error('md5 ' + MD5);
const out = { md5: MD5, faults: [], lantern: [], evictions: null };
const ROI = { zone1: [1790, 56, 650, 894], ztest: [1790 + H.DX, 56 + H.DY, 650, 894] };
const INDEXT = JSON.stringify({ version: 1, zones: [{ id: 'ztest', manifest: 'ztest/manifest.json' }] });
const MAN = JSON.stringify(H.shifted());
function hook(pairs) { let p = SRC; for (const [a, b] of pairs) { if (p.split(a).length !== 2) throw new Error('anchor ' + a.slice(0, 60)); p = p.replace(a, b); } return p; }
const LATE = ['loadImage(B.PLATE_SRC, function (e, im) {', 'window.__m1dLate = 1; (function (u, f) { loadImage(u, function (e, im) { setTimeout(function () { f(e, im); }, 2500); }); })(B.PLATE_SRC, function (e, im) { window.__m1dPlateAt = performance.now();'];
const WAITCOUNT = ['plate.waiters.push({ go: go, fail: fail });', 'window.__m1dWaiters = (window.__m1dWaiters || 0) + 1; plate.waiters.push({ go: go, fail: fail });'];
async function shot(br, vp, opts) {
  const o = await H.open(br, vp || 'desktop', '?env=new', opts); const zs = await H.zonesOf(o.page); const pics = [];
  if (zs.ready) { await H.settle(o.page, vp || 'desktop'); for (const T of [1500, 7000]) { await H.pinAt(o.page, T); pics.push(await H.grab(o.page, ROI)); } }
  const st = await o.page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, lantern: c.lantern, waiters: window.__m1dWaiters || 0, late: window.__m1dLate || 0, notes: c.notes.slice(0, 4) }; });
  await o.page.close(); return { zs, pics, st, errs: o.errs };
}
/* the verifier's INFO i-1: a rare whole-region pin race in this harness. A baseline is shot until two consecutive shots agree at 0 px (max 3); a fault row that differs is re-shot once and both are kept. */
async function stableShot(br, vp, opts, label) {
  const a = await shot(br, vp, opts); const tries = [];
  for (let k = 0; k < 2; k++) { const b = await shot(br, vp, opts); const d = ['zone1', 'ztest'].map((q) => px(b, a, q)); tries.push(d); if (d.every((x) => (x || [0]).every((v) => v === 0))) { out.baseStability = out.baseStability || {}; out.baseStability[label] = tries; return a; } }
  out.baseStability = out.baseStability || {}; out.baseStability[label] = tries.concat(['UNSTABLE']); return a;
}
const px = (r, b, k) => r.pics.length && b.pics.length ? r.pics.map((p, i) => H.diff(p[k], b.pics[i][k]).px) : null;
(async () => {
  await H.startServer(); let br;
  try {
    br = await H.launch();
    const base2 = await stableShot(br, 'desktop', { index: H.INDEX2, man: MAN }, 'base2');
    const base1 = await stableShot(br, 'desktop', { index: H.INDEX1 }, 'base1');          /* zone1 only: the ztest ROI is the old board */
    const baseT = await stableShot(br, 'desktop', { index: H.INDEX2, man: MAN, z1man: null }, 'baseT');  /* zone1's manifest 404s, so zone1 is dropped at load and ztest keeps index 1 (its stagger and salt): the zone1 ROI is the old board */
    out.base = { base2: base2.zs.zones.map((z) => z.id + ':' + z.ready), base1: base1.zs.zones.map((z) => z.id + ':' + z.ready), baseT_zone1_404: baseT.zs.zones.map((z) => z.id + ':' + z.ready), reach: base2.zs.zones.map((z) => z.id + ' reach ' + z.reach + ' build ' + z.bm + ' keep ' + z.km) };
    console.log('BASE', JSON.stringify(out.base));
    const F = [
      ['buildStatic throws in ztest (zone 2 of 2)', [['function buildStatic(Z, then) {', 'function buildStatic(Z, then) { if (Z.id === "ztest") throw new Error("m1d buildStatic ztest");']], { zone1: 'ready', ztest: 'DROPPED' }],
      ['buildStatic throws in zone1 (zone 1 of 2)', [['function buildStatic(Z, then) {', 'function buildStatic(Z, then) { if (Z.id === "zone1") throw new Error("m1d buildStatic zone1");']], { zone1: 'DROPPED', ztest: 'ready' }],
      ['plate late (waiter path), no fault: control', [LATE, WAITCOUNT], { zone1: 'ready', ztest: 'ready' }],
      ['plate late, zone1 waiter throws (the others still run)', [LATE, ['plate.waiters.push({ go: go, fail: fail });', 'window.__m1dWaiters = (window.__m1dWaiters || 0) + 1; plate.waiters.push({ go: Z.id === "zone1" ? function () { throw new Error("m1d waiter zone1"); } : go, fail: fail });']], { zone1: 'DROPPED', ztest: 'ready' }],
      ['buildSprites throws (fail closed)', [['function buildSprites(done, failed) {', 'function buildSprites(done, failed) { throw new Error("m1d buildSprites");']], 'FAILED'],
      ['lanternAlpha missing (fail loudly, env keeps its copy)', [['    lanternGuard();\n    if (S.lanternGuard === \'FATAL\'', '    B.lanternAlpha = undefined; lanternGuard();\n    if (S.lanternGuard === \'FATAL\'']], { zone1: 'ready', ztest: 'ready', lantern: 'DRIFT' }]];
    for (const [name, pairs, exp] of F) {
      let r = await shot(br, 'desktop', { index: H.INDEX2, man: MAN, engine: hook(pairs) }), firstTry = null;
      if (exp !== 'FAILED') {
        const z1b = exp.zone1 === 'ready' ? (exp.ztest === 'ready' ? base2 : base1) : baseT, ztb = exp.ztest === 'ready' ? (exp.zone1 === 'ready' ? base2 : baseT) : base1;
        const d0 = [px(r, z1b, 'zone1'), px(r, ztb, 'ztest')];
        if (!d0.every((x) => (x || [1]).every((v) => v === 0))) { firstTry = d0; r = await shot(br, 'desktop', { index: H.INDEX2, man: MAN, engine: hook(pairs) }); }
      }
      const zones = (r.zs.zones || []).map((z) => z.id + ':' + (z.ready ? 'ready' : 'DROPPED ' + String(z.failed || '').slice(0, 60)));
      const row = { name, firstTryPx: firstTry, ready: r.st.ready, failed: r.st.failed && String(r.st.failed).slice(0, 100), zones, lantern: r.st.lantern, waitersQueued: r.st.waiters, plateLate: r.st.late,
        pageErr: r.errs.filter((e) => /^pageerror|TIMEOUT/.test(e)), consoleErr: r.errs.filter((e) => /^console/.test(e) && !/404/.test(e)).map((e) => e.slice(0, 140)).slice(0, 3) };
      if (exp === 'FAILED') row.pass = !r.st.ready && !!r.st.failed && !row.pageErr.length;
      else {
        const z1 = zones.find((z) => /^zone1:/.test(z)), zt = zones.find((z) => /^ztest:/.test(z));
        row.zone1px = exp.zone1 === 'ready' ? px(r, exp.ztest === 'ready' ? base2 : base1, 'zone1') : px(r, baseT, 'zone1');
        row.ztestpx = exp.ztest === 'ready' ? px(r, exp.zone1 === 'ready' ? base2 : baseT, 'ztest') : px(r, base1, 'ztest');
        row.pass = r.st.ready && z1.indexOf(exp.zone1) > 0 && zt.indexOf(exp.ztest) > 0 && !row.pageErr.length && (row.zone1px || [1]).every((v) => v === 0) && (row.ztestpx || [1]).every((v) => v === 0) && (!exp.lantern || r.st.lantern.guard === exp.lantern);
      }
      out.faults.push(row); console.log((row.pass ? 'PASS ' : 'FAIL ') + JSON.stringify(row).slice(0, 600));
    }
    /* B. the lantern guard on the shipped zones */
    for (const [vp, rm] of [['desktop', false], ['phone', false], ['desktop', true]]) {
      const o = await H.open(br, vp, '?env=new', { rm });
      await o.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const c = await o.page.evaluate(() => { const E = window.SwoobahEnvWorld, B = window.SwoobahBoardXL, c = E.census();
        return { guard: c.lantern.guard, drift: c.lantern.drift, mean: c.lantern.mean, probe00: B.lanternAlpha(0, 0), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, ready: c.ready }; });
      const row = Object.assign({ vp, reducedMotionEmulated: rm }, c); row.pass = rm ? /pending/.test(c.guard) : c.guard === 'ok' && c.drift === false;
      out.lantern.push(row); console.log((row.pass ? 'PASS ' : 'FAIL ') + 'LANTERN ' + JSON.stringify(row)); await o.page.close();
    }
    /* C. evictions over a phone play trace */
    { const K1 = { 0: 'ArrowRight', 70: 'ArrowDown', 180: 'ArrowLeft', 300: 'ArrowUp', 410: 'ArrowRight', 520: 'ArrowUp', 640: 'ArrowLeft', 777: 'ArrowDown', 900: 'ArrowRight', 1040: 'ArrowUp', 1170: 'ArrowLeft', 1310: 'ArrowDown', 1440: 'ArrowRight' };
      const o = await H.open(br, 'phone', '?env=new', {}); const page = o.page;
      await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 }); await H.sleep(1200);
      const c0 = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { evictions: c.evictions, cacheBuilds: c.cacheBuilds }; });
      await page.evaluate(() => window.SwoobahXLPlay.__setManual(true)); await page.keyboard.press('Space');
      await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 20000 });
      const cells = new Set(); let maxEv = 0, nearMiss = 0;
      for (let i = 0; i < 1500; i++) {
        if (K1[i]) await page.keyboard.press(K1[i]);
        const s = await page.evaluate(() => new Promise((res) => { const P = window.SwoobahXLPlay; P.update(1000 / 60); requestAnimationFrame(() => { const c = window.SwoobahEnvWorld.census(), p = P.__play(); res([p.col, p.row, c.evictions, c.zones[0].cacheBuilt ? 1 : 0]); }); }));
        cells.add(s[0] + ',' + s[1]); maxEv = Math.max(maxEv, s[2]); if (!s[3]) nearMiss++;
      }
      const c1 = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { evictions: c.evictions, cacheBuilds: c.cacheBuilds, view: window.SwoobahBoardXL.view }; });
      out.evictions = { vp: 'phone', steps: 1500, distinctCells: cells.size, atStart: c0, atEnd: { evictions: c1.evictions, cacheBuilds: c1.cacheBuilds }, maxEvictions: maxEv, framesWithoutZone1Cache: nearMiss, errs: o.errs.filter((e) => !/404/.test(e)).slice(0, 3) };
      out.evictions.pass = c1.evictions === 0; console.log((out.evictions.pass ? 'PASS ' : 'NOTE ') + 'EVICTIONS ' + JSON.stringify(out.evictions)); await page.close(); }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../m1d-page.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
