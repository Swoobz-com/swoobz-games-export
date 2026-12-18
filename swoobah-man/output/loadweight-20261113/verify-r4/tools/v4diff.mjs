// v4diff.mjs (verotty r4): scenario-by-scenario diff of two observation sets of the same matrix (pre-r4 control vs r4).
// node v4diff.mjs <pre1.json,pre2.json,...> <r4_1.json,...> [--tier=ship] [--show=30]
import fs from 'node:fs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const load = (l) => l.split(',').flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const [A, B] = process.argv.slice(2, 4).map(load), tier = arg('tier', ''), show = +arg('show', '40');
const key = (o) => [o.spec.tier, o.spec.arm, o.spec.tierState, o.spec.trigger, o.spec.action].join('/');
const png = (srv) => srv.filter((x) => x.startsWith('p:')).map((x) => x.replace(/\/closed$/, '')).sort();
const view = (o) => o.error ? { error: o.error } : { calls: o.calls, fin: [o.fin.src, o.fin.nw, o.fin.nh, o.fin.complete], probes: o.probes, rb: o.rb,
  own: [!!o.own.onload, !!o.own.onerror, !!o.own.removeAttribute], png: png(o.srv), fb: o.stats.fallback.length, blob: [o.urls.create, o.urls.revoke, o.urls.live] };
const M2 = new Map(B.map((o) => [key(o), o])); let same = 0, diff = 0; const by = {}, rows = [];
for (const o of A) {
  if (tier && o.spec.tier !== tier) continue; if (o.spec.arm !== 'wrap') continue;
  const p = M2.get(key(o)); if (!p) { diff++; rows.push(['MISSING', key(o)]); continue; }
  const x = view(o), y = view(p); if (JSON.stringify(x) === JSON.stringify(y)) { same++; continue; }
  const dims = Object.keys(x).filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])); diff++;
  const a = o.spec.action; by[a] = by[a] || { n: 0, dims: {} }; by[a].n++; for (const d of dims) by[a].dims[d] = (by[a].dims[d] || 0) + 1;
  rows.push([key(o), dims.join(','), JSON.stringify(dims.map((d) => [x[d], y[d]])).slice(0, 360)]);
}
console.log('SCENARIOS ' + (same + diff) + ' SAME ' + same + ' DIFFERENT ' + diff);
for (const a of Object.keys(by)) console.log('  ' + a + ' ' + by[a].n + ' ' + JSON.stringify(by[a].dims));
for (const r of rows.slice(0, show)) console.log(' ~ ' + r.join(' | '));
