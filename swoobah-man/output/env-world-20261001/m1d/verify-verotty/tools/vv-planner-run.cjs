const P = require('./vv-planner.cjs'); const fs = require('fs');
const out = { md5: P.MD5, hours: 72, scenarios: {} };
const ev = (first, period, jitter, extra) => Object.assign(JSON.parse(JSON.stringify(P.E1)), { firstMs: first, periodMs: period, jitterMs: jitter }, extra || {});
const hash01 = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return ((h >>> 0) % 100003) / 100003; };
const v6start = (i) => 2300 + i * 9600 + (hash01(i, 7) - 0.5) * 2 * 900;       /* v6 eventAt: independent re-implementation */
function run(name, spec, hours) {
  const V = P.make(); const zones = spec.map((evs, zi) => P.zoneOf(V, zi, zi === 0 ? 'zone1' : 'z' + (zi + 1), evs));
  const t0 = process.hrtime.bigint(); const kept = V.planZones(zones); const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const r = P.scan(V, kept, hours || 72); r.planZonesMs = Math.round(ms); r.zonesKept = kept.length + '/' + zones.length; r.notes = V.S.notes.slice(0, 3);
  r.perEventSkip = []; kept.forEach((Z) => Z.events.forEach((c) => { let sk = 0, n = 0; for (let i = 0; i < 600; i++) { n++; if (V.plannedStart(c, i) === null) sk++; } r.perEventSkip.push(Z.id + '/' + c.id + ':' + (sk / n * 100).toFixed(1) + '%'); }));
  if (spec[0][0] && spec[0][0].periodMs === 9600 && spec[0][0].firstMs === 2300 && spec[0][0].jitterMs === 900) { let bad = 0, nn = 9000, c = kept[0].events[0]; for (let i = 0; i < nn; i++) if (Math.abs(V.plannedStart(c, i) - v6start(i)) > 1e-6) bad++; r.zone1VsV6Formula = { starts: nn, differ: bad }; }
  out.scenarios[name] = r; console.log(name, JSON.stringify(r).slice(0, 520));
}
run('lockstep3', [[ev(2300, 9600, 900)], [ev(2300, 9600, 900)], [ev(2300, 9600, 900)]]);
run('drift4', [[ev(2300, 9600, 900)], [ev(2300, 10700, 900)], [ev(2300, 8900, 900)], [ev(2300, 9601, 900)]]);
run('near-equal', [[ev(2300, 9600, 900)], [ev(2300, 9600.5, 900)], [ev(2300, 9599.25, 900)]]);
run('tight3', [[ev(2300, 4100, 0)], [ev(2300, 4100, 0)], [ev(2300, 4100, 0)]]);
run('tight-prime', [[ev(2300, 4100, 0)], [ev(2300, 4331, 0)], [ev(2300, 4577, 0)], [ev(2300, 5003, 0)]]);
const swellSigs = (sw) => [{ n: 3, lean: 0, swell: sw, stag: 40 }, { n: 4, lean: 5, swell: sw, stag: 40 }];
run('swells', [[ev(2300, 12000, 1500, { sigs: swellSigs(5000) })], [ev(2300, 12000, 1500, { sigs: swellSigs(1) })], [ev(2300, 12000, 1500, { sigs: swellSigs(2500) })]]);
const rnd = P.mulberry(20261107); const rs = [];
for (let k = 0; k < 20; k++) { const nz = 2 + Math.floor(rnd() * 4), spec = []; for (let z = 0; z < nz; z++) { const evs = [], ne = 1 + Math.floor(rnd() * 3); for (let e = 0; e < ne; e++) { const per = 4500 + Math.floor(rnd() * 16000), jit = Math.floor(rnd() * (per - 4100) / 2); evs.push(ev(Math.floor(rnd() * 20000), per, jit, { id: 'E' + e })); } spec.push(evs); }
  run('rand' + k, spec, 24); rs.push(out.scenarios['rand' + k].violations); }
out.randomViolationsTotal = rs.reduce((a, b) => a + b, 0);
const many = []; for (let e = 0; e < 40; e++) many.push(ev(1000 + e * 313, 5000 + e * 977, 200, { id: 'E' + e }));
run('many40', [many], 24);
const many2 = [many.slice(0, 20), many.slice(20).map((e) => Object.assign({}, e))]; run('many20x2', many2, 24);
const many100 = []; for (let e = 0; e < 100; e++) many100.push(ev(500 + e * 211, 4400 + e * 131, 100, { id: 'E' + e })); run('many100', [many100], 6);
fs.writeFileSync(__dirname + '/../vv-planner.json', JSON.stringify(out, null, 1));
console.log('random violations total', out.randomViolationsTotal);
