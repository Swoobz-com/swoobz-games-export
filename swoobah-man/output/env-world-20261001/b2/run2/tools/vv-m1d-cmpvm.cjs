/* verotty M1d: differential of the vm matrix outputs, v7c vs v7d, per list */
const fs = require('fs'); const V = __dirname + '/..';
let tot = { same: 0, newlyAccepted: [], newlyDropped: [], rows: 0 };
for (const l of process.argv.slice(2)) {
  const a = JSON.parse(fs.readFileSync(V + '/vv-matrixvm.v7c.' + l + '.json', 'utf8')).rows, b = JSON.parse(fs.readFileSync(V + '/vv-matrixvm.v7d.' + l + '.json', 'utf8')).rows;
  b.forEach((r, i) => { const o = a[i]; tot.rows++; if (!o || o.n !== r.n) { console.log('MISMATCH', l, i); return; } if (o.outcome === r.outcome) tot.same++; else if (r.outcome === 'accepted') tot.newlyAccepted.push(l + '#' + i + ' ' + r.n); else tot.newlyDropped.push(l + '#' + i + ' ' + r.n + ' :: ' + (r.reason || '').slice(0, 70) + ' [expected ' + r.e + ']'); });
  const nonterm = b.filter((r) => !r.term || !r.z1ok).length; console.log(l, 'rows', b.length, 'v7c accepted', a.filter((r) => r.outcome === 'accepted').length, 'v7d accepted', b.filter((r) => r.outcome === 'accepted').length, 'v7d non-terminal/zone1-lost', nonterm);
  // expectation check on v7d (my original expectations e = drop|accept)
  const off = b.filter((r) => (r.e === 'drop') !== (r.outcome === 'dropped')); console.log('  v7d rows differing from my ORIGINAL expectation:', off.length, off.map((r) => r.n.slice(0, 40) + ' (' + r.e + '->' + r.outcome + ')').slice(0, 12).join(' | '));
}
console.log(JSON.stringify(tot, null, 1));
