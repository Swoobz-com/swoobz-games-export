/* verotty M1c: per-case outcome v7b (m1b run) vs v7c (this run), same case lists. node vv-cmp.cjs <old.jsonl> <new.jsonl> */
const fs = require('fs'); const rd = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse).filter((r) => !r.baseline);
const A = rd(process.argv[2]), B = rd(process.argv[3]); const res = { same: 0, changed: [], nameMismatch: 0, newBad: [] };
B.forEach((b) => { const a = A.find((x) => x.i === b.i); if (!a || a.n !== b.n) { res.nameMismatch++; return; }
  const oa = a.outcome || 'crash', ob = b.outcome || 'crash'; if (oa === ob) res.same++; else res.changed.push(b.i + ' ' + oa + '->' + ob + ' | ' + b.n.slice(0, 70));
  const bad = (r) => (r.sniff && (r.sniff.nf || r.sniff.ab)) || (r.z1px || []).some((p) => p !== 0) || (r.pageErr || []).length || !r.z1ok;
  if (bad(b)) res.newBad.push(b.i + ' nf=' + (b.sniff && b.sniff.nf) + ' z1px=' + (b.z1px || []).join('/') + ' pe=' + (b.pageErr || []).length + ' z1ok=' + b.z1ok + ' | ' + b.n.slice(0, 60)); });
console.log(JSON.stringify(res, null, 1));
