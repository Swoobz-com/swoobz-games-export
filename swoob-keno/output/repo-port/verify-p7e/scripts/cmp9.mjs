import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7d";
const runs = {};
for (const f of fs.readdirSync(OUT).filter((x) => /^t9-run-(old|new)-/.test(x))) { const j = JSON.parse(fs.readFileSync(`${OUT}/${f}`, "utf8")); runs[j.LABEL] = j; }
const ref = runs["old-instant-a"]?.outcome;
console.log("labels:", Object.keys(runs).join(", "));
console.log("reference outcome (old instant a):", ref?.length, "rounds, e.g.", ref?.slice(0, 5).join(" "));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const [k, j] of Object.entries(runs)) {
	const same = j.outcome.length === ref.length && j.outcome.every((x, i) => x === ref[i]);
	const diffAt = j.outcome.findIndex((x, i) => x !== ref[i]);
	console.log(k.padEnd(14), "rounds", j.rounds, "settles", j.settles, "outcomes identical to old-instant-a:", same, same ? "" : `first diff at ${diffAt}: ${j.outcome[diffAt]} vs ${ref[diffAt]}`, "| start-gap ms median", j.stat.startGapMedian, "p10", j.stat.p10, "p90", j.stat.p90, "mean", Math.round(mean(j.startGaps)), "| start->settle median", j.stat.s2sMedian, "| errs", j.errs.length);
}
for (const sp of ["instant", "turbo", "normal"]) {
	const o = Object.entries(runs).filter(([k]) => k.startsWith("old-" + sp)).map(([, j]) => j), n = Object.entries(runs).filter(([k]) => k.startsWith("new-" + sp)).map(([, j]) => j);
	if (!o.length || !n.length) continue;
	const mo = mean(o.map((j) => mean(j.startGaps))), mn = mean(n.map((j) => mean(j.startGaps)));
	const spread = o.length > 1 ? Math.abs(mean(o[0].startGaps) - mean(o[1].startGaps)) : null;
	console.log(sp, "mean round-to-round old", Math.round(mo), "new", Math.round(mn), "ratio", (mn / mo).toFixed(4), "diff ms", Math.round(mn - mo), spread !== null ? `| old-vs-old repeat spread ${Math.round(spread)}ms` : "");
}
