/* 7e: rulings A (continuous phase, no loop cross-fade) and B4 (reduce = hold, transients fade, warmth stays), v7 vs v6 on the SAME deterministic stepped clock:
 * env unpinned, board drift pinned, __envStep(1000/60) x 720 from env time 5000 (crosses an E1 event and the SN1 wrap); reduced motion ON at step 240, OFF at step 480. Frames every 12 steps. Desktop. */
const L = require('./vlib.cjs');
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
  const F = {};
  for (const arm of ['v6', 'v7']) {
    let rel; const g = new Promise(r => rel = r);
    const { page } = await L.open(b, 'desktop', '?env=new', arm, { noEnvWait: true, router: async (u) => { if (u === 'assets/env-world/zone1/manifest.json') await g; return null; } });
    await L.settle(page, 'desktop'); rel(); await page.waitForFunction('window.__envReady()', { timeout: 120000 }); await L.sleep(1500);
    await page.evaluate(() => { window.__envPin(5000); window.__envPin(null); window.pinDrift(1234); });
    const fr = [], st = [];
    for (let i = 0; i <= 720; i++) {
      if (i === 240) { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await L.sleep(50); }
      if (i === 480) { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]); await L.sleep(50); }
      await page.evaluate(() => window.__envStep(1000 / 60));
      if (i % 12 === 0) { await L.quiet(page); fr.push(await page.evaluate("document.getElementById('screen').toDataURL('image/png')")); st.push(await page.evaluate(() => { const c = window.SwoobahEnvWorld.census().clock; return [Math.round(c.now), Math.round(c.mt), +c.tw.toFixed(3), c.amp, c.reduced]; })); }
    }
    F[arm] = fr; out[arm + '_clock'] = st; await page.close();
  }
  out.frames = F.v6.length; out.rows = [];
  for (let i = 0; i < F.v6.length; i++) out.rows.push(L.md5(F.v6[i]) === L.md5(F.v7[i]) ? 0 : (await C.cmp(F.v6[i], F.v7[i])).diffPx);
  /* hold: frames inside the reduced span after the fade must be identical to each other (v7) */
  const holdIdx = []; for (let i = 0; i < F.v7.length; i++) { const s = i * 12; if (s >= 300 && s < 480) holdIdx.push(i); }
  out.holdFramesV7 = holdIdx.length; out.holdDistinctV7 = new Set(holdIdx.map(i => L.md5(F.v7[i]))).size;
  out.motionFramesV7Distinct = new Set(F.v7.slice(0, 20).map(L.md5)).size;
  out.clockEqual = JSON.stringify(out.v6_clock) === JSON.stringify(out.v7_clock);
  L.writeJson('v7e-step.json', out); console.log(JSON.stringify({ frames: out.frames, v6vsv7Nonzero: out.rows.filter(x => x).length, rows: out.rows.join(','), holdFrames: out.holdFramesV7, holdDistinct: out.holdDistinctV7, motionDistinct: out.motionFramesV7Distinct, clockEqual: out.clockEqual, sampleClock: out.v7_clock.filter((_, i) => i % 10 === 0) }));
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
