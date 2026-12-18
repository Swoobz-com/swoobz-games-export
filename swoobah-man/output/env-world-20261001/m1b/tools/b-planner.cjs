/* M1b minor 4: the eruption planner as a hard gate. Two zones (zone1 + the never-shipped test zone "ztest" = zone-1 art shifted, its event EZ) over a simulated 24 h window, engine v7 (snapshot,
 * served by interception) vs v7b (worktree). Configs of ztest's event: drift (period 10700: the two streams drift through each other), samePeriod (9600 = zone 1: v7 jitters both in lockstep),
 * noSlack (period 5824 = 2 x 900 + its longest run: no room to shift, so collisions must be SKIPPED). Counts cross-zone near-collisions = pairs whose starts OR pops (start + swell + 150) are < 1000 ms apart.
 * Also: zone 1's 9000 starts are identical v7 vs v7b; eventInfo() at every planned start of both zones returns that event (eventAt uses the planned starts); a skipped start is never drawn. Output b-planner.json */
const L = require('./vlib.cjs'); const Z = require('./v-mz-lib.cjs'); const fs = require('fs'), path = require('path'), crypto = require('crypto');
const V7 = fs.readFileSync(path.join(L.ENV, 'm1/source-snapshot/envworld.v7-1de0a4b9.js'), 'utf8'), CUR = fs.readFileSync(L.WT + '/js/envworld.js', 'utf8');
const WINDOW_MS = 24 * 3600 * 1000, G = 1000, TENSION = 150;
const CONFIGS = { drift: { periodMs: 10700 }, samePeriod: {}, noSlack: { periodMs: 5824 } };
function count(z1, zt) {
  const all = z1.filter(e => e.s !== null).map(e => Object.assign({ z: 1 }, e)).concat(zt.filter(e => e.s !== null).map(e => Object.assign({ z: 2 }, e))).sort((a, b) => a.s - b.s);
  let n = 0, nStart = 0, nPop = 0, minStart = Infinity, minPop = Infinity, examples = [];
  for (let k = 0; k < all.length; k++) for (let l = k + 1; l < all.length && all[l].s - all[k].s < G + 5000 + TENSION; l++) {
    if (all[l].z === all[k].z) continue;
    const gs = all[l].s - all[k].s, gp = Math.abs(all[l].pop - all[k].pop);
    minStart = Math.min(minStart, gs); minPop = Math.min(minPop, gp);
    if (gs < G || gp < G) { n++; if (gs < G) nStart++; if (gp < G) nPop++; if (examples.length < 3) examples.push({ zone1Start: Math.round(all[k].z === 1 ? all[k].s : all[l].s), ztestStart: Math.round(all[k].z === 2 ? all[k].s : all[l].s), startGap: Math.round(gs), popGap: Math.round(gp) }); }
  }
  return { nearCollisions: n, byStart: nStart, byPop: nPop, minCrossStartGapMs: Math.round(minStart), minCrossPopGapMs: Math.round(minPop), examples };
}
function selfGap(list) { let m = Infinity; const s = list.filter(e => e.s !== null); for (let i = 1; i < s.length; i++) m = Math.min(m, s[i].s - s[i - 1].s); return Math.round(m); }
(async () => { let b; const out = { engineMd5: { v7: crypto.createHash('md5').update(V7).digest('hex'), v7b: crypto.createHash('md5').update(CUR).digest('hex') }, windowMs: WINDOW_MS, gapMs: G, configs: {} };
  try { await L.startServer(); b = await L.launch();
    for (const [cn, cfg] of Object.entries(CONFIGS)) {
      const man = Z.shifted(m => Object.assign(m.events[0], cfg)); const R = out.configs[cn] = { ztestEvent: { periodMs: man.events[0].periodMs, jitterMs: man.events[0].jitterMs, firstMs: man.events[0].firstMs } };
      let z1v7 = null;
      for (const arm of ['v7', 'v7b']) {
        const { page, errs } = await L.open(b, 'desktop', '?env=new', arm === 'v7' ? { engine: V7 } : 'v7', { router: Z.router({ index: Z.INDEX2, man }) });
        const res = await page.evaluate((W, arm) => {
          const E = window.SwoobahEnvWorld, c = E.census(), sigs = E.SIGS;
          const get = (zid, period) => { const n = Math.ceil(W / period) + 2; return E.eventStarts(n, zid).map(e => ({ i: e.i, s: e.startExact !== undefined ? e.startExact : e.start, sr: e.start, pop: (e.startExact !== undefined ? e.startExact : e.start) === null ? null : (e.startExact !== undefined ? e.startExact : e.start) + (e.swell !== undefined ? e.swell : sigs[e.i % sigs.length].swell) + 150, nominal: e.nominal })); };
          const zz = c.zones.reduce((o, z) => (o[z.id] = z, o), {});
          const z1 = get('zone1', zz.zone1.events[0].periodMs), zt = get('ztest', zz.ztest.events[0].periodMs);
          /* eventAt integration (v7b only): every planned start draws its own event, a skipped one never does */
          let atOk = 0, atBad = 0, skipChecked = 0, skipDrawn = 0, badEx = [];
          if (arm === 'v7b') for (const [zid, list] of [['zone1', z1.slice(0, 400)], ['ztest', zt.slice(0, 400)]]) for (const e of list) {
            if (e.s === null) { skipChecked++; const inf = E.eventInfo(e.nominal + 5, zid); if (inf && inf.i === e.i) skipDrawn++; continue; }
            const inf = E.eventInfo(e.s + 5, zid); if (inf && inf.i === e.i) atOk++; else { atBad++; if (badEx.length < 3) badEx.push({ zid, i: e.i, s: e.s, inf }); }
          }
          return { census: { ready: c.ready, planner: c.planner, zones: c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, events: z.events, planner: z.planner })) }, z1, zt, eventAt: arm === 'v7b' ? { planned: atOk, wrong: atBad, skippedChecked: skipChecked, skippedDrawn: skipDrawn, wrongExamples: badEx } : null };
        }, WINDOW_MS, arm);
        const A = R[arm] = { census: res.census, eventAt: res.eventAt, errors: errs.filter(e => !/favicon|404/.test(e)).slice(0, 3),
          zone1Events: res.z1.length, ztestEvents: res.zt.length, ztestSkipped: res.zt.filter(e => e.s === null).length, ztestShifted: res.zt.filter(e => e.s !== null && e.nominal !== undefined && Math.abs(e.s - e.nominal) > 1e-9).length,
          ztestMinSelfGapMs: selfGap(res.zt), zone1MinSelfGapMs: selfGap(res.z1), cross: count(res.z1, res.zt) };
        if (arm === 'v7') z1v7 = res.z1.map(e => e.sr); else { const v7b = res.z1.map(e => e.sr); let d = 0; for (let i = 0; i < Math.min(v7b.length, z1v7.length); i++) if (v7b[i] !== z1v7[i]) d++; R.zone1StartsV7vsV7b = { compared: Math.min(v7b.length, z1v7.length), differ: d }; }
        console.log(cn, arm, JSON.stringify({ z1: A.zone1Events, zt: A.ztestEvents, skipped: A.ztestSkipped, shifted: A.ztestShifted, cross: A.cross.nearCollisions, minS: A.cross.minCrossStartGapMs, minP: A.cross.minCrossPopGapMs, selfMin: A.ztestMinSelfGapMs, eventAt: A.eventAt && [A.eventAt.planned, A.eventAt.wrong, A.eventAt.skippedChecked, A.eventAt.skippedDrawn], errs: A.errors }));
        await page.close();
      }
      R.PASS = R.v7b.cross.nearCollisions === 0 && R.zone1StartsV7vsV7b.differ === 0 && R.v7b.eventAt.wrong === 0 && R.v7b.eventAt.skippedDrawn === 0 && R.v7b.eventAt.planned > 0 && R.v7b.census.zones.every(z => z.ready);
    }
    out.PASS = Object.values(out.configs).every(c => c.PASS) && out.configs.drift.v7.cross.nearCollisions > 0;
    L.writeJson('b-planner.json', out); console.log('PASS', out.PASS);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
