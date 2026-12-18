// r4same.mjs (load weight r4): scenario-by-scenario comparison of two observation files of the SAME matrix (pre-r4 vs r4),
// on what the caller sees: handler calls, final src / size / complete, server requests, own properties, fallbacks.
//   node r4same.mjs <pre.json> <post.json>      (works on r4unit.mjs output and on verify-r3 v3run.mjs output)
import fs from 'node:fs';
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const key = (o) => [o.spec.tier, o.spec.arm, o.spec.tierState, o.spec.trigger, o.spec.action, o.spec.handlers || 'before', o.spec.rep || 0].join('/');
const view = (o) => o.error ? { error: o.error } : { calls: o.calls, fin: o.fin, srv: o.srv, own: { l: o.own.onload, e: o.own.onerror }, fb: o.stats.fallback.length, probes: o.probes, rb: o.rb };
const B = new Map(b.map((o) => [key(o), o])); let same = 0, diff = 0; const by = {};
for (const o of a) {
  const k = key(o), p = B.get(k); if (!p) { console.log('missing in post: ' + k); diff++; continue; }
  const x = JSON.stringify(view(o)), y = JSON.stringify(view(p));
  if (x === y) { same++; continue; }
  diff++; const act = o.spec.action; by[act] = (by[act] || 0) + 1;
  console.log(' ~ ' + k + '\n     pre  ' + x.slice(0, 380) + '\n     post ' + y.slice(0, 380));
}
console.log('SCENARIOS ' + a.length + ' SAME ' + same + ' DIFFERENT ' + diff + ' by action ' + JSON.stringify(by));
