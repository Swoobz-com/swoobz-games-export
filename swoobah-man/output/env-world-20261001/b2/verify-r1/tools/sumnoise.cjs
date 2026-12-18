const j = require("../noise-phone.json"), pairs = j.pairs;
const cls = (s) => s.replace(/[0-9]/g, "");
const agg = (ps) => ({ pairs: ps.length, pairsNonZeroOut: ps.filter((p) => p.out_n > 0).length, sumOut: ps.reduce((a, p) => a + p.out_n, 0), maxLevel: Math.max(0, ...ps.map((p) => p.out_max)), over1: ps.reduce((a, p) => a + p.out_over1, 0), ring: ps.reduce((a, p) => a + p.ring_n, 0) });
const first = pairs.filter((p) => /^A1-/.test(p.pair)); const rest = pairs.filter((p) => !/^A1-/.test(p.pair));
for (const [a, b] of [["A", "A"], ["N", "N"], ["H", "H"], ["A", "N"], ["A", "H"], ["N", "H"], ["B", "B"], ["A", "B"], ["N", "B"], ["H", "B"]]) { const ps = rest.filter((p) => { const x = p.pair.split("-").map(cls); return (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a); }); console.log(a + "-" + b, JSON.stringify(agg(ps))); }
console.log("pairs with the first v6 load (A1)", JSON.stringify(agg(first)));
