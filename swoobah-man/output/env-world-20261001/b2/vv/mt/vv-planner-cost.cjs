/* planZones load cost for realistic zone counts (8 zones x 1..2 events, periods 8-14 s), best of 5, Node on this machine; phone cost is a multiple of this */
const P = require('./vv-planner.cjs'); const fs = require('fs'); const out = { md5: P.MD5, rows: [] };
const ev = (first, period, jitter, id) => Object.assign(JSON.parse(JSON.stringify(P.E1)), { firstMs: first, periodMs: period, jitterMs: jitter, id });
const rnd = P.mulberry(7);
for (const [nz, ne] of [[2, 1], [4, 1], [8, 1], [8, 2], [12, 2], [16, 2]]) {
  let best = 1e9, worst = 0; const times = [];
  for (let rep = 0; rep < 5; rep++) { const V = P.make(); const zones = []; for (let z = 0; z < nz; z++) { const evs = []; for (let e = 0; e < ne; e++) evs.push(ev(Math.floor(rnd() * 15000), 8000 + Math.floor(rnd() * 6000), 600 + Math.floor(rnd() * 400), 'E' + e)); zones.push(P.zoneOf(V, z, z === 0 ? 'zone1' : 'z' + (z + 1), evs)); }
    const t0 = process.hrtime.bigint(); V.planZones(zones); const ms = Number(process.hrtime.bigint() - t0) / 1e6; times.push(+ms.toFixed(1)); best = Math.min(best, ms); worst = Math.max(worst, ms); }
  out.rows.push({ zones: nz, eventsPerZone: ne, totalEvents: nz * ne, bestMs: +best.toFixed(1), worstMs: +worst.toFixed(1) }); console.log(JSON.stringify(out.rows.slice(-1)[0]));
}
fs.writeFileSync(__dirname + '/../vv-planner-cost.json', JSON.stringify(out, null, 1));
