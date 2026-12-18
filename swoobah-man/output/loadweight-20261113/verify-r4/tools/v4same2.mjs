import fs from 'node:fs';
const load = (l) => l.split(',').flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8'))); const [P, R] = process.argv.slice(2, 4).map(load); const want = process.argv.slice(4);
const k5 = (s) => [s.tier, s.tierState, s.trigger, s.action, s.handlers].join('/'); const m = new Map(); for (const o of P) if (o.spec && o.spec.arm === 'wrap') m.set(k5(o.spec), o);
const pick = (o) => JSON.stringify({ calls: o.calls, fin: o.fin.src, own: o.own, srv: o.srv, fb: o.stats.fallback.length, warns: o.warns, altGone: o.altGone, rmIsProto: o.rmIsProto, probes: o.probes });
for (const o of R) { if (!o.spec || o.spec.arm !== 'wrap') continue; const k = k5(o.spec); if (!want.includes(k)) continue; console.log(k); console.log('  pre ' + pick(m.get(k))); console.log('  r4  ' + pick(o)); }
