// v4leaksum.mjs <leak.json | leak.log>: per kind/state wrap row vs plain row
import fs from 'node:fs';
const f = process.argv[2], t = fs.readFileSync(f, 'utf8');
const rows = f.endsWith('.json') ? JSON.parse(t) : t.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
const by = {}; for (const r of rows) (by[r.kind + '/' + r.state] ??= {})[r.arm] = r;
let n = 0, bad = 0;
for (const [k, v] of Object.entries(by)) { const w = v.wrap, p = v.plain; if (!w) continue; n++; const is = [];
  if (w.blobCreated !== w.blobRevoked) is.push('blob c!=r'); if (w.blobLive) is.push('blobLive'); if (w.moLive) is.push('moLive'); if (w.moLate) is.push('moLate'); if (w.errs) is.push('errs'); if (p && w.alive > p.alive) is.push('alive>plain');
  if (is.length) bad++; console.log(k.padEnd(24), 'wrap alive', w.alive, 'plain alive', p ? p.alive : '-', 'blob', w.blobCreated + '/' + w.blobRevoked, 'moLive', w.moLive, 'moLate', w.moLate, 'fb', w.fallbacks, 'ownLeftSample', w.ownLeft, is.length ? '  <-- ' + is.join(',') : ''); }
console.log('wrap rows', n, 'with issues', bad);
