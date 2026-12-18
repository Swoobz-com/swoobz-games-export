const { makeEnv } = require('./vv-m1d-env.cjs');
(async () => { const e = makeEnv(); const r = await e.run(); console.log(JSON.stringify({ cbs: r.cbs, threw: r.threwOutOfLoad, ready: r.ready, failed: r.failed, guard: r.guard, zones: r.zones, errs: r.errs.slice(0, 5), cibN: r.cib.length })); })();
