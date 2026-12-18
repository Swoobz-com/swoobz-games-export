const { makeEnv } = require('./vv-m1d-env.cjs'); const { zonesN, ALLHOOKS } = require('./vv-m1d-zones.cjs');
(async () => { for (const n of [1, 2, 3]) { const e = makeEnv({ zones: zonesN(n), patch: ALLHOOKS }); const r = await e.run(); console.log(n, JSON.stringify({ cbs: r.cbs, ready: r.ready, failed: r.failed, guard: r.guard, zones: r.zones, errs: r.errs.slice(0, 3) })); } })();
