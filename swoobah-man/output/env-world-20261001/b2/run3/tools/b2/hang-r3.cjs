/* B2 run 3 (F1) vm rows: join independence, drop timing (first tick), cancel on drop. Engine = VVSRC (default the worktree) with LOAD_STALL_MS patched to 200 IN MEMORY.
 * usage: VVMD5=<md5> [VVSRC=<file>] [OUTTAG=-x] node hang-r3.cjs   -> ../../hang-r3<OUTTAG>.json
 * R1 join: zone ztest's manifest never answers; right after the load's own flushes (before any stall) zone1 must be in: cbs [true], zone1 ready.
 * R2 timing: the time from load start to ztest's drop must lie in [STALL, STALL x 17/16 + SLACK]; run 2's first-tick re-arm gave ~2 x STALL.
 * R3 cancel: after the drop the hung request was cancelled (XHR abort / image src cleared) and census inflight is 0 (where the census has it).
 * R4 healthy: both zones ready, settled, inflight 0. */
const { makeEnv, MD5 } = require('./hang-env.cjs'); const { zonesN, ALLHOOKS, compose } = require('./vv-m1d-zones.cjs'); const fs = require('fs');
const STALLMS = 1600;      /* 1600: a tick is 100 ms, well above the Windows timer step (~15.6 ms) and the ~300 ms the vm load itself keeps the loop busy */
const STALL = (s) => { const r = s.replace(/LOAD_STALL_MS = \d+;/, 'LOAD_STALL_MS = ' + STALLMS + ';'); if (r === s) throw new Error('stall const anchor'); return r; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CASES = [
  ['manifest XHR never answers', (tid) => ({ xhr: (u) => u.indexOf('/' + tid + '/manifest.json') >= 0 ? 'noanswer' : null }), 'xhr'],
  ['layer images never answer', (tid) => ({ img: (u) => u.indexOf('/' + tid + '/layers/') >= 0 ? 'noanswer' : null }), 'img'],
];
(async () => {
  const rows = []; let bad = 0;
  for (const [name, mk, kind] of CASES) {
    const e = makeEnv({ zones: zonesN(2), patch: compose(ALLHOOKS, STALL), fault: mk('ztest') }); const R = e.root;
    const t0 = Date.now(); const r = await e.run(); const tRun = Date.now() - t0;
    const c0 = e.E.census(); const z1 = c0.zones.find((z) => z.id === 'zone1');
    const r1 = { cbs: r.cbs.slice(), zone1Ready: !!(z1 && z1.ready), msAfterStart: tRun };
    const r1ok = r1.cbs.length === 1 && r1.cbs[0] === true && r1.zone1Ready && tRun < STALLMS;
    let tDrop = null; for (let i = 0; i < 1200; i++) { e.flush(); const zt = e.E.census().zones.find((z) => z.id === 'ztest'); if (zt && zt.failed) { tDrop = Date.now() - t0; break; } await sleep(2); }
    const hi = STALLMS * 17 / 16 + 17 * 16 + tRun;      /* the bound is 16 idle ticks after a free first tick: (17/16) x STALL, + one Windows timer step (~16 ms) of overshoot per tick, + the time the vm load kept the loop busy */
    const r2ok = tDrop !== null && tDrop >= STALLMS && tDrop <= hi;
    await sleep(50); e.flush();
    const c1 = e.E.census();
    const cancelled = kind === 'xhr' ? (R.__xab || 0) : (R.__imgCancel || 0);
    const r3ok = cancelled >= 1 && (c1.inflight === undefined ? true : c1.inflight === 0) && r.cbs.length === 1;
    const ok = r1ok && r2ok && r3ok; if (!ok) bad++;
    rows.push({ name, R1_join: Object.assign({ ok: r1ok }, r1), R2_dropMs: { ok: r2ok, tDrop, window: [STALLMS, hi] }, R3_cancel: { ok: r3ok, cancelled, inflight: c1.inflight, settled: c1.settled }, zones: c1.zones.map((z) => z.id + ':' + (z.ready ? 'ready' : 'DROP')), failed: c1.zones.map((z) => z.failed && String(z.failed).slice(0, 90)), cbsEnd: r.cbs.slice(), ok });
  }
  { const e = makeEnv({ zones: zonesN(2), patch: compose(ALLHOOKS, STALL), fault: {} }); const r = await e.run(); await sleep(20); const c = e.E.census();
    const ok = r.cbs.length === 1 && r.cbs[0] === true && c.zones.every((z) => z.ready) && c.settled !== false && (c.inflight === undefined || c.inflight === 0); if (!ok) bad++;
    rows.push({ name: 'R4 healthy load', ok, cbs: r.cbs, settled: c.settled, inflight: c.inflight, zones: c.zones.map((z) => z.id + ':' + z.ready) }); }
  fs.writeFileSync(__dirname + '/../../hang-r3' + (process.env.OUTTAG || '') + '.json', JSON.stringify({ md5: MD5, stallPatchedMs: STALLMS, rows }, null, 1));
  console.log('ENGINE ' + MD5.slice(0, 8) + ' rows ' + rows.length + ' fail ' + bad);
  rows.forEach((x) => console.log((x.ok ? 'ok   ' : 'FAIL ') + x.name + ' ' + JSON.stringify(x.R1_join || '') + ' ' + JSON.stringify(x.R2_dropMs || '') + ' ' + JSON.stringify(x.R3_cancel || '') + ' ' + (x.zones || []).join(',')));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
