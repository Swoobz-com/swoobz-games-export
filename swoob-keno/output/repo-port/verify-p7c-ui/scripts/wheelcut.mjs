import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-ui";
const j = JSON.parse(fs.readFileSync(`${OUT}/e-new-instant-100-390x844.json`, "utf8"));
const S = j.S;
for (const [start, last] of S.wheelCut) {
	const rs = S.ev.filter((e) => e[1] === "round-start").map((e) => e[0]);
	const near = rs.filter((t) => Math.abs(t - start) < 3000).map((t) => Math.round(t));
	const rearm = S.ev.filter((e) => e[1] === "rearm").map((e) => Math.round(e[0])).filter((t) => Math.abs(t - start) < 3000);
	console.log("cut wheel started", start, "last sampled currentTime", last, "round-starts near", near.join(","), "rearms near", rearm.join(","));
	const idx = rs.findIndex((t) => Math.abs(t - start) < 30);
	if (idx >= 0) console.log("wheel start matches round-start #" + idx + "; next round-start after", Math.round(rs[idx + 1] - rs[idx]), "ms");
}
console.log("frame dt max", S.dtMax, "frames>50ms", S.dtOver50, "wheelN", S.wheelN, "done", S.wheelDone, "cut", S.wheelCut.length);
