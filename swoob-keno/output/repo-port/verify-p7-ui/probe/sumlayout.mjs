import fs from "node:fs";
process.chdir("../logs");
const keys = (process.argv[2] || "360x664,375x667,390x844,412x915,414x896,430x932,1440x900").split(",");
for (const k of keys) {
	const R = JSON.parse(fs.readFileSync("layout-" + k + ".json", "utf8"));
	console.log("=== " + k, "err:", R.err || "", R.err2 || "", R.err3 || "", "errs:", JSON.stringify(R.errs));
	for (const [n, s] of Object.entries(R.states)) {
		console.log(" [" + n + "] iframe " + s.W + "x" + s.H + " items " + s.nItems + " hOver " + s.hOver + " pageHOver " + s.pageHOver + " sheet " + s.sheet);
		if (s.overlaps.length) console.log("   overlaps", JSON.stringify(s.overlaps));
		if (s.clipped.length) console.log("   clipped", JSON.stringify(s.clipped));
		if (s.tapSmall.length) console.log("   tapSmall", JSON.stringify(s.tapSmall));
		if (s.sheetCovers.length && n !== "idle") console.log("   sheetCovers", s.sheetCovers.join(","));
		console.log("   inputs", JSON.stringify(s.inputs));
	}
	console.log(" misc", JSON.stringify({ typed999: R.typed999, betFocus: R.betFocus, paceTurbo: R.paceTurbo, goLabel: R.goLabel, autoLabel: R.autoLabel, stopped: R.stopped, paceInstant: R.paceInstant }));
	console.log(" kb", JSON.stringify(R.kb), "noKb", JSON.stringify(R.betNoKb));
}
