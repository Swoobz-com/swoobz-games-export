/* t13r2 MAJOR 1 proof: the REAL fresh-page start. The env module's load callback is held (vlib opts.trap), the board is frozen
 * (play clock + drift pinned), the last pre-ready frame is grabbed, the env is released, and the first env frames are stepped
 * with __envStep: 10 x 16.67 ms, then 100 x 50 ms (to 5.17 s, past the 3.5 s load ramp). Per frame: change vs the previous frame
 * (n > 2 levels, max, mean) in zone 1 and per ROI; the motion state (clock, mt, amp) and S15 / stem poses.
 * Usage: node loadstart.cjs <outPrefix> [--rm]   (--rm = the page loads with prefers-reduced-motion: reduce) */
const L = require('./vlib.cjs'); const path = require('path');
const outPrefix = process.argv[2] || path.join(__dirname, 'loadstart');
const RM = process.argv.includes('--rm');
const V4 = process.argv.includes('--v4');      /* serve the frozen v4 envworld.js (9309b9df, the verified amplitude-ramp start) by interception, as the independent rest reference */
const SRCI = process.argv.indexOf('--src');      /* --src <file>: serve any frozen envworld.js (e.g. the v5 snapshot) */
const V4SRC = V4 ? L.fs.readFileSync(path.join(__dirname, '..', 'source-snapshot', 'envworld.js'), 'utf8') : (SRCI > 0 ? L.fs.readFileSync(process.argv[SRCI + 1], 'utf8') : null);
const CROPS = ['S15', 'FB', 'FN1', 'P03', 'P10', 'steam', 'lant', 'S01', 'ST1'];
(async () => {
  const browser = await L.launch(); const out = { file: 'js/envworld.js', rm: RM, viewports: {} };
  try {
    for (const vp of (process.env.VPS || 'desktop,phone').split(',')) {
      const o = await L.openPage(browser, vp, '?env=new', { trap: true, rm: RM, z2off: process.argv.includes('--z2off'), intercept: V4SRC ? { 'js/envworld.js': V4SRC } : null }); const page = o.page;
      await L.freezePlay(page, vp); if (process.argv.includes('--camz2')) { await page.evaluate(() => { window.SwoobahXLPlay.__placeAt(24, 2); window.pinDrift(1234); }); await L.sleep(900); await page.evaluate(() => window.pinDrift(1234)); await L.settle(page); }
      await L.install(page);
      if (process.argv.includes('--noev')) await page.evaluate(() => { window.SwoobahEnvWorld.setOpt('events', false); window.SwoobahEnvWorld.setOpt('bubbles', false); });     /* continuous effects only */
      const st = async (label) => { const m = await L.measure(page, label); const x = await page.evaluate(() => { const E = window.SwoobahEnvWorld, c = E.census().clock, p = (() => { try { return E.poses ? E.poses() : null; } catch (e) { return null; } })();
        const stem = p && p.stems ? Object.keys(p.stems).sort()[0] : null;
        return { mode: window.__envMode(), clock: c.now, mt: c.mt, amp: c.amp, tw: c.tw, lw: c.lw, S15: p && p.stones && p.stones.S15, stem: stem, stemTip: stem ? p.stems[stem] : null }; });
        const r = { label, state: x }; if (m.dPrev) { r.d = {}; for (const k of Object.keys(m.dPrev)) r.d[k] = m.dPrev[k]; } return r; };
      const full = async (tag) => { const u = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png')); L.fs.writeFileSync(`${outPrefix}-${vp}-FULL-${tag}.png`, Buffer.from(u.split(',')[1], 'base64')); };
      const crop = async (tag) => { for (const k of CROPS) await L.savePng(page, `${outPrefix}-${vp}-${k}-${tag}.png`, L.ROIS[k], vp === 'desktop' ? 4 : 2); };
      const frames = [];
      frames.push(await st('PRE0'));
      await page.evaluate(() => window.pinDrift(1234)); await L.settle(page);
      frames.push(await st('PRE1'));               /* pre-ready repaint vs PRE0: proves the old board is static before the release */
      await crop('PRE'); await full('PRE');
      await page.evaluate(() => window.__envRelease()); await L.settle(page);
      frames.push(await st('E0')); await crop('E0'); await full('E0');
      out.viewports[vp] = { view: await page.evaluate(() => { const v = window.SwoobahBoardXL.view, c = document.getElementById('screen'); return { x: v.x, y: v.y, s: v.scale, W: c.width, H: c.height, zones: window.SwoobahEnvWorld.census().zones.map(z => ({ id: z.id, ready: z.ready, box: z.box })) }; }), rects: await page.evaluate(() => { const V = window.__vt, o = {}; for (const k of Object.keys(V.ROIS)) o[k] = V.rect(V.ROIS[k]); return o; }) };
      for (let i = 1; i <= 10; i++) { await L.step(page, 1000 / 60); frames.push(await st('E' + i)); if (i === 1 || i === 10) await crop('E' + i); if (i === 10) await full('E10'); }
      for (let i = 1; i <= 100; i++) { await L.step(page, 50); frames.push(await st('R' + i)); }
      await crop('R100');
      if (RM) {          /* the page loaded reduced: everything above was HELD. Now un-reduce: the repaint must not step, then the motion grows from the held (rest) pose */
        await L.setRM(page, false); frames.push(await st('UN0'));
        for (let i = 1; i <= 100; i++) { await L.step(page, 50); frames.push(await st('U' + i)); }
        await crop('U100');
      }
      const sum = (from, to, roi) => { const fs = frames.slice(from, to).filter((f) => f.d); return { frames: fs.length, maxOfMax: Math.max(...fs.map((f) => f.d[roi].max)), maxMean: Math.max(...fs.map((f) => f.d[roi].mean)), maxN2: Math.max(...fs.map((f) => f.d[roi].n2)) }; };
      const rois = ['all', 'zone', 'S15', 'FB', 'FN1', 'P03', 'P10', 'SN1', 'steam', 'lant', 'zone2', 'S01', 'ST1', 'P04', 'P05'];
      const S = {}; for (const r of rois) { S[r] = { preStatic: sum(1, 2, r), atReady: sum(2, 3, r), first10: sum(3, 13, r), ramp100: sum(13, 113, r) }; if (RM) { S[r].unreduceRepaint = sum(113, 114, r); S[r].after100 = sum(114, 214, r); } }
      Object.assign(out.viewports[vp], { summary: S, frames, errs: o.errs });
      console.log(vp, 'zone', JSON.stringify(S.zone), 'S15', JSON.stringify(S.S15.atReady), 'P03', JSON.stringify(S.P03.atReady), 'FB', JSON.stringify(S.FB.atReady), 'errs', o.errs.length);
      await page.close();
    }
  } finally { await browser.close(); }
  L.fs.writeFileSync(outPrefix + '.json', JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
