/* verotty M1d line 5b: the shipped zone-1 manifest, real zoneReach figure (census reachPx), v7d vs v7c (VVSRC/VVMD5). */
const { makeEnv, MAN1, MD5 } = require('./vv-m1d-env.cjs');
(async () => {
  const e = makeEnv({ zones: [{ id: 'zone1', man: JSON.parse(JSON.stringify(MAN1)) }] }); const r = await e.run();
  const Z = e.V.S.zones[0]; const c = e.E.census();
  console.log('md5', MD5.slice(0, 8), 'ready', r.ready, 'zone1 reach', Z.reach, 'buildMargin', Z.buildMargin, 'keepMargin', Z.keepMargin, 'census reachPx', JSON.stringify((c.zones || []).map((z) => z.reachPx)));
})();
