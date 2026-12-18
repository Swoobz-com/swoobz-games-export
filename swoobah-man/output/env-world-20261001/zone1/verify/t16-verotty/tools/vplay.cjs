/* t16 verotty: gameplay trace, seeded RNG, fixed dt, real key presses: HEAD html default vs worktree default vs env=new (new path) vs env=new (old path via E key). */
const L = require('./vlib.cjs'); const path = require('path'); const fs = require('fs');
const HEADHTML = fs.readFileSync(path.join(__dirname, 'boardxl.HEAD.html'), 'utf8');
const KEYS = [[0, 'ArrowLeft'], [90, 'ArrowUp'], [200, 'ArrowRight'], [330, 'ArrowUp'], [450, 'ArrowLeft'], [560, 'ArrowDown'], [700, 'ArrowRight'], [820, 'ArrowUp'], [950, 'ArrowLeft'], [1100, 'ArrowDown'], [1250, 'ArrowRight'], [1380, 'ArrowUp'], [1500, null]];
async function run(browser, name, query, opts, pressE) {
  const o = await L.openPage(browser, 'desktop', query, Object.assign({ seed: true, noHook: true }, opts)); const page = o.page;
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
  if (pressE) { await page.keyboard.press('e'); await L.sleep(300); }
  const mode = await page.evaluate(() => (window.__envMode ? window.__envMode() : 'none'));
  await page.evaluate(() => { window.SwoobahXLPlay.__setManual(true); window.pinDrift(1234); }); await L.sleep(300);
  await page.keyboard.press('Space'); await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 20000 });
  const trace = [];
  for (let k = 0; k < KEYS.length - 1; k++) {
    if (KEYS[k][1]) await page.keyboard.press(KEYS[k][1]);
    const part = await page.evaluate((a, b) => { const P = window.SwoobahXLPlay, out = []; for (let i = a; i < b; i++) { P.update(1000 / 60); const p = P.__play(), h = P.__hunter(), rs = P.roundState(); let e = 0; const em = P.eatenMask(); if (em) for (let j = 0; j < em.length; j++) e += em[j] ? 1 : 0; out.push([i, p.col, p.row, Math.round(p.prog * 1e6), p.dir ? p.dir.join(',') : '-', h ? h.stage + '@' + h.col + ',' + h.row + ':' + Math.round(h.prog * 1e4) : '-', rs.phase.kind, e, String(P.banner() || ''), String(P.hud().multiplierBps), String(P.hud().balanceLamports)].join(';')); } return out; }, KEYS[k][0], KEYS[k + 1][0]);
    trace.push(...part);
  }
  await page.close();
  return { name, mode, n: trace.length, trace, errs: o.errs };
}
(async () => {
  const browser = await L.launch(); const R = [];
  try {
    R.push(await run(browser, 'HEAD-default', '', { intercept: { 'boardxl.html': HEADHTML } }));
    R.push(await run(browser, 'v5-default', ''));
    R.push(await run(browser, 'v5-envNew', '?env=new'));
    R.push(await run(browser, 'v5-envNew-Ekey-old', '?env=new', {}, true));
  } finally { await browser.close(); }
  const base = R[0].trace; const sum = R.map((r) => { let d = 0, first = -1; for (let i = 0; i < Math.max(base.length, r.trace.length); i++) if (base[i] !== r.trace[i]) { d++; if (first < 0) first = i; } return { name: r.name, mode: r.mode, n: r.n, diffVsHEAD: d, firstDiff: first, last: r.trace[r.trace.length - 1], errs: r.errs }; });
  const phases = [...new Set(base.map((s) => s.split(';')[6]))]; const eatenEnd = base[base.length - 1].split(';')[7];
  fs.writeFileSync(path.join(__dirname, '..', 'cap', 'gameplay-trace.json'), JSON.stringify({ summary: sum, phasesSeen: phases, eatenEnd, sample: base.filter((s, i) => i % 150 === 0) }, null, 1));
  console.log(JSON.stringify(sum.map((s) => [s.name, s.mode, s.n, s.diffVsHEAD, s.errs.length])), JSON.stringify(phases), eatenEnd);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
