const { makeEnv } = require('./vv-m1d-env.cjs'); const { zonesN, ALLHOOKS } = require('./vv-m1d-zones.cjs');
(async () => { let n = 0; const e = makeEnv({ zones: zonesN(1), patch: ALLHOOKS, fault: { cib: (k, s) => { if (!s._src && e.root.__where === 'buildSprites') n++; return 'ok'; } } }); e.root.__where = ''; await e.run(); console.log('sprite puts', n); })();
