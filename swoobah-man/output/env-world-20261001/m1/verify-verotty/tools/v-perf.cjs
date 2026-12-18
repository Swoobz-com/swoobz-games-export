/* Performance axis: v6 vs v7 env draw cost (census drawMs per pass) and rAF frame intervals, live unpinned, ABAB, desktop + phone. Headless GPU; indicative only. */
const L = require('./vlib.cjs');
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch(['--disable-background-timer-throttling', '--disable-renderer-backgrounding']);
  for (const vp of ['desktop', 'phone']) for (const arm of ['v6', 'v7', 'v6', 'v7']) {
    const { page } = await L.open(b, vp, '?env=new', arm); await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 }); await L.sleep(4000);
    const r = await page.evaluate(async () => { const E = window.SwoobahEnvWorld; E.resetLogs(); const iv = []; let last = performance.now(); const t0 = last;
      await new Promise(res => { const f = (t) => { iv.push(t - last); last = t; if (t - t0 < 6000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      iv.sort((a, b) => a - b); const q = (p) => +iv[Math.min(iv.length - 1, Math.floor(p * iv.length))].toFixed(2); const d = E.census().drawMs;
      const s = (x) => x ? { mean: +x.mean.toFixed(3), p95: +x.p95.toFixed(3), n: x.n } : null;
      return { frames: iv.length, p50: q(0.5), p95: q(0.95), max: +iv[iv.length - 1].toFixed(1), over25: iv.filter(x => x > 25).length, back: s(d.back), mid: s(d.mid), front: s(d.front), MiB: E.census().totalMiB }; });
    (out[vp + '_' + arm] = out[vp + '_' + arm] || []).push(r); console.log(vp, arm, JSON.stringify(r)); await page.close();
  }
  L.writeJson('v-perf.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
