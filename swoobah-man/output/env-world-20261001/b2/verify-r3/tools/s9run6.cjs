/* usage: node s9run6.cjs flag|play  -> ../s9f.json / ../s9play.json */
const L = require('./vlib.cjs'), { cmpPage } = require('./cmplib.cjs'), { R911, arm, mk, NEWSRC, PINS } = require('./s9.cjs');
const mode = process.argv[2];
async function play(b, name, src) {
  const { page, errs } = await L.open(b, 'desktop', src ? '?env=new' : '', src ? { engine: src } : 'v7', { noEnvWait: true }); await L.sleep(2500);
  const P = () => page.evaluate(() => { const X = window.SwoobahXLPlay, r = X.__readout(), p = X.__pos(); return { phase: r.phase, dotsEaten: Number(r.dotsEaten), pos: p ? p.map((v) => Math.round(Number(v))) : null, meter: String(r.meterBps), balance: String(r.balanceLamports), dotsLeft: Number(r.dotsLeft), mode: window.__envMode() }; });
  const o = { name, before: await P() };
  await page.keyboard.press('Space'); await L.sleep(1500); o.afterGo = await P();
  const trail = []; for (const k of ['d', 'a', 'w', 's', 'd']) { await page.keyboard.down(k); await L.sleep(500); await page.keyboard.up(k); trail.push(await P()); }
  o.trail = trail; await L.sleep(1500); o.end = await P(); const h1 = await page.evaluate("document.getElementById('screen').toDataURL('image/png').length"); await L.sleep(700); const h2 = await page.evaluate("document.getElementById('screen').toDataURL('image/png').length"); o.frameLen = [h1, h2]; o.errs = errs.slice(0, 5); await page.close(); return o;
}
(async () => {
  let b; const out = {};
  try {
    await L.startServer(); b = await L.launch(mode === 'flag' ? ['--disable-accelerated-2d-canvas'] : []);
    if (mode === 'play') { out.DEF = await play(b, 'DEF', null); out.NEW = await play(b, 'NEW', mk(NEWSRC)); out.R911 = await play(b, 'R911', mk(R911, 380000)); L.writeJson('s9play.json', out); console.log(JSON.stringify(out).slice(0, 4000)); }
    else { const cmp = await cmpPage(b); const D = await arm(b, cmp, 'DEF', null), N = await arm(b, cmp, 'NEW', mk(NEWSRC)); out.errsNew = N.errsAfter; out.st = N.st; out.vs = []; for (let i = 0; i < PINS.length; i++) { const r = await cmp(D.F[i], N.F[i]); out.vs.push({ i, diffPx: r.total, max: Math.max(r.box.max, r.reachRing.max, r.outside.max) }); } L.writeJson('s9f.json', out); console.log(JSON.stringify(out)); }
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
