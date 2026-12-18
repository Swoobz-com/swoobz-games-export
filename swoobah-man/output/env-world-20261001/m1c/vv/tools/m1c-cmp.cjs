/* M1c: per-case comparison of the verifier's M1b run (v7b) with this run (v7c) over the same case lists (outcome = dropped|accepted|other). Writes ../m1c-cmp.json */
const fs = require('fs'); const R = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse).filter((r) => !r.baseline);
const OLD = __dirname + '/../../../m1b/verify-verotty/', NEW = __dirname + '/../';
const sets = [['cases2', [OLD + 'vv-faults.0.jsonl'], [NEW + 'vv-faults.0.jsonl', NEW + 'vv-faults.72.jsonl']], ['cases3', [OLD + 'vv-faults.c3_0.jsonl'], [NEW + 'vv-faults.c3_0.jsonl']]];
const res = { sets: {}, newlyDropped: [], newlyAccepted: [], sameOutcome: 0, total: 0, nonFiniteCallsInV7c: 0, alphaBadInV7c: 0, zone1NonZeroInV7c: [], pageErrInV7c: [] };
sets.forEach(([name, o, n]) => { const O = [].concat(...o.map(R)), N = [].concat(...n.map(R)); const byI = {}; N.forEach((r) => { byI[r.i] = r; });
  O.forEach((a) => { const b = byI[a.i]; res.total++; if (!b) { res.newlyAccepted.push('MISSING ' + name + '#' + a.i); return; }
    if (a.outcome === b.outcome) res.sameOutcome++; else if (b.outcome === 'dropped') res.newlyDropped.push({ set: name, i: a.i, n: a.n, was: a.outcome, why: String(b.why || '').slice(0, 110) }); else res.newlyAccepted.push({ set: name, i: a.i, n: a.n, was: a.outcome, now: b.outcome }); });
  N.forEach((b) => { if (b.sniff) { res.nonFiniteCallsInV7c += b.sniff.nf || 0; res.alphaBadInV7c += b.sniff.ab || 0; } if (b.outcome !== 'other' && !(b.z1px || []).every((p) => p === 0) && !/CONTROL/.test(b.n)) res.zone1NonZeroInV7c.push(name + '#' + b.i + ' ' + b.n); if ((b.pageErr || []).length) res.pageErrInV7c.push(name + '#' + b.i); });
  res.sets[name] = { old: O.length, now: N.length }; });
res.verifierNineNowDropped = [0, 1, 2, 3, 4, 5, 6, 7, 9].map((i) => { const r = R(NEW + 'vv-faults.0.jsonl').find((q) => q.i === i); return { i, n: r.n, outcome: r.outcome, z1px: r.z1px, ztpx: r.ztpx, nonFinite: r.sniff && r.sniff.nf, why: String(r.why || '').slice(0, 90) }; });
fs.writeFileSync(__dirname + '/../m1c-cmp.json', JSON.stringify(res, null, 1));
console.log('total', res.total, 'same', res.sameOutcome, 'newlyDropped', res.newlyDropped.length, 'newlyAccepted', res.newlyAccepted.length, 'nf', res.nonFiniteCallsInV7c, 'ab', res.alphaBadInV7c, 'z1 non-zero', res.zone1NonZeroInV7c.length, 'pageErr', res.pageErrInV7c.length);
console.log('nine:', res.verifierNineNowDropped.map((x) => x.i + ':' + x.outcome + ' z1=' + (x.z1px || []).join('/') + ' zt=' + (x.ztpx || []).join('/') + ' nf=' + x.nonFinite).join(' | '));
res.newlyDropped.forEach((x) => console.log('newly dropped', JSON.stringify(x))); res.newlyAccepted.forEach((x) => console.log('newly accepted', JSON.stringify(x)));
