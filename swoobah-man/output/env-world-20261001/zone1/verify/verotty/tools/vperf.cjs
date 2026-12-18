/* verotty AC7: same-page frame-interval A/B (old vs new path alternating every 2 s), plus null control (old vs old). Indicative only. */
const puppeteer = require('puppeteer-core');
const a = process.argv.slice(2); const PHONE = a.includes('--phone'), NULL = a.includes('--null'), SEC = +(a[a.indexOf('--sec') + 1] || 24) || 24;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const VW = PHONE ? 390 : 1600, VH = PHONE ? 844 : 900, DPR = PHONE ? 3 : 1;
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-first-run', '--disable-background-timer-throttling'], defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE } });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5460/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.__envReady && window.__envReady()', { timeout: 120000 });
  await sleep(3000);
  if (PHONE) await page.evaluate(() => window.SwoobahXLPlay.__placeAt(49, 9));
  await page.evaluate(() => window.SwoobahEnvWorld.resetLogs());
  const r = await page.evaluate((SEC, NULL) => new Promise((res) => {
    const out = { A: [], B: [] }; let last = 0, phase = 'A', t0 = performance.now(), skip = 0;
    const setPhase = (p) => { phase = p; skip = 5; window.__envSet(NULL ? 'old' : (p === 'B' ? 'new' : 'old')); };
    setPhase('A');
    const f = (ts) => { if (last && skip <= 0) out[phase].push(ts - last); if (skip > 0) skip--; last = ts; const el = ts - t0;
      const want = Math.floor(el / 2000) % 2 ? 'B' : 'A'; if (want !== phase) setPhase(want);
      if (el < SEC * 1000) requestAnimationFrame(f); else res(out); };
    requestAnimationFrame(f);
  }), SEC, NULL);
  const st = (L) => { const v = L.slice().sort((x, y) => x - y), n = v.length, q = (p) => v[Math.min(n - 1, Math.floor(p * n))]; return { n, mean: +(v.reduce((s, x) => s + x, 0) / n).toFixed(3), p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), p99: +q(0.99).toFixed(2), max: +v[n - 1].toFixed(2), over16_7: v.filter((x) => x > 16.7).length }; };
  const census = await page.evaluate(() => { const c = window.__envCensus(); return { totalMiB: c.totalMiB, byKindMiB: c.byKindMiB, loadMs: c.loadMs, cacheKey: c.cacheKey, cacheBuilds: c.cacheBuilds, buildMs: c.buildMs, drawMs: { back: c.drawMs.back, mid: c.drawMs.mid, front: c.drawMs.front }, s41Mentioned: JSON.stringify(c).indexOf('s41') >= 0 }; });
  const A = st(r.A), B = st(r.B);
  console.log(JSON.stringify({ phone: PHONE, nullControl: NULL, old_A: A, new_B: B, deltaMeanMs: +(B.mean - A.mean).toFixed(3), deltaP95: +(B.p95 - A.p95).toFixed(2), census }));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
