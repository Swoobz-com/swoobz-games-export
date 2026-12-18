// v4sum.mjs: summarise divergences by (tier, state class, trigger, reason kind, action). node v4sum.mjs <json...>
import fs from 'node:fs'; import { verdict } from './v4cmp.mjs';
const rows = []; for (const f of process.argv.slice(2)) rows.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
const key = (s) => [s.tier, s.trigger, s.action, s.handlers].join('|'); const plain = new Map();
for (const o of rows) if (o.spec && o.spec.arm === 'plain') plain.set(key(o.spec), o);
const kind = (d) => d.startsWith('BYPASS') ? 'bypass-own' : d.startsWith('calls') ? 'calls' : d.split(' ')[0];
const out = {}; let n = 0, bad = 0;
for (const o of rows) { if (!o.spec || o.spec.arm !== 'wrap') continue; n++; const d = verdict(o, plain.get(key(o.spec))); if (!d.length) continue; bad++;
  const cls = ['ok', 'slow'].includes(o.spec.tierState) ? 'good' : 'fail';
  for (const x of d) { const k = [o.spec.tier, cls, kind(x)].join(' '); out[k] = out[k] || { n: 0, acts: {} }; out[k].n++; out[k].acts[o.spec.trigger + '/' + o.spec.action] = 1; } }
console.log('WRAP ' + n + ' DIVERGENT ' + bad);
for (const k of Object.keys(out).sort()) console.log(k + ' : ' + out[k].n + ' | ' + Object.keys(out[k].acts).slice(0, 14).join(' ') + (Object.keys(out[k].acts).length > 14 ? ' ...(' + Object.keys(out[k].acts).length + ')' : ''));
