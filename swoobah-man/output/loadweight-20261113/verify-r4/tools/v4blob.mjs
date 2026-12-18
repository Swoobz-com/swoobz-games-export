import fs from 'node:fs';
const rows = process.argv.slice(2).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
for (const o of rows) { if (!o.spec || o.spec.arm !== 'wrap' || o.error) continue; if (o.urls.live > 0 || o.urls.create !== o.urls.revoke) console.log([o.spec.tier, o.spec.tierState, o.spec.trigger, o.spec.action, o.spec.handlers].join('/'), JSON.stringify(o.urls), JSON.stringify(o.own), 'fin', o.fin.src); }
