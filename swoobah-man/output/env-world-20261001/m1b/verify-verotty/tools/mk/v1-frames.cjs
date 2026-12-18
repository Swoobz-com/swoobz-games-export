/* Acceptance 1: zone-1 frames at fixed pins, v7 (worktree) vs v6 (git a03c4249 engine+manifest by interception), separate loads.
 * Arms per viewport: A=v6, A2=v6 second load (noise floor), B=v7, M=v6 mutant HALO_ALPHA 0.25->0.26 (must-fail control).
 * Each arm: pass1 then pass2 over all pins; the verdict uses pass2 of every arm vs pass2 of A. Output v1-frames-<vp>.json */
const L = require('./vlib.cjs');
const vps = process.argv.slice(2).length ? process.argv.slice(2) : ['desktop', 'phone'];
const MUT = L.V6SRC.replace("HALO_ALPHA = 0.25,", "HALO_ALPHA = 0.26,");
if (MUT === L.V6SRC) throw new Error('mutant not applied');
(async () => {
  let browser;
  try {
    await L.startServer(); browser = await L.launch();
    const C = await L.comparator(browser);
    for (const vp of vps) {
      const out = { vp, arms: {}, rows: [] };
      const arms = [['A', 'v6'], ['A2', 'v6'], ['B', 'v7'], ['M', { engine: MUT, manifest: L.V6MAN }]];
      let pins = null, ref = null;
      for (const [name, arm] of arms) {
        const { page, errs, reqs } = await L.open(browser, vp, '?env=new', arm);
        await L.settle(page, vp); if (vp === 'phone') await page.evaluate(() => { window.__camfix = () => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.__camfix(); window.pinDrift(1234); }); await L.sleep(300);
        const info = await page.evaluate(() => { const E = window.SwoobahEnvWorld; const c = E.census(); const v = window.SwoobahBoardXL.view;
          return { mode: window.__envMode(), ready: c.ready, zones: c.zones ? c.zones.map(z => ({ id: z.id, ready: z.ready, cacheBuilt: z.cacheBuilt })) : null, starts: E.eventStarts(4).map(s => s.start), view: { x: v.x, y: v.y, s: v.scale } }; });
        if (!pins) { const s = info.starts; pins = [0, 333, 1111, 2600, 4200, 5555, 7000, 8888, 10000, 12000, 13800, 16000, 19999, 25000, 30000, 41000, 59000];
          for (const st of s.slice(0, 3)) for (const o of [0, 150, 700, 1050, 1600, 2400, 3600]) pins.push(st + o); pins.sort((a, b) => a - b); out.pins = pins; }
        const p1 = [], p2 = [];
        for (const T of pins) p1.push(L.md5((await (vp === 'phone' ? page.evaluate(() => window.__camfix()) : null), await L.pinShot(page, T))));
        const frames = [], views = [];
        for (const T of pins) { const u = (await (vp === 'phone' ? page.evaluate(() => window.__camfix()) : null), await L.pinShot(page, T)); p2.push(L.md5(u)); frames.push(u); views.push(await page.evaluate(() => { const v = window.SwoobahBoardXL.view; return [v.x, v.y, v.scale].join(','); })); }
        out.arms[name] = { info, errs: errs.slice(0, 5), envReqs: reqs.filter(r => /env-world|envworld/.test(r)).length, viewsDistinct: [...new Set(views)], pass1VsPass2Equal: p1.filter((h, i) => h === p2[i]).length };
        if (name === 'A') { ref = frames; L.save(frames[0], L.VV + `/frames/v1-${vp}-v6-T${pins[0]}.png`); }
        else {
          const res = [];
          for (let i = 0; i < pins.length; i++) {
            const same = L.md5(ref[i]) === p2[i];
            res.push(same ? { T: pins[i], identical: true, diffPx: 0 } : Object.assign({ T: pins[i], identical: false }, await C.cmp(ref[i], frames[i])));
          }
          out.arms[name].vsA = res;
          out.arms[name].summary = { pins: pins.length, identicalPins: res.filter(r => r.identical).length, totalDiffPx: res.reduce((s, r) => s + (r.diffPx || 0), 0), maxLevel: Math.max(0, ...res.map(r => r.max || 0)) };
          if (name === 'B') L.save(frames[0], L.VV + `/frames/v1-${vp}-v7-T${pins[0]}.png`);
        }
        await page.close();
        console.log(vp, name, JSON.stringify(out.arms[name].summary || { ref: true }), 'p1==p2', out.arms[name].pass1VsPass2Equal, 'starts', info.starts.join(','), 'errs', errs.length);
      }
      L.writeJson(`v1-frames-${vp}${vp === 'phone' ? '-camfix' : ''}.json`, out);
    }
  } finally { if (browser) await browser.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
