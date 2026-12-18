import fs from 'node:fs'; import { verdict } from './v4cmp.mjs';
const rows = process.argv.slice(2).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8'))); const pk = (s) => [s.tier, s.trigger, s.action, s.handlers].join('|'); const pl = new Map();
for (const o of rows) if (o.spec && o.spec.arm === 'plain') pl.set(pk(o.spec), o);
const cnt = {};
for (const o of rows) { if (!o.spec || o.spec.arm !== 'wrap' || !['removeProto', 'removeNS', 'removeNode'].includes(o.spec.action)) continue; const d = verdict(o, pl.get(pk(o.spec))); const key = o.spec.tier + '/' + o.spec.action + ' :: ' + (d.length ? d.map((x) => x.replace(/[0-9]+/g, 'N').slice(0, 70)).join(' ;; ') : 'clean'); cnt[key] = (cnt[key] || 0) + 1; }
for (const [k, v] of Object.entries(cnt).sort()) console.log(String(v).padStart(4), k);
