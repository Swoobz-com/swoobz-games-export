const L = require('./vlib.cjs'), { cmpPage } = require('./cmplib.cjs'), { R911, arm, mk, NEWSRC, PINS } = require('./s9.cjs'), path = require('path');
const blockEnv = async (u, r) => (/js\/envworld\.js|assets\/env-world\//.test(u) ? 'abort' : null);
(async () => {
  let b; const out = {};
  try {
    await L.startServer(); b = await L.launch(); const cmp = await cmpPage(b);
    const arms = [['DEF', null], ['NEW', mk(NEWSRC)], ['R911', mk(R911, 380000)]];
    const R = {}; for (const [n, s] of arms) { R[n] = await arm(b, cmp, n, s); L.save(R[n].F[1], path.join(L.VV, 'frames', 's9-' + n + '-pin4200.png')); }
    for (const n of ['NEW', 'R911']) { out[n] = { st: R[n].st, t: R[n].t, errs: R[n].errsAfter, vs: [] }; for (let i = 0; i < PINS.length; i++) { const r = await cmp(R.DEF.F[i], R[n].F[i]); out[n].vs.push({ pin: PINS[i], diffPx: r.total, max: Math.max(r.box.max, r.reachRing.max, r.outside.max), box: r.box.n, reach: r.reachRing.n, outside: r.outside.n }); } }
    L.writeJson('s9b.json', out); console.log(JSON.stringify(out).slice(0, 3000));
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
