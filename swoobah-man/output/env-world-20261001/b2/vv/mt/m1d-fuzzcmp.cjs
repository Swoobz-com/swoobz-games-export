/* M1d: leaf fuzz v7d vs v7c (verotty's vv-fuzz2.v7c.json): newly accepted = accepted by v7d but not by v7c (must be 0). node m1d-fuzzcmp.cjs -> ../m1d-fuzzcmp.json */
const fs = require('fs'), path = require('path');
const A = require(path.join(__dirname, '..', '..', '..', 'm1c', 'verify-verotty', 'vv-fuzz2.v7c.json')), B = require(path.join(__dirname, '..', 'vv-fuzz2.v7d.json'));
const key = (r) => (typeof r === 'string' ? r : JSON.stringify(r));
const a = new Set(A.accepted.map(key)), b = new Set(B.accepted.map(key));
const newly = [...b].filter((k) => !a.has(k)), dropped = [...a].filter((k) => !b.has(k));
const out = { v7c: { md5: A.md5, mutations: A.mutationsRun, accepted: A.accepted.length, byStage: A.byStage }, v7d: { md5: B.md5, mutations: B.mutationsRun, accepted: B.accepted.length, byStage: B.byStage }, newlyAccepted: newly.length, newlyAcceptedList: newly.slice(0, 20), newlyRejected: dropped.length, newlyRejectedSample: dropped.slice(0, 10) };
out.pass = out.newlyAccepted === 0 && A.mutationsRun === B.mutationsRun;
console.log(JSON.stringify(out, null, 1).slice(0, 2000));
fs.writeFileSync(path.join(__dirname, '..', 'm1d-fuzzcmp.json'), JSON.stringify(out, null, 1));
