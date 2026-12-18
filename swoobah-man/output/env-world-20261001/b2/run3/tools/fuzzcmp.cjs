/* B2 run 2: leaf fuzz differential. newly accepted = accepted by NEW but not by OLD (must be 0). node fuzzcmp.cjs <old.json> <new.json> <out.json> */
const fs = require('fs'); const A = require(process.argv[2]), B = require(process.argv[3]);
const key = (r) => r.path + '|' + r.mut; const a = new Set(A.accepted.map(key)), b = new Set(B.accepted.map(key));
const newly = [...b].filter((k) => !a.has(k)), dropped = [...a].filter((k) => !b.has(k));
const o = { old: { md5: A.md5, mutations: A.mutationsRun, accepted: A.accepted.length, byStage: A.byStage }, new: { md5: B.md5, mutations: B.mutationsRun, accepted: B.accepted.length, byStage: B.byStage }, newlyAccepted: newly.length, newlyAcceptedList: newly, newlyRejected: dropped.length, newlyRejectedList: dropped.slice(0, 40) };
o.pass = o.newlyAccepted === 0 && A.mutationsRun === B.mutationsRun; fs.writeFileSync(process.argv[4], JSON.stringify(o, null, 1));
console.log(JSON.stringify({ old: o.old, new: o.new, newlyAccepted: o.newlyAccepted, newlyRejected: o.newlyRejected, pass: o.pass, first: newly.slice(0, 10) }));
