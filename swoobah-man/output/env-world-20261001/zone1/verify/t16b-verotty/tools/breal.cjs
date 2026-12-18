/* t16b verotty: REAL LOOP, nothing pinned, nothing held. node breal.cjs desktop|phone
 * Per env paint: wall time, env clock, motion phase, drawImage census inside drawBack/drawFront (by source type + composite), drawBack ms.
 * Then an amplitude trajectory against wall time, and a real reduce / un-reduce in the live loop. */
const L = require('./vlib.cjs'); const path = require('path'); const vp = process.argv[2] || 'desktop';
function trap2() {
  window.__rl = { paints: [], cnt: null, t0: performance.now(), fr: [] };
  const P = CanvasRenderingContext2D.prototype, di = P.drawImage;
  P.drawImage = function (img) { const R = window.__rl; if (R.cnt) { const k = (img && img.constructor ? img.constructor.name : typeof img) + '|' + this.globalCompositeOperation; R.cnt[k] = (R.cnt[k] || 0) + 1; } return di.apply(this, arguments); };
  let _E;
  Object.defineProperty(window, 'SwoobahEnvWorld', { configurable: true, enumerable: true, get() { return _E; }, set(v) {
    _E = v;
    if (v && !v.__t2) {
      v.__t2 = true; const db = v.drawBack, df = v.drawFront;
      v.drawBack = function () { const R = window.__rl; R.cnt = {}; const t = performance.now(); const r = db.apply(this, arguments); R.cur = { t: Math.round(t - R.t0), now: v.now(), mt: v.motionPhase(), ms: +(performance.now() - t).toFixed(2), back: R.cnt, reduced: v.reduced() }; R.cnt = {}; return r; };
      v.drawFront = function () { const R = window.__rl; R.cnt = {}; const r = df.apply(this, arguments); if (R.cur) { R.cur.front = R.cnt; R.paints.push(R.cur); R.cur = null; } R.cnt = null; return r; };
    }
  } });
}
(async () => {
  const browser = await L.launch(); const out = { vp };
  try {
    const page = await browser.newPage(); await page.setViewport(L.VP[vp]); const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await page.evaluateOnNewDocument(trap2);
    await page.goto(L.BASEURL + 'boardxl.html?env=new', { waitUntil: 'load' });
    await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 120000 });
    const wall0 = Date.now(); const traj = [];
    for (let i = 0; i < 40; i++) { const s = await page.evaluate(() => { const E = window.SwoobahEnvWorld, p = E.poses(); return { wall: Math.round(performance.now() - window.__rl.t0), now: E.now(), mt: E.motionPhase(), amp: p.amp, S15dy: p.stones.S15 && p.stones.S15.dy }; }); traj.push(s); await L.sleep(250); }
    out.traj = traj; out.loadMs = await page.evaluate(() => window.SwoobahEnvWorld.census().loadMs);
    /* real reduce / un-reduce in the live loop */
    const pre = await page.evaluate(() => { const E = window.SwoobahEnvWorld; return { now: E.now(), mt: E.motionPhase(), amp: E.poses().amp }; });
    await L.setRM(page, true); await L.sleep(1200); const held = await page.evaluate(() => { const E = window.SwoobahEnvWorld; return { now: E.now(), mt: E.motionPhase(), amp: E.poses().amp, animating: E.animating() }; });
    await L.sleep(600); const held2 = await page.evaluate(() => { const E = window.SwoobahEnvWorld; return { now: E.now(), mt: E.motionPhase(), amp: E.poses().amp }; });
    await L.setRM(page, false); const ur = []; for (let i = 0; i < 12; i++) { ur.push(await page.evaluate(() => { const E = window.SwoobahEnvWorld; return { now: Math.round(E.now()), mt: +E.motionPhase().toFixed(2), amp: E.poses().amp }; })); await L.sleep(250); }
    out.reduce = { pre, held, held2, unreduce: ur };
    out.paints = await page.evaluate(() => window.__rl.paints); out.census = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { drawMs: c.drawMs, loadMs: c.loadMs }; });
    out.errs = errs; await page.close();
  } finally { await browser.close(); }
  require('fs').writeFileSync(path.join(__dirname, '..', 'cap', 'real-' + vp + '.json'), JSON.stringify(out));
  console.log('done', vp, 'paints', out.paints.length, 'errs', JSON.stringify(out.errs));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
