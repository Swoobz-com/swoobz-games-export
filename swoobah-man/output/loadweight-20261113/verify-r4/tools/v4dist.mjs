// v4dist.mjs: distribution of 'calls' divergences by trigger and state. node v4dist.mjs <json...>
import fs from 'node:fs'; import { verdict } from './v4cmp.mjs';
const rows = []; for (const f of process.argv.slice(2)) rows.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
const key = (s) => [s.tier, s.trigger, s.action, s.handlers].join('|'); const plain = new Map();
for (const o of rows) if (o.spec && o.spec.arm === 'plain') plain.set(key(o.spec), o);
const t = {}; for (const o of rows) { if (!o.spec || o.spec.arm !== 'wrap') continue; const d = verdict(o, plain.get(key(o.spec))); if (!d.some((x) => x.startsWith('calls'))) continue; const k = o.spec.tier + ' ' + o.spec.trigger + ' ' + o.spec.tierState; t[k] = (t[k] || 0) + 1; }
console.log(JSON.stringify(t, null, 0));
