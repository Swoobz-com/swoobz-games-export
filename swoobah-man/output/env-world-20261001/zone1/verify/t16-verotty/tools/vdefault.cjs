/* t16 verotty: default URL (no ?env) rendered with HEAD boardxl.html vs the worktree boardxl.html (v5) vs v4, same Chrome, same interception path for all.
 * Also: __envStep inert (returns null, picture unchanged), E key inert, no env script requested. */
const L = require('./vlib.cjs'); const path = require('path'); const fs = require('fs');
const W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/boardxl.html';
const V = { HEAD: fs.readFileSync(path.join(__dirname, 'boardxl.HEAD.html'), 'utf8'), v4: fs.readFileSync(path.join(__dirname, 'boardxl.v4-reconstructed.html'), 'utf8'), v5: fs.readFileSync(W, 'utf8') };
async function hash(page) { return page.evaluate(() => { const c = document.getElementById('screen'); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let h1 = 0x811c9dc5, h2 = 7; for (let i = 0; i < d.length; i++) { h1 = Math.imul(h1 ^ d[i], 16777619); h2 = (h2 * 31 + d[i]) >>> 0; } return (h1 >>> 0).toString(16) + '-' + h2.toString(16) + '-' + c.width + 'x' + c.height; }); }
(async () => {
  const browser = await L.launch(); const out = { runs: [] };
  try {
    for (const vp of ['desktop', 'phone']) for (const rep of [0, 1]) for (const k of ['HEAD', 'v4', 'v5']) {
      const o = await L.openPage(browser, vp, '', { noHook: true, intercept: { 'boardxl.html': V[k] } }); const page = o.page;
      await L.freezePlay(page, vp); await L.sleep(1500);
      const r = { vp, rep, variant: k, h1: await hash(page) };
      await L.sleep(500); r.h2 = await hash(page);
      r.globals = await page.evaluate(() => ({ envStep: typeof window.__envStep, envStepRet: window.__envStep ? window.__envStep(50) : 'absent', envMod: typeof window.SwoobahEnvWorld, envMode: window.__envMode ? window.__envMode() : 'absent', envReady: window.__envReady ? window.__envReady() : 'absent' }));
      await L.sleep(300); r.hAfterEnvStep = await hash(page);
      await page.keyboard.press('e'); await L.sleep(400); r.hAfterEkey = await hash(page);
      r.envScriptRequested = o.reqs.some((q) => /envworld/.test(q)); r.envAssetRequested = o.reqs.some((q) => /env-world/.test(q));
      r.nReq = o.reqs.length; r.reqSet = o.reqs.map((q) => q.replace(/\?.*$/, '')).filter((q) => !/^data:/.test(q)).sort(); r.non200 = o.reqs.filter((q) => !/ 200$/.test(q)); r.errs = o.errs;
      out.runs.push(r); console.log(vp, rep, k, r.h1, r.h2, r.hAfterEnvStep === r.h2, r.hAfterEkey === r.h2, JSON.stringify(r.globals), r.nReq, r.non200.length, r.errs.length);
      await page.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(__dirname, '..', 'cap', 'default-url.json'), JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
