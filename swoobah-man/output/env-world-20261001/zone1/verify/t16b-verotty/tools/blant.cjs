/* t16b verotty: lanterns. (1) formula: E.lanternAlphaEnv(t,p,1) vs the board's own B.lanternAlpha over every lantern x 2600 ms.
 * (2) per-lantern ROI change at the reduce toggle, at resume and per resume frame (quiet moment), v6.  (3) POSITIVE CONTROL: the same toggle on v5 (3365a1d7, served by interception) must show the lantern jump t16 found.
 * node blant.cjs desktop|phone */
const B = require('./bextras.cjs'); const path = require('path'); const fs = require('fs'); const vp = process.argv[2] || 'desktop';
const V5 = fs.readFileSync('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/engine/source-snapshot/envworld.v5-3365a1d7.js', 'utf8');
async function run(browser, build) {
  const o = await B.openPage(browser, vp, '?env=new', build === 'v5' ? { intercept: { 'js/envworld.js': V5 } } : {}); const page = o.page;
  await B.install(page); await B.extras(page); await B.freezePlay(page, vp);
  const out = { build };
  if (build === 'v6') out.formula = await page.evaluate(() => { const E = window.SwoobahEnvWorld, Bd = window.SwoobahBoardXL; let n = 0, mx = 0; for (const L of Bd.LANTERNS) for (let t = 0; t < 2600; t++) { const a = E.lanternAlphaEnv(t, L.p, 1), b = Bd.lanternAlpha(t, L.p); const d = Math.abs(a - b); if (d > mx) mx = d; n++; } return { samples: n, maxAbsDiff: mx, nLanterns: Bd.LANTERNS.length }; });
  await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(19000, 19000, 3500)); await B.step(page, 0); for (let i = 0; i < 4; i++) await B.step(page, 50);
  const lk = await page.evaluate(() => Object.keys(window.__vt.ROIS).filter((k) => /^lant/.test(k)));
  const M = (l, vs) => B.measure(page, l, vs); await M('F0'); await page.evaluate(() => window.__vt.snap('F0'));
  /* where are the lanterns: in zone 1 or not */
  out.lanternsInZone1 = await page.evaluate(() => { const Z = { x: 1790, y: 56, w: 650, h: 894 }; return window.SwoobahBoardXL.LANTERNS.map((l, i) => (l.x >= Z.x && l.x <= Z.x + Z.w && l.y >= Z.y && l.y <= Z.y + Z.h) ? i : -1).filter((i) => i >= 0); });
  await B.setRM(page, true); const on = await M('ON', ['F0']);
  out.on = { all: on.vs_F0.all, perLantern: lk.map((k) => on.vs_F0[k].n2 + '/' + on.vs_F0[k].max) };
  for (let i = 0; i < 16 + 40; i++) await B.step(page, 50);
  await page.evaluate(() => window.__vt.snap('HELD')); await M('H0', ['HELD']);
  await B.setRM(page, false); const off = await M('OFF', ['HELD']); out.off = { all: off.vs_HELD.all, perLantern: lk.map((k) => off.vs_HELD[k].n2 + '/' + off.vs_HELD[k].max) };
  const mx = lk.map(() => 0); for (let i = 0; i < 60; i++) { await B.step(page, 50); const m = await M('r' + i); lk.forEach((k, j) => { mx[j] = Math.max(mx[j], m.dPrev[k].max); }); }
  out.resumePerLanternMaxFrameStep = mx;
  /* lantern contribution size: ambience on vs off at the same state (lanterns + lava breath are the only differences) */
  await page.evaluate(() => { window.__vt.snap('A0'); }); const a1 = await M('amb_on'); await page.evaluate(() => { window.__vt.snap('AON'); window.SwoobahEnvWorld.setOpt('oldAmbience', false); window.__envPin(window.SwoobahEnvWorld.now()); }); await B.settle(page);
  const a0 = await M('amb_off', ['AON']); out.ambienceOnVsOff = lk.map((k) => a0.vs_AON[k].n2 + '/' + a0.vs_AON[k].max);
  out.errs = o.errs; await page.close(); return out;
}
(async () => {
  const browser = await B.launch(); const res = [];
  try { for (const b of ['v6', 'v5']) res.push(await run(browser, b)); } finally { await browser.close(); }
  fs.writeFileSync(path.join(__dirname, '..', 'cap', 'lantern-' + vp + '.json'), JSON.stringify(res, null, 1));
  for (const r of res) console.log(vp, r.build, 'formula', JSON.stringify(r.formula), '| ON all', JSON.stringify(r.on.all), 'perLantern', r.on.perLantern.join(' '), '| OFF all', JSON.stringify(r.off.all), '| z1 lanterns', JSON.stringify(r.lanternsInZone1), '| resume per-lantern max frame step', JSON.stringify(r.resumePerLanternMaxFrameStep), '| amb on-off', r.ambienceOnVsOff.join(' '));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
