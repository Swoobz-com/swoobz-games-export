import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-ui";
const j = JSON.parse(fs.readFileSync(process.argv[2] || `${OUT}/a-card.json`, "utf8"));
for (const [sz, o] of Object.entries(j)) {
	console.log("=== " + sz);
	for (const [k, v] of Object.entries(o)) {
		if (/^V/.test(k)) console.log(k.padEnd(44), `lines=${v.lines} bad=${v.bad}/${v.samples} ovField=${v.overlapField} outCard=${v.outOfCard} outView=${v.outOfView} scrolls=${v.scrolls.length ? v.scrolls.join(";") : "-"} more=${v.more} font=${v.inputFont} unit=${v.unit} | ${v.hint}${v.covered.length ? " COVER:" + v.covered.join(" ") : ""}`);
	}
	for (const t of ["targetsTyped1", "targets100"]) {
		const arr = o[t];
		console.log(t, "n=" + arr.length, "small:", arr.filter((x) => x.h < 43.5 || x.w < 43.5).map((x) => `${x.id} ${x.w}x${x.h}`).join(", ") || "none", "| notInView:", arr.filter((x) => !x.inView).map((x) => x.id).join(",") || "none", "| hit<5:", arr.filter((x) => x.hit < 5).map((x) => x.id + ":" + x.hit).join(",") || "none");
	}
	console.log("oneRounds", JSON.stringify(o.oneRounds));
	console.log("errs", JSON.stringify(o.errs));
}
