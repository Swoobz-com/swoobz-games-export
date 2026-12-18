/* t16 verotty: REAL loop (nothing pinned): normal play with the round running and the walker moving, per-rAF log of env clock / mt / reduced,
 * reduce toggles at fixed wall times, and a CDP screencast for the B3 look. node vreal.cjs desktop or phone */
const L = require('./vlib.cjs'); const path = require('path'); const fs = require('fs');
const vp = process.argv[2] || 'desktop'; const FD = path.join(__dirname, '..', 'cap', 'rt-' + vp); fs.mkdirSync(FD, { recursive: true });
(async () => {
  const browser = await L.launch(); let rec = {};
  try {
    const o = await L.openPage(browser, vp, '?env=new', { noHook: true }); const page = o.page;
    await page.evaluate(() => { window.__log = []; const E = window.SwoobahEnvWorld; const t0 = performance.now(); const f = () => { window.__log.push([Math.round(performance.now() - t0), +E.now().toFixed(2), +E.motionPhase().toFixed(3), E.reduced() ? 1 : 0, E.animating() ? 1 : 0]); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const cdp = await page.target().createCDPSession(); let nf = 0; const frames = [];
    cdp.on('Page.screencastFrame', async (e) => { nf++; if (nf % 2 === 0 && frames.length < 400) { const fn = path.join(FD, 'f' + String(frames.length).padStart(3, '0') + '.jpg'); fs.writeFileSync(fn, Buffer.from(e.data, 'base64')); frames.push({ fn: path.basename(fn), ts: e.metadata.timestamp }); } try { await cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }); } catch (x) {} });
    const t0 = Date.now(); const at = async (ms) => { const w = ms - (Date.now() - t0); if (w > 0) await L.sleep(w); };
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1600, maxHeight: 2600, everyNthFrame: 1 });
    await at(600); await page.keyboard.press('Space'); if (vp === 'phone') { await L.sleep(150); await page.evaluate(() => window.SwoobahXLPlay.__placeAt(55, 3)); }
    const walk = [[1500, 'ArrowLeft'], [3000, 'ArrowUp'], [4500, 'ArrowRight'], [6000, 'ArrowDown'], [7500, 'ArrowLeft']];
    for (const [ms, k] of walk) { await at(ms); await page.keyboard.press(k); }
    await at(8500); await cdp.send('Page.stopScreencast');
    const toggles = [[9000, true], [10500, false], [12000, true], [12200, false], [12300, true], [14000, false]];
    for (const [ms, on] of toggles) { await at(ms); await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }]); }
    await at(18500);
    const log = await page.evaluate(() => window.__log); const phase = await page.evaluate(() => window.SwoobahXLPlay.roundState().phase.kind);
    rec = { vp, frames, nFramesCast: nf, log, phase, errs: o.errs, view: await page.evaluate(() => JSON.parse(JSON.stringify(window.SwoobahBoardXL.view))) };
  } finally { await browser.close(); }
  const lg = rec.log; let maxDmt = 0, back = 0, mtNotHeld = 0, clockMovesLongAfterOn = 0, speedOver1 = 0; let onAt = null;
  for (let i = 1; i < lg.length; i++) { const [t, c, m, r] = lg[i], p = lg[i - 1]; const dm = m - p[2], dc = c - p[1]; if (dm < 0) back++; maxDmt = Math.max(maxDmt, dm); if (dm > dc + 1e-6 && dc >= 0) speedOver1++;
    if (r && p[3]) { if (dm !== 0) mtNotHeld++; if (onAt !== null && t - onAt > 450 && dc !== 0) clockMovesLongAfterOn++; } if (r && !p[3]) onAt = t; }
  const toggleRows = []; for (let i = 1; i < lg.length; i++) if (lg[i][3] !== lg[i - 1][3]) toggleRows.push(lg.slice(Math.max(0, i - 2), i + 4));
  const afterOff = []; for (let i = 1; i < lg.length; i++) if (!lg[i][3] && lg[i - 1][3]) { const s = lg.slice(i, i + 240).filter((x, j) => j % 30 === 0).map((x) => [x[0] - lg[i][0], x[2]]); afterOff.push(s); }
  rec.summary = { rafFrames: lg.length, mtWentBack: back, maxMtStepPerFrame: +maxDmt.toFixed(3), framesMtFasterThanClock: speedOver1, framesMtMovedWhileReduced: mtNotHeld, framesClockMovedMoreThan450msAfterReduce: clockMovesLongAfterOn, toggleRows, afterOff, mtAt: lg.filter((x, j) => j % 60 === 0).map((x) => [x[0], x[1], x[2], x[3], x[4]]) };
  fs.writeFileSync(path.join(__dirname, '..', 'cap', 'realloop-' + vp + '.json'), JSON.stringify(rec));
  console.log(vp, JSON.stringify(Object.assign({}, rec.summary, { toggleRows: rec.summary.toggleRows.length, afterOff: rec.summary.afterOff.map((a) => a.map((x) => x[1]).join(',')), mtAt: undefined })), 'cast', rec.nFramesCast, rec.frames.length, rec.phase, JSON.stringify(rec.errs));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
