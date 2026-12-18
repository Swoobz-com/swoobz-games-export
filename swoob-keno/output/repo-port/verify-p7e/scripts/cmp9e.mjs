import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7e";
const runs = {};
for (const f of fs.readdirSync(OUT).filter((x) => /^t9-run-(base|new|prev)-/.test(x))) { const j = JSON.parse(fs.readFileSync(`${OUT}/${f}`, "utf8")); runs[j.LABEL] = j; }
console.log("labels:", Object.keys(runs).join(", "));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const lines = [];
for (const sp of ["instant", "turbo", "normal"]) {
	const ref = runs[`base-${sp}-a`]?.outcome;
	if (!ref) { lines.push(`${sp}: no base reference`); continue; }
	for (const [k, j] of Object.entries(runs).filter(([k]) => k.includes("-" + sp + "-")).sort()) {
		const same = j.outcome.length === ref.length && j.outcome.every((x, i) => x === ref[i]);
		const diffAt = j.outcome.findIndex((x, i) => x !== ref[i]);
		lines.push(`${k.padEnd(16)} rounds ${j.rounds} settles ${j.settles} | outcomes identical to base-${sp}-a: ${same}${same ? "" : ` (first diff at ${diffAt}: ${j.outcome[diffAt]} vs ${ref[diffAt]})`} | start-gap ms mean ${Math.round(mean(j.startGaps))} median ${j.stat.startGapMedian} p10 ${j.stat.p10} p90 ${j.stat.p90} sd ${Math.round(sd(j.startGaps))} | start->settle median ${j.stat.s2sMedian} | errs ${j.errs.length}`);
	}
	// cross-speed: outcomes the same across speeds? (same seed)
	const g = (v) => Object.entries(runs).filter(([k]) => k.startsWith(v + "-" + sp)).map(([, j]) => j);
	const b = g("base"), n = g("new"), p = g("prev");
	const mb = mean(b.map((j) => mean(j.startGaps))), mn = mean(n.map((j) => mean(j.startGaps)));
	const spreadB = b.length > 1 ? Math.abs(mean(b[0].startGaps) - mean(b[1].startGaps)) : null, spreadN = n.length > 1 ? Math.abs(mean(n[0].startGaps) - mean(n[1].startGaps)) : null;
	lines.push(`>> ${sp}: mean round-to-round base ${Math.round(mb)} ms, new ${Math.round(mn)} ms, new/base ${(mn / mb).toFixed(4)}, diff ${Math.round(mn - mb)} ms | repeat spread base ${spreadB === null ? "-" : Math.round(spreadB)} ms, new ${spreadN === null ? "-" : Math.round(spreadN)} ms${p.length ? ` | prev ${Math.round(mean(p.map((j) => mean(j.startGaps))))} ms` : ""}`);
	const allSame = Object.entries(runs).filter(([k]) => k.includes("-" + sp + "-")).every(([, j]) => j.outcome.length === ref.length && j.outcome.every((x, i) => x === ref[i]));
	lines.push(`>> ${sp}: all ${Object.keys(runs).filter((k) => k.includes("-" + sp + "-")).length} runs share one outcome list: ${allSame}`);
}
// across speeds
const first = (sp) => runs[`base-${sp}-a`]?.outcome;
if (first("instant") && first("turbo") && first("normal")) lines.push(`>> outcomes identical across speeds (base): instant=turbo ${JSON.stringify(first("instant")) === JSON.stringify(first("turbo"))}, turbo=normal ${JSON.stringify(first("turbo")) === JSON.stringify(first("normal"))}`);
console.log(lines.join("\n")); fs.writeFileSync(`${OUT}/t9-compare.txt`, lines.join("\n"));
