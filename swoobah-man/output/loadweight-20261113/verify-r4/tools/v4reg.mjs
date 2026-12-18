// v4reg.mjs: pre-r4 control vs r4, scenario by scenario, each judged against its own plain arm. node v4reg.mjs <pre,pre..> <r4,r4..> [--tier=ship] [--show=30]
import fs from 'node:fs'; import { verdict } from './v4cmp.mjs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const load = (l) => l.split(',').flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8'))); const [P, R] = process.argv.slice(2, 4).map(load);
const tier = arg('tier', ''), show = +arg('show', 40);
const pk = (s) => [s.tier, s.trigger, s.action, s.handlers].join('|'), k5 = (s) => [s.tier, s.tierState, s.trigger, s.action, s.handlers].join('/');
const judge = (rows) => { const pl = new Map(); for (const o of rows) if (o.spec && o.spec.arm === 'plain') pl.set(pk(o.spec), o); const m = new Map();
  for (const o of rows) if (o.spec && o.spec.arm === 'wrap' && (!tier || o.spec.tier === tier)) m.set(k5(o.spec), { o, d: verdict(o, pl.get(pk(o.spec))) }); return m; };
const a = judge(P), b = judge(R); const C = { bothClean: 0, fixed: 0, bothDirty: 0, regress: 0, missing: 0 }; const fx = {}, rg = [], bd = {};
for (const [k, x] of a) { const y = b.get(k); if (!y) { C.missing++; continue; } const sp = x.o.spec;
  if (!x.d.length && !y.d.length) C.bothClean++; else if (x.d.length && !y.d.length) { C.fixed++; fx[sp.action] = (fx[sp.action] || 0) + 1; }
  else if (x.d.length && y.d.length) { C.bothDirty++; bd[sp.action] = (bd[sp.action] || 0) + 1; } else { C.regress++; rg.push(' ! ' + k + ' :: r4 ' + y.d.join(' ;; ').slice(0, 300)); } }
console.log('PRE-vs-R4 scenarios ' + a.size + ' ' + JSON.stringify(C)); console.log('FIXED by action: ' + JSON.stringify(fx)); console.log('STILL DIRTY in both by action: ' + JSON.stringify(bd));
for (const r of rg.slice(0, show)) console.log(r);
