const L = require('./vlib.cjs'), { cmpPage } = require('./cmplib.cjs'), { arm, mk, NEWSRC, OLDSRC, PINS } = require('./s9.cjs');
(async () => {
  let b; const out = {};
  try {
    await L.startServer(); b = await L.launch(); const cmp = await cmpPage(b);
    const D = await arm(b, cmp, 'DEF', null), N = await arm(b, cmp, 'NEW-b4f4499a', mk(NEWSRC)), O = await arm(b, cmp, 'OLD-2ae2f520', mk(OLDSRC));
    for (const a of [N, O]) { a.vsDEF = []; for (let i = 0; i < PINS.length; i++) { const r = await cmp(D.F[i], a.F[i]); a.vsDEF.push({ pin: PINS[i], diffPx: r.total, max: Math.max(r.box.max, r.reachRing.max, r.outside.max) }); } delete a.F; }
    delete D.F; out.DEF = D; out.NEW = N; out.OLD = O; L.writeJson('s9.json', out);
    console.log(JSON.stringify({ NEW: { st: N.st, t: N.t, errs: N.errsAfter, vsDEF: N.vsDEF }, OLD: { st: O.st, t: O.t, errs: O.errsAfter, vsDEF: O.vsDEF }, DEF: { errs: D.errsAfter, envReq: D.envReq } }, null, 1).slice(0, 5000));
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
