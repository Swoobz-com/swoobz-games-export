import fs from 'node:fs'; import { verdict } from './v4cmp.mjs';
const rows = process.argv.slice(3).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8'))); const act = process.argv[2]; const pk = (s) => [s.tier, s.trigger, s.action, s.handlers].join('|'); const pl = new Map();
for (const o of rows) if (o.spec && o.spec.arm === 'plain') pl.set(pk(o.spec), o);
for (const o of rows) { if (!o.spec || o.spec.arm !== 'wrap' || o.spec.action !== act) continue; const d = verdict(o, pl.get(pk(o.spec))).filter((x) => x.startsWith('calls')); if (d.length) console.log([o.spec.tier, o.spec.tierState, o.spec.trigger, o.spec.handlers].join('/'), d[0].slice(0, 90), '| srv', JSON.stringify(o.srv).slice(0, 80)); }
