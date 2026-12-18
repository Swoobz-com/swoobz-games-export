// v4rejudge.mjs: recompute verdicts offline from saved observations. node v4rejudge.mjs <json...>
import fs from 'node:fs'; import { verdict } from './v4cmp.mjs';
const rows = []; for (const f of process.argv.slice(2)) rows.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
const key = (s) => [s.tier, s.trigger, s.action, s.handlers].join('|'); const plain = new Map();
for (const o of rows) if (o.spec && o.spec.arm === 'plain') plain.set(key(o.spec), o);
let n = 0, bad = 0; const by = {};
for (const o of rows) {
  if (!o.spec || o.spec.arm !== 'wrap') continue; n++;
  const d = verdict(o, plain.get(key(o.spec)));
  if (d.length) { bad++; const k = o.spec.tier + '/' + o.spec.action; by[k] = (by[k] || 0) + 1; console.log(' - ' + [o.spec.tier, o.spec.tierState, o.spec.trigger, o.spec.action].join('/') + ' :: ' + d.join(' ;; ').slice(0, 330)); }
}
console.log('WRAP ' + n + ' DIVERGENT ' + bad + ' byAction ' + JSON.stringify(by));
