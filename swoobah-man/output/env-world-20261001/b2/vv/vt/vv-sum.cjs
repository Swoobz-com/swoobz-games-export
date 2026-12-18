/* re-judge from the raw JSONL: the engine's own "EnvWorld: zone ztest: could not load ..." console.error is the designed diagnostic of a dropped zone, not a failure */
const fs = require('fs'); const f = process.argv[2]; const L = fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse).filter((r) => !r.baseline);
const only = process.argv[3] === 'fail';
L.forEach((r) => { if (r.crash) { r.p2 = false; return; } const ce = (r.consoleErr || []).filter((e) => !/EnvWorld: zone ztest:/.test(e)); const clean = !r.sniff || (r.sniff.nf === 0 && r.sniff.ab === 0);
  const z1zero = (r.z1px || []).every((p) => p === 0), ztzero = (r.ztpx || []).every((p) => p === 0);
  r.p2 = r.e === 'drop' ? (r.outcome === 'dropped' && r.z1ok && z1zero && ztzero && clean && !(r.pageErr || []).length && !ce.length) : (r.outcome === 'accepted' && r.z1ok && z1zero && clean && !(r.pageErr || []).length && !ce.length && r.ztVisible); r.ce = ce; });
const P = L.filter((r) => r.p2).length; console.log('cases', L.length, 'PASS', P, 'FAIL', L.length - P);
L.forEach((r) => { if (only && r.p2) return; console.log(r.i, r.p2 ? 'PASS' : 'FAIL', r.e + '->' + (r.outcome || r.crash), 'z1px', (r.z1px || []).join('/'), 'ztpx', (r.ztpx || []).join('/'), r.sniff && (r.sniff.nf || r.sniff.ab) ? 'SNIFF nf=' + r.sniff.nf + ' ab=' + r.sniff.ab : '', (r.pageErr || []).concat(r.ce || []).join('|').slice(0, 90), 'reqs', r.ztReqs, 'ms', r.loadMs, '|', r.n, r.why ? '| ' + String(r.why).slice(0, 70) : ''); });
