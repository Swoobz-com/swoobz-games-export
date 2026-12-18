/* Behaviour checks of the env board: console errors, zero rAF when pinned and idle, E-key toggle, evict-on-resize, reduced motion
 * (warmth stays, motion and events stop), determinism of the pinned clock (revisit a time -> same pixels, two loads -> same pixels),
 * the must-fail controls (flow off -> the motion check must fail), the zone-1 default draw path untouched when the env is OFF.
 *
 *   NODE_PATH=<repo>/node_modules node checks.cjs --port 5475 [--out ../CHECKS.json]
 */
const puppeteer = require('puppeteer-core');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(arg('--port', 5475));
const OUT = arg('--out', path.join(__dirname, '..', 'CHECKS.json'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 16);

async function open(browser, q, opts = {}) {
  const page = await browser.newPage();
  const msgs = [];
  if (opts.rm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  page.on('pageerror', (e) => msgs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') msgs.push('console.error: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) msgs.push('HTTP ' + r.status() + ' ' + r.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, '')); });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${q}`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  if (q.indexOf('env=new') >= 0) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await sleep(500);
  await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })');
  await sleep(500);
  await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); window.SwoobahXLPlay.__pinClock(7000);');
  return { page, msgs };
}
/* hash of the WHOLE canvas through toDataURL. NOT getImageData: repeated read-backs make Chrome switch the canvas to CPU raster, and the picture changes by rounding
 * (found the hard way: the E key check failed on its own read-backs). Everything else on the page is pinned, so a whole-canvas hash only moves with the env. */
async function zoneHash(page) {
  const u = await page.evaluate("document.getElementById('screen').toDataURL('image/png')");
  const h = crypto.createHash('sha256').update(Buffer.from(u.split(',')[1], 'base64')).digest('hex').slice(0, 16);
  return { h };
}
const ZONE = [1790, 56, 2440, 950];
async function at(page, T) { await page.evaluate(`window.__envPin(${T})`); for (let k = 0; k < 4; k++) { await sleep(90); await page.evaluate('window.pinDrift(1234)'); } await sleep(150); }

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const R = { at: new Date().toISOString(), checks: {} };
  try {
    /* 1. console errors + readiness + census apart from s41 */
    let { page, msgs } = await open(browser, '?env=new');
    /* a failed network request shows up twice: as a console.error without a URL and as the HTTP line. Judge them separately. */
    R.checks.httpNon200 = msgs.filter((m) => /^HTTP /.test(m));
    R.checks.jsErrorsAndRealConsoleErrors = msgs.filter((m) => !/^HTTP /.test(m) && !/Failed to load resource/.test(m));
    R.checks.onlyNon200IsFavicon = R.checks.httpNon200.every((m) => /favicon\.ico/.test(m));
    const cen = await page.evaluate('window.__envCensus()');
    R.checks.census = { ready: cen.ready, temporary: cen.temporary, notes: cen.notes, totalMiB: cen.totalMiB, byKindMiB: cen.byKindMiB, loadMs: cen.loadMs, buildMs: cen.buildMs, surfaces: cen.surfaces.length };
    R.checks.censusSeparateFromS41 = { envSurfaceIdsHaveNoS41Entries: !cen.surfaces.some((s) => /s41|cast|ghost|hunter|player/i.test(s.id)), envCensusIsItsOwnObject: Object.keys(cen).indexOf('dispCache') < 0, s41Present: await page.evaluate('typeof window.SwoobahXLPlay.__castS41 === "function"') };

    /* 2. zero rAF when pinned and idle (drift pinned + env pinned + manual) */
    await page.evaluate('window.__envPin(5000)');
    await sleep(600);
    await page.evaluate('window.__rafCount = 0; (function(){ var o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = function (cb) { window.__rafCount++; return o(cb); }; })()');
    await sleep(2500);
    R.checks.zeroRafWhenPinnedIdle = { rafCalls: await page.evaluate('window.__rafCount'), pass: (await page.evaluate('window.__rafCount')) === 0 };
    await page.evaluate('window.unpinDrift(); window.__envPin(null)'); const clk0 = await page.evaluate('window.SwoobahEnvWorld.now()'); await sleep(900);
    const clk1 = await page.evaluate('window.SwoobahEnvWorld.now()');
    R.checks.envClockRunsWhenUnpinned = { rafCallsIn900ms: await page.evaluate('window.__rafCount'), envClockAdvancedMs: Math.round(clk1 - clk0), pass: clk1 - clk0 > 400 };
    await page.evaluate('window.pinDrift(1234); window.__envPin(5000)'); await sleep(300);

    /* 3. determinism of the pinned clock: revisit a time, two different times differ */
    await at(page, 9000); const a1 = await zoneHash(page, ZONE);
    await at(page, 14000); const b1 = await zoneHash(page, ZONE);
    await at(page, 9000); const a2 = await zoneHash(page, ZONE);
    R.checks.pinnedRevisit = { t9000_first: a1.h, t14000: b1.h, t9000_again: a2.h, sameTimeSamePixels: a1.h === a2.h, differentTimesDifferentPixels: a1.h !== b1.h };

    /* 4. E key: old <-> new on the same clock */
    const modeBefore = await page.evaluate('window.__envMode()');
    const newH = await zoneHash(page, ZONE);
    await page.keyboard.press('e'); await sleep(250);
    const modeOld = await page.evaluate('window.__envMode()'); const oldH = await zoneHash(page, ZONE);
    await page.keyboard.press('e'); await sleep(250);
    const modeBack = await page.evaluate('window.__envMode()'); const newH2 = await zoneHash(page, ZONE);
    R.checks.eKeyToggle = { modeBefore, modeAfterE: modeOld, modeAfterEE: modeBack, oldPixelsDifferFromNew: oldH.h !== newH.h, newPixelsRestored: newH2.h === newH.h };
    await page.evaluate("window.__envSet('old')"); const so = await page.evaluate('window.__envMode()'); await page.evaluate("window.__envSet('new')"); const sn = await page.evaluate('window.__envMode()');
    R.checks.envSetApi = { old: so, new: sn };

    /* 5. must-fail control: with the flow switched off, two flow-only times must read identical in a pool-only box (P03 interior), and with it on they must differ */
    const P03 = [1900, 250, 2150, 400];
    for (const k of ['events', 'steam', 'stones', 'plants', 'bubbles', 'oldAmbience']) await page.evaluate(`window.SwoobahEnvWorld.setOpt('${k}', false)`);
    await at(page, 7000); const f1 = await zoneHash(page, P03); await at(page, 9500); const f2 = await zoneHash(page, P03);
    await page.evaluate("window.SwoobahEnvWorld.setOpt('flow', false)");
    await at(page, 7000); const g1 = await zoneHash(page, P03); await at(page, 9500); const g2 = await zoneHash(page, P03);
    for (const k of ['flow', 'events', 'steam', 'stones', 'plants', 'bubbles', 'oldAmbience']) await page.evaluate(`window.SwoobahEnvWorld.setOpt('${k}', true)`);
    R.checks.flowMotionVisibleAndControl = { flowOn_t7000_vs_t9500_differ: f1.h !== f2.h, flowOff_t7000_vs_t9500_differ: g1.h !== g2.h, controlFailsAsExpected: g1.h === g2.h };

    /* 5b. SN1 (baked Blender frames) moves, S15 moves, and with the stones switched off nothing else in this setup moves */
    for (const k of ['flow', 'events', 'steam', 'plants', 'bubbles', 'oldAmbience', 'flash']) await page.evaluate(`window.SwoobahEnvWorld.setOpt('${k}', false)`);
    await at(page, 1000); const sn1 = await zoneHash(page); await at(page, 5200); const sn2 = await zoneHash(page);
    await page.evaluate("window.SwoobahEnvWorld.setOpt('stones', false)");
    await at(page, 1000); const nn1 = await zoneHash(page); await at(page, 5200); const nn2 = await zoneHash(page);
    for (const k of ['flow', 'events', 'steam', 'plants', 'bubbles', 'oldAmbience', 'flash', 'stones']) await page.evaluate(`window.SwoobahEnvWorld.setOpt('${k}', true)`);
    R.checks.stonesMoveAndControl = { stonesOn_t1000_vs_t5200_differ: sn1.h !== sn2.h, stonesOff_identical_control: nn1.h === nn2.h };

    /* 6. evict on layout change: resize the viewport, the cache key changes, evictions + 1, the surface count is stable */
    const c0 = await page.evaluate('window.__envCensus()');
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 }); await sleep(900);
    await page.evaluate('window.pinDrift(1234)'); await sleep(400);
    const c1 = await page.evaluate('window.__envCensus()');
    R.checks.evictOnLayoutChange = { keyBefore: c0.cacheKey, keyAfter: c1.cacheKey, evictionsBefore: c0.evictions, evictionsAfter: c1.evictions, buildsBefore: c0.cacheBuilds, buildsAfter: c1.cacheBuilds,
      surfacesBefore: c0.surfaces.length, surfacesAfter: c1.surfaces.length, MiBBefore: c0.totalMiB, MiBAfter: c1.totalMiB };
    await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 }); await sleep(900);
    await page.evaluate('window.pinDrift(1234)'); await sleep(400);
    const c2 = await page.evaluate('window.__envCensus()');
    R.checks.evictOnLayoutChange.afterRestoreKey = c2.cacheKey; R.checks.evictOnLayoutChange.afterRestoreEvictions = c2.evictions; R.checks.evictOnLayoutChange.afterRestoreSurfaces = c2.surfaces.length;
    /* 6b. the table of eruption signatures: adjacent ones (the wrap 6 -> 0 included) differ in count and lean; the spark rise stays inside 77..93 plate px (37-45 desktop px at x0.4857, 42-51 at x0.5508) */
    R.checks.eruptionVariety = await page.evaluate(() => {
      const E = window.SwoobahEnvWorld, sg = E.SIGS, n = sg.length, bad = [];
      for (let i = 0; i < n; i++) { const a = sg[i], b = sg[(i + 1) % n]; if (a.n === b.n || a.lean === b.lean) bad.push([i, (i + 1) % n]); }
      let lo = 1e9, hi = -1e9, maxRest = 0, minGap = 1e9; const st = E.eventStarts(60);
      for (let i = 0; i < 70; i++) E.sparkPaths(i).forEach((sp) => { const y0 = sp.pts[0][1]; let mn = 1e9; sp.pts.forEach((p) => { if (p[1] < mn) mn = p[1]; }); lo = Math.min(lo, y0 - mn); hi = Math.max(hi, y0 - mn); });
      for (let i = 1; i < st.length; i++) minGap = Math.min(minGap, st[i].start - st[i - 1].start);
      let consecutiveSameCount = 0; for (let i = 1; i < st.length; i++) if (st[i].n === st[i - 1].n) consecutiveSameCount++;
      let atClamp = 0, minDxGap = 1e9, total = 0;
      for (let i = 0; i < 70; i++) { const dxs = E.sparkPaths(i).map((sp) => sp.pts[sp.pts.length - 1][0] - E.E1.x).sort((a, b) => a - b); dxs.forEach((d) => { total++; if (d <= -41.5 || d >= 25.5) atClamp++; }); for (let k = 1; k < dxs.length; k++) minDxGap = Math.min(minDxGap, dxs[k] - dxs[k - 1]); }
      const spread = { sparks: total, sparksOnTheLateralLimit: atClamp, minNeighbourDxGapPlatePx: Math.round(minDxGap * 10) / 10 };
      return { spread, signatures: n, adjacentEqualPairs: bad, risePlatePx: [Math.round(lo * 10) / 10, Math.round(hi * 10) / 10], riseDesktopPx_at_0_4857: [Math.round(lo * 0.4857 * 10) / 10, Math.round(hi * 0.4857 * 10) / 10], riseDesktopPx_at_0_5508: [Math.round(lo * 0.5508 * 10) / 10, Math.round(hi * 0.5508 * 10) / 10], minStartGapMs: minGap, consecutiveEventsWithSameCount: consecutiveSameCount, events: st.length };
    });
    /* 6c. the ruling: the five bank cobbles are PLATE now (no layers, no poses; the flow is kept off them by masks[P10].flowExclude, proved pixel-for-pixel by tools/cobblecheck.cjs); S15 bobs; SN1 plays baked frames */
    R.checks.stoneRuling = await page.evaluate(() => {
      const E = window.SwoobahEnvWorld, out = { cobbleIdsPresentAsPoses: [], s15MaxAbsDy: 0, s15MaxAbsRotDeg: 0, sn1: null };
      for (let t = 0; t < 120000; t += 250) {
        const st = E.poses(t).stones;
        ['S08', 'S10', 'S11', 'S12', 'S14'].forEach((id) => { if (st[id] && out.cobbleIdsPresentAsPoses.indexOf(id) < 0) out.cobbleIdsPresentAsPoses.push(id); });
        out.s15MaxAbsDy = Math.max(out.s15MaxAbsDy, Math.abs(st.S15.dy)); out.s15MaxAbsRotDeg = Math.max(out.s15MaxAbsRotDeg, Math.abs(st.S15.rotDeg));
        if (st.SN1) out.sn1 = { dy: st.SN1.dy, rotDeg: st.SN1.rotDeg, baked: true };
      }
      out.layers = E.census().layers.filter((l) => /^S|^SN/.test(l.id)).map((l) => l.id);
      out.flowExcludeNote = (E.census().notes || []).filter((n) => /flow exclude/.test(n));
      return out;
    });
    await page.close();

    /* 6d. no stale frame: reduced motion + drift pinned (no rAF), resize; the async bitmaps (halos, lanterns) land after the paint that asked for them and must trigger one more paint by themselves.
     * The module counts landed bitmaps vs the count its last paint had seen. (The pellets/path lights of HEAD's own board have the same async pattern and do NOT repaint in a pinned page: that is
     * HEAD's behaviour, visible as a pellet-only difference between the idle frame and a forced repaint, and is not the env's.) */
    const st = await open(browser, '?env=new', { rm: true });
    await at(st.page, 9000);
    const before = await st.page.evaluate('window.SwoobahEnvWorld.staleFrame()');
    await st.page.setViewport({ width: 1366, height: 768, deviceScaleFactor: 1 }); await sleep(1800);
    const afterIdle = await st.page.evaluate('window.SwoobahEnvWorld.staleFrame()');
    R.checks.noStaleFrameAfterResize = { staleBeforeResize: before, staleAfterResizeAndIdle: afterIdle, pass: before === false && afterIdle === false, cacheBuilds: (await st.page.evaluate('window.__envCensus().cacheBuilds')) };
    await st.page.close();
    /* must-fail control: with the repaint hook cut, the same sequence MUST leave a stale frame, or the check above proves nothing */
    const sc = await open(browser, '?env=new', { rm: true });
    await at(sc.page, 9000);
    await sc.page.evaluate('window.SwoobahEnvWorld.onNeedsPaint(function () {})');
    await sc.page.setViewport({ width: 1366, height: 768, deviceScaleFactor: 1 }); await sleep(1800);
    R.checks.noStaleFrameAfterResize.control_hookCut_staleAfterResize = await sc.page.evaluate('window.SwoobahEnvWorld.staleFrame()');
    R.checks.noStaleFrameAfterResize.controlFailsAsExpected = R.checks.noStaleFrameAfterResize.control_hookCut_staleAfterResize === true;
    await sc.page.close();

    /* 6e. cached rasters notice setOpt at the SAME pinned time (verotty round 2 minor): capGlow off must change the picture without moving the clock */
    const og = await open(browser, '?env=new');
    await at(og.page, 9000); const og1 = (await zoneHash(og.page)).h;
    await og.page.evaluate("window.SwoobahEnvWorld.setOpt('capGlow', false)"); await og.page.evaluate('window.pinDrift(1234)'); await sleep(300); const og2 = (await zoneHash(og.page)).h;
    await og.page.evaluate("window.SwoobahEnvWorld.setOpt('capGlow', true)"); await og.page.evaluate('window.pinDrift(1234)'); await sleep(300); const og3 = (await zoneHash(og.page)).h;
    R.checks.setOptSeenAtSamePin = { glowOn: og1, glowOffSamePin: og2, glowOnAgain: og3, pass: og1 !== og2 && og1 === og3 };
    await og.page.close();

    /* 6f. reduced motion switched OFF at run time must not move any pose (motion phase ruling, fix round t13): reduced from load, env clock unpinned and stepped by hand (the page's loop is pinned),
     * the picture right after the toggle (dt = 0) equals the held picture; then the motion starts as a speed ramp: after 50 ms it has barely moved, after 3 s it moves at full rate.
     * (The full frame-by-frame series, ON and OFF at six moments, is tools/motion.cjs / motion-check-*.json.) */
    const un = await open(browser, '?env=new', { rm: true });
    await un.page.evaluate("window.SwoobahEnvWorld.setOpt('oldAmbience', false); window.__envPin(null); window.SwoobahEnvWorld.restartMotion(19000, 19000, 0); window.__envStep(0)"); await sleep(250);
    const rmH = (await zoneHash(un.page)).h;
    await un.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]); await sleep(300);
    await un.page.evaluate('window.__envStep(0)'); await sleep(250); const justOff = (await zoneHash(un.page)).h;
    await un.page.evaluate('window.__envStep(50)'); await sleep(250); const after50 = (await zoneHash(un.page)).h;
    for (let k = 0; k < 60; k++) await un.page.evaluate('window.__envStep(50)'); await sleep(250); const later = (await zoneHash(un.page)).h;
    const mtLater = await un.page.evaluate('window.SwoobahEnvWorld.motionPhase()');
    R.checks.unReduceDoesNotPop = { heldPicture: rmH, rightAfterToggle: justOff, after50ms: after50, after3s: later, motionPhaseAfter3s: Math.round(mtLater), noPop: rmH === justOff, motionBack: later !== justOff };
    await un.page.close();

    /* 6g. a malformed baked sequence fails CLOSED (all in or all out): ring.count < sheet.count, a missing frame, period 0; and the page stays on the old board with one console error, no exception */
    const bad = [];
    for (const variant of ['ringShort', 'frameMissing', 'periodZero', 'manifest404', 'manifestAbort']) {
      const pg = await browser.newPage(); const msgs = [];
      await pg.setRequestInterception(true);
      pg.on('request', async (r) => {
        const u = r.url();
        if (process.env.Z2OFF === '1' && u.endsWith('/assets/env-world/zone2/manifest.json')) { r.respond({ status: 404, body: 'run2: zone 2 off' }); return; }      /* run2: single-zone like-for-like */
        if (variant === 'manifest404' && u.endsWith('/assets/env-world/zone1/manifest.json')) { r.respond({ status: 404, body: 'nope' }); return; }
        if (variant === 'manifestAbort' && u.endsWith('/assets/env-world/zone1/manifest.json')) { r.abort('failed'); return; }
        if (u.endsWith('/assets/env-world/zone1/manifest.json')) {
          const m = JSON.parse(fs.readFileSync(path.join('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/manifest.json'), 'utf8'));
          const sn = m.layers.find((l) => l.id === 'SN1');
          if (variant === 'ringShort') sn.ring.count = 20; if (variant === 'periodZero') sn.motion.period_ms = 0;
          r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(m) });
        } else if (variant === 'frameMissing' && u.endsWith('/layers/SN1-frames/frame_07.png')) r.respond({ status: 404, body: 'x' });
        else r.continue();
      });
      pg.on('pageerror', (e) => msgs.push('pageerror: ' + e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) msgs.push(m.text()); });
      await pg.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' }); await sleep(3500);
      const st = await pg.evaluate('({ ready: window.__envReady && window.__envReady(), mode: window.__envMode && window.__envMode(), art: window.SwoobahXLPlay.__artReady().all })');
      const left = await pg.evaluate('(function(){ var c = window.SwoobahEnvWorld.census(); return { surfaces: c.surfaces.length, layers: c.layers.length, ready: c.ready, zones: c.zones.map(function (z) { return { id: z.id, ready: z.ready, failed: z.failed, layers: z.layers, pools: z.pools }; }), layerZones: c.layers.map(function (l) { return l.zone; }), pools: c.pools, surfIds: c.surfaces.map(function (q) { return q.id; }) }; })()');
      bad.push({ variant, ready: st.ready, mode: st.mode, nothingHalfRegistered: left.surfaces === 0 && left.layers === 0, consoleErrors: msgs.slice(0, 3), run2: left });
      await pg.close();
    }
    R.checks.malformedSheetFailsClosed = { cases: bad, pass: bad.every((b) => b.ready === false && b.mode === 'old' && b.nothingHalfRegistered && b.consoleErrors.length >= 1 && !b.consoleErrors.some((m) => /^pageerror/.test(m))) };

    /* 7. two loads, same pin -> same pixels */
    const loadHash = async () => { const o = await open(browser, '?env=new'); await at(o.page, 9000); const h = await zoneHash(o.page, ZONE); await o.page.close(); return h.h; };
    const l1 = await loadHash(), l2 = await loadHash();
    R.checks.twoLoadsSamePixels = { h1: l1, h2: l2, same: l1 === l2 };

    /* 8. reduced motion: warmth stays, motion and events stop */
    const rm = await open(browser, '?env=new', { rm: true });
    const evTimes = await rm.page.evaluate('window.SwoobahEnvWorld.eventStarts(2)');
    const tBurst = evTimes[0].start + 1200;
    await at(rm.page, tBurst); const r1 = await zoneHash(rm.page, ZONE); const evInfo = await rm.page.evaluate(`window.SwoobahEnvWorld.eventInfo(${tBurst})`);
    await at(rm.page, tBurst + 5000); const r2 = await zoneHash(rm.page, ZONE);
    await at(rm.page, tBurst + 11000); const r3 = await zoneHash(rm.page, ZONE);
    await rm.page.evaluate("window.SwoobahEnvWorld.setOpt('halo', false)");
    await at(rm.page, tBurst); const rNoHalo = await zoneHash(rm.page, ZONE);
    await rm.page.evaluate("window.SwoobahEnvWorld.setOpt('halo', true)");
    const rmCensus = await rm.page.evaluate('window.__envCensus()');
    R.checks.reducedMotion = { reducedFlag: rmCensus.clock.reduced, eventDrawnAtBurstTimeInRM: evInfo, frozenAcrossTimes: r1.h === r2.h && r2.h === r3.h, hashes: [r1.h, r2.h, r3.h],
      baseWarmthKept_haloOnDiffersFromHaloOff: r1.h !== rNoHalo.h, rafKeepsRunningForEnv: await rm.page.evaluate('window.SwoobahEnvWorld.animating()') };
    await rm.page.evaluate('window.unpinDrift(); window.__envPin(null)'); const rc0 = await rm.page.evaluate('window.SwoobahEnvWorld.now()'); await sleep(900);
    R.checks.reducedMotion.envClockAdvancedMsAfterUnpinUnderRM = Math.round((await rm.page.evaluate('window.SwoobahEnvWorld.now()')) - rc0);
    R.checks.reducedMotion.msgs = rm.msgs.filter((m) => !/favicon/.test(m));
    await rm.page.close();
    /* and the same box in a normal page at that time has an eruption in it */
    const nm = await open(browser, '?env=new');
    await at(nm.page, tBurst); const n1 = await zoneHash(nm.page, ZONE); const nInfo = await nm.page.evaluate(`window.SwoobahEnvWorld.eventInfo(${tBurst})`);
    R.checks.reducedMotion.normalPageEventDrawnAtSameTime = nInfo; R.checks.reducedMotion.normalPageDiffersFromRM = n1.h !== r1.h;
    await nm.page.close();

    /* 9. default url with the module absent: no env globals, no env script requested */
    const df = await open(browser, '');
    R.checks.defaultUrl = { envGlobals: await df.page.evaluate('typeof window.SwoobahEnvWorld + "/" + typeof window.__envPin + "/" + typeof window.__envCensus'), msgs: df.msgs.filter((m) => !/favicon/.test(m)) };
    await df.page.keyboard.press('e'); await sleep(200);
    R.checks.defaultUrl.eKeyInert = (await df.page.evaluate('typeof window.__envMode === "function" ? window.__envMode() : "n/a"'));
    await df.page.close();
  } finally { await browser.close(); }
  fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R, null, 1));
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
