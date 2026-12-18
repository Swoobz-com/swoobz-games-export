/* F1: natural first env paint (captured in a microtask right after it) vs the same env time 1.5 s later, in the rects of every 'lighter' sprite of the later paint. Arms v6 (control) / v7. */
const L = require('./vlib.cjs'); const { REC } = require('./v-lantern.cjs');
(async () => { let b; const vps = process.argv.slice(2).length ? process.argv.slice(2) : ['desktop', 'phone']; const out = {}; try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
  for (const vp of vps) for (const arm of ['v6', 'v7']) {
    let rel; const gate = new Promise(r => rel = r); const { page, errs } = await L.open(b, vp, '?env=new', arm, { onNewDoc: REC, noEnvWait: true, router: async (u) => { if (u === 'assets/env-world/zone1/manifest.json') await gate; return null; } }); await L.settle(page, vp); if (vp === 'phone') await page.evaluate(() => { window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.pinDrift(1234); }); await page.evaluate(() => { window.__envPin(5000); window.pinDrift(1234); }); await L.sleep(300); const heldReady = await page.evaluate(() => window.__envReady()); rel();
    await page.waitForFunction('window.__E0', { timeout: 120000 });
    const fe = await page.evaluate(() => ({ now: window.__firstEnv.now, stale: window.__firstEnv.stale, n: window.__firstEnv.paint.d.length, kinds: window.__firstEnv.paint.d.reduce((o, q) => { o[q.k] = (o[q.k] || 0) + 1; return o; }, {}) }));
    await L.sleep(1500);
    const E0 = await page.evaluate(() => window.__E0);
    await page.evaluate((t) => { window.__envPin(t); }, fe.now); await L.quiet(page); await page.evaluate((t) => { window.__envPin(t); }, fe.now); await L.sleep(100);
    const E0b = await page.evaluate("document.getElementById('screen').toDataURL('image/png')");
    const lb = await page.evaluate(() => { const p = window.__paints[window.__paints.length - 1]; return { env: p.env, n: p.d.length, rects: p.d.filter(q => q.w < 400).map(q => [Math.floor(q.x) - 1, Math.floor(q.y) - 1, Math.ceil(q.w) + 2, Math.ceil(q.h) + 2]), kinds: p.d.reduce((o, q) => { o[q.k] = (o[q.k] || 0) + 1; return o; }, {}) }; });
    const cw = await page.evaluate(() => [document.getElementById('screen').width, document.getElementById('screen').height]);
    let roiDiff = 0, roiPx = 0, roiMax = 0;
    for (const r of lb.rects) { const x0 = Math.max(0, r[0]), y0 = Math.max(0, r[1]), x1 = Math.min(cw[0], r[0] + r[2]), y1 = Math.min(cw[1], r[1] + r[3]); if (x1 <= x0 || y1 <= y0) continue; const c = await C.cmp(E0, E0b, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }); roiDiff += c.diffPx; roiPx += c.px; roiMax = Math.max(roiMax, c.max); }
    out[vp + '_' + arm] = { heldReady, firstEnvPaint: fe, laterPaint: { env: lb.env, n: lb.n, kinds: lb.kinds, rois: lb.rects.length }, roiPx, roiDiffPx: roiDiff, roiMaxLevel: roiMax, errs: errs.slice(0, 3) };
    console.log(vp, arm, JSON.stringify(out[vp + '_' + arm]).slice(0, 400));
    await page.close();
  }
  L.writeJson('v-f1-' + vps.join('-') + '.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
