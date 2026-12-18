const A = JSON.parse(require('fs').readFileSync(process.argv[2] || 'cov-warden.json', 'utf8'));
for (const o of A) {
  const by = {};
  for (const x of o.res) { if (x.err) continue; const k = x.facing + ' ' + x.stage + x.t; (by[k] = by[k] || []).push(x.thiefCovered); }
  const all = o.res.filter((x) => !x.err).map((x) => x.thiefCovered);
  const caught = o.res.filter((x) => !x.err && x.stage === 'caught').map((x) => x.thiefCovered);
  const fac = {}; for (const x of o.res) if (!x.err) { const f = x.facing; (fac[f] = fac[f] || []).push(x.thiefCovered); }
  console.log(o.url, o.ver, 'n', all.length, 'all', Math.min(...all).toFixed(3) + '-' + Math.max(...all).toFixed(3), 'caught', Math.min(...caught).toFixed(3) + '-' + Math.max(...caught).toFixed(3),
    '| by facing min/mean/n', Object.entries(fac).sort().map(([f, a]) => f + ' ' + Math.min(...a).toFixed(2) + '/' + (a.reduce((p, q) => p + q, 0) / a.length).toFixed(2) + '/' + a.length).join('  '));
  console.log('   ', Object.keys(by).sort().map((k) => k + ' ' + Math.min(...by[k]).toFixed(2)).join(' | '));
}
