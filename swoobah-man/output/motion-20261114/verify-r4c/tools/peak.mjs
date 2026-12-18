import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let mx = 0, name = '', seq = null;
for (const [n, s] of Object.entries(D)) {
  const pd = s.rows.flatMap((r) => (r.tk ? r.tk.pd : []));
  for (const q of pd) if (q.im[0] > mx) { mx = q.im[0]; name = n; }
  if (n === 'e1-def-25l') seq = pd.filter((q) => q.im[0] !== 1).map((q) => q.im[0].toFixed(5)).join(' ');
}
console.log('max punch seen in the e1 catch scenarios', mx, 'in', name, '| punch sequence of e1-def-25l:', seq);
