// v4same.mjs <pre,pre..> <r4,r4..> --tier=ship: for every scenario, wrap observation of r4 vs pre-r4 (calls, fin, fallback count, PNG requests); lists differences by action
import fs from 'node:fs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const load = (l) => l.split(',').flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8'))); const [P, R] = process.argv.slice(2, 4).map(load); const tier = arg('tier', '');
const k5 = (s) => [s.tier, s.tierState, s.trigger, s.action, s.handlers].join('/'); const nm = (s) => String(s).split('@t:').join('@p:').split('@blob:').join('@p:');
const m = new Map(); for (const o of P) if (o.spec && o.spec.arm === 'wrap' && (!tier || o.spec.tier === tier)) m.set(k5(o.spec), o);
const sig = (o) => JSON.stringify({ c: o.calls.map(nm), f: [o.fin.src && o.fin.src.replace(/^(t|blob):/, 'p:'), o.fin.nw, o.fin.complete], fb: o.stats.fallback.length, w: o.warns, own: o.own, png: o.srv.filter((x) => x.startsWith('p:')).length });
let same = 0, diff = 0, miss = 0; const by = {}, ex = {};
for (const o of R) { if (!o.spec || o.spec.arm !== 'wrap' || (tier && o.spec.tier !== tier)) continue; const p = m.get(k5(o.spec)); if (!p) { miss++; continue; }
  if (sig(o) === sig(p)) same++; else { diff++; by[o.spec.action] = (by[o.spec.action] || 0) + 1; (ex[o.spec.action] ??= []).push([k5(o.spec), 'pre ' + sig(p).slice(0, 110), 'r4 ' + sig(o).slice(0, 110)]); } }
console.log('r4 vs pre-r4 wrap observations: identical ' + same + ' differ ' + diff + ' missing ' + miss); console.log('differ by action: ' + JSON.stringify(by));
for (const [a, l] of Object.entries(ex)) console.log(' ' + a + ' e.g. ' + l[0].join(' | ').slice(0, 330));
